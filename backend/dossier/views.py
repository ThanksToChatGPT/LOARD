from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from audit.services import record_event
from projects.access import accessible_projects
from projects.models import Project

from .models import CheckSupport, DossierItem, DossierMilestone, Folder, NDTTest, SIGDocument, WeldJoint
from .serializers import (
    CheckSupportSerializer, ItemSerializer, JointSerializer, MilestoneSerializer, NDTSerializer,
    PDFSerializer, ReviewSerializer, SIGDocumentSerializer,
)
from .services import DossierConflict, export_zip, latest_ndt_attempts, progress

QUALITY = {User.Role.QUALITY}
EDITOR = QUALITY | {User.Role.RESIDENT}
READ = EDITOR | {User.Role.MANAGEMENT}
MONITOR = QUALITY | {User.Role.MANAGEMENT}


class ProjectAPIView(APIView):
    def project(self, project_id, roles=READ, *, lock=False):
        if not self.request.user.is_superuser and self.request.user.role not in roles:
            raise PermissionDenied("Tu rol no tiene permiso para esta operación.")
        query = Project.objects.filter(pk__in=accessible_projects(self.request.user).values("pk"))
        if lock:
            query = query.select_for_update()
        return get_object_or_404(query, pk=project_id)

    def audit(self, project, action, obj, **details):
        record_event(project=project, actor=self.request.user, action=f"dossier.{action}", entity=obj, details={"role": self.request.user.role, **details})

    def input_data(self):
        return self.request.data

    def query_data(self):
        return self.request.query_params

    def pdf(self):
        serializer = PDFSerializer(data=self.input_data())
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data["file"]

    def ensure_sig_project(self, project, fields):
        sig_document = fields.validated_data.get("sig_document")
        if sig_document and sig_document.project_id != project.pk:
            raise ValidationError({"sig_document": "El documento pertenece a otro proyecto."})

    def item(self, project, item_id):
        return get_object_or_404(DossierItem, project=project, pk=item_id, active=True)


class DocumentsView(ProjectAPIView):
    def get(self, request, project_id):
        project = self.project(project_id)
        documents = SIGDocument.objects.filter(project=project, current=True)
        return self.list_documents(documents)

    def list_documents(self, documents):
        params = self.query_data()
        q = params.get("q", "").strip()
        folder = params.get("folder")
        if q:
            documents = documents.filter(name__icontains=q) | documents.filter(code__icontains=q)
        for field in ("name", "code"):
            term = params.get(field, "").strip()
            if term:
                documents = documents.filter(**{f"{field}__icontains": term})
        if folder:
            allowed = {str(choice.value) for choice in Folder}
            if folder not in allowed:
                raise ValidationError({"folder": "Selecciona una carpeta entre 1 y 6."})
            documents = documents.filter(folder=int(folder))
        current = params.get("status")
        if current and current not in ("current", "vigente"):
            documents = documents.none()
        rows = SIGDocumentSerializer(documents, many=True).data
        return Response({"results": rows, "message": "" if rows else "No hay documentos vigentes para estos filtros."})

    @transaction.atomic
    def post(self, request, project_id):
        project = self.project(project_id, QUALITY, lock=True)
        fields = SIGDocumentSerializer(data=self.input_data())
        fields.is_valid(raise_exception=True)
        pdf = self.pdf()
        data = fields.validated_data
        code = data["code"].strip().upper()
        versions = SIGDocument.objects.filter(project=project, code=code)
        if versions.filter(version=data["version"]).exists():
            raise DossierConflict("Esta versión del documento SIG ya existe.")
        versions.filter(current=True).update(current=False)
        document = fields.save(project=project, code=code, file=pdf, author=request.user)
        self.audit(project, "sig_publish", document, document_id=document.pk)
        return Response(SIGDocumentSerializer(document).data, status=status.HTTP_201_CREATED)


class DocumentHistoryView(ProjectAPIView):
    def get(self, request, project_id, document_id):
        project = self.project(project_id, QUALITY)
        document = get_object_or_404(SIGDocument, project=project, pk=document_id)
        # El id desempata dos versiones publicadas en el mismo instante: la vigente siempre va primero.
        versions = SIGDocument.objects.filter(project=project, code=document.code).order_by("-created_at", "-pk")
        return Response(SIGDocumentSerializer(versions, many=True).data)


class ItemsView(ProjectAPIView):
    def get(self, request, project_id):
        project = self.project(project_id)
        items = DossierItem.objects.filter(project=project, active=True).prefetch_related("supports")
        folder = self.query_data().get("folder")
        state = self.query_data().get("status")
        if folder:
            if folder not in {str(choice.value) for choice in Folder}:
                raise ValidationError({"folder": "Selecciona una carpeta entre 1 y 6."})
            items = items.filter(folder=int(folder))
        if state:
            if state not in DossierItem.Status.values:
                raise ValidationError({"status": "El estado no es válido."})
            items = items.filter(status=state)
        return Response(ItemSerializer(items, many=True).data)

    @transaction.atomic
    def post(self, request, project_id):
        project = self.project(project_id, QUALITY, lock=True)
        fields = ItemSerializer(data=self.input_data())
        fields.is_valid(raise_exception=True)
        self.ensure_sig_project(project, fields)
        item = fields.save(project=project)
        self.audit(project, "item_create", item, folder=item.folder, status=item.status)
        return Response(fields.data, status=status.HTTP_201_CREATED)


class ItemView(ProjectAPIView):
    def get(self, request, project_id, item_id):
        return Response(ItemSerializer(self.item(self.project(project_id), item_id)).data)

    @transaction.atomic
    def patch(self, request, project_id, item_id):
        project = self.project(project_id, QUALITY, lock=True)
        item = self.item(project, item_id)
        serializer = ItemSerializer(item, data=self.input_data(), partial=True)
        serializer.is_valid(raise_exception=True)
        if serializer.validated_data.get("folder", item.folder) != Folder.MATERIALS and item.ndt_tests.exists():
            raise DossierConflict("Un ítem con ensayos NDT debe permanecer en la carpeta 4.")
        self.ensure_sig_project(project, serializer)
        serializer.save()
        self.audit(project, "item_edit", item, folder=item.folder)
        return Response(serializer.data)

    @transaction.atomic
    def delete(self, request, project_id, item_id):
        project = self.project(project_id, QUALITY, lock=True)
        item = self.item(project, item_id)
        item.active = False
        item.save(update_fields=["active"])
        self.audit(project, "item_retire", item, folder=item.folder)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ItemSupportView(ProjectAPIView):
    @transaction.atomic
    def post(self, request, project_id, item_id):
        project = self.project(project_id, EDITOR, lock=True)
        item = self.item(project, item_id)
        if item.status == DossierItem.Status.VALIDATED:
            raise DossierConflict("No se puede sustituir un soporte ya validado.")
        if any(test.result == NDTTest.Result.REJECTED for test in latest_ndt_attempts(item)):
            raise DossierConflict("Registra un nuevo ensayo conforme antes de corregir este ítem.")
        support = CheckSupport.objects.create(project=project, item=item, file=self.pdf(), author=request.user)
        previous = item.status
        item.status = DossierItem.Status.UPLOADED
        item.observation = ""
        item.save(update_fields=["status", "observation"])
        self.audit(project, "support_upload", item, support_id=support.pk, previous_status=previous, status=item.status)
        return Response(CheckSupportSerializer(support).data, status=status.HTTP_201_CREATED)


class ItemReviewView(ProjectAPIView):
    @transaction.atomic
    def post(self, request, project_id, item_id):
        project = self.project(project_id, QUALITY, lock=True)
        item = self.item(project, item_id)
        fields = ReviewSerializer(data=self.input_data())
        fields.is_valid(raise_exception=True)
        data = fields.validated_data
        if item.status != DossierItem.Status.UPLOADED:
            raise DossierConflict("El requisito debe tener un archivo cargado para revisarlo.")
        if data["status"] == DossierItem.Status.VALIDATED and any(
            test.result == NDTTest.Result.REJECTED for test in latest_ndt_attempts(item)
        ):
            raise DossierConflict("Un ensayo rechazado no puede dar por cumplido el requisito.")
        previous = item.status
        item.status = data["status"]
        item.observation = data.get("reason", "") if item.status == DossierItem.Status.OBSERVED else ""
        item.save(update_fields=["status", "observation"])
        self.audit(project, "item_review", item, previous_status=previous, status=item.status, reason=item.observation)
        return Response(ItemSerializer(item).data)


class JointsView(ProjectAPIView):
    def get(self, request, project_id):
        return Response(JointSerializer(WeldJoint.objects.filter(project=self.project(project_id)), many=True).data)

    @transaction.atomic
    def post(self, request, project_id):
        project = self.project(project_id, QUALITY, lock=True)
        fields = JointSerializer(data=self.input_data())
        fields.is_valid(raise_exception=True)
        code = fields.validated_data["code"].strip().upper()
        if WeldJoint.objects.filter(project=project, code=code).exists():
            raise DossierConflict("Ya existe una junta con ese código para el proyecto.")
        joint = fields.save(project=project, code=code)
        self.audit(project, "joint_create", joint, joint_id=joint.pk)
        return Response(fields.data, status=status.HTTP_201_CREATED)


class JointTestsView(ProjectAPIView):
    ndt_serializer = NDTSerializer

    def get(self, request, project_id, joint_id):
        project = self.project(project_id)
        joint = get_object_or_404(WeldJoint, project=project, pk=joint_id)
        return Response(NDTSerializer(joint.tests.all(), many=True).data)

    @transaction.atomic
    def post(self, request, project_id, joint_id):
        project = self.project(project_id, QUALITY, lock=True)
        joint = get_object_or_404(WeldJoint, project=project, pk=joint_id)
        fields = self.ndt_serializer(data=self.input_data())
        fields.is_valid(raise_exception=True)
        data = fields.validated_data
        report_number = data.get("report_number")
        if report_number and NDTTest.objects.filter(project=project, report_number=report_number).exists():
            raise DossierConflict("Ya existe un ensayo con ese número de informe.")
        item = self.find_item(project, joint, fields)
        if item.folder != Folder.MATERIALS:
            raise ValidationError({"item": "El ensayo solo se puede asociar a la carpeta 4."})
        report = fields.save(project=project, joint=joint, item=item, file=self.pdf(), author=request.user)
        rejected = any(test.result == NDTTest.Result.REJECTED for test in latest_ndt_attempts(item))
        previous = item.status
        item.status = DossierItem.Status.OBSERVED if rejected else DossierItem.Status.UPLOADED
        item.observation = "Hay un ensayo NDT rechazado sin reemplazo conforme." if rejected else ""
        item.save(update_fields=["status", "observation"])
        self.audit(project, "ndt_create", report, item_id=item.pk, joint_id=joint.pk, result=report.result)
        self.audit(project, "ndt_item_status", item, test_id=report.pk, previous_status=previous, status=item.status)
        return Response(fields.data, status=status.HTTP_201_CREATED)


    def find_item(self, project, joint, fields):
        return get_object_or_404(DossierItem, project=project, pk=fields.validated_data["item_id"], active=True)


class ProgressView(ProjectAPIView):
    def get(self, request, project_id):
        return Response(progress(self.project(project_id, MONITOR)))


class MilestoneView(ProjectAPIView):
    @transaction.atomic
    def put(self, request, project_id):
        project = self.project(project_id, QUALITY, lock=True)
        fields = MilestoneSerializer(data=self.input_data())
        fields.is_valid(raise_exception=True)
        milestone, _ = DossierMilestone.objects.update_or_create(project=project, defaults=fields.validated_data)
        self.audit(project, "act_acceptance", milestone, accepted_on=milestone.accepted_on.isoformat())
        return Response(progress(project))


class ExportView(ProjectAPIView):
    @transaction.atomic
    def get(self, request, project_id):
        project = self.project(project_id, MONITOR, lock=True)
        mode = self.query_data().get("mode", "final")
        if mode not in ("draft", "final"):
            raise ValidationError({"mode": "Selecciona draft o final."})
        archive, filename = export_zip(project, draft=mode == "draft")
        self.audit(project, "export", project, mode=mode)
        response = FileResponse(archive, filename=filename, as_attachment=True, content_type="application/zip")
        response["Cache-Control"] = "private, no-store"
        return response


class DownloadView(ProjectAPIView):
    MODELS = {"sig": SIGDocument, "supports": CheckSupport, "ndt": NDTTest}

    def get(self, request, project_id, kind, file_id):
        project = self.project(project_id)
        model = self.MODELS.get(kind)
        if not model:
            raise NotFound()
        entry = get_object_or_404(model, project=project, pk=file_id)
        if model == SIGDocument and not entry.current and not (
            request.user.is_superuser or request.user.role in QUALITY
        ):
            raise NotFound()
        try:
            file = entry.file.open("rb")
        except FileNotFoundError as exc:
            raise NotFound("No se encontró el archivo.") from exc
        response = FileResponse(file, filename=f"{kind}-{file_id}.pdf", as_attachment=True,
                                content_type="application/pdf")
        response["Cache-Control"] = "private, no-store"
        return response
