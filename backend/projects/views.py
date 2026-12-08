from decimal import Decimal
from django.db.models import Sum
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied
from rest_framework.views import APIView

from accounts.models import User
from cuts.models import ActivityEntry, Cut

from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ReadOnlyModelViewSet

from .access import accessible_projects
from .serializers import ActivitySerializer, FrontSerializer, ProjectSerializer, SupplySerializer, WorkerSerializer


class ProjectViewSet(ReadOnlyModelViewSet):
    serializer_class = ProjectSerializer

    def get_queryset(self):
        return accessible_projects(self.request.user)

    @action(detail=True)
    def catalogs(self, request, pk=None):
        project = self.get_object()
        return Response({
            "fronts": FrontSerializer(project.fronts.all(), many=True).data,
            "activities": ActivitySerializer(project.activities.all(), many=True).data,
            "workers": WorkerSerializer(project.workers.all(), many=True).data,
            "supplies": SupplySerializer(project.supplies.all(), many=True).data,
        })


def summarize_project(project, today):
    approved = Cut.objects.filter(project=project, status=Cut.Status.APPROVED, period_end__lte=today)
    approved_amounts = dict(ActivityEntry.objects.filter(cut__in=approved)
                            .values("activity_id").annotate(total=Sum("quantity"))
                            .values_list("activity_id", "total"))
    rows = []
    for activity in project.activities.order_by("code"):
        qty = approved_amounts.get(activity.pk, Decimal("0"))
        percent = qty * 100 / activity.planned_quantity
        rows.append({"activity": activity.pk, "code": activity.code, "name": activity.name, "unit": activity.unit,
                     "approved_quantity": str(qty), "planned_quantity": str(activity.planned_quantity),
                     "progress": float(round(percent, 2)), "_fraction": min(percent, Decimal("100"))})
    progress = float(round(sum((row.pop("_fraction") for row in rows), Decimal("0")) / len(rows), 2)) if rows else None
    elapsed = None
    if project.contract_start and project.contract_end:
        days = (project.contract_end - project.contract_start).days + 1
        passed = (today - project.contract_start).days + 1
        elapsed = round(max(0, min(passed, days)) * 100 / days, 2)
    from dossier.services import progress as dossier_progress

    progress_data = dossier_progress(project)
    return {"id": project.pk, "code": project.code, "name": project.name,
            "contract_start": project.contract_start, "contract_end": project.contract_end,
            "physical_progress": progress, "contract_time_elapsed": elapsed,
            "behind_schedule": progress < elapsed if progress is not None and elapsed is not None else None,
            "approved_cuts": approved.count(), "activities": rows, "dossier": progress_data}


class ProgressDashboard(APIView):
    def get(self, request, project_id=None):
        from django.shortcuts import get_object_or_404

        if not request.user.is_superuser and request.user.role not in {User.Role.DIRECTOR, User.Role.MANAGEMENT}:
            raise PermissionDenied("El tablero está disponible para Dirección y Gerencia.")
        projects = accessible_projects(request.user)
        today = timezone.localdate()
        if project_id is not None:
            return Response(summarize_project(get_object_or_404(projects, pk=project_id), today))
        return Response([summarize_project(project, today) for project in projects.order_by("code")])
