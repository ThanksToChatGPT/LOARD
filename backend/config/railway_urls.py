from django.conf import settings
from django.http import FileResponse, Http404
from django.urls import re_path
from django.views.decorators.http import require_safe

from .urls import urlpatterns as api_and_admin


@require_safe
def react_app(request):
    index = settings.FRONTEND_DIST / "index.html"
    if not index.is_file():
        raise Http404("La compilación del frontend no está disponible.")
    response = FileResponse(index.open("rb"), content_type="text/html")
    response["Cache-Control"] = "no-cache"
    return response


# Requests under the API, admin or static paths never fall back to HTML.
urlpatterns = [
    *api_and_admin,
    re_path(r"^(?!(?:api|admin|static|assets|media|healthz)(?:/|$)).*$", react_app),
]
