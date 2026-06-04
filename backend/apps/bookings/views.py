"""
MVC – Controller layer: Booking views
Handles /api/bookings/* endpoints.
"""
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.bookings.models import Booking
from apps.bookings.serializers import BookingSerializer, BookingCreateSerializer, BookingStatusSerializer
from apps.courses.models import Course
from apps.users.views import IsAdmin


class BookingListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Booking.objects.select_related("student", "course__instructor")
        role = request.user.role

        if role == "student":
            qs = qs.filter(student=request.user)
        elif role == "instructor":
            qs = qs.filter(course__instructor=request.user)
        # admin sees all

        status_filter = request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)

        return Response(BookingSerializer(qs, many=True).data)

    def post(self, request):
        if request.user.role not in {"student", "admin"}:
            return Response({"detail": "Only students can book courses"}, status=403)

        serializer = BookingCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=400)

        data = serializer.validated_data
        course_id = data["course_id"]

        try:
            course = Course.objects.get(pk=course_id, is_published=True)
        except Course.DoesNotExist:
            return Response({"detail": "Course not found or not available"}, status=404)

        if Booking.objects.filter(student=request.user, course=course).exists():
            return Response({"detail": "You are already booked for this course"}, status=409)

        if course.booked_count >= course.max_slots:
            return Response({"detail": "No available slots for this course"}, status=409)

        booking = Booking.objects.create(
            student=request.user,
            course=course,
            payment_method=data["payment_method"],
            amount_paid=course.price,
            notes=data.get("notes", ""),
        )
        booking.refresh_from_db()
        booking = Booking.objects.select_related("student", "course__instructor").get(pk=booking.pk)
        return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class BookingStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        try:
            booking = Booking.objects.select_related("student", "course__instructor").get(pk=pk)
        except Booking.DoesNotExist:
            return Response({"detail": "Booking not found"}, status=404)

        serializer = BookingStatusSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=400)

        new_status = serializer.validated_data["status"]
        role = request.user.role

        if role == "student":
            if booking.student_id != request.user.id:
                return Response({"detail": "Not your booking"}, status=403)
            if new_status != "cancelled":
                return Response({"detail": "Students can only cancel bookings"}, status=403)
        elif role == "instructor":
            if booking.course.instructor_id != request.user.id:
                return Response({"detail": "Not your course"}, status=403)
        # admin — без ограничений

        booking.status = new_status
        booking.save()
        return Response(BookingSerializer(booking).data)


class BookingDeleteView(APIView):
    permission_classes = [IsAdmin]

    def delete(self, request, pk):
        try:
            booking = Booking.objects.get(pk=pk)
        except Booking.DoesNotExist:
            return Response({"detail": "Booking not found"}, status=404)
        booking.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
