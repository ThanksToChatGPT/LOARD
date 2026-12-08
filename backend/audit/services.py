from .models import AuditEvent


def record_event(*, project, actor, action, entity, details=None):
    return AuditEvent.objects.create(
        project=project, actor=actor, action=action,
        entity_type=entity._meta.label_lower, entity_id=entity.pk, details=details or {},
    )
