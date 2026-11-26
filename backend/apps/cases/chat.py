"""
Cases App - Case chat (inbox + conversation)

GET  /api/cases/conversations/                  -> my conversations, latest activity first
GET  /api/cases/messages/unread-total/          -> {"unread": n} across all my conversations
GET  /api/cases/<case_id>/messages/?after=<id>  -> thread (all, or only messages newer than <id>)
POST /api/cases/<case_id>/messages/             -> send a message {"text": "..."}
GET  /api/cases/<case_id>/messages/unread/      -> {"unread": n} for one conversation

Rules:
- Only the client, the assigned lawyer and an admin (read-only) can see a chat.
- Sending is allowed only while the case is ASSIGNED or IN_PROGRESS.
- Every message stays in the database; resolved cases keep a read-only archive.
"""
from django.db.models import Count, F, IntegerField, Max, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from django.http import Http404
from django.shortcuts import get_object_or_404
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from .models import Case, CaseMessage
from .views import is_admin

MAX_MESSAGE_LENGTH = 2000
HISTORY_LIMIT = 200
INBOX_LIMIT = 100
# Add Case.Status.RESOLVED here if chat should stay open after a case is resolved.
CHAT_OPEN_STATUSES = (Case.Status.ASSIGNED, Case.Status.IN_PROGRESS)


class CaseMessageSerializer(serializers.ModelSerializer):
    sender_username = serializers.CharField(source="sender.username", read_only=True)
    sender_role = serializers.CharField(source="sender.role", read_only=True)

    class Meta:
        model = CaseMessage
        fields = (
            "id",
            "case",
            "sender",
            "sender_username",
            "sender_role",
            "text",
            "is_read",
            "created_at",
        )
        read_only_fields = fields


class MessageThrottle(UserRateThrottle):
    scope = "chat_message"
    rate = "60/min"


def get_case_for_chat(user, case_id):
    """Return the case, or 404 if this user is not part of it (hides its existence)."""
    case = get_object_or_404(
        Case.objects.select_related("client", "assigned_lawyer"), pk=case_id
    )
    allowed = is_admin(user) or user.id in (case.client_id, case.assigned_lawyer_id)
    if not allowed:
        raise Http404
    return case


def can_send(case, user):
    is_participant = user.id in (case.client_id, case.assigned_lawyer_id)
    return (
        is_participant
        and case.assigned_lawyer_id is not None
        and case.status in CHAT_OPEN_STATUSES
    )


def case_summary(case):
    lawyer = case.assigned_lawyer
    return {
        "id": case.id,
        "title": case.title,
        "status": case.status,
        "category": case.category,
        "city": case.city,
        "client_id": case.client_id,
        "client_username": case.client.username,
        "lawyer_id": case.assigned_lawyer_id,
        "lawyer_username": lawyer.username if lawyer else None,
    }


class CaseMessagesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_throttles(self):
        # Only sending is rate limited; polling for new messages is not.
        return [MessageThrottle()] if self.request.method == "POST" else []

    def get(self, request, case_id):
        case = get_case_for_chat(request.user, case_id)
        qs = case.messages.select_related("sender")

        after = request.query_params.get("after", "")
        has_after = after.isdigit()
        if has_after:
            messages = list(qs.filter(id__gt=int(after)).order_by("id")[:HISTORY_LIMIT])
        else:
            messages = list(qs.order_by("-id")[:HISTORY_LIMIT])[::-1]

        admin = is_admin(request.user)
        # Opening the chat (or receiving new messages while it is open) marks them as read.
        if not admin and (messages or not has_after):
            case.messages.filter(is_read=False).exclude(sender=request.user).update(is_read=True)

        # Highest message of mine that the other person has read (for the double tick).
        seen_up_to = 0
        if not admin:
            seen_up_to = (
                case.messages.filter(sender=request.user, is_read=True)
                .aggregate(last=Max("id"))["last"]
                or 0
            )

        return Response(
            {
                "case": case_summary(case),
                "messages": CaseMessageSerializer(messages, many=True).data,
                "can_send": can_send(case, request.user),
                "seen_up_to": seen_up_to,
            }
        )

    def post(self, request, case_id):
        case = get_case_for_chat(request.user, case_id)

        if not can_send(case, request.user):
            return Response(
                {"error": "This conversation is closed. Messages can only be sent while a lawyer is assigned and the case is not resolved."},
                status=403,
            )

        text = request.data.get("text")
        if not isinstance(text, str) or not text.strip():
            return Response({"error": "Message cannot be empty."}, status=400)
        text = text.strip()
        if len(text) > MAX_MESSAGE_LENGTH:
            return Response(
                {"error": f"Message is too long (maximum {MAX_MESSAGE_LENGTH} characters)."},
                status=400,
            )

        message = CaseMessage.objects.create(case=case, sender=request.user, text=text)
        return Response(CaseMessageSerializer(message).data, status=201)


class CaseUnreadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, case_id):
        case = get_case_for_chat(request.user, case_id)
        if is_admin(request.user):
            return Response({"unread": 0})
        unread = case.messages.filter(is_read=False).exclude(sender=request.user).count()
        return Response({"unread": unread})


class ConversationListView(APIView):
    """Inbox: every case of mine that has an assigned lawyer, newest activity first."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        admin = is_admin(user)

        cases = Case.objects.select_related("client", "assigned_lawyer").filter(
            assigned_lawyer__isnull=False
        )
        if not admin:
            cases = cases.filter(Q(client=user) | Q(assigned_lawyer=user))

        last = CaseMessage.objects.filter(case=OuterRef("pk")).order_by("-id")
        unread = (
            CaseMessage.objects.filter(case=OuterRef("pk"), is_read=False)
            .exclude(sender=user)
            .order_by()
            .values("case")
            .annotate(n=Count("id"))
            .values("n")
        )
        cases = cases.annotate(
            last_text=Subquery(last.values("text")[:1]),
            last_at=Subquery(last.values("created_at")[:1]),
            last_sender=Subquery(last.values("sender_id")[:1]),
            unread_count=Coalesce(Subquery(unread, output_field=IntegerField()), 0),
        ).order_by(F("last_at").desc(nulls_last=True), "-updated_at")

        items, total_unread = [], 0
        for c in cases[:INBOX_LIMIT]:
            other = c.assigned_lawyer if c.client_id == user.id else c.client
            unread_n = 0 if admin else c.unread_count
            total_unread += unread_n
            items.append(
                {
                    "case_id": c.id,
                    "title": c.title,
                    "status": c.status,
                    "category": c.category,
                    "other": {"id": other.id, "username": other.username, "role": other.role},
                    "last_message": None
                    if c.last_at is None
                    else {
                        "text": (c.last_text or "")[:120],
                        "created_at": c.last_at,
                        "mine": c.last_sender == user.id,
                    },
                    "unread": unread_n,
                    "can_send": can_send(c, user),
                }
            )
        return Response({"conversations": items, "unread_total": total_unread})


class UnreadTotalView(APIView):
    """Lightweight endpoint for the navbar badge."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        if is_admin(user):
            return Response({"unread": 0})
        unread = (
            CaseMessage.objects.filter(is_read=False)
            .filter(Q(case__client=user) | Q(case__assigned_lawyer=user))
            .exclude(sender=user)
            .count()
        )
        return Response({"unread": unread})