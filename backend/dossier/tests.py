from datetime import timedelta
from io import BytesIO
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase
from openpyxl import load_workbook

from accounts.models import User
from audit.models import AuditEvent
from projects.models import Project

from .models import DossierItem, NDTTest, SIGDocument
from .services import FOLDER_PATHS


def pdf():
    return SimpleUploadedFile("soporte.pdf", b"%PDF-1.4\n%%EOF", content_type="application/pdf")


class DossierTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.quality = User.objects.create_user("quality@demo.test", role=User.Role.QUALITY)
        cls.resident = User.objects.create_user("resident@demo.test", role=User.Role.RESIDENT)
        cls.management = User.objects.create_user("management@demo.test", role=User.Role.MANAGEMENT)
        cls.project = Project.objects.create(code="P-01", name="Demo")
        cls.other = Project.objects.create(code="P-02", name="Demo 2")
        cls.project.members.add(cls.quality, cls.resident, cls.management)

    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        media = override_settings(MEDIA_ROOT=directory.name)
        media.enable()
        self.addCleanup(media.disable)
        self.client.force_authenticate(self.quality)
        self.base = f"/api/projects/{self.project.pk}/dossier/"

    def create_item(self, folder=1, name="Requisito"):
        response = self.client.post(self.base + "items/", {"folder": folder, "name": name})
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["status"], "pending")
        return response.data["id"]

    def test_versions_and_authorized_dossier_files(self):
        doc = {"code": "sig-1", "name": "Formato demostratívo", "folder": 1}
        a = self.client.post(self.base + "documents/", {**doc, "version": "1", "file": pdf()}, format="multipart")
        b = self.client.post(self.base + "documents/", {**doc, "version": "2", "file": pdf()}, format="multipart")
        self.assertEqual((a.status_code, b.status_code), (201, 201))
        rows = self.client.get(self.base + "documents/?q=SIG-1&folder=1").data["results"]
        self.assertEqual([row["version"] for row in rows], ["2"])
        self.assertNotIn("file", rows[0])
        history = self.client.get(self.base + f"documents/{b.data['id']}/history/")
        self.assertEqual([row["current"] for row in history.data], [True, False])
        self.client.force_authenticate(self.resident)
        self.assertEqual(self.client.get(self.base + f"files/sig/{a.data['id']}/").status_code, 404)
        download = self.client.get(self.base + f"files/sig/{b.data['id']}/")
        self.assertEqual(download.status_code, 200)
        self.assertTrue(b"".join(download.streaming_content).startswith(b"%PDF"))
        self.assertEqual(self.client.get(f"/api/projects/{self.other.pk}/dossier/documents/").status_code, 404)
        rejected = self.client.post(self.base + "documents/", {**doc, "version": "3", "file": pdf()}, format="multipart")
        self.assertEqual(rejected.status_code, 403)

    def test_support_review_deadline_and_zip(self):
        pk = self.create_item(name="=NotAFormula")
        url = self.base + f"items/{pk}/"
        self.client.force_authenticate(self.resident)
        invalid = SimpleUploadedFile("falso.pdf", b"na")
        self.assertEqual(self.client.post(url + "support/", {"file": invalid}, format="multipart").status_code, 400)
        self.assertEqual(self.client.post(url + "support/", {"file": pdf()}, format="multipart").status_code, 201)
        self.assertEqual(self.client.post(url + "review/", {"status": "validated"}).status_code, 403)
        self.client.force_authenticate(self.quality)
        self.assertEqual(self.client.post(url + "review/", {"status": "observed", "reason": "mal"}).status_code, 400)
        self.assertEqual(self.client.post(url + "review/", {"status": "observed", "reason": "Soporte ilegible"}).status_code, 200)
        self.assertEqual(self.client.post(url + "support/", {"file": pdf()}, format="multipart").status_code, 201)
        deadline = self.client.put(self.base + "milestone/", {"accepted_on": timezone.localdate() - timedelta(days=3)})
        self.assertEqual(deadline.data["days_remaining"], 7)
        self.client.force_authenticate(self.management)
        self.assertEqual(self.client.get(self.base + "export/").status_code, 409)
        draft = self.client.get(self.base + "export/?mode=draft")
        self.assertIn("BORRADOR_INCOMPLETO", draft["Content-Disposition"])
        with ZipFile(BytesIO(b"".join(draft.streaming_content))) as bundle:
            self.assertTrue({name + "/" for name in FOLDER_PATHS.values()}.issubset(bundle.namelist()))
            self.assertTrue(bundle.read("acta-resumen.pdf").startswith(b"%PDF"))
            workbook = load_workbook(BytesIO(bundle.read("checklist.xlsx")))
            self.assertEqual(workbook.active["B2"].data_type, "s")
        self.client.force_authenticate(self.quality)
        self.assertEqual(self.client.post(url + "review/", {"status": "validated"}).status_code, 200)
        final = self.client.get(self.base + "export/")
        self.assertIn("DOSSIER_VALIDADO", final["Content-Disposition"])
        self.assertTrue(b"".join(final.streaming_content).startswith(b"PK"))
        self.assertEqual(self.client.get(self.base + "progress/").data["percent"], 100)
        self.assertTrue(AuditEvent.objects.filter(project=self.project, action="dossier.item_review").exists())

    def test_ndt_links_and_rejected_result_blocks_validation(self):
        item = self.create_item(folder=4)
        bad_item = self.create_item(folder=1)
        joint = self.client.post(self.base + "joints/", {"code": "  jw-001"}).data
        route = self.base + f"joints/{joint['id']}/ndt/"
        fields = {"item": item, "test_type": "RT", "date": str(timezone.localdate()), "laboratory": "Ficticio"}
        self.assertEqual(self.client.post(route, {**fields, "item": bad_item, "result": "conforming", "file": pdf()}, format="multipart").status_code, 400)
        response = self.client.post(route, {**fields, "result": "rejected", "file": pdf()}, format="multipart")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(DossierItem.objects.get(pk=item).status, "observed")
        self.assertEqual(self.client.post(self.base + f"items/{item}/review/", {"status": "validated"}).status_code, 409)
        self.assertEqual(self.client.post(route, {**fields, "result": "conforming", "file": pdf()}, format="multipart").status_code, 201)
        self.assertEqual([x["result"] for x in self.client.get(route).data], ["conforming", "rejected"])
        self.assertEqual(DossierItem.objects.get(pk=item).status, "uploaded")
        self.assertEqual(self.client.post(self.base + f"items/{item}/review/", {"status": "validated"}).status_code, 200)


    @override_settings(DEBUG=True)
    def test_demo_seed_is_idempotent(self):
        self.project.code = "DEMO-CHEV-2026"
        self.project.save(update_fields=["code"])
        quality = User.objects.create_user("quality@loard.test", role=User.Role.QUALITY)
        demo, _ = Project.objects.get_or_create(code="DEMO-CHEV-2026", defaults={"name": "Demo de aceptación"})
        demo.members.add(quality)
        for _ in range(2):
            call_command("seed_dossier_demo", project=demo.code)
        self.assertEqual(DossierItem.objects.filter(project=demo).count(), 6)
        self.assertEqual(NDTTest.objects.filter(project=demo).count(), 1)
        self.assertEqual(SIGDocument.objects.filter(project=demo).count(), 1)

    def test_hito2_compat_checklist_audit_and_download(self):
        pid = self.project.pk
        documents = self.client.post("/api/documentos-sig", {
            "proyecto_id": pid, "codigo": "SIG-02", "nombre": "Formato", "version": "1",
            "carpeta": 2, "nota": "Formato de demostración", "archivo": pdf(),
        }, format="multipart")
        self.assertEqual(documents.status_code, 201, documents.data)
        self.assertEqual(documents.data["codigo"], "SIG-02")
        self.assertEqual(self.client.get("/api/documentos-sig?buscar=SIG-02").data["resultados"][0]["vigente"], True)
        listing = f"/api/proyectos/{pid}/dossier/requisitos"
        row = self.client.post(listing, {"carpeta": 2, "nombre": "Acta", "documento_sig_id": documents.data["id"]})
        self.assertEqual(row.status_code, 201, row.data)
        self.assertEqual(self.client.get(listing + "?estado=Pendiente").data[0]["estado"], "pendiente")
        item_id = row.data["id"]
        self.assertEqual(self.client.post(f"/api/requisitos/{item_id}/soportes", {"archivo": pdf()}, format="multipart").status_code, 201)
        revision = self.client.post(f"/api/requisitos/{item_id}/revisiones", {"decision": "validar"})
        self.assertEqual(revision.data["estado"], "validado")
        history = self.client.get(f"/api/requisitos/{item_id}/historial")
        self.assertEqual(history.data[0]["estado_anterior"], "archivo_cargado")
        self.assertEqual(history.data[0]["estado_nuevo"], "validado")
        accepted = self.client.post(f"/api/dossiers/{pid}/actas-aceptadas", {
            "referencia": "ACTA-PRUEBA", "fecha_aceptacion": str(timezone.localdate()),
        })
        self.assertEqual(accepted.status_code, 201, accepted.data)
        self.assertEqual(accepted.data["referencia"], "ACTA-PRUEBA")
        self.assertEqual(self.client.get(f"/api/proyectos/{pid}/dossier/avance").data["porcentaje"], 100)
        exported = self.client.post(f"/api/dossiers/{pid}/exportaciones", {"modo": "final"})
        self.assertEqual(exported.status_code, 200, exported.data)
        result = self.client.get(exported.data["url_descarga"])
        self.assertEqual(result["Content-Type"], "application/zip")
        self.assertTrue(b"".join(result.streaming_content).startswith(b"PK"))
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(exported.data["url_descarga"]).status_code, 401)

    def test_hito2_compat_ndt_creates_requirement_atomically(self):
        pid = self.project.pk
        joint = self.client.post(f"/api/proyectos/{pid}/juntas", {"codigo": "JW-002"})
        self.assertEqual(joint.status_code, 201, joint.data)
        tests = f"/api/proyectos/{pid}/ensayos"
        fields = {"junta_id": joint.data["id"], "numero_informe": "RT-DEMO-0002", "metodo": "RT",
                  "fecha": str(timezone.localdate()), "laboratorio": "Ficticio", "resultado": "rechazado"}
        self.assertEqual(self.client.post(tests, {**fields, "archivo": SimpleUploadedFile("bad.pdf", b"bad")}, format="multipart").status_code, 400)
        self.assertEqual(DossierItem.objects.filter(project=self.project).count(), 0)
        created = self.client.post(tests, {**fields, "archivo": pdf()}, format="multipart")
        self.assertEqual(created.status_code, 201, created.data)
        item = DossierItem.objects.get(pk=created.data["requisito_id"])
        self.assertEqual((item.folder, item.status), (4, "observed"))
        self.assertEqual(created.data["numero_informe"], fields["numero_informe"])
        self.assertEqual(self.client.get(tests + "?resultado=rechazado").data[0]["resultado"], "rechazado")
        self.assertEqual(self.client.post(tests, {**fields, "archivo": pdf()}, format="multipart").status_code, 409)
