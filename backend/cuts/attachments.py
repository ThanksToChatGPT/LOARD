from pathlib import Path
from uuid import uuid4

from rest_framework import serializers

MIME_TYPES = {
    ".pdf": ("application/pdf", b"%PDF-"),
    ".jpg": ("image/jpeg", b"\xff\xd8\xff"),
    ".jpeg": ("image/jpeg", b"\xff\xd8\xff"),
    ".png": ("image/png", b"\x89PNG\r\n\x1a\n"),
}


def validate_attachment(upload):
    ext = Path(upload.name).suffix.lower()
    rule = MIME_TYPES.get(ext)
    if not rule or upload.size > 15 * 1024 * 1024:
        raise serializers.ValidationError("Sube PDF, JPG o PNG de máximo 15 MB.")
    head = upload.read(len(rule[1]))
    upload.seek(0)
    if head != rule[1]:
        raise serializers.ValidationError("El contenido no coincide con el formato del archivo.")
    return rule[0]


def private_path(instance, filename):
    return f"private/cuts/{instance.cut_id}/{uuid4().hex}{Path(filename).suffix.lower()}"
