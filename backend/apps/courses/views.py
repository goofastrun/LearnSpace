"""
MVC – Controller layer: Course views
Handles /api/courses/* endpoints.
"""
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.courses.models import Course
from apps.courses.serializers import CourseSerializer, CourseCreateSerializer
from apps.users.views import IsAdmin, IsAdminOrInstructor


class CourseListView(APIView):
    def get_permissions(self):
        return [AllowAny()]

    def get(self, request):
        qs = Course.objects.select_related("instructor")
        role = getattr(request.user, "role", None) if request.user.is_authenticated else None

        if role not in {"admin", "instructor"}:
            qs = qs.filter(is_published=True)

        category = request.query_params.get("category")
        if category:
            qs = qs.filter(category=category)

        return Response(CourseSerializer(qs, many=True).data)

    def post(self, request):
        if not request.user.is_authenticated or request.user.role not in {"admin", "instructor"}:
            return Response({"detail": "Permission denied"}, status=403)

        serializer = CourseCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=400)

        course = serializer.save(instructor=request.user)
        return Response(CourseSerializer(course).data, status=status.HTTP_201_CREATED)


class CourseDetailView(APIView):
    def get_permissions(self):
        return [AllowAny()]

    def _get_course(self, pk):
        try:
            return Course.objects.select_related("instructor").get(pk=pk)
        except Course.DoesNotExist:
            return None

    def get(self, request, pk):
        course = self._get_course(pk)
        if not course:
            return Response({"detail": "Course not found"}, status=404)

        role = getattr(request.user, "role", None) if request.user.is_authenticated else None
        if not course.is_published and role not in {"admin", "instructor"}:
            return Response({"detail": "Course not found"}, status=404)

        return Response(CourseSerializer(course).data)

    def patch(self, request, pk):
        if not request.user.is_authenticated or request.user.role not in {"admin", "instructor"}:
            return Response({"detail": "Permission denied"}, status=403)

        course = self._get_course(pk)
        if not course:
            return Response({"detail": "Course not found"}, status=404)

        if request.user.role == "instructor" and course.instructor_id != request.user.id:
            return Response({"detail": "You can only edit your own courses"}, status=403)

        serializer = CourseCreateSerializer(course, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(CourseSerializer(course).data)
        return Response(serializer.errors, status=400)

    def delete(self, request, pk):
        if not request.user.is_authenticated or request.user.role != "admin":
            return Response({"detail": "Admin required"}, status=403)

        course = self._get_course(pk)
        if not course:
            return Response({"detail": "Course not found"}, status=404)
        course.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
