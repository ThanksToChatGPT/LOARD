"""Compatibilidad con las rutas de Personal SST del documento Hito 2."""

from django.urls import re_path
from rest_framework import serializers

from .models import CourseType, MedicalFitness
from .serializers import CourseInput, CourseOutput, FitnessInput, FitnessOutput
from .views import CourseCertificate, WorkerCourses, WorkerDetail, WorkerFitness, WorkerList

app_name = "sst_compat"

COURSE_LABELS = {label.casefold(): key for key, label in CourseType.choices}
FITNESS_LABELS = {
    "habilitado": MedicalFitness.Concept.FIT, "no habilitado": MedicalFitness.Concept.NOT_FIT,
    "apto": MedicalFitness.Concept.FIT, "no apto": MedicalFitness.Concept.NOT_FIT,
}


def fitness_concept(concept):
    return "Habilitado" if concept == MedicalFitness.Concept.FIT else "No Habilitado"


class SpanishInput:
    aliases = {}
    value_map = {}

    def to_internal_value(self, data):
        if hasattr(data, "keys"):
            renamed = {}
            for key in data.keys():
                target = self.aliases.get(key, key)
                if target in renamed:
                    raise serializers.ValidationError({key: "No envíes el mismo campo con dos nombres."})
                value = data[key]
                if isinstance(value, str) and target in self.value_map:
                    value = self.value_map[target].get(value.strip().casefold(), value)
                renamed[target] = value
            data = renamed
        return super().to_internal_value(data)


class CourseSpanishInput(SpanishInput, CourseInput):
    aliases = {
        "tipo": "kind", "entidad": "issuer", "expedicion": "issued_on", "vencimiento": "expires_on",
        "certificado": "certificate", "reemplaza_a": "replaces",
    }
    value_map = {"kind": COURSE_LABELS}


class FitnessSpanishInput(SpanishInput, FitnessInput):
    aliases = {"concepto": "concept", "expedicion": "issued_on", "vencimiento": "expires_on"}
    value_map = {"concept": FITNESS_LABELS}


class CourseSpanishOutput(CourseOutput):
    def to_representation(self, instance):
        data = super().to_representation(instance)
        return {
            "id": data["id"], "tipo": data["kind_label"], "tipo_codigo": data["kind"], "entidad": data["issuer"],
            "expedicion": data["issued_on"], "vencimiento": data["expires_on"], "reemplaza_a": data["replaces"],
            "certificado": (f"/api/trabajadores/{instance.worker_id}/cursos/{instance.pk}/certificado/"
                            if data["has_certificate"] else None),
            "registrado_por": data["recorded_by"], "registrado_en": data["recorded_at"],
        }


class FitnessSpanishOutput(FitnessOutput):
    def to_representation(self, instance):
        data = super().to_representation(instance)
        return {
            "id": data["id"], "concepto": fitness_concept(data["concept"]),
            "expedicion": data["issued_on"], "vencimiento": data["expires_on"],
            "registrado_por": data["recorded_by"], "registrado_en": data["recorded_at"],
        }


def spanish_summary(data):
    return {
        "id": data["id"], "proyecto": data["project"], "nombre": data["name"], "cedula": data["identification"],
        "estado": data["status"], "estado_sst": data["status"], "asignable": data["assignable"],
        "motivo": data["reason"], "motivo_bloqueo": data["reason"] if not data["assignable"] else None,
        "dias_restantes": data["days_remaining"], "vencimiento": data["expires_on"],
    }


class WorkersSpanish(WorkerList):
    def present(self, records):
        return [spanish_summary(data) for data in records]


class WorkerSpanish(WorkerDetail):
    def present(self, worker):
        data = super().present(worker)
        courses = CourseSpanishOutput(worker._sst_courses, many=True).data
        fitness = FitnessSpanishOutput(worker._sst_fitness, many=True).data
        history = [
            *({"tipo": "curso", **{key: row[key] for key in ("id", "registrado_por", "registrado_en")}}
              for row in courses),
            *({"tipo": "aptitud", **{key: row[key] for key in ("id", "registrado_por", "registrado_en")}}
              for row in fitness),
        ]
        history.sort(key=lambda row: (row["registrado_en"], row["id"]), reverse=True)
        return {
            **spanish_summary(data),
            "cursos_requeridos": [CourseType(kind).label for kind in data["required_courses"]],
            "cursos": courses, "aptitud": fitness[0] if fitness else None,
            "aptitudes": fitness, "historial": history,
        }


class CoursesSpanish(WorkerCourses):
    input_class = CourseSpanishInput
    output_class = CourseSpanishOutput
    replaces_error_key = "reemplaza_a"


class FitnessSpanish(WorkerFitness):
    input_class = FitnessSpanishInput
    output_class = FitnessSpanishOutput


urlpatterns = [
    re_path(r"^proyectos/(?P<project_id>[0-9]+)/trabajadores/?$", WorkersSpanish.as_view(), name="project-workers"),
    re_path(r"^trabajadores/(?P<worker_id>[0-9]+)/?$", WorkerSpanish.as_view(), name="worker-detail"),
    re_path(r"^trabajadores/(?P<worker_id>[0-9]+)/cursos/?$", CoursesSpanish.as_view(), name="worker-courses"),
    re_path(r"^trabajadores/(?P<worker_id>[0-9]+)/aptitudes/?$", FitnessSpanish.as_view(), name="worker-fitness"),
    re_path(
        r"^trabajadores/(?P<worker_id>[0-9]+)/cursos/(?P<course_id>[0-9]+)/certificado/?$",
        CourseCertificate.as_view(), name="worker-certificate",
    ),
]
