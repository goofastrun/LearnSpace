from django.urls import path
from apps.bookings.views import BookingListView, BookingStatusView, BookingDeleteView

urlpatterns = [
    path("",                      BookingListView.as_view()),   # /api/bookings
    path("/",                     BookingListView.as_view()),   # /api/bookings/
    path("/<uuid:pk>/status",     BookingStatusView.as_view()),
    path("/<uuid:pk>",            BookingDeleteView.as_view()),
]
