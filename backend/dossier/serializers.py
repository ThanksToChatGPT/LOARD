from rest_framework import serializers

from .models import CheckSupport, DossierItem, DossierMilestone, NDTTest, SIGDocument, WeldJoint

MAX_PDF_BYTES = 15 * 1024 * 1024


def validate_pdf(file):
    if file.size > MAX_PDF_BYTES:
        raise serializers.ValidationError("El PDF no puede superar 15 MB.")
    if not file.name.lower().endswith(".pdf") or file.read(5) != b"%PDF-":
        raise serializers.ValidationError("El soporte debe ser un archivo PDF válido.")
    file.seek(0)
    return file


class PDFSerializer(serializers.Serializer):
    file = serializers.FileField(validators=[validate_pdf])


class SIGDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = SIGDocument
        fields = ("id", "project", "code", "name", "version", "folder", "note", "current", "created_at", "author")
        read_only_fields = ("id", "project", "current", "created_at", "author")
        validators = []  # Version and project uniqueness is checked under the project lock.


class CheckSupportSerializer(serializers.ModelSerializer):
    class Meta:
        model = CheckSupport
        fields = ("id", "item", "author", "created_at")


class ItemSerializer(serializers.ModelSerializer):
    current_support = serializers.SerializerMethodField()

    class Meta:
        model = DossierItem
        fields = ("id", "folder", "name", "description", "sig_document", "status", "observation", "active", "current_support")
        read_only_fields = ("id", "status", "observation", "active", "current_support")

    def get_current_support(self, instance):
        supports = instance.supports.all()
        latest = next(iter(supports), None)
        return CheckSupportSerializer(latest).data if latest else None


class ReviewSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=(DossierItem.Status.VALIDATED, DossierItem.Status.OBSERVED)
    )
    reason = serializers.CharField(required=False, allow_blank=True, max_length=1000)

    def validate(self, attrs):
        if attrs["status"] == DossierItem.Status.OBSERVED and len(attrs.get("reason", "")) < 10:
            raise serializers.ValidationError({"reason": "Escribe un motivo de al menos 10 caracteres."})
        return attrs


class JointSerializer(serializers.ModelSerializer):
    class Meta:
        model = WeldJoint
        fields = ("id", "code", "description")
        validators = []


class NDTSerializer(serializers.ModelSerializer):
    item = serializers.IntegerField(source="item_id", min_value=1)

    class Meta:
        model = NDTTest
        fields = ("id", "joint", "item", "test_type", "report_number", "date", "laboratory", "result", "author", "created_at")
        read_only_fields = ("id", "joint", "author", "created_at")


class MilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = DossierMilestone
        fields = ("accepted_on", "reference")
