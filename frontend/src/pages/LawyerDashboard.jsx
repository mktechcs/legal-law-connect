/**
 * Lawyer Dashboard
 * Shows assigned cases and lawyer profile details.
 * The lawyer can accept a case (In Progress), mark it as Resolved and open its chat.
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";

const statusColors = {
  PENDING: "bg-yellow-500/20 text-yellow-300",
  ASSIGNED: "bg-blue-500/20 text-blue-300",
  IN_PROGRESS: "bg-purple-500/20 text-purple-300",
  RESOLVED: "bg-green-500/20 text-green-300",
  CLOSED: "bg-gray-500/20 text-gray-300",
};

// Next step a lawyer can take for each status
const NEXT_ACTION = {
  ASSIGNED: { status: "IN_PROGRESS", label: "Accept & Start Case" },
  IN_PROGRESS: { status: "RESOLVED", label: "Mark as Resolved" },
};

function categoryLabel(value) {
  if (!value) return "Uncategorized";
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function LawyerDashboard() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const [cases, setCases] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null); // { caseId, text }

  useEffect(() => {
    fetchData();
  }, []);

    async function fetchData() {
    try {
      const [casesRes, profileRes] = await Promise.all([
        apiClient.get("/cases/"),
        // 404 only means "profile not created yet"
        apiClient.get("/lawyers/me/").catch((err) => {
          if (err.response?.status === 404) return { data: null };
          throw err;
        }),
      ]);
      setCases(casesRes.data);
      setProfile(profileRes.data);
    } catch (err) {
      console.error("Failed to load data:", err);
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(c, status) {
    if (status === "RESOLVED" && !window.confirm("Mark this case as resolved?")) return;

    setBusyId(c.id);
    setActionError(null);
    try {
      const res = await apiClient.patch(`/cases/${c.id}/`, { status });
      setCases((prev) => prev.map((x) => (x.id === c.id ? res.data : x)));
    } catch (err) {
      const data = err.response?.data;
      const first = data && typeof data === "object" ? Object.values(data)[0] : null;
      const msg = Array.isArray(first) ? first[0] : first;
      setActionError({
        caseId: c.id,
        text: typeof msg === "string" ? msg : "Could not update the case. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  }

  function handleLogout() {
    localStorage.clear();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-[#0A2540] text-white">
      {/* Navbar */}
            <header className="max-w-5xl mx-auto px-6 pt-10">
        <h1 className="text-2xl font-bold">Welcome back, {user.username}</h1>
        <p className="text-white/50 text-sm mt-1">Submit a new case, track its progress and talk to your lawyer.</p>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-10">
        {/* Profile Card */}
        {profile && (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mb-8">
            <h2 className="text-lg font-bold text-[#D4AF37] mb-4">My Profile</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-white/40 text-xs mb-1">Specialization</p>
                <p className="text-white font-medium">{profile.specialization}</p>
              </div>
              <div>
                <p className="text-white/40 text-xs mb-1">City</p>
                <p className="text-white font-medium">{profile.city}</p>
              </div>
              <div>
                <p className="text-white/40 text-xs mb-1">Experience</p>
                <p className="text-white font-medium">{profile.experience_years} years</p>
              </div>
              <div>
                <p className="text-white/40 text-xs mb-1">Rating</p>
                <p className="text-white font-medium">⭐ {profile.rating} / 5</p>
              </div>
              <div>
                <p className="text-white/40 text-xs mb-1">Consultation Fee</p>
                <p className="text-white font-medium">PKR {profile.consultation_fee}</p>
              </div>
              <div>
                <p className="text-white/40 text-xs mb-1">Status</p>
                <p className={`font-medium ${profile.is_verified ? "text-green-400" : "text-yellow-400"}`}>
                  {profile.is_verified ? "✓ Verified" : "Pending Verification"}
                </p>
              </div>
            </div>
          </div>
        )}

        {!profile && !loading && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 rounded-xl p-5 mb-8 text-sm">
                Your lawyer profile has not been created yet.{" "}
            <button onClick={() => navigate("/lawyer/setup")} className="underline font-semibold">
              Complete your profile now
            </button>
          </div>
        )}

        {/* Assigned Cases */}
        <h2 className="text-xl font-bold text-white mb-4">Assigned Cases</h2>
        {loading ? (
          <p className="text-white/40 text-sm">Loading cases...</p>
        ) : cases.length === 0 ? (
          <div className="bg-white/5 border border-white/10 rounded-xl p-8 text-center">
            <p className="text-white/40 text-sm">No cases assigned yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {cases.map((c) => {
              const next = NEXT_ACTION[c.status];
              const hasConfidence =
                c.classification_confidence !== null &&
                c.classification_confidence !== undefined &&
                c.classification_confidence !== "";

              return (
                <div key={c.id} className="bg-white/5 border border-white/10 rounded-xl p-6">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold text-white">{c.title}</h3>
                    <span
                      className={`text-xs px-3 py-1 rounded-full font-medium ${
                        statusColors[c.status] || "bg-gray-500/20 text-gray-300"
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <p className="text-white/50 text-sm mb-3">{c.description}</p>
                  <div className="flex flex-wrap gap-4 text-xs text-white/40 mb-1">
                    <span>
                      Category: <span className="text-[#D4AF37]">{categoryLabel(c.category)}</span>
                    </span>
                    {hasConfidence && (
                      <span>AI confidence: {Number(c.classification_confidence).toFixed(0)}%</span>
                    )}
                    {c.city && <span>City: {c.city}</span>}
                    <span>Client: {c.client_username}</span>
                  </div>
                  {hasConfidence && (
                    <p className="text-white/30 text-[10px] mb-3">
                      The category was suggested by AI. Please verify it before you start.
                    </p>
                  )}

                  {actionError && actionError.caseId === c.id && (
                    <div className="bg-red-500/20 border border-red-500/30 text-red-300 rounded-lg px-4 py-3 mt-3 text-sm">
                      {actionError.text}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3 mt-3">
                    <button
                      onClick={() => navigate(`/messages/${c.id}`)}
                      className="text-xs font-semibold text-white bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition"
                    >
                      Open Chat
                    </button>
                    {next && (
                      <button
                        onClick={() => updateStatus(c, next.status)}
                        disabled={busyId === c.id}
                        className="text-xs font-semibold text-[#0A2540] bg-[#D4AF37] hover:bg-yellow-400 px-4 py-2 rounded-lg transition disabled:opacity-50"
                      >
                        {busyId === c.id ? "Updating..." : next.label}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default LawyerDashboard;