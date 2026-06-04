"""
MVC – Controller layer: URL routing
Maps URL prefixes to app-level routers.
"""
from django.urls import path, include

# Префиксы БЕЗ trailing slash — APPEND_SLASH=False
urlpatterns = [
    path("api/auth/",     include("apps.users.urls")),
    path("api/courses",   include("apps.courses.urls")),
    path("api/bookings",  include("apps.bookings.urls")),
    path("api/users",     include("apps.users.admin_urls")),
    path("api/health",    include("apps.users.health_urls")),
]
