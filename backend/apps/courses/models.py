"""
MVC – Model layer: Course
"""
import uuid
from django.db import models
from django.conf import settings


class Course(models.Model):
    CATEGORY_CHOICES = [
        ("dev",    "Разработка"),
        ("design", "Дизайн"),
        ("data",   "Data"),
        ("mgmt",   "Менеджмент"),
        ("other",  "Другое"),
    ]

    id             = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title          = models.CharField(max_length=255)
    description    = models.TextField(blank=True, null=True)
    category       = models.CharField(max_length=50, choices=CATEGORY_CHOICES)
    instructor     = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="courses_teaching",
    )
    price          = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    max_slots      = models.IntegerField(default=20)
    start_date     = models.DateField()
    duration_weeks = models.IntegerField(default=4)
    is_published   = models.BooleanField(default=False)
    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "courses"
        ordering = ["start_date"]

    def __str__(self):
        return self.title

    @property
    def booked_count(self):
        return self.bookings.exclude(status="cancelled").count()

    @property
    def available_slots(self):
        return self.max_slots - self.booked_count
