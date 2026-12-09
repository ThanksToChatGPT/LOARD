from datetime import date, timedelta
from tempfile import TemporaryDirectory

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient

from accounts.models import User
from projects.models import Project, Worker

from .models import CourseRecord, CourseRequirement, CourseType, MedicalFitness
from .services import Status, expiry_status, status_for_workers, validate_workers_for_cut


class SSTTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.project = Project.objects.create(code="SST", name="Proyecto SST")
        cls.other = Project.objects.create(code="OTRO", name="Proyecto no asignado")
        cls.sst = User.objects.create_user("sst@example.test", role=User.Role.SST)
        cls.resident = User.objects.create_user("resident@example.test", role=User.Role.RESIDENT)
        cls.director = User.objects.create_user("director@example.test", role=User.Role.DIRECTOR)
        cls.project.members.add(cls.sst, cls.resident, cls.director)
        cls.worker = Worker.objects.create(project=cls.project, name="Trabajador A", identification="1")
        cls.other_worker = Worker.objects.create(project=cls.other, name="Trabajador B", identification="2")

    def setUp(self):
        self.client = APIClient()
        self.today = timezone.localdate()

    def api(self, endpoint, worker=None, **kwargs):
        if worker is not None:
            kwargs["worker_id"] = worker.pk
        return reverse(f"sst:{endpoint}", kwargs=kwargs)

    def records(self, days, concept=MedicalFitness.Concept.FIT):
        return MedicalFitness.objects.create(
            worker=self.worker, concept=concept, issued_on=self.today - timedelta(days=60),
            expires_on=self.today + timedelta(days=days), recorded_by=self.sst,
        )

    def record_data(self, **kwargs):
        return {
            "issued_on": (self.today - timedelta(days=30)).isoformat(),
            "expires_on": (self.today + timedelta(days=60)).isoformat(),
            **kwargs,
        }

    def test_inclusive_thresholds_and_expiry(self):
        base = date(2026, 12, 4)
        expected = {31: Status.CLEAR, 30: Status.WARNING_30, 16: Status.WARNING_30, 15: Status.WARNING_15,
                    0: Status.WARNING_15, -1: Status.EXPIRED}
        for days, status in expected.items():
            with self.subTest(days=days):
                self.assertEqual(expiry_status(base + timedelta(days=days), base), (status, days))

    def test_gate_blocks_missing_required_courses_and_expired_records(self):
        self.records(30)
        CourseRequirement.objects.create(worker=self.worker, kind=CourseType.WORK_AT_HEIGHT)
        self.assertEqual(status_for_workers([self.worker])[self.worker.pk]["status"], Status.BLOCKED)
        with self.assertRaises(ValidationError):
            validate_workers_for_cut([self.worker])

        def course(days):
            return CourseRecord.objects.create(
                worker=self.worker, kind=CourseType.WORK_AT_HEIGHT, issuer="Entidad de prueba",
                issued_on=self.today - timedelta(days=60), expires_on=self.today + timedelta(days=days),
                recorded_by=self.sst,
            )

        course(-1)
        self.assertEqual(status_for_workers([self.worker])[self.worker.pk]["status"], Status.EXPIRED)
        with self.assertRaises(ValidationError):
            validate_workers_for_cut([self.worker])

        course(15)
        self.assertEqual(status_for_workers([self.worker])[self.worker.pk]["status"], Status.WARNING_15)
        validate_workers_for_cut([self.worker])

        self.records(90, concept=MedicalFitness.Concept.NOT_FIT)
        with self.assertRaises(ValidationError):
            validate_workers_for_cut([self.worker])

    def test_list_filters_resident_and_keeps_history_private(self):
        self.records(30)
        self.client.force_authenticate(self.resident)
        listing = self.client.get(self.api("worker-list"), {"status": Status.WARNING_30})
        self.assertEqual(listing.status_code, 200)
        self.assertEqual([x["id"] for x in listing.data], [self.worker.pk])
        self.assertTrue(listing.data[0]["assignable"])
        self.assertNotIn("fitness", listing.data[0])
        self.assertEqual(self.client.get(self.api("worker-detail", self.worker)).status_code, 403)
        self.assertEqual(self.client.post(self.api("worker-fitness", self.worker), {}).status_code, 403)

        self.client.force_authenticate(self.sst)
        self.assertEqual(self.client.get(self.api("worker-detail", self.other_worker)).status_code, 404)
        self.assertEqual(self.client.get(self.api("worker-list"), {"project": "1a"}).status_code, 400)
        self.assertEqual(self.client.get(self.api("worker-list"), {"status": "free text"}).status_code, 400)

        self.client.force_authenticate(self.director)
        self.assertEqual(self.client.get(self.api("worker-list")).status_code, 403)

    def test_fitness_rejects_diagnosis_and_keeps_history(self):
        self.client.force_authenticate(self.sst)
        url = self.api("worker-fitness", self.worker)
        self.assertEqual(self.client.post(url, self.record_data(concept="Apto", diagnosis="do not store")).status_code, 400)
        self.assertEqual(MedicalFitness.objects.count(), 0)
        self.assertEqual(self.client.post(url, self.record_data(concept="Apto")).status_code, 201)
        self.assertEqual(self.client.post(url, self.record_data(concept="No apto")).status_code, 201)
        detail = self.client.get(self.api("worker-detail", self.worker))
        self.assertEqual([row["concept"] for row in detail.data["fitness"]], ["No apto", "Apto"])
        self.assertFalse(detail.data["assignable"])
        self.assertEqual(self.client.delete(url).status_code, 405)

    def test_private_course_certificate_and_requirements(self):
        with TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            self.client.force_authenticate(self.sst)
            req_url = self.api("worker-requirements", self.worker)
            self.assertEqual(self.client.put(req_url, {"kinds": [CourseType.INDUCTION]}).status_code, 200)
            self.assertEqual(self.client.put(req_url, {"kinds": [CourseType.INDUCTION] * 2}).status_code, 400)
            course_url = self.api("worker-course", self.worker)
            body = self.record_data(kind=CourseType.INDUCTION, issuer="Institución de prueba")
            invalid = SimpleUploadedFile("cert.pdf", b"<html>", content_type="application/pdf")
            self.assertEqual(self.client.post(course_url, {**body, "certificate": invalid}, format="multipart").status_code, 400)
            valid = SimpleUploadedFile("cert.pdf", b"%PDF-1.4\n%%EOF", content_type="application/pdf")
            created = self.client.post(course_url, {**body, "certificate": valid}, format="multipart")
            self.assertEqual(created.status_code, 201, created.data)
            self.assertTrue(created.data["has_certificate"])
            self.assertNotIn("certificate", created.data)
            download = self.api("course-certificate", self.worker, course_id=created.data["id"])
            response = self.client.get(download)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.headers["Cache-Control"], "private, no-store")
            response.close()
            self.client.force_authenticate(self.resident)
            self.assertEqual(self.client.get(download).status_code, 403)

    def test_hito_2_routes_fields_and_course_replacement(self):
        from django.urls import include, path

        class CompatURLs:
            urlpatterns = [path("api/", include("sst.compat_urls"))]

        with override_settings(ROOT_URLCONF=CompatURLs):
            self.client.force_authenticate(self.sst)
            aptitudes_url = f"/api/trabajadores/{self.worker.pk}/aptitudes"
            dates = self.record_data()
            fechas = {"expedicion": dates["issued_on"], "vencimiento": dates["expires_on"]}
            fit = self.client.post(aptitudes_url, {**fechas, "concepto": "Habilitado"})
            self.assertEqual(fit.status_code, 201, fit.data)
            self.assertEqual(fit.data["concepto"], "Habilitado")
            self.assertEqual(MedicalFitness.objects.get(pk=fit.data["id"]).concept, MedicalFitness.Concept.FIT)
            reject_extra = self.client.post(aptitudes_url, {**fechas, "concepto": "No Habilitado", "diagnostico": "no"})
            self.assertEqual(reject_extra.status_code, 400)
            courses_url = f"/api/trabajadores/{self.worker.pk}/cursos"
            course = {**fechas, "tipo": "Trabajo en alturas", "entidad": "Demo"}
            first = self.client.post(courses_url, course)
            self.assertEqual(first.status_code, 201, first.data)
            self.assertIsNone(first.data["reemplaza_a"])
            second = self.client.post(courses_url, {**course, "reemplaza_a": first.data["id"]})
            self.assertEqual(second.status_code, 201, second.data)
            self.assertEqual(second.data["reemplaza_a"], first.data["id"])
            stale = self.client.post(courses_url, {**course, "reemplaza_a": first.data["id"]})
            self.assertEqual(stale.status_code, 400)
            self.assertIn("reemplaza_a", stale.data)
            detail = self.client.get(f"/api/trabajadores/{self.worker.pk}/")
            self.assertEqual(detail.status_code, 200)
            self.assertEqual(detail.data["aptitud"]["concepto"], "Habilitado")
            self.assertEqual([item["id"] for item in detail.data["cursos"]], [second.data["id"], first.data["id"]])
            self.assertEqual([item["tipo"] for item in detail.data["historial"]], ["curso", "curso", "aptitud"])

            self.client.force_authenticate(self.resident)
            list_url = f"/api/proyectos/{self.project.pk}/trabajadores"
            listing = self.client.get(list_url, {"estado": Status.CLEAR})
            self.assertEqual(listing.status_code, 200)
            self.assertEqual(listing.data[0]["estado_sst"], "Habilitado")
            self.assertIsNone(listing.data[0]["motivo_bloqueo"])
            denied = self.client.get(f"/api/proyectos/{self.other.pk}/trabajadores")
            self.assertEqual(denied.status_code, 404)
