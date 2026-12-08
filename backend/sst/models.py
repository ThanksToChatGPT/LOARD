import uuid
from pathlib import Path

from django.conf import settings
from django.db import models


class CourseType(models.TextChoices):
    WORK_AT_HEIGHT = "work_at_height", "Trabajo en alturas"
    HEIGHT_COORDINATOR = "height_coordinator", "Coordinador de alturas"
    CONFINED_SPACES = "confined_spaces", "Espacios confinados"
    FIRST_AID = "first_aid", "Primeros auxilios"
    CHEMICAL_HANDLING = "chemical_handling", "Manejo de sustancias químicas"
    INDUCTION = "induction", "Inducción"


def certificate_key(instance, filename):
    return f"sst/certificates/{uuid.uuid4().hex}{Path(filename).suffix.lower()}"


class CourseRequirement(models.Model):
    worker = models.ForeignKey("projects.Worker", on_delete=models.PROTECT, related_name="sst_requirements")
    kind = models.CharField(max_length=32, choices=CourseType.choices)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["worker", "kind"], name="sst_unique_worker_course_requirement"),
            models.CheckConstraint(condition=models.Q(kind__in=CourseType.values), name="sst_valid_required_course"),
        ]


class CourseRecord(models.Model):
    worker = models.ForeignKey("projects.Worker", on_delete=models.PROTECT, related_name="sst_courses")
    kind = models.CharField(max_length=32, choices=CourseType.choices)
    issuer = models.CharField(max_length=160)
    issued_on = models.DateField()
    expires_on = models.DateField()
    certificate = models.FileField(upload_to=certificate_key, blank=True, max_length=160)
    replaces = models.OneToOneField("self", null=True, blank=True, on_delete=models.PROTECT, related_name="replacement")
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at", "-pk"]
        indexes = [models.Index(fields=["worker", "kind", "-recorded_at"], name="sst_worker_course_latest_idx")]
        constraints = [
            models.CheckConstraint(condition=models.Q(expires_on__gte=models.F("issued_on")), name="sst_course_dates_in_order"),
            models.CheckConstraint(condition=models.Q(kind__in=CourseType.values), name="sst_valid_recorded_course"),
        ]


class MedicalFitness(models.Model):
    class Concept(models.TextChoices):
        FIT = "Apto", "Apto"
        NOT_FIT = "No apto", "No apto"

    worker = models.ForeignKey("projects.Worker", on_delete=models.PROTECT, related_name="sst_fitness")
    concept = models.CharField(max_length=10, choices=Concept.choices)
    issued_on = models.DateField()
    expires_on = models.DateField()
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at", "-pk"]
        indexes = [models.Index(fields=["worker", "-recorded_at"], name="sst_worker_fitness_latest_idx")]
        constraints = [
            models.CheckConstraint(condition=models.Q(expires_on__gte=models.F("issued_on")), name="sst_fitness_dates_in_order"),
            models.CheckConstraint(condition=models.Q(concept__in=["Apto", "No apto"]), name="sst_valid_fitness_concept"),
        ]
