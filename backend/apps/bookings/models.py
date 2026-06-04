"""
MVC – Model layer: Booking
"""
import uuid
from django.db import models
from django.conf import settings


class Booking(models.Model):
    STATUS_CHOICES = [
        ("pending",   "Ожидание"),
        ("confirmed", "Подтверждено"),
        ("cancelled", "Отменено"),
        ("completed", "Завершено"),
    ]
    PAYMENT_CHOICES = [
        ("card",    "Банковская карта"),
        ("invoice", "Счёт"),
        ("cash",    "Наличные"),
    ]

    id             = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student        = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="bookings",
    )
    course         = models.ForeignKey(
        "courses.Course",
        on_delete=models.CASCADE,
        related_name="bookings",
    )
    status         = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    payment_method = models.CharField(max_length=30, choices=PAYMENT_CHOICES, default="card")
    amount_paid    = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    notes          = models.TextField(blank=True, null=True)
    created_at     = models.DateTimeField(auto_now_add=True)
    updated_at     = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "bookings"
        unique_together = [("student", "course")]
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.student.full_name} → {self.course.title} [{self.status}]"
