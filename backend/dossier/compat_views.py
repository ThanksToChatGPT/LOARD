"""Spanish Hito 2 API over the existing dossier services and permissions."""
import unicodedata

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.urls import reverse
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from audit.models import AuditEvent
from projects.access import accessible_projects

from .models import DossierItem, Folder, NDTTest, SIGDocument
from .serializers import NDTSerializer
from .services import DossierConflict, progress
from .views import (
    EDITOR, MONITOR, QUALITY, READ, DocumentsView, ExportView, ItemReviewView,
    ItemSupportView, ItemView, ItemsView, JointsView, JointTestsView, MilestoneView,
    ProgressView, ProjectAPIView,
)


STATUS_ES = {
    "pending": "pendiente",
    "uploaded": "archivo_cargado",
    "validated": "validado",
    "observed": "observado",
    "conforming": "conforme",
    "rejected": "rechazado",
}
ALIASES = {
    "proyecto": "project", "proyecto_id": "project", "codigo": "code",
    "nombre": "name", "carpeta": "folder", "nota": "note", "estado": "status",
    "archivo": "file", "descripcion": "description", "documento_sig_id": "sig_document",
    "observacion": "reason", "motivo": "reason", "decision": "status",
    "junta": "joint", "junta_id": "joint", "requisito": "item", "requisito_id": "item",
    "numero_informe": "report_number", "metodo": "test_type", "fecha": "date",
    "laboratorio": "laboratory", "resultado": "result", "referencia": "reference",
    "fecha_aceptacion": "accepted_on", "buscar": "q",
}
FIELDS = {
    "project": "proyecto_id", "code": "codigo", "name": "nombre",
    "folder": "carpeta", "note": "nota", "current": "vigente", "author": "autor_id",
    "created_at": "fecha", "status": "estado", "description": "descripcion",
    "observation": "observacion", "sig_document": "documento_sig_id", "active": "activo",
    "current_support": "soporte_actual", "item": "requisito_id", "joint": "junta_id",
    "test_type": "metodo", "report_number": "numero_informe", "date": "fecha_ensayo",
    "laboratory": "laboratorio", "result": "resultado", "validated": "validados",
    "percent": "porcentaje", "missing": "faltantes", "folders": "carpetas",
    "accepted_on": "fecha_aceptacion", "acceptance_reference": "referencia",
    "due_on": "fecha_limite", "days_remaining": "dias_restantes",
    "deadline_alert": "alerta_plazo", "can_export_final": "puede_exportar_final",
    "results": "resultados", "message": "mensaje",
}


def clean(value):
    normalized = unicodedata.normalize("NFKD", str(value).strip().lower())
    return "".join(c for c in normalized if not unicodedata.combining(c)).replace(" ", "_")


def normalized_value(field, value):
    if field == "status":
        return {
            "pendiente": "pending", "archivo_cargado": "uploaded", "validado": "validated",
            "validar": "validated", "observado": "observed", "observar": "observed",
        }.get(clean(value), value)
    if field == "result":
        return {
            "conforme": "conforming", "aprobado": "conforming",
            "rechazado": "rejected", "no_conforme": "rejected",
        }.get(clean(value), value)
    return value


def translated(obj):
    if isinstance(obj, (list, tuple)):
        return [translated(row) for row in obj]
    if isinstance(obj, dict):
        return {
            FIELDS.get(key, key): STATUS_ES.get(value, value) if key in {"status", "result"} else translated(value)
            for key, value in obj.items()
        }
    return obj


def positive_id(value, field):
    value = str(value)
    if not value.isascii() or not value.isdecimal() or len(value) > 18 or int(value) < 1:
        raise ValidationError({field: "Indica un identificador numérico de proyecto o elemento válido."})
    return int(value)


class SpanishMixin:
    def input_data(self):
        return self.remap(self.request.data)

    def query_data(self):
        return self.remap(self.request.query_params)

    @staticmethod
    def remap(payload):
        if not hasattr(payload, "items"):
            raise ValidationError("Envía un objeto con los campos de la solicitud.")
        data = {}
        for key, value in payload.items():
            field = ALIASES.get(key, key)
            data[field] = normalized_value(field, value)
        return data

    def finalize_response(self, request, response, *args, **kwargs):
        if isinstance(response, Response) and not response.exception:
            response.data = translated(response.data)
        return super().finalize_response(request, response, *args, **kwargs)


class GlobalDocuments(SpanishMixin, DocumentsView):
    def get(self, request):
        if not request.user.is_superuser and request.user.role not in READ:
            raise PermissionDenied("Tu rol no puede consultar documentos SIG.")
        project = self.query_data().get("project")
        if project is not None:
            return super().get(request, positive_id(project, "proyecto_id"))
        rows = SIGDocument.objects.filter(project__in=accessible_projects(request.user), current=True)
        return self.list_documents(rows)

    def post(self, request):
        if not request.user.is_superuser and request.user.role not in QUALITY:
            raise PermissionDenied("Tu rol no puede publicar documentos SIG.")
        project = self.input_data().get("project", self.query_data().get("project"))
        if project is None:
            available = list(accessible_projects(request.user).values_list("pk", flat=True)[:2])
            if len(available) != 1:
                raise ValidationError({"proyecto_id": "Selecciona el proyecto al publicar."})
            project = available[0]
        return super().post(request, positive_id(project, "proyecto_id"))


class SpanishItems(SpanishMixin, ItemsView):
    pass


class SpanishItem(SpanishMixin, ItemView):
    pass


class SpanishJoints(SpanishMixin, JointsView):
    pass


class SpanishProgress(SpanishMixin, ProgressView):
    pass


class ItemScopeMixin:
    def project_for_item(self, item_id, roles=READ, *, include_retired=False):
        if not self.request.user.is_superuser and self.request.user.role not in roles:
            raise PermissionDenied("Tu rol no tiene permiso para esta operación.")
        entries = DossierItem.objects.filter(project__in=accessible_projects(self.request.user))
        if not include_retired:
            entries = entries.filter(active=True)
        return get_object_or_404(entries, pk=item_id).project_id


class SpanishItemSupport(SpanishMixin, ItemScopeMixin, ItemSupportView):
    def post(self, request, item_id):
        return super().post(request, self.project_for_item(item_id, EDITOR), item_id)


class SpanishItemReview(SpanishMixin, ItemScopeMixin, ItemReviewView):
    def post(self, request, item_id):
        return super().post(request, self.project_for_item(item_id, QUALITY), item_id)


class ItemHistory(SpanishMixin, ItemScopeMixin, ProjectAPIView):
    def get(self, request, item_id):
        project_id = self.project_for_item(item_id, MONITOR, include_retired=True)
        rows = AuditEvent.objects.filter(project_id=project_id, entity_type="dossier.dossieritem",
                                         entity_id=item_id).select_related("actor").order_by("-created_at", "-id")
        return Response([
            {
                "id": event.pk, "autor_id": event.actor_id,
                "rol": event.details.get("role", event.actor.role),
                "accion": event.action, "fecha": event.created_at,
                "estado_anterior": STATUS_ES.get(event.details.get("previous_status")),
                "estado_nuevo": STATUS_ES.get(event.details.get("status")),
                "motivo": event.details.get("reason", ""),
            }
            for event in rows
        ])


class SpanishNDTSerializer(NDTSerializer):
    item = serializers.IntegerField(source="item_id", min_value=1, required=False)
    report_number = serializers.CharField(max_length=80)


class SpanishTests(SpanishMixin, JointTestsView):
    ndt_serializer = SpanishNDTSerializer

    def get(self, request, project_id):
        project = self.project(project_id)
        tests = NDTTest.objects.filter(project=project)
        params = self.query_data()
        if params.get("joint"):
            tests = tests.filter(joint_id=positive_id(params["joint"], "junta_id"))
        if params.get("result"):
            if params["result"] not in NDTTest.Result.values:
                raise ValidationError({"resultado": "El resultado no es válido."})
            tests = tests.filter(result=params["result"])
        if params.get("q"):
            q = params["q"].strip()
            tests = tests.filter(Q(report_number__icontains=q) | Q(joint__code__icontains=q) | Q(laboratory__icontains=q))
        return Response(NDTSerializer(tests, many=True).data)

    def post(self, request, project_id):
        joint_id = positive_id(self.input_data().get("joint"), "junta_id")
        return super().post(request, project_id, joint_id)

    def find_item(self, project, joint, fields):
        data = fields.validated_data
        if "item_id" in data:
            item = super().find_item(project, joint, fields)
            if item.ndt_tests.exists():
                raise DossierConflict("Cada informe NDT nuevo requiere su propio requisito.")
            return item
        item = DossierItem.objects.create(
            project=project, folder=Folder.MATERIALS,
            name=f"Ensayo {data['test_type']} · {joint.code} · {data['report_number']}"[:180],
        )
        self.audit(project, "item_create", item, folder=item.folder, status=item.status)
        return item


class SpanishMilestone(SpanishMixin, MilestoneView):
    def post(self, request, project_id):
        if not str(self.input_data().get("reference", "")).strip():
            raise ValidationError({"referencia": "Indica la referencia del acta."})
        result = super().put(request, project_id)
        result.status_code = 201
        return result


class SpanishExport(SpanishMixin, ExportView):
    def post(self, request, project_id):
        project = self.project(project_id, MONITOR)
        source = request.data
        mode = clean(source.get("modo", source.get("tipo", source.get("mode", "final"))))
        mode = {"borrador": "draft", "parcial": "draft", "cierre": "final"}.get(mode, mode)
        if mode not in {"draft", "final"}:
            raise ValidationError({"modo": "Selecciona borrador o final."})
        if mode == "final" and not progress(project)["can_export_final"]:
            raise DossierConflict("La emisión final requiere al menos un ítem y el 100 % de ítems validados.")
        link = reverse("dossier-compat:export", kwargs={"project_id": project_id})
        return Response({"url_descarga": f"{link}?mode={mode}", "modo": "borrador" if mode == "draft" else "final"})
