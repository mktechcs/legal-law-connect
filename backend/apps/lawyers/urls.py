"""
Lawyers App - URL Routes
"""
from django.urls import path

from .views import (
    AdminLawyerListView,
    LawyerDetailView,
    LawyerListCreateView,
    MyLawyerProfileView,
    VerifyLawyerView,
)

urlpatterns = [
    path("", LawyerListCreateView.as_view(), name="lawyer-list-create"),
    path("all/", AdminLawyerListView.as_view(), name="lawyer-admin-list"),
    path("me/", MyLawyerProfileView.as_view(), name="lawyer-me"),
    path("<int:pk>/", LawyerDetailView.as_view(), name="lawyer-detail"),
    path("<int:pk>/verify/", VerifyLawyerView.as_view(), name="lawyer-verify"),
]