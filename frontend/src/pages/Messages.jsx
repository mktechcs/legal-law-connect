/**
 * Messages
 * Inbox + conversation page shared by clients and lawyers.
 *   /messages            -> inbox
 *   /messages/:caseId    -> inbox + open conversation
 * Every message is stored in the database. A conversation stays readable
 * (read-only) after the case is resolved.
 */
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import apiClient from "../api/client";
import AppNav from "../components/AppNav";

const POLL_THREAD_MS = 4000;
const POLL_LIST_MS = 10000;
const MAX_LENGTH = 2000;

const STATUS_STYLES = {
  PENDING: "bg-yellow-500/20 text-yellow-300",
  ASSIGNED: "bg-blue-500/20 text-blue-300",
  IN_PROGRESS: "bg-purple-500/20 text-purple-300",
  RESOLVED: "bg-green-500/20 text-green-300",
  CLOSED: "bg-gray-500/20 text-gray-300",
};

const STATUS_LABELS = {
  PENDING: "Pending",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

function titleCase(value) {
  return value ? value.charAt(0) + value.slice(1).toLowerCase() : "";
}

function sameDay(a, b) {
  const x = new Date(a);
  const y = new Date(b);
  return (
    x.getFullYear() === y.getFullYear() &&
    x.getMonth() === y.getMonth() &&
    x.getDate() === y.getDate()
  );
}

function dayLabel(iso) {
  const d = new Date(iso);
  const now = new Date();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
}

function clockTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function listTime(iso) {
  const d = new Date(iso);
  return sameDay(d, new Date())
    ? clockTime(iso)
    : d.toLocaleDateString([], { day: "numeric", month: "short" });
}

function mergeMessages(prev, incoming) {
  if (!incoming.length) return prev;
  const seen = new Set(prev.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  return fresh.length ? [...prev, ...fresh].sort((a, b) => a.id - b.id) : prev;
}

function Avatar({ name }) {
  return (
    <div className="w-10 h-10 text-sm rounded-full bg-[#D4AF37]/20 text-[#D4AF37] font-bold flex items-center justify-center shrink-0">
      {(name || "?").slice(0, 2).toUpperCase()}
    </div>
  );
}

function StatusBadge({ status }) {
  return (
    <span className={`text-[10px] px-2.5 py-1 rounded-full font-medium ${STATUS_STYLES[status] || STATUS_STYLES.CLOSED}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

function ConversationItem({ c, active, onClick }) {
  const archived = c.status === "RESOLVED" || c.status === "CLOSED";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left px-4 py-3 flex gap-3 border-b border-white/5 transition ${
        active ? "bg-white/10" : "hover:bg-white/5"
      }`}
    >
      <Avatar name={c.other.username} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold text-sm truncate">{c.other.username}</p>
          <span className="text-[10px] text-white/40 shrink-0">
            {c.last_message ? listTime(c.last_message.created_at) : ""}
          </span>
        </div>
        <p className="text-[11px] text-[#D4AF37]/80 truncate">{c.title}</p>
        <div className="flex items-center justify-between gap-2 mt-0.5">
          <p className="text-xs text-white/50 truncate">
            {c.last_message
              ? `${c.last_message.mine ? "You: " : ""}${c.last_message.text}`
              : "No messages yet"}
          </p>
          {c.unread > 0 && (
            <span className="bg-[#D4AF37] text-[#0A2540] text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shrink-0">
              {c.unread}
            </span>
          )}
        </div>
        {archived && <span className="text-[10px] text-white/30">Archived</span>}
      </div>
    </button>
  );
}

function EmptyThread() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
      <div className="text-5xl mb-4">💬</div>
      <h2 className="text-lg font-semibold">Select a conversation</h2>
      <p className="text-white/40 text-sm mt-1 max-w-xs">
        Choose a case from the list to read and send messages.
      </p>
    </div>
  );
}

function ChatThread({ caseId, onActivity }) {
  const navigate = useNavigate();
  const me = JSON.parse(localStorage.getItem("user") || "{}");

  const [info, setInfo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [canSend, setCanSend] = useState(false);
  const [seenUpTo, setSeenUpTo] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const lastIdRef = useRef(0);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const stickRef = useRef(true); // keep the view at the bottom unless the user scrolled up
  const failedRef = useRef(false);

  const load = useCallback(
    async (initial) => {
      if (!initial && failedRef.current) return;
      try {
        const res = await apiClient.get(`/cases/${caseId}/messages/`, {
          params: initial ? {} : { after: lastIdRef.current },
        });
        const { case: caseInfo, messages: incoming = [], can_send, seen_up_to } = res.data;
        setInfo(caseInfo);
        setCanSend(Boolean(can_send));
        setSeenUpTo(seen_up_to || 0);
        if (incoming.length) {
          lastIdRef.current = Math.max(lastIdRef.current, incoming[incoming.length - 1].id);
        }
        setMessages((prev) => mergeMessages(initial ? [] : prev, incoming));
        setLoaded(true);
        setError("");
        failedRef.current = false;
        if (initial || incoming.length) {
          window.dispatchEvent(new Event("llc:unread-changed"));
          if (onActivity) onActivity();
        }
      } catch (err) {
        if (initial) {
          failedRef.current = true;
          setError(
            err.response?.status === 404
              ? "This conversation was not found, or you do not have access to it."
              : "Could not load the conversation. Please try again."
          );
        }
      }
    },
    [caseId, onActivity]
  );

  useEffect(() => {
    lastIdRef.current = 0;
    stickRef.current = true;
    failedRef.current = false;
    setLoaded(false);
    setMessages([]);
    setInfo(null);
    setError("");
    load(true);
    const timer = setInterval(() => {
      if (!document.hidden) load(false);
    }, POLL_THREAD_MS);
    return () => clearInterval(timer);
  }, [load]);

  // Keep the newest message in view
  useEffect(() => {
    const el = listRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, loaded]);

  // Grow the message box with its content (max 120px)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  function handleScroll() {
    const el = listRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  async function handleSend(e) {
    if (e) e.preventDefault();
    const body = text.trim();
    if (!body || sending || !canSend) return;

    setSending(true);
    setSendError("");
    try {
      const res = await apiClient.post(`/cases/${caseId}/messages/`, { text: body });
      stickRef.current = true;
      // lastIdRef is not moved here on purpose: the next poll must still fetch
      // any message the other person sent in the meantime (duplicates are merged).
      setMessages((prev) => mergeMessages(prev, [res.data]));
      setText("");
      if (onActivity) onActivity();
      if (inputRef.current) inputRef.current.focus();
    } catch (err) {
      setSendError(
        err.response?.data?.error ||
          err.response?.data?.detail ||
          "Message could not be sent. Please try again."
      );
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e) {
    // Enter sends, Shift+Enter adds a new line
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const rows = useMemo(() => {
    const out = [];
    let lastDay = null;
    let lastSender = null;
    messages.forEach((m) => {
      const key = new Date(m.created_at).toDateString();
      if (key !== lastDay) {
        out.push({ type: "day", id: `day-${key}`, label: dayLabel(m.created_at) });
        lastDay = key;
        lastSender = null;
      }
      out.push({ type: "msg", id: m.id, m, first: lastSender !== m.sender });
      lastSender = m.sender;
    });
    return out;
  }, [messages]);

  const iAmClient = info ? me.id === info.client_id : false;
  const iAmLawyer = info ? me.id === info.lawyer_id : false;
  let otherName = "";
  let otherRole = "";
  if (info) {
    if (iAmClient) {
      otherName = info.lawyer_username;
      otherRole = "Lawyer";
    } else if (iAmLawyer) {
      otherName = info.client_username;
      otherRole = "Client";
    } else {
      otherName = `${info.client_username} & ${info.lawyer_username}`;
    }
  }
  const archived = info && (info.status === "RESOLVED" || info.status === "CLOSED");

  return (
    <>
      <header className="px-4 md:px-6 py-3 border-b border-white/10 flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => navigate("/messages")}
          className="md:hidden text-white/70 hover:text-white text-lg px-1"
          aria-label="Back to conversations"
        >
          ←
        </button>
        {info ? (
          <>
            <Avatar name={otherName} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm truncate">
                {otherName}
                {otherRole && <span className="text-white/40 font-normal"> · {otherRole}</span>}
              </p>
              <p className="text-xs text-white/50 truncate">{info.title}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {info.category && (
                <span className="hidden sm:inline text-[10px] px-2.5 py-1 rounded-full bg-white/10 text-white/70">
                  {titleCase(info.category)}
                </span>
              )}
              <StatusBadge status={info.status} />
            </div>
          </>
        ) : (
          <div className="h-10 flex-1 rounded-lg bg-white/5 animate-pulse" />
        )}
      </header>

      <div
        ref={listRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto px-4 md:px-6 py-4"
      >
        {!loaded && !error && (
          <p className="text-white/40 text-sm text-center mt-10">Loading conversation...</p>
        )}
        {error && (
          <div className="max-w-md mx-auto mt-10 bg-red-500/10 border border-red-500/30 text-red-300 rounded-xl p-4 text-sm text-center">
            {error}
          </div>
        )}
        {loaded && messages.length === 0 && (
          <div className="text-center mt-16">
            <p className="text-white/60 text-sm">No messages yet.</p>
            {canSend && (
              <p className="text-white/30 text-xs mt-1">
                Start the conversation by describing the case or asking a question.
              </p>
            )}
          </div>
        )}

        {rows.map((row) => {
          if (row.type === "day") {
            return (
              <div key={row.id} className="flex justify-center my-4">
                <span className="text-[10px] uppercase tracking-wide text-white/40 bg-white/5 px-3 py-1 rounded-full">
                  {row.label}
                </span>
              </div>
            );
          }
          const { m } = row;
          const mine = m.sender === me.id;
          const seen = m.id <= seenUpTo;
          return (
            <div
              key={row.id}
              className={`flex ${mine ? "justify-end" : "justify-start"} ${row.first ? "mt-3" : "mt-1"}`}
            >
              <div
                className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-4 py-2 text-sm ${
                  mine
                    ? "bg-[#D4AF37] text-[#0A2540] rounded-br-sm"
                    : "bg-white/10 text-white rounded-bl-sm"
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{m.text}</p>
                <p
                  className={`text-[10px] mt-1 flex items-center justify-end gap-1 ${
                    mine ? "text-[#0A2540]/60" : "text-white/40"
                  }`}
                >
                  {clockTime(m.created_at)}
                  {mine && (
                    <span className={seen ? "text-blue-700 font-bold" : ""}>{seen ? "✓✓" : "✓"}</span>
                  )}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {loaded && !canSend && (
        <div className="px-6 py-4 border-t border-white/10 text-center text-xs text-white/50 shrink-0">
          {archived
            ? "This case is resolved. The conversation is archived and kept for your records (read-only)."
            : "Messages cannot be sent in this conversation."}
        </div>
      )}

      {loaded && canSend && (
        <form onSubmit={handleSend} className="px-4 md:px-6 py-3 border-t border-white/10 shrink-0">
          {sendError && (
            <div className="bg-red-500/20 border border-red-500/30 text-red-300 rounded-lg px-3 py-2 mb-2 text-xs">
              {sendError}
            </div>
          )}
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={MAX_LENGTH}
              rows={1}
              placeholder="Type a message (Enter to send, Shift+Enter for a new line)"
              className="flex-1 bg-white/10 border border-white/20 text-white rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37] placeholder-white/30 resize-none"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="bg-[#D4AF37] text-[#0A2540] px-5 py-2.5 rounded-lg font-bold text-sm hover:bg-yellow-400 transition disabled:opacity-50"
            >
              {sending ? "..." : "Send"}
            </button>
          </div>
          <p className="text-white/30 text-[10px] mt-2">
            Do not share passwords or ID card numbers. This chat is visible to you, the other party and
            the platform admin. Messages are not legal advice until confirmed by your lawyer.
          </p>
        </form>
      )}
    </>
  );
}

function Messages() {
  const navigate = useNavigate();
  const { caseId } = useParams();

  const [conversations, setConversations] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!localStorage.getItem("access_token")) navigate("/login");
  }, [navigate]);

  const loadConversations = useCallback(async () => {
    try {
      const res = await apiClient.get("/cases/conversations/");
      setConversations(res.data.conversations || []);
      setListError("");
    } catch (err) {
      setListError("Could not load your conversations.");
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
    const timer = setInterval(() => {
      if (!document.hidden) loadConversations();
    }, POLL_LIST_MS);
    return () => clearInterval(timer);
  }, [loadConversations]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) => c.title.toLowerCase().includes(q) || c.other.username.toLowerCase().includes(q)
    );
  }, [conversations, query]);

  return (
    <div className="h-full flex flex-col text-white">
      <AppNav />
      <div className="flex flex-1 min-h-0 w-full max-w-7xl mx-auto border-x border-white/10">
        <aside
          className={`${caseId ? "hidden md:flex" : "flex"} w-full md:w-80 lg:w-96 shrink-0 flex-col border-r border-white/10`}
        >
          <div className="px-4 py-4 border-b border-white/10 shrink-0">
            <h1 className="text-lg font-bold text-[#D4AF37]">Messages</h1>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search conversations"
              className="mt-3 w-full bg-white/10 border border-white/20 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF37] placeholder-white/30"
            />
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            {listLoading ? (
              <p className="p-6 text-center text-white/40 text-sm">Loading conversations...</p>
            ) : listError ? (
              <p className="p-6 text-center text-red-300 text-sm">{listError}</p>
            ) : filtered.length === 0 ? (
              <p className="p-6 text-center text-white/40 text-sm">
                {conversations.length === 0
                  ? "No conversations yet. A conversation starts when a client chooses a lawyer for a case."
                  : "No conversations match your search."}
              </p>
            ) : (
              filtered.map((c) => (
                <ConversationItem
                  key={c.case_id}
                  c={c}
                  active={String(c.case_id) === String(caseId)}
                  onClick={() => navigate(`/messages/${c.case_id}`)}
                />
              ))
            )}
          </div>
        </aside>

        <section className={`${caseId ? "flex" : "hidden md:flex"} flex-1 min-w-0 flex-col`}>
          {caseId ? (
            <ChatThread key={caseId} caseId={Number(caseId)} onActivity={loadConversations} />
          ) : (
            <EmptyThread />
          )}
        </section>
      </div>
    </div>
  );
}

export default Messages;