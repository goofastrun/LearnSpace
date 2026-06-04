from django.urls import path
from apps.courses.views import CourseListView, CourseDetailView

urlpatterns = [
    path("",            CourseListView.as_view()),   # /api/courses
    path("/",           CourseListView.as_view()),   # /api/courses/
    path("/<uuid:pk>",  CourseDetailView.as_view()), # /api/courses/<id>
]
