from django.db import DatabaseError, connection
from django.http import JsonResponse
from django.views.decorators.http import require_safe
from django.contrib import admin
from django.urls import include, path, re_path
from rest_framework.routers import DefaultRouter

from cuts.views import CutViewSet
from accounts.views import LoginView, CurrentSessionView
from projects.compat_views import SpanishProjects
from projects.views import ProgressDashboard, ProjectViewSet

router = DefaultRouter()
router.register("projects", ProjectViewSet, basename="project")
router.register("cuts", CutViewSet, basename="cut")
@require_safe
def health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except DatabaseError:
        return JsonResponse({"status": "unavailable"}, status=503)
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("healthz/", health),
    path("api/", include("audit.urls")),
    path("api/", include("cuts.compat_urls")),
    path("api/", include("sst.compat_urls")),
    path("api/", include("dossier.compat_urls")),
    re_path(r"^api/sesiones/?$", LoginView.as_view()),
    re_path(r"^api/sesiones/actual/?$", CurrentSessionView.as_view()),
    re_path(r"^api/proyectos/?$", SpanishProjects.as_view({"get": "list"})),
    re_path(r"^api/proyectos/(?P<project_id>[0-9]{1,18})/tablero/?$", ProgressDashboard.as_view()),
    path("api/", include("dossier.urls")),
    path("api/sst/", include("sst.urls")),
    path("api/dashboard/", ProgressDashboard.as_view()),
    path("api/dashboard/<int:project_id>/", ProgressDashboard.as_view()),
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/", include(router.urls)),
]
admin.site.site_header = "Loard · Administración"
admin.site.site_title = "Loard"
