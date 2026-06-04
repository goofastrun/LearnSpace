"""
MVC – View layer: User serializers
DRF serializers define the shape of request/response data.
"""
from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


def make_initials(full_name: str) -> str:
    parts = full_name.strip().split()
    if len(parts) >= 2:
        return (parts[0][0] + parts[1][0]).upper()
    return full_name[:2].upper()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    role     = serializers.ChoiceField(choices=["student", "instructor", "admin"], default="student")

    class Meta:
        model  = User
        fields = ["email", "username", "full_name", "password", "role"]

    def validate_username(self, value):
        if len(value) < 3:
            raise serializers.ValidationError("Username must be at least 3 characters")
        return value.lower()

    def create(self, validated_data):
        name = validated_data.get("full_name", "")
        validated_data["avatar_initials"] = make_initials(name)
        return User.objects.create_user(**validated_data)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = ["id", "email", "username", "full_name", "role", "is_active",
                  "avatar_initials", "created_at"]
        read_only_fields = ["id", "created_at"]


class UserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = ["full_name", "avatar_initials"]


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = ["full_name", "role", "is_active"]
