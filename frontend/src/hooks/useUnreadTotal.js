import { useCallback, useEffect, useState } from "react";
import apiClient from "../api/client";

const POLL_MS = 20000;

/**
 * Total number of unread chat messages for the logged-in user.
 * Refreshes every 20 seconds and whenever a page fires "llc:unread-changed".
 */
export default function useUnreadTotal() {
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!localStorage.getItem("access_token")) return;
    try {
      const res = await apiClient.get("/cases/messages/unread-total/");
      setUnread(res.data.unread || 0);
    } catch (err) {
      /* the badge is not critical */
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, POLL_MS);
    window.addEventListener("llc:unread-changed", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("llc:unread-changed", refresh);
    };
  }, [refresh]);

  return unread;
}