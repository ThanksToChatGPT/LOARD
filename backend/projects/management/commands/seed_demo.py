import os
import uuid
from datetime import timedelta

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from cuts.models import Cut
from cuts.serializers import CutInputSerializer
from cuts.services import save_cut, transition_cut
from projects.models import Activity, Front, Project, Supply, Worker
from sst.models import CourseRecord, CourseRequirement, CourseType, MedicalFitness


class Command(BaseCommand):
    help = "Create fictional demo users and catalogs. Existing accounts keep their passwords."

    def add_arguments(self, parser):
        parser.add_argument("--skip-admin", action="store_true", help="No crear la cuenta de administración ficticia.")

    @transaction.atomic
    def handle(self, *args, **options):
        password = os.environ.get("LOARD_DEMO_PASSWORD")
        if not password or len(password) < 12:
            raise CommandError("Define LOARD_DEMO_PASSWORD con al menos 12 caracteres para los usuarios nuevos.")
        if not settings.DEBUG and os.environ.get("LOARD_ALLOW_DEMO_SEED") != "1":
            raise CommandError("La carga ficticia está deshabilitada; actívala solo en una base separada para demostración.")
        users = {}
        names = {"resident": "Carlos Mendoza", "director": "Yonny Pérez", "quality": "Dilan Castro",
                 "sst": "Sandra Torres", "management": "María Rojas"}
        for role, name in names.items():
            first, last = name.split(" ", 1)
            user, created = User.objects.get_or_create(email=f"{role}@loard.test", defaults={
                "role": role, "first_name": first, "last_name": last,
            })
            if created:
                user.set_password(password)
                user.save()
            users[role] = user
        if not options["skip_admin"]:
            admin, created = User.objects.get_or_create(email="admin@loard.test", defaults={
                "role": User.Role.MANAGEMENT, "first_name": "Administración", "is_staff": True, "is_superuser": True,
            })
            if created:
                admin.set_password(password)
                admin.save()
        today = timezone.localdate()
        project, _ = Project.objects.get_or_create(code="DEMO-CHEV-2026", defaults={
            "name": "Línea de conducción · Proyecto de demostración",
            "contract_start": today - timedelta(days=20), "contract_end": today + timedelta(days=40),
        })
        project.members.add(*users.values())
        front, _ = Front.objects.get_or_create(project=project, name="Frente B · Oleoducto")
        welding, _ = Activity.objects.get_or_create(project=project, code="ACT-001", defaults={
            "name": "Soldadura y tendido de tubería", "unit": "m", "planned_quantity": "1200",
        })
        Activity.objects.get_or_create(project=project, code="ACT-002", defaults={
            "name": "Montaje de soportes metálicos", "unit": "und", "planned_quantity": "80",
        })
        worker, _ = Worker.objects.get_or_create(project=project, identification="DEMO-001", defaults={"name": "Jorge Rivas · Demo"})
        blocked, _ = Worker.objects.get_or_create(project=project, identification="DEMO-002", defaults={"name": "Laura Torres · Demo"})
        for person, expires in ((worker, today + timedelta(days=90)), (blocked, today - timedelta(days=1))):
            if not MedicalFitness.objects.filter(worker=person).exists():
                MedicalFitness.objects.create(worker=person, concept=MedicalFitness.Concept.FIT,
                    issued_on=today - timedelta(days=90), expires_on=expires, recorded_by=users["sst"])
        CourseRequirement.objects.get_or_create(worker=worker, kind=CourseType.WORK_AT_HEIGHT)
        if not CourseRecord.objects.filter(worker=worker, kind=CourseType.WORK_AT_HEIGHT).exists():
            CourseRecord.objects.create(worker=worker, kind=CourseType.WORK_AT_HEIGHT, issuer="Centro ficticio SST",
                                       issued_on=today - timedelta(days=30), expires_on=today + timedelta(days=15),
                                       recorded_by=users["sst"])
        supply, _ = Supply.objects.get_or_create(project=project, name="Electrodo E7018", defaults={"unit": "kg"})
        Supply.objects.get_or_create(project=project, name="Discos de corte", defaults={"unit": "und"})
        for index, quantity in enumerate(["168", "214", "92"]):
            request_id = uuid.uuid5(uuid.NAMESPACE_URL, f"loard-demo-cut-{index}")
            if Cut.objects.filter(author=users["resident"], request_id=request_id).exists():
                continue
            end = timezone.localdate() - timedelta(days=index * 7)
            serializer = CutInputSerializer(data={
                "request_id": str(request_id), "project": project.id, "front": front.id,
                "period_start": str(end - timedelta(days=6)), "period_end": str(end),
                "notes": "Datos ficticios para explorar el flujo de cortes de obra.",
                "activities": [{"activity": welding.id, "quantity": quantity}],
                "labor": [{"worker": worker.id, "hours": "40"}],
                "supplies": [{"supply": supply.id, "quantity": "12.5"}],
            })
            serializer.is_valid(raise_exception=True)
            cut = save_cut(user=users["resident"], data=serializer.validated_data)
            if index:
                transition_cut(cut=cut, user=users["director"], expected_version=1,
                               status=Cut.Status.APPROVED if index == 1 else Cut.Status.OBSERVED,
                               reason="Revisión técnica de demostración.")
        call_command("seed_dossier_demo", project=project.code, stdout=self.stdout)
        accounts = ", ".join(users)
        if not options["skip_admin"]:
            accounts += ", admin"
        self.stdout.write(self.style.SUCCESS(f"Demo lista. Cuentas @loard.test: {accounts}"))
