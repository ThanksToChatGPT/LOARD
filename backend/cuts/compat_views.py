from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from projects.access import accessible_projects

from .models import Cut, CutSupport
from .permissions import READ_ROLES
from .serializers import CutInputSerializer, RevisionSerializer
from .services import transition_cut
from .views import CutViewSet

STATES = {
    "en_revision": Cut.Status.REVIEW, "en revisión": Cut.Status.REVIEW, "en revisión (enviado)": Cut.Status.REVIEW,
    "visado": Cut.Status.APPROVED, "observado": Cut.Status.OBSERVED, "devuelto": Cut.Status.OBSERVED,
    "devuelto con observaciones": Cut.Status.OBSERVED,
}


def rename(data, aliases):
    result = dict(data.items())
    for old, new in aliases.items():
        if old in result and new not in result:
            result[new] = result.pop(old)
    return result


def cut_request(request, project=None):
    data = rename(request.data, {"proyecto": "project", "frente": "front", "fecha_inicio": "period_start",
                "fecha_fin": "period_end", "periodo_inicio": "period_start", "periodo_fin": "period_end",
                "observaciones": "notes", "actividades": "activities", "personal": "labor", "insumos": "supplies",
                "version_esperada": "version", "motivo": "reason", "observacion": "reason",
                "id_solicitud": "request_id"})
    if project is not None:
        if "project" in data and str(data["project"]) != str(project):
            raise ValidationError({"proyecto": "La ruta y el proyecto del cuerpo deben coincidir."})
        data["project"] = project
    if "request_id" not in data and request.headers.get("Idempotency-Key"):
        data["request_id"] = request.headers["Idempotency-Key"]
    for field, aliases in (
        ("activities", {"actividad": "activity", "cantidad": "quantity"}),
        ("labor", {"trabajador": "worker", "horas": "hours"}),
        ("supplies", {"insumo": "supply", "cantidad": "quantity"}),
    ):
        if isinstance(data.get(field), list):
            data[field] = [rename(row, aliases) if isinstance(row, dict) else row for row in data[field]]
    return data


class SpanishCutViewSet(CutViewSet):
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        rows = super().get_queryset()
        if "project_id" in self.kwargs:
            rows = rows.filter(project_id=self.kwargs["project_id"])
        state = self.request.query_params.get("estado")
        if state:
            state = STATES.get(state.strip().lower(), state)
            if state not in Cut.Status.values:
                raise ValidationError({"estado": "Estado de corte inválido."})
            rows = rows.filter(status=state)
        return rows

    def create(self, request, project_id=None):
        data = CutInputSerializer(data=cut_request(request, project_id))
        data.is_valid(raise_exception=True)
        return Response(self.get_serializer(self.persist(data.validated_data)).data, status=201)

    def update(self, request, pk=None):
        cut = self.get_object()
        incoming = cut_request(request, cut.project_id)
        incoming.setdefault("request_id", str(cut.request_id))
        data = CutInputSerializer(data=incoming, context={"editing": True})
        data.is_valid(raise_exception=True)
        return Response(self.get_serializer(self.persist(data.validated_data, cut=cut)).data, status=201)

    def supports(self, request, pk=None):
        if request.method == "POST" and "file" not in request.FILES and "archivo" in request.FILES:
            request.FILES["file"] = request.FILES["archivo"]
        return super().supports(request, pk)

    def decision(self, request, pk=None):
        if request.user.role != "director":
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("El visado corresponde al Director de Proyectos.")
        cut = self.get_object()
        data = rename(request.data, {"version_esperada": "version", "observacion": "reason"})
        version_field = serializers.IntegerField(min_value=1)
        try:
            version = version_field.run_validation(data.get("version"))
        except serializers.ValidationError as error:
            raise ValidationError({"version_esperada": error.detail}) from error
        decision = str(data.get("decision", "")).strip().lower()
        if decision in ("visar", "visado", "approved", "aprobar"):
            status = Cut.Status.APPROVED
        elif decision in ("devolver", "devuelto", "observed", "observar"):
            status = Cut.Status.OBSERVED
        else:
            raise ValidationError({"decision": "Usa visar o devolver."})
        reason = data.get("reason") or ("Visado técnico del corte." if status == Cut.Status.APPROVED else "")
        if not isinstance(reason, str) or len(reason) > 2000:
            raise ValidationError({"observacion": "La observación debe ser texto de máximo 2000 caracteres."})
        updated = transition_cut(cut=cut, user=request.user, status=status, reason=reason, expected_version=version)
        return Response(RevisionSerializer(updated.revisions.get(version=updated.version)).data, status=201)


class DownloadSupport(APIView):
    def get(self, request, support_id):
        if not request.user.is_superuser and request.user.role not in READ_ROLES:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Tu rol no tiene acceso a los soportes de cortes.")
        item = get_object_or_404(CutSupport.objects.filter(cut__project__in=accessible_projects(request.user),
                                 withdrawn_at__isnull=True), pk=support_id)
        response = FileResponse(item.file.open("rb"), filename=item.original_name, as_attachment=True,
                                content_type=item.mime_type)
        response["Cache-Control"] = "private, no-store"
        return response
