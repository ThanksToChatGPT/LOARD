import os
from io import BytesIO

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from reportlab.pdfgen.canvas import Canvas

from accounts.models import User
from dossier.models import CheckSupport, DossierItem, DossierMilestone, Folder, NDTTest, SIGDocument, WeldJoint
from projects.models import Project


def fake_pdf(title):
    data = BytesIO()
    pdf = Canvas(data)
    pdf.setTitle(title)
    pdf.drawString(40, 760, title)
    pdf.drawString(40, 738, "Datos ficticios para demostracion academica; no usar en obra.")
    pdf.save()
    return ContentFile(data.getvalue(), name="demo.pdf")


class Command(BaseCommand):
    help = "Agrega dossier ficticio al proyecto LOARD de demostración."

    def add_arguments(self, parser):
        parser.add_argument("--project", required=True, help="Código del proyecto de demostración.")

    @transaction.atomic
    def handle(self, *args, **options):
        if options["project"] != "DEMO-CHEV-2026":
            raise CommandError("No se cargan datos ficticios en proyectos reales.")
        if not settings.DEBUG and os.environ.get("LOARD_ALLOW_DEMO_SEED") != "1":
            raise CommandError("Carga ficticia deshabilitada en este entorno de demostración.")
        try:
            project = Project.objects.select_for_update().get(code=options["project"], active=True)
            quality = project.members.get(email="quality@loard.test", role=User.Role.QUALITY)
        except (Project.DoesNotExist, User.DoesNotExist) as exc:
            raise CommandError("Ejecuta seed_demo primero: se requiere el proyecto y el usuario de Calidad ficticios.") from exc
        titles = {
            Folder.CONTRACT: "Acta de inicio de obra (demo)",
            Folder.CUTS: "Acta de corte de obra (demo)",
            Folder.DRAWINGS: "Plano del frente (demo)",
            Folder.MATERIALS: "Radiografía de junta (demo)",
            Folder.REPORTS: "Informe de avance semanal (demo)",
            Folder.CALCULATIONS: "Memoria de cálculo (demo)",
        }
        items = {}
        for folder, title in titles.items():
            items[folder], _ = DossierItem.objects.get_or_create(project=project, folder=folder, name=title)
        doc = SIGDocument.objects.filter(project=project, code="SIG-DEMO-01")
        if not doc.exists():
            SIGDocument.objects.create(
                project=project, code="SIG-DEMO-01", name="Formato de supervisión (demo)", version="1",
                folder=Folder.CONTRACT, file=fake_pdf("Formato SIG ficticio"), author=quality,
            )
        contract = items[Folder.CONTRACT]
        if not contract.supports.exists() and contract.status == DossierItem.Status.PENDING:
            CheckSupport.objects.create(
                project=project, item=contract, file=fake_pdf("Acta ficticia"), author=quality,
            )
            contract.status = DossierItem.Status.VALIDATED
            contract.save(update_fields=["status"])
        joint, _ = WeldJoint.objects.get_or_create(project=project, code="DEMO-J-001")
        ndt_item = items[Folder.MATERIALS]
        if not joint.tests.exists() and ndt_item.status == DossierItem.Status.PENDING:
            NDTTest.objects.create(
                project=project, joint=joint, item=ndt_item, test_type="RT",
                date=timezone.localdate(), laboratory="Laboratorio ficticio",
                result=NDTTest.Result.CONFORMING, file=fake_pdf("Resultado RT ficticio"), author=quality,
            )
            ndt_item.status = DossierItem.Status.UPLOADED
            ndt_item.save(update_fields=["status"])
        DossierMilestone.objects.get_or_create(project=project, defaults={"accepted_on": timezone.localdate()})
        self.stdout.write(self.style.SUCCESS("Dossier de demostración preparado."))
