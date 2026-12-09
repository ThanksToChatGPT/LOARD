from django.db.models import Prefetch, TextChoices
from django.db.models.query import prefetch_related_objects
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import CourseRecord, CourseRequirement, CourseType, MedicalFitness


class Status(TextChoices):
    CLEAR = "Habilitado", "Habilitado"
    WARNING_30 = "Próximo a Vencer (30d)", "Próximo a Vencer (30d)"
    WARNING_15 = "Próximo a Vencer (15d)", "Próximo a Vencer (15d)"
    EXPIRED = "Vencido", "Vencido"
    BLOCKED = "No Habilitado", "No Habilitado"


BLOCKED_STATES = {Status.EXPIRED, Status.BLOCKED}
SEVERITY = {s: i for i, s in enumerate(Status.values)}


def expiry_status(expires_on, today):
    days = (expires_on - today).days
    if days < 0:
        return Status.EXPIRED, days
    if days <= 15:
        return Status.WARNING_15, days
    if days <= 30:
        return Status.WARNING_30, days
    return Status.CLEAR, days


def expiry_item(*, kind, label, issued_on, expires_on, today):
    if issued_on > today:
        return {"kind": kind, "label": label, "status": Status.BLOCKED, "days_remaining": None,
                "expires_on": expires_on, "reason": f"{label} aún no está vigente."}
    status, days = expiry_status(expires_on, today)
    if days < 0:
        reason = f"{label} venció hace {-days} día(s)."
    elif days == 0:
        reason = f"{label} vence hoy."
    elif days <= 30:
        reason = f"{label} vence en {days} día(s)."
    else:
        reason = f"{label} está vigente."
    return {"kind": kind, "label": label, "status": status, "days_remaining": days,
            "expires_on": expires_on, "reason": reason}


def blocked_item(kind, label, reason):
    return {"kind": kind, "label": label, "status": Status.BLOCKED, "days_remaining": None,
            "expires_on": None, "reason": reason}


def prefetch_status(workers):
    """Prefetch from the database in fixed queries, not once per worker."""
    workers = list(workers)
    for worker in workers:
        # A previous evaluation on the same object must not hide a new SST record.
        for attr in ("_sst_courses", "_sst_fitness", "_sst_requirements"):
            worker.__dict__.pop(attr, None)
    prefetch_related_objects(
        workers,
        Prefetch("sst_courses", queryset=CourseRecord.objects.order_by("-recorded_at", "-pk"), to_attr="_sst_courses"),
        Prefetch("sst_fitness", queryset=MedicalFitness.objects.order_by("-recorded_at", "-pk"), to_attr="_sst_fitness"),
        Prefetch("sst_requirements", queryset=CourseRequirement.objects.order_by("kind"), to_attr="_sst_requirements"),
    )
    return workers


def evaluate(worker, today):
    courses = {}
    for course in worker._sst_courses:
        courses.setdefault(course.kind, course)
    required = {record.kind for record in worker._sst_requirements}
    items = []
    for kind in sorted(required | courses.keys()):
        label = CourseType(kind).label
        course = courses.get(kind)
        items.append(
            expiry_item(kind=kind, label=label, issued_on=course.issued_on, expires_on=course.expires_on, today=today)
            if course else blocked_item(kind, label, f"Falta registrar el curso obligatorio: {label}.")
        )

    fitness = next(iter(worker._sst_fitness), None)
    label = "Aptitud médica"
    if not fitness:
        items.append(blocked_item("fitness", label, "Falta registrar el concepto de aptitud médica."))
    elif fitness.concept != MedicalFitness.Concept.FIT:
        items.append(blocked_item("fitness", label, "El concepto de aptitud médica es No apto."))
    else:
        items.append(expiry_item(kind="fitness", label=label, issued_on=fitness.issued_on,
                                 expires_on=fitness.expires_on, today=today))

    items.sort(key=lambda item: (-SEVERITY[item["status"]], item["days_remaining"]
                                 if item["days_remaining"] is not None else float("-inf"), item["kind"]))
    principal = items[0]
    assignable = principal["status"] not in BLOCKED_STATES
    reason = principal["reason"]
    return {
        "status": principal["status"], "assignable": assignable,
        "reason": reason if assignable else f"Bloqueado: {reason}",
        "days_remaining": principal["days_remaining"],
        "expires_on": principal["expires_on"], "items": items,
    }


def status_for_workers(workers, *, today=None):
    today = today or timezone.localdate()
    return {worker.pk: evaluate(worker, today) for worker in prefetch_status(workers)}


def validate_workers_for_cut(workers):
    workers = list(workers)
    statuses = status_for_workers(workers)
    blocked = [
        {"worker": worker.pk, "status": statuses[worker.pk]["status"], "reason": statuses[worker.pk]["reason"]}
        for worker in workers if not statuses[worker.pk]["assignable"]
    ]
    if blocked:
        raise ValidationError({"labor": ["No se puede enviar el corte con personal no habilitado."],
                               "blocked_workers": blocked}, code="sst_worker_blocked")
