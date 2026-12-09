from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status as http
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from projects.access import accessible_projects
from projects.models import Project, Worker
from .models import CourseRecord, CourseRequirement, MedicalFitness
from .serializers import CourseInput, CourseOutput, FitnessInput, FitnessOutput, RequirementsInput
from .services import SEVERITY, Status, evaluate, prefetch_status


def require_manager(user):
    if not (user.is_superuser or user.role == User.Role.SST):
        raise PermissionDenied("Solo SST puede registrar o consultar el detalle de habilitación.")


def get_workers(user):
    return Worker.objects.filter(project__in=accessible_projects(user))


def lock_project(worker):
    return Project.objects.select_for_update().get(pk=worker.project_id)


def audit(*, project, actor, action, entity, details):
    from audit.services import record_event
    return record_event(project=project, actor=actor, action=action, entity=entity, details=details)


def summary(worker, result):
    return {"id": worker.pk, "project": worker.project_id, "name": worker.name,
            "identification": worker.identification, **result}


class WorkerList(APIView):
    def get(self, request, project_id=None):
        if not (request.user.is_superuser or request.user.role in {User.Role.SST, User.Role.RESIDENT}):
            raise PermissionDenied("El semáforo de trabajadores corresponde a SST y residentes.")
        project = str(project_id) if project_id is not None else request.query_params.get("project")
        if project_id is not None:
            get_object_or_404(accessible_projects(request.user), pk=project_id)
        requested_status = request.query_params.get("status", request.query_params.get("estado"))
        if project and not project.isdecimal():
            raise ValidationError({"project": "Indica un identificador numérico de proyecto."})
        if requested_status and requested_status not in Status.values:
            raise ValidationError({"status": "El estado SST no es válido."})
        workers = get_workers(request.user)
        if project:
            workers = workers.filter(project_id=project)
        today = timezone.localdate()
        records = []
        for worker in prefetch_status(workers):
            result = evaluate(worker, today)
            if not requested_status or result["status"] == requested_status:
                records.append(summary(worker, result))
        records.sort(key=lambda row: (-SEVERITY[row["status"]], row["name"].casefold(), row["id"]))
        return Response(self.present(records))

    def present(self, records):
        return records


class WorkerDetail(APIView):
    def get(self, request, worker_id):
        require_manager(request.user)
        worker = get_object_or_404(get_workers(request.user), pk=worker_id)
        worker, = prefetch_status([worker])
        return Response(self.present(worker))

    def present(self, worker):
        return {
            **summary(worker, evaluate(worker, timezone.localdate())),
            "required_courses": [r.kind for r in worker._sst_requirements],
            "courses": CourseOutput(worker._sst_courses, many=True).data,
            "fitness": FitnessOutput(worker._sst_fitness, many=True).data,
        }


class WorkerRequirements(APIView):
    @transaction.atomic
    def put(self, request, worker_id):
        require_manager(request.user)
        worker = get_object_or_404(get_workers(request.user), pk=worker_id)
        project = lock_project(worker)
        serializer = RequirementsInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        requested = set(serializer.validated_data["kinds"])
        previous = set(worker.sst_requirements.values_list("kind", flat=True))
        worker.sst_requirements.filter(kind__in=previous - requested).delete()
        CourseRequirement.objects.bulk_create(CourseRequirement(worker=worker, kind=kind) for kind in requested - previous)
        if previous != requested:
            audit(project=project, actor=request.user, action="sst.requirements_updated", entity=worker,
                  details={"previous": sorted(previous), "current": sorted(requested)})
        return Response({"worker": worker.pk, "required_courses": sorted(requested)})


class WorkerCourses(APIView):
    input_class = CourseInput
    output_class = CourseOutput
    replaces_error_key = "replaces"

    @transaction.atomic
    def post(self, request, worker_id):
        require_manager(request.user)
        worker = get_object_or_404(get_workers(request.user), pk=worker_id)
        project = lock_project(worker)
        serializer = self.input_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        values = dict(serializer.validated_data)
        replaces_id = values.pop("replaces", None)
        latest = worker.sst_courses.filter(kind=values["kind"]).first()
        if replaces_id is not None and (latest is None or latest.pk != replaces_id):
            raise ValidationError({self.replaces_error_key: "Solo puedes reemplazar el último curso del mismo tipo de este trabajador."})
        course = CourseRecord.objects.create(worker=worker, recorded_by=request.user, replaces=latest, **values)
        audit(project=project, actor=request.user, action="sst.course_recorded", entity=course,
              details={"worker": worker.pk, "kind": course.kind, "replaces": course.replaces_id})
        return Response(self.output_class(course).data, status=http.HTTP_201_CREATED)


class WorkerFitness(APIView):
    input_class = FitnessInput
    output_class = FitnessOutput

    @transaction.atomic
    def post(self, request, worker_id):
        require_manager(request.user)
        worker = get_object_or_404(get_workers(request.user), pk=worker_id)
        project = lock_project(worker)
        serializer = self.input_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = MedicalFitness.objects.create(worker=worker, recorded_by=request.user, **serializer.validated_data)
        audit(project=project, actor=request.user, action="sst.fitness_recorded", entity=record,
              details={"worker": worker.pk, "concept": record.concept})
        return Response(self.output_class(record).data, status=http.HTTP_201_CREATED)


class CourseCertificate(APIView):
    def get(self, request, worker_id, course_id):
        require_manager(request.user)
        record = get_object_or_404(CourseRecord, pk=course_id, worker_id=worker_id, worker__in=get_workers(request.user))
        if not record.certificate:
            raise NotFound("El curso no tiene un certificado adjunto.")
        try:
            certificate = record.certificate.open("rb")
        except FileNotFoundError as error:
            raise NotFound("El certificado no está disponible.") from error
        suffix = record.certificate.name.rsplit(".", maxsplit=1)[-1]
        return FileResponse(certificate, as_attachment=True, filename=f"certificado-{record.pk}.{suffix}",
                            content_type="application/octet-stream", headers={"Cache-Control": "private, no-store"})
