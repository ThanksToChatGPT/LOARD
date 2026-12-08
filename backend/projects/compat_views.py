from rest_framework.response import Response
from .views import ProjectViewSet


class SpanishProjects(ProjectViewSet):
    def list(self, request, *args, **kwargs):
        return Response([
            {"id": p.id, "codigo": p.code, "nombre": p.name, "fecha_inicio_contrato": p.contract_start,
             "fecha_fin_contrato": p.contract_end, "activo": p.active}
            for p in self.get_queryset().order_by("code")
        ])
