from django.utils.dateparse import parse_date
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.pagination import LimitOffsetPagination
from accounts.models import User
from projects.access import accessible_projects
from .models import AuditEvent


class AuditSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.get_full_name", read_only=True)

    class Meta:
        model = AuditEvent
        fields = ("id", "project", "actor", "actor_name", "action", "entity_type", "entity_id", "details", "created_at")
        read_only_fields = fields


class AuditPagination(LimitOffsetPagination):
    default_limit = 50
    max_limit = 200


class AuditLog(ListAPIView):
    serializer_class = AuditSerializer
    pagination_class = AuditPagination

    def get_queryset(self):
        user = self.request.user
        q = self.request.query_params
        if not user.is_superuser and user.role not in {User.Role.QUALITY, User.Role.DIRECTOR, User.Role.MANAGEMENT, User.Role.RESIDENT}:
            raise PermissionDenied("Tu rol no puede consultar la bitácora general.")
        rows = AuditEvent.objects.filter(project__in=accessible_projects(user)).select_related("actor")
        if not user.is_superuser and user.role == User.Role.RESIDENT:
            rows = rows.filter(entity_type="cuts.cut")
        # A project log does not expose SST health concepts to users outside SST.
        rows = rows.exclude(action__startswith="sst.")
        for field in ("project", "actor", "entity_id"):
            if field in q:
                raw = q[field]
                if not raw.isascii() or not raw.isdecimal() or len(raw) > 18:
                    raise ValidationError({field: "Indica un identificador numérico válido."})
                rows = rows.filter(**{field: int(raw)})
        if "entity_type" in q:
            rows = rows.filter(entity_type=q["entity_type"])
        for param, operation in (("date_from", "gte"), ("date_to", "lte")):
            if param in q:
                try:
                    date = parse_date(q[param])
                except ValueError:
                    date = None
                if date is None:
                    raise ValidationError({param: "Usa AAAA-MM-DD."})
                rows = rows.filter(**{f"created_at__date__{operation}": date})
        return rows
