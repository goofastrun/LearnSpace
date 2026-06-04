from django.urls import path
from apps.users.views import UserListView, UserDetailView, DashboardStatsView, MeView
from apps.bookings.views import BookingListView

urlpatterns = [
    path("/stats/dashboard", DashboardStatsView.as_view()),
    path("/me/bookings",     BookingListView.as_view()),
    path("/me",              MeView.as_view()),
    path("/",                UserListView.as_view()),
    path("",                 UserListView.as_view()),
    path("/<uuid:pk>",       UserDetailView.as_view()),
]
