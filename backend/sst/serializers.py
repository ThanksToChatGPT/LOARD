from pathlib import Path

from django.utils import timezone
from rest_framework import serializers

from .models import CourseRecord, CourseType, MedicalFitness


class StrictSerializerMixin:
    def to_internal_value(self, data):
        if hasattr(data, "keys") and set(data.keys()) - set(self.fields):
            raise serializers.ValidationError({"detail": "La solicitud contiene campos no admitidos."})
        return super().to_internal_value(data)


class DatedRecordMixin(StrictSerializerMixin):
    def validate(self, attrs):
        if attrs["issued_on"] > timezone.localdate():
            raise serializers.ValidationError({"issued_on": "La fecha de expedición no puede estar en el futuro."})
        if attrs["expires_on"] < attrs["issued_on"]:
            raise serializers.ValidationError({"expires_on": "El vencimiento debe ser igual o posterior a la expedición."})
        return attrs


class CourseInput(DatedRecordMixin, serializers.Serializer):
    kind = serializers.ChoiceField(choices=CourseType.choices)
    issuer = serializers.CharField(max_length=160)
    issued_on = serializers.DateField()
    expires_on = serializers.DateField()
    certificate = serializers.FileField(required=False, max_length=160)
    replaces = serializers.IntegerField(min_value=1, required=False, allow_null=True)

    def validate_certificate(self, file):
        if file.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("El certificado debe pesar máximo 10 MB.")
        signatures = {".pdf": b"%PDF-", ".png": b"\x89PNG\r\n\x1a\n",
                      ".jpg": b"\xff\xd8\xff", ".jpeg": b"\xff\xd8\xff"}
        signature = signatures.get(Path(file.name).suffix.lower())
        prefix = file.read(8)
        file.seek(0)
        if not signature or not prefix.startswith(signature):
            raise serializers.ValidationError("Sube un certificado PDF, PNG o JPG válido.")
        return file


class FitnessInput(DatedRecordMixin, serializers.Serializer):
    concept = serializers.ChoiceField(choices=MedicalFitness.Concept.choices)
    issued_on = serializers.DateField()
    expires_on = serializers.DateField()


class RequirementsInput(StrictSerializerMixin, serializers.Serializer):
    kinds = serializers.ListField(child=serializers.ChoiceField(choices=CourseType.choices))

    def validate_kinds(self, value):
        if len(value) != len(set(value)):
            raise serializers.ValidationError("No repitas cursos obligatorios.")
        return value


class CourseOutput(serializers.ModelSerializer):
    has_certificate = serializers.SerializerMethodField()
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)

    class Meta:
        model = CourseRecord
        fields = ["id", "kind", "kind_label", "issuer", "issued_on", "expires_on", "has_certificate", "replaces", "recorded_by", "recorded_at"]

    def get_has_certificate(self, instance):
        return bool(instance.certificate)


class FitnessOutput(serializers.ModelSerializer):
    class Meta:
        model = MedicalFitness
        fields = ["id", "concept", "issued_on", "expires_on", "recorded_by", "recorded_at"]
