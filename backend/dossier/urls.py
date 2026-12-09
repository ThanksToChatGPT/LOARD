from django.urls import include, path

from . import views

app_name = "dossier"

urlpatterns = [
    path("projects/<int:project_id>/dossier/", include([
        path("documents/", views.DocumentsView.as_view(), name="documents"),
        path("documents/<int:document_id>/history/", views.DocumentHistoryView.as_view(), name="document-history"),
        path("items/", views.ItemsView.as_view(), name="items"),
        path("items/<int:item_id>/", views.ItemView.as_view(), name="item"),
        path("items/<int:item_id>/support/", views.ItemSupportView.as_view(), name="item-support"),
        path("items/<int:item_id>/review/", views.ItemReviewView.as_view(), name="item-review"),
        path("joints/", views.JointsView.as_view(), name="joints"),
        path("joints/<int:joint_id>/ndt/", views.JointTestsView.as_view(), name="joint-tests"),
        path("progress/", views.ProgressView.as_view(), name="progress"),
        path("milestone/", views.MilestoneView.as_view(), name="milestone"),
        path("export/", views.ExportView.as_view(), name="export"),
        path("files/<str:kind>/<int:file_id>/", views.DownloadView.as_view(), name="file"),
    ])),
]
