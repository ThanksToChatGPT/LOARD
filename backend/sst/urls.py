from django.urls import path

from .views import CourseCertificate, WorkerCourses, WorkerDetail, WorkerFitness, WorkerList, WorkerRequirements

app_name = "sst"
urlpatterns = [
    path("workers/", WorkerList.as_view(), name="worker-list"),
    path("workers/<int:worker_id>/", WorkerDetail.as_view(), name="worker-detail"),
    path("workers/<int:worker_id>/courses/", WorkerCourses.as_view(), name="worker-course"),
    path("workers/<int:worker_id>/fitness/", WorkerFitness.as_view(), name="worker-fitness"),
    path("workers/<int:worker_id>/requirements/", WorkerRequirements.as_view(), name="worker-requirements"),
    path("workers/<int:worker_id>/courses/<int:course_id>/certificate/", CourseCertificate.as_view(), name="course-certificate"),
]
