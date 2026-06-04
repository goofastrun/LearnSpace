"""
MVC – View layer: Booking serializers
"""
from rest_framework import serializers
from apps.bookings.models import Booking


class StudentBriefSerializer(serializers.Serializer):
    id              = serializers.UUIDField()
    full_name       = serializers.CharField()
    email           = serializers.EmailField()
    avatar_initials = serializers.CharField(allow_null=True)


class CourseBriefSerializer(serializers.Serializer):
    id       = serializers.UUIDField()
    title    = serializers.CharField()
    category = serializers.CharField()


class BookingSerializer(serializers.ModelSerializer):
    student = StudentBriefSerializer(read_only=True)
    course  = CourseBriefSerializer(read_only=True)

    class Meta:
        model  = Booking
        fields = [
            "id", "student", "course", "status",
            "payment_method", "amount_paid", "notes",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at", "amount_paid"]


class BookingCreateSerializer(serializers.Serializer):
    course_id      = serializers.UUIDField()
    payment_method = serializers.ChoiceField(choices=["card", "invoice", "cash"], default="card")
    notes          = serializers.CharField(required=False, allow_blank=True, default="")


class BookingStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["pending", "confirmed", "cancelled", "completed"])
