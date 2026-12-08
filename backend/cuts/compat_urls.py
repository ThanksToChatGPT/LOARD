from django.urls import re_path
from .compat_views import SpanishCutViewSet, DownloadSupport

urlpatterns = [
    re_path(r"^proyectos/(?P<project_id>[0-9]{1,18})/cortes/?$", SpanishCutViewSet.as_view({"get": "list", "post": "create"})),
    re_path(r"^cortes/(?P<pk>[0-9]{1,18})/?$", SpanishCutViewSet.as_view({"get": "retrieve"})),
    re_path(r"^cortes/(?P<pk>[0-9]{1,18})/versiones/?$", SpanishCutViewSet.as_view({"get": "history", "post": "update"})),
    re_path(r"^cortes/(?P<pk>[0-9]{1,18})/soportes/?$", SpanishCutViewSet.as_view({"get": "supports", "post": "supports"})),
    re_path(r"^cortes/(?P<pk>[0-9]{1,18})/soportes/(?P<support_id>[0-9]{1,18})/?$", SpanishCutViewSet.as_view({"delete": "support_detail"})),
    re_path(r"^cortes/(?P<pk>[0-9]{1,18})/revisiones/?$", SpanishCutViewSet.as_view({"post": "decision"})),
    re_path(r"^soportes/(?P<support_id>[0-9]{1,18})/archivo/?$", DownloadSupport.as_view()),
]
