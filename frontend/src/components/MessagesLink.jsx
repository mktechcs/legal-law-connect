import { useNavigate } from "react-router-dom";
import useUnreadTotal from "../hooks/useUnreadTotal";

const DEFAULT_CLASS = "text-white/70 hover:text-white text-sm transition";

/** Navbar link to the Messages page with an unread badge. */
function MessagesLink({ className = DEFAULT_CLASS }) {
  const navigate = useNavigate();
  const unread = useUnreadTotal();

  return (
    <button type="button" onClick={() => navigate("/messages")} className={className}>
      Messages
      {unread > 0 && (
        <span className="ml-2 bg-[#D4AF37] text-[#0A2540] text-[10px] font-bold px-1.5 py-0.5 rounded-full">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </button>
  );
}

export default MessagesLink;