"""
MVC – View layer: Course serializers
"""
from rest_framework import serializers
from apps.courses.models import Course


class InstructorBriefSerializer(serializers.Serializer):
    id              = serializers.UUIDField()
    full_name       = serializers.CharField()
    avatar_initials = serializers.CharField(allow_null=True)


class CourseSerializer(serializers.ModelSerializer):
    instructor   = InstructorBriefSerializer(read_only=True)
    booked_count = serializers.IntegerField(read_only=True)

    class Meta:
        model  = Course
        fields = [
            "id", "title", "description", "category", "instructor",
            "price", "max_slots", "booked_count", "start_date",
            "duration_weeks", "is_published", "created_at",
        ]
        read_only_fields = ["id", "created_at", "booked_count"]


class CourseCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Course
        fields = [
            "title", "description", "category", "price",
            "max_slots", "start_date", "duration_weeks", "is_published",
        ]

    def validate_category(self, value):
        allowed = {"dev", "design", "data", "mgmt", "other"}
        if value not in allowed:
            raise serializers.ValidationError(f"Category must be one of: {', '.join(allowed)}")
        return value
