from django.urls import re_path

from . import compat_views as views

app_name = "dossier-compat"

urlpatterns = [
    re_path(r"^documentos-sig/?$", views.GlobalDocuments.as_view(), name="documents"),
    re_path(r"^proyectos/(?P<project_id>[0-9]+)/dossier/requisitos/?$", views.SpanishItems.as_view(), name="items"),
    re_path(r"^proyectos/(?P<project_id>[0-9]+)/dossier/requisitos/(?P<item_id>[0-9]+)/?$", views.SpanishItem.as_view(), name="item"),
    re_path(r"^requisitos/(?P<item_id>[0-9]+)/soportes/?$", views.SpanishItemSupport.as_view(), name="item-support"),
    re_path(r"^requisitos/(?P<item_id>[0-9]+)/revisiones/?$", views.SpanishItemReview.as_view(), name="item-review"),
    re_path(r"^requisitos/(?P<item_id>[0-9]+)/historial/?$", views.ItemHistory.as_view(), name="item-history"),
    re_path(r"^proyectos/(?P<project_id>[0-9]+)/juntas/?$", views.SpanishJoints.as_view(), name="joints"),
    re_path(r"^proyectos/(?P<project_id>[0-9]+)/ensayos/?$", views.SpanishTests.as_view(), name="ndt"),
    re_path(r"^proyectos/(?P<project_id>[0-9]+)/dossier/avance/?$", views.SpanishProgress.as_view(), name="progress"),
    re_path(r"^dossiers/(?P<project_id>[0-9]+)/actas-aceptadas/?$", views.SpanishMilestone.as_view(), name="milestone"),
    re_path(r"^dossiers/(?P<project_id>[0-9]+)/exportaciones/?$", views.SpanishExport.as_view(), name="export"),
]
