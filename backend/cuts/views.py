from hashlib import sha256
from django.db import OperationalError, transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from audit.services import record_event
from django.db.models import Prefetch
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import GenericViewSet

from projects.access import accessible_projects
from .models import Cut, CutRevision, CutSupport
from .attachments import validate_attachment
from .permissions import CutPermission
from .serializers import CutInputSerializer, CutSerializer, RevisionSerializer, CutTransitionInput
from .services import save_cut, transition_cut, VersionConflict


class CutViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, GenericViewSet):
    serializer_class = CutSerializer
    permission_classes = [IsAuthenticated, CutPermission]
    http_method_names = ["get", "post", "put", "delete", "head", "options"]

    def get_queryset(self):
        queryset = Cut.objects.filter(project__in=accessible_projects(self.request.user)).select_related(
            "project", "front", "author",
        ).prefetch_related(Prefetch("revisions", queryset=CutRevision.objects.order_by("-version")[:1],
                                    to_attr="current_revisions"))
        project_id = self.request.query_params.get("project")
        if project_id:
            queryset = queryset.filter(project_id=project_id) if project_id.isdecimal() else queryset.none()
        cut_status = self.request.query_params.get("status")
        if cut_status:
            if cut_status not in Cut.Status.values:
                raise ValidationError({"status": "Estado de corte inválido."})
            queryset = queryset.filter(status=cut_status)
        return queryset

    def create(self, request):
        serializer = CutInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cut = self.persist(serializer.validated_data)
        return Response(self.get_serializer(cut).data, status=status.HTTP_201_CREATED)

    def update(self, request, pk=None):
        cut = self.get_object()
        serializer = CutInputSerializer(data=request.data, context={"editing": True})
        serializer.is_valid(raise_exception=True)
        cut = self.persist(serializer.validated_data, cut=cut)
        return Response(self.get_serializer(cut).data)

    def persist(self, data, cut=None):
        try:
            return save_cut(user=self.request.user, data=data, cut=cut)
        except OperationalError as error:
            if "database is locked" in str(error).lower():
                raise VersionConflict("Hay otro guardado en curso. Tu borrador se conserva. Intenta de nuevo.") from error
            raise

    @action(detail=True)
    def history(self, request, pk=None):
        return Response(RevisionSerializer(self.get_object().revisions.all(), many=True).data)

    def _transition(self, request, target):
        payload = CutTransitionInput(data=request.data)
        payload.is_valid(raise_exception=True)
        reason = payload.validated_data.get("reason") or ""
        if target == Cut.Status.APPROVED and not reason:
            reason = "Visado técnico del corte."
        updated = transition_cut(cut=self.get_object(), user=request.user, status=target,
                                 reason=reason, expected_version=payload.validated_data["version"])
        return Response(self.get_serializer(updated).data)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self._transition(request, Cut.Status.APPROVED)

    @action(detail=True, methods=["post"], url_path="return")
    def return_cut(self, request, pk=None):
        return self._transition(request, Cut.Status.OBSERVED)

    @staticmethod
    def _support_data(item):
        return {"id": item.pk, "file_name": item.original_name, "content_type": item.mime_type,
                "size": item.size, "uploader": item.uploader_id, "created_at": item.created_at,
                "version": item.revision.version}

    @action(detail=True, methods=["get", "post"], parser_classes=[MultiPartParser, FormParser])
    def supports(self, request, pk=None):
        cut = self.get_object()
        if request.method == "GET":
            rows = cut.supports.filter(withdrawn_at__isnull=True).select_related("revision").order_by("pk")
            return Response([self._support_data(item) for item in rows])
        upload = request.FILES.get("file")
        if upload is None:
            raise ValidationError({"file": "Selecciona un archivo."})
        mime = validate_attachment(upload)
        key = request.headers.get("Idempotency-Key", "").strip()
        if len(key) > 100:
            raise ValidationError({"Idempotency-Key": "No debe exceder 100 caracteres."})
        fingerprint = ""
        if key:
            digest = sha256(upload.name.encode("utf-8") + b"\0")
            for chunk in upload.chunks():
                digest.update(chunk)
            upload.seek(0)
            fingerprint = digest.hexdigest()
        with transaction.atomic():
            cut = Cut.objects.select_for_update().get(pk=cut.pk)
            if key:
                existing = cut.supports.filter(request_key=key).select_related("revision").first()
                if existing:
                    if existing.fingerprint != fingerprint:
                        raise VersionConflict("Esta solicitud ya se usó con otro archivo.")
                    if existing.withdrawn_at is not None:
                        raise VersionConflict("El soporte original ya fue retirado.")
                    return Response(self._support_data(existing), status=201)
            if cut.status == Cut.Status.APPROVED:
                raise VersionConflict("No se modifican los soportes de un corte visado.")
            revision = cut.revisions.get(version=cut.version)
            item = CutSupport.objects.create(cut=cut, revision=revision, uploader=request.user, file=upload,
                                             original_name=upload.name, mime_type=mime, size=upload.size,
                                             request_key=key, fingerprint=fingerprint)
            record_event(project=cut.project, actor=request.user, action="cut.support_added", entity=cut,
                         details={"support": item.pk, "version": revision.version})
        return Response(self._support_data(item), status=201)

    @action(detail=True, methods=["get", "delete"], url_path=r"supports/(?P<support_id>[0-9]{1,18})")
    def support_detail(self, request, pk=None, support_id=None):
        cut = self.get_object()
        if request.method == "DELETE":
            with transaction.atomic():
                cut = Cut.objects.select_for_update().get(pk=cut.pk)
                if cut.status == Cut.Status.APPROVED:
                    raise VersionConflict("No se modifican los soportes de un corte visado.")
                item = get_object_or_404(cut.supports, pk=support_id, withdrawn_at__isnull=True)
                item.withdrawn_at = timezone.now()
                item.save(update_fields=["withdrawn_at"])
                record_event(project=cut.project, actor=request.user, action="cut.support_withdrawn", entity=cut,
                             details={"support": item.pk, "version": item.revision.version})
            return Response(status=204)
        item = get_object_or_404(cut.supports, pk=support_id, withdrawn_at__isnull=True)
        response = FileResponse(item.file.open("rb"), filename=item.original_name, as_attachment=True,
                                content_type=item.mime_type)
        response["Cache-Control"] = "private, no-store"
        return response
