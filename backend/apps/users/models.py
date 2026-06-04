"""
MVC – Model layer: User
Custom Django user model with role-based access.
"""
import uuid
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models


class UserManager(BaseUserManager):
    def create_user(self, email, username, full_name, password=None, role="student", **extra):
        if not email:
            raise ValueError("Email is required")
        email = self.normalize_email(email)
        user = self.model(
            email=email,
            username=username,
            full_name=full_name,
            role=role,
            **extra,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, username, full_name, password=None, **extra):
        return self.create_user(email, username, full_name, password, role="admin", **extra)


class User(AbstractBaseUser):
    ROLE_CHOICES = [
        ("admin",      "Администратор"),
        ("instructor", "Преподаватель"),
        ("student",    "Студент"),
    ]

    id               = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email            = models.EmailField(unique=True)
    username         = models.CharField(max_length=100, unique=True)
    full_name        = models.CharField(max_length=255)
    role             = models.CharField(max_length=20, choices=ROLE_CHOICES, default="student")
    is_active        = models.BooleanField(default=True)
    avatar_initials  = models.CharField(max_length=4, blank=True, null=True)
    created_at       = models.DateTimeField(auto_now_add=True)
    updated_at       = models.DateTimeField(auto_now=True)

    # Required by Django auth
    is_staff         = models.BooleanField(default=False)

    USERNAME_FIELD  = "email"
    REQUIRED_FIELDS = ["username", "full_name"]

    objects = UserManager()

    class Meta:
        db_table = "users"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.full_name} <{self.email}> [{self.role}]"

    @property
    def is_admin(self):
        return self.role == "admin"

    @property
    def is_instructor(self):
        return self.role == "instructor"

    @property
    def is_student(self):
        return self.role == "student"
