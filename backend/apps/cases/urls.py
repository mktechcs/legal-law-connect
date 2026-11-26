"""
Cases App - URL Routes
"""
from django.urls import path

from .chat import CaseMessagesView, CaseUnreadView
from .views import CaseDetailView, CaseListCreateView, ClassifyCaseView, CaseStatsView

urlpatterns = [
    path("", CaseListCreateView.as_view(), name="case-list-create"),
    path("classify/", ClassifyCaseView.as_view(), name="case-classify"),
    path("stats/", CaseStatsView.as_view(), name="case-stats"),
    path("<int:pk>/", CaseDetailView.as_view(), name="case-detail"),
    path("<int:case_id>/messages/", CaseMessagesView.as_view(), name="case-messages"),
    path("<int:case_id>/messages/unread/", CaseUnreadView.as_view(), name="case-messages-unread"),
]