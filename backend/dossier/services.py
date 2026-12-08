from collections import Counter, defaultdict
from datetime import timedelta
from io import BytesIO
from pathlib import PurePosixPath
from shutil import copyfileobj
from tempfile import TemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile

from django.utils import timezone
from openpyxl import Workbook
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen.canvas import Canvas
from rest_framework.exceptions import APIException

from .models import DossierItem, DossierMilestone, Folder, NDTTest

FOLDER_PATHS = {
    Folder.CONTRACT: "01-documentacion-contractual-y-legal",
    Folder.CUTS: "02-actas-de-corte-de-obra",
    Folder.DRAWINGS: "03-planos-de-ingenieria",
    Folder.MATERIALS: "04-certificados-de-materiales-equipos-y-ndt",
    Folder.REPORTS: "05-informes-tecnicos-de-obra",
    Folder.CALCULATIONS: "06-memorias-de-calculo",
}


class DossierConflict(APIException):
    status_code = 409
    default_code = "dossier_conflict"


def latest_ndt_attempts(item):
    tests = {}
    for report in item.ndt_tests.all():
        tests.setdefault((report.joint_id, report.test_type.casefold()), report)
    return tuple(tests.values())


def progress(project):
    items = list(DossierItem.objects.filter(project=project, active=True))
    by_folder = defaultdict(list)
    for item in items:
        by_folder[item.folder].append(item)

    def metrics(entries):
        counts = Counter(item.status for item in entries)
        total = len(entries)
        validated = counts[DossierItem.Status.VALIDATED]
        return {
            "total": total, "validated": validated,
            "percent": round(100 * validated / total, 2) if total else 0,
            "missing": [
                {"id": item.pk, "name": item.name, "status": item.status}
                for item in entries if item.status != DossierItem.Status.VALIDATED
            ],
        }

    overall = metrics(items)
    milestone = DossierMilestone.objects.filter(project=project).first()
    accepted_on = milestone.accepted_on if milestone else None
    due_on = accepted_on + timedelta(days=10) if accepted_on else None
    days_remaining = (due_on - timezone.localdate()).days if due_on else None
    alert = None if days_remaining is None else (
        "overdue" if days_remaining < 0 else "urgent" if days_remaining <= 2 else
        "warning" if days_remaining <= 5 else "ok"
    )
    return {
        **overall,
        "folders": [
            {"folder": folder.value, "name": folder.label, **metrics(by_folder[folder])}
            for folder in Folder
        ],
        "accepted_on": accepted_on, "acceptance_reference": milestone.reference if milestone else None, "due_on": due_on,
        "days_remaining": days_remaining, "deadline_alert": alert,
        "can_export_final": overall["total"] > 0 and overall["total"] == overall["validated"],
    }


def _pdf_summary(label, data):
    out = BytesIO()
    canvas = Canvas(out, pagesize=letter)
    canvas.setTitle(label)
    canvas.setFont("Helvetica-Bold", 16)
    canvas.drawString(45, 745, label)
    canvas.setFont("Helvetica", 11)
    canvas.drawString(45, 716, f"Avance: {data['validated']}/{data['total']} ({data['percent']}%)")
    if data["due_on"]:
        canvas.drawString(45, 700, f"Plazo: {data['due_on']} ({data['days_remaining']} días restantes)")
    y = 673
    for folder in data["folders"]:
        for line in [f"{folder['folder']}. {folder['name']}: {folder['validated']}/{folder['total']}",
                     *(f"    [{row['status']}] {row['name']}" for row in folder["missing"])]:
            if y <= 45:
                canvas.showPage()
                canvas.setFont("Helvetica", 11)
                y = 745
            clean = " ".join(line.split())[:100]
            canvas.drawString(45, y, clean)
            y -= 15
    canvas.save()
    return out.getvalue()


def _checklist_xlsx(items):
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Checklist"
    sheet.append(("Carpeta", "Ítem", "Estado"))
    for item in items:
        sheet.append((item.get_folder_display(), item.name, item.get_status_display()))
        sheet.cell(sheet.max_row, 2).data_type = "s"  # Never treat user-supplied names as formulas.
    out = BytesIO()
    workbook.save(out)
    return out.getvalue()


def export_zip(project, *, draft):
    data = progress(project)
    if not draft and not data["can_export_final"]:
        raise DossierConflict("La emisión final requiere al menos un ítem y el 100 % de ítems validados.")
    items = list(DossierItem.objects.filter(project=project, active=True).prefetch_related("supports", "ndt_tests"))
    label = "BORRADOR INCOMPLETO" if draft and not data["can_export_final"] else ("BORRADOR" if draft else "DOSSIER VALIDADO")
    out = TemporaryFile(mode="w+b")
    try:
        with ZipFile(out, mode="w", compression=ZIP_DEFLATED) as bundle:
            for folder in Folder:
                bundle.writestr(f"{FOLDER_PATHS[folder]}/", b"")
            for item in items:
                folder_path = PurePosixPath(FOLDER_PATHS[item.folder])
                latest = next(iter(item.supports.all()), None)
                reports = item.ndt_tests.all() if draft else latest_ndt_attempts(item)
                if latest:
                    _copy_pdf(bundle, str(folder_path / f"item-{item.pk}-soporte-{latest.pk}.pdf"), latest.file)
                for report in reports:
                    _copy_pdf(bundle, str(folder_path / f"item-{item.pk}-ndt-{report.pk}.pdf"), report.file)
            bundle.writestr("acta-resumen.pdf", _pdf_summary(label, data))
            bundle.writestr("checklist.xlsx", _checklist_xlsx(items))
        out.seek(0)
    except FileNotFoundError as exc:
        out.close()
        raise DossierConflict("Falta un archivo del dossier; vuelve a cargarlo antes de exportar.") from exc
    except Exception:
        out.close()
        raise
    return out, f"{label.replace(' ', '_')}_proyecto-{project.pk}.zip"


def _copy_pdf(bundle, path, file):
    with file.open("rb") as source, bundle.open(path, "w") as target:
        copyfileobj(source, target, 128 * 1024)
