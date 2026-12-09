from uuid import uuid4

from django.conf import settings
from django.db import models
from django.db.models import Q


class Folder(models.IntegerChoices):
    CONTRACT = 1, "Documentación contractual y legal"
    CUTS = 2, "Actas de corte de obra"
    DRAWINGS = 3, "Planos de ingeniería"
    MATERIALS = 4, "Certificados de materiales, equipos y NDT"
    REPORTS = 5, "Informes técnicos de obra"
    CALCULATIONS = 6, "Memorias de cálculo"


def storage_path(instance, filename):
    return f"dossier/{instance.project_id}/{uuid4().hex}.pdf"


class SIGDocument(models.Model):
    project = models.ForeignKey("projects.Project", on_delete=models.PROTECT)
    code = models.CharField(max_length=40)
    name = models.CharField(max_length=180)
    version = models.CharField(max_length=32)
    folder = models.PositiveSmallIntegerField(choices=Folder.choices)
    file = models.FileField(upload_to=storage_path)
    current = models.BooleanField(default=True)
    note = models.CharField(max_length=1000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)

    class Meta:
        ordering = ("code", "-created_at")
        constraints = [
            models.UniqueConstraint(fields=("project", "code", "version"), name="sig_version_unique"),
            models.UniqueConstraint(fields=("project", "code"), condition=Q(current=True), name="sig_current_unique"),
        ]


class DossierItem(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pendiente"
        UPLOADED = "uploaded", "Archivo Cargado"
        VALIDATED = "validated", "Validado"
        OBSERVED = "observed", "Observado"

    project = models.ForeignKey("projects.Project", on_delete=models.PROTECT)
    folder = models.PositiveSmallIntegerField(choices=Folder.choices)
    name = models.CharField(max_length=180)
    description = models.TextField(blank=True, max_length=1000)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING)
    observation = models.TextField(blank=True, max_length=1000)
    active = models.BooleanField(default=True)
    sig_document = models.ForeignKey(SIGDocument, null=True, blank=True, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("folder", "id")


class CheckSupport(models.Model):
    project = models.ForeignKey("projects.Project", on_delete=models.PROTECT)
    item = models.ForeignKey(DossierItem, on_delete=models.PROTECT, related_name="supports")
    file = models.FileField(upload_to=storage_path)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-id",)


class WeldJoint(models.Model):
    project = models.ForeignKey("projects.Project", on_delete=models.PROTECT)
    code = models.CharField(max_length=60)
    description = models.TextField(blank=True, max_length=1000)

    class Meta:
        ordering = ("code",)
        constraints = [models.UniqueConstraint(fields=("project", "code"), name="unique_project_joint")]


class NDTTest(models.Model):
    class Result(models.TextChoices):
        CONFORMING = "conforming", "Conforme"
        REJECTED = "rejected", "Rechazado"

    project = models.ForeignKey("projects.Project", on_delete=models.PROTECT)
    joint = models.ForeignKey(WeldJoint, on_delete=models.PROTECT, related_name="tests")
    item = models.ForeignKey(DossierItem, on_delete=models.PROTECT, related_name="ndt_tests")
    test_type = models.CharField(max_length=60)
    report_number = models.CharField(max_length=80, blank=True)
    date = models.DateField()
    laboratory = models.CharField(max_length=160)
    result = models.CharField(max_length=16, choices=Result.choices)
    file = models.FileField(upload_to=storage_path)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-date", "-id")
        constraints = [
            models.UniqueConstraint(fields=("project", "report_number"), condition=~Q(report_number=""), name="dossier_report_number_unique"),
        ]


class DossierMilestone(models.Model):
    project = models.OneToOneField("projects.Project", on_delete=models.PROTECT)
    accepted_on = models.DateField()
    reference = models.CharField(max_length=100, blank=True)
