import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";

const CATEGORIES = [
  ["CRIMINAL", "Criminal"],
  ["CIVIL", "Civil"],
  ["FAMILY", "Family"],
  ["PROPERTY", "Property"],
  ["CORPORATE", "Corporate"],
  ["LABOUR", "Labour"],
  ["CONSUMER", "Consumer"],
];

const LOW_CONFIDENCE = 50; // below this % the AI is "not sure"

const statusColors = {
  PENDING: "bg-yellow-500/20 text-yellow-300",
  ASSIGNED: "bg-blue-500/20 text-blue-300",
  IN_PROGRESS: "bg-purple-500/20 text-purple-300",
  RESOLVED: "bg-green-500/20 text-green-300",
  CLOSED: "bg-gray-500/20 text-gray-300",
};

const inputClass =
  "w-full bg-white/10 border border-white/20 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#D4AF37] placeholder-white/30";
const selectClass =
  "w-full bg-[#0A2540] border border-white/20 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#D4AF37]";

function categoryLabel(value) {
  if (!value) return "";
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function hasConfidence(value) {
  return value !== null && value !== undefined && value !== "";
}

// Turns a backend error into one readable message.
function extractError(err, fallback) {
  const data = err.response?.data;
  if (!data || typeof data !== "object") return fallback;
  const [key, val] = Object.entries(data)[0] || [];
  const msg = Array.isArray(val) ? val[0] : val;
  if (typeof msg !== "string") return fallback;
  return key && key !== "detail" && key !== "error" ? `${key}: ${msg}` : msg;
}

function ConfidenceBadge({ value }) {
  if (!hasConfidence(value)) return null;
  const n = Number(value);
  const color =
    n >= 70
      ? "bg-green-500/20 text-green-300"
      : n >= LOW_CONFIDENCE
      ? "bg-yellow-500/20 text-yellow-300"
      : "bg-red-500/20 text-red-300";
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full ${color}`}>
      AI confidence {n.toFixed(0)}%
    </span>
  );
}

function ClientDashboard() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({ title: "", description: "", city: "", category: "" });

  // Edit state
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ title: "", description: "", city: "", category: "__keep__" });
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  // Recommendations state: { [caseId]: { loading, error, data, all } }
  const [recommendations, setRecommendations] = useState({});

  // Lawyer choosing state
  const [assigningId, setAssigningId] = useState(null); // user_id of the lawyer being assigned
  const [notice, setNotice] = useState(null); // { caseId, type: "success" | "error", text }

  useEffect(() => { fetchCases(); }, []);

  async function fetchCases() {
    try {
      const res = await apiClient.get("/cases/");
      setCases(res.data);
    } catch (err) {
      setError("Failed to load cases.");
    } finally {
      setLoading(false);
    }
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");
    setNotice(null);
    try {
      // category "" means "Let AI decide": the backend classifies the description.
      const res = await apiClient.post("/cases/", form);
      const created = res.data;

      let msg = "Case submitted successfully!";
      if (created.category) {
        const label = categoryLabel(created.category);
        if (hasConfidence(created.classification_confidence)) {
          const n = Number(created.classification_confidence);
          msg += ` AI suggests: ${label} (${n.toFixed(0)}% confidence).`;
          if (n < LOW_CONFIDENCE) {
            msg += " The AI is not very sure, please check the category and edit it if needed.";
          }
        } else {
          msg += ` Category: ${label}.`;
        }
      } else if (!form.category) {
        msg += " The AI could not classify this case yet. You can edit it and pick a category.";
      }
      setSuccess(msg);
      setForm({ title: "", description: "", city: "", category: "" });
      fetchCases();
    } catch (err) {
      setError(extractError(err, "Failed to submit case. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  function handleLogout() {
    localStorage.clear();
    navigate("/login");
  }

  // A case can be edited / a lawyer can be chosen only while it is PENDING and no lawyer is assigned.
  function canEdit(c) {
    return c.status === "PENDING" && !c.assigned_lawyer;
  }

  function clearRecommendations(caseId) {
    setRecommendations((prev) => {
      const updated = { ...prev };
      delete updated[caseId];
      return updated;
    });
  }

  function startEdit(c) {
    setEditingId(c.id);
    setEditForm({
      title: c.title,
      description: c.description,
      city: c.city || "",
      category: "__keep__",
    });
    setEditError("");
    setSuccess("");
    setNotice(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError("");
  }

  function handleEditChange(e) {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
  }

  async function saveEdit(c) {
    setEditSaving(true);
    setEditError("");

    const payload = {
      title: editForm.title,
      description: editForm.description,
      city: editForm.city,
    };
    const wasAi = hasConfidence(c.classification_confidence);
    if (editForm.category === "__keep__") {
      // Keep a manually chosen category. If the AI chose it, send nothing:
      // the backend re-classifies only when the description changed.
      if (!wasAi && c.category) payload.category = c.category;
    } else {
      payload.category = editForm.category; // "" = let AI decide again
    }

    try {
      await apiClient.patch(`/cases/${c.id}/`, payload);
      clearRecommendations(c.id); // old recommendations may no longer match
      setEditingId(null);
      setSuccess("Case updated successfully!");
      fetchCases();
    } catch (err) {
      setEditError(extractError(err, "Failed to update case."));
    } finally {
      setEditSaving(false);
    }
  }

  async function fetchRecommendations(caseId, all = false) {
    // Main button toggles: if already loaded, hide it
    if (!all && recommendations[caseId] && recommendations[caseId].data) {
      clearRecommendations(caseId);
      return;
    }

    setRecommendations((prev) => ({
      ...prev,
      [caseId]: { loading: true, error: "", data: null, all },
    }));

    try {
      const res = await apiClient.get(`/recommendations/${caseId}/`, {
        params: all ? { all: 1 } : {},
      });
      setRecommendations((prev) => ({
        ...prev,
        [caseId]: { loading: false, error: "", data: res.data, all },
      }));
    } catch (err) {
      setRecommendations((prev) => ({
        ...prev,
        [caseId]: { loading: false, error: "Failed to load recommendations.", data: null, all },
      }));
    }
  }

  async function assignLawyer(c, lw) {
    if (!lw.user_id) {
      setNotice({ caseId: c.id, type: "error", text: "Backend update missing: recommendations do not return user_id." });
      return;
    }
    const ok = window.confirm(
      `Assign "${c.title}" to ${lw.username}?\n\nAfter this you cannot edit the case or choose another lawyer.`
    );
    if (!ok) return;

    setAssigningId(lw.user_id);
    setNotice(null);
    try {
      await apiClient.patch(`/cases/${c.id}/`, { assigned_lawyer: lw.user_id });
      clearRecommendations(c.id);
      setNotice({ caseId: c.id, type: "success", text: `Case assigned to ${lw.username}.` });
      fetchCases();
    } catch (err) {
      setNotice({ caseId: c.id, type: "error", text: extractError(err, "Could not assign the lawyer. Please try again.") });
    } finally {
      setAssigningId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A2540] text-white">
        <header className="max-w-5xl mx-auto px-6 pt-10">
        <h1 className="text-2xl font-bold">Welcome back, {user.username}</h1>
        <p className="text-white/50 text-sm mt-1">Submit a new case, track its progress and talk to your lawyer.</p>
      </header>
      <div className="max-w-5xl mx-auto px-6 py-10">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-8 mb-10">
          <h2 className="text-xl font-bold text-[#D4AF37] mb-1">Submit a New Case</h2>
          <p className="text-white/50 text-sm mb-6">Describe your legal issue and our AI will suggest a category. A lawyer should confirm it.</p>
          {error && <div className="bg-red-500/20 border border-red-500/30 text-red-300 rounded-lg px-4 py-3 mb-4 text-sm">{error}</div>}
          {success && <div className="bg-green-500/20 border border-green-500/30 text-green-300 rounded-lg px-4 py-3 mb-4 text-sm">{success}</div>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-white/70 text-sm mb-1 block">Case Title</label>
              <input type="text" name="title" value={form.title} onChange={handleChange} required placeholder="Brief title of your legal issue" className={inputClass} />
            </div>
            <div>
              <label className="text-white/70 text-sm mb-1 block">Case Description (Urdu or English)</label>
              <textarea name="description" value={form.description} onChange={handleChange} required rows={4} placeholder="Describe your legal issue in detail..." className={`${inputClass} resize-none`} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-white/70 text-sm mb-1 block">City</label>
                <input type="text" name="city" value={form.city} onChange={handleChange} placeholder="Your city" className={inputClass} />
              </div>
              <div>
                <label className="text-white/70 text-sm mb-1 block">Category (optional)</label>
                <select name="category" value={form.category} onChange={handleChange} className={selectClass}>
                  <option value="">Let AI decide</option>
                  {CATEGORIES.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
            </div>
            <button type="submit" disabled={submitting} className="bg-[#D4AF37] text-[#0A2540] px-8 py-3 rounded-lg font-bold text-sm hover:bg-yellow-400 transition disabled:opacity-50">
              {submitting ? (form.category ? "Submitting..." : "Submitting & classifying...") : "Submit Case"}
            </button>
          </form>
        </div>

        <div>
          <h2 className="text-xl font-bold text-white mb-4">My Cases</h2>
          {loading ? (
            <p className="text-white/40 text-sm">Loading cases...</p>
          ) : cases.length === 0 ? (
            <div className="bg-white/5 border border-white/10 rounded-xl p-8 text-center">
              <p className="text-white/40 text-sm">No cases submitted yet. Submit your first case above.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {cases.map((c) => {
                const rec = recommendations[c.id];
                const lowConf = hasConfidence(c.classification_confidence) && Number(c.classification_confidence) < LOW_CONFIDENCE;
                const isEditing = editingId === c.id;
                const editable = canEdit(c);

                return (
                  <div key={c.id} className="bg-white/5 border border-white/10 rounded-xl p-6">
                    {isEditing ? (
                      <div className="space-y-3">
                        <h3 className="font-semibold text-[#D4AF37] text-sm">Edit Case</h3>
                        {editError && <div className="bg-red-500/20 border border-red-500/30 text-red-300 rounded-lg px-4 py-3 text-sm">{editError}</div>}
                        <input type="text" name="title" value={editForm.title} onChange={handleEditChange} placeholder="Case title" className={inputClass} />
                        <textarea name="description" value={editForm.description} onChange={handleEditChange} rows={4} placeholder="Case description" className={`${inputClass} resize-none`} />
                        <div className="grid grid-cols-2 gap-4">
                          <input type="text" name="city" value={editForm.city} onChange={handleEditChange} placeholder="City" className={inputClass} />
                          <select name="category" value={editForm.category} onChange={handleEditChange} className={selectClass}>
                            <option value="__keep__">Keep current category</option>
                            <option value="">Let AI decide again</option>
                            {CATEGORIES.map(([value, label]) => (
                              <option key={value} value={value}>{label}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex gap-3">
                          <button onClick={() => saveEdit(c)} disabled={editSaving} className="bg-[#D4AF37] text-[#0A2540] px-6 py-2 rounded-lg font-bold text-sm hover:bg-yellow-400 transition disabled:opacity-50">
                            {editSaving ? "Saving..." : "Save Changes"}
                          </button>
                          <button onClick={cancelEdit} disabled={editSaving} className="bg-white/10 hover:bg-white/20 px-6 py-2 rounded-lg text-sm transition">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="font-semibold text-white">{c.title}</h3>
                          <span className={`text-xs px-3 py-1 rounded-full font-medium ${statusColors[c.status] || "bg-gray-500/20 text-gray-300"}`}>{c.status}</span>
                        </div>
                        <p className="text-white/50 text-sm mb-3">{c.description}</p>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-white/40 mb-2">
                          <span>Category: <span className="text-[#D4AF37]">{categoryLabel(c.category) || "Not classified yet"}</span></span>
                          <ConfidenceBadge value={c.classification_confidence} />
                          {c.city && <span>City: {c.city}</span>}
                          {c.assigned_lawyer_username && <span>Lawyer: <span className="text-white/70">{c.assigned_lawyer_username}</span></span>}
                        </div>
                        {lowConf && (
                          <p className="text-yellow-300/80 text-xs mb-3">
                            The AI is not very sure about this category. Please review it{editable ? " and edit the case if it is wrong." : "."}
                          </p>
                        )}
                        <p className="text-white/30 text-[10px] mb-4">AI suggestions are not legal advice. A qualified lawyer should confirm the category.</p>

                        {notice && notice.caseId === c.id && (
                          <div className={`rounded-lg px-4 py-3 mb-3 text-sm border ${notice.type === "error" ? "bg-red-500/20 border-red-500/30 text-red-300" : "bg-green-500/20 border-green-500/30 text-green-300"}`}>
                            {notice.text}
                          </div>
                        )}

                        {editable && (
                          <div className="flex flex-wrap gap-3">
                            <button
                              onClick={() => fetchRecommendations(c.id)}
                              className="text-xs font-semibold text-[#0A2540] bg-[#D4AF37] hover:bg-yellow-400 px-4 py-2 rounded-lg transition"
                            >
                              {rec && rec.data ? "Hide Recommended Lawyers" : "Get Recommended Lawyers"}
                            </button>
                            <button
                              onClick={() => startEdit(c)}
                              className="text-xs font-semibold text-white bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition"
                            >
                              Edit Case
                            </button>
                          </div>
                        )}
                        
                                                {c.assigned_lawyer && (
                          <button
                            onClick={() => navigate(`/messages/${c.id}`)}
                            className="mt-3 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 px-4 py-2 rounded-lg transition"
                          >
                            Open Chat
                          </button>
                        )}

                        {editable && rec && rec.loading && (
                          <p className="text-white/40 text-xs mt-3">Finding best lawyers for this case...</p>
                        )}
                        {editable && rec && rec.error && (
                          <p className="text-red-300 text-xs mt-3">{rec.error}</p>
                        )}
                        {editable && rec && rec.data && (
                          <div className="mt-4 space-y-3">
                            {rec.data.length === 0 ? (
                              <p className="text-white/40 text-xs">No verified lawyers available yet.</p>
                            ) : (
                              <>
                                {rec.data.map((lw) => (
                                  <div key={lw.lawyer_id} className="bg-[#0A2540] border border-white/10 rounded-lg p-4 flex justify-between items-center gap-4">
                                    <div>
                                      <p className="font-semibold text-white text-sm">{lw.username}</p>
                                      <p className="text-white/40 text-xs mt-1">
                                        {categoryLabel(lw.specialization)} · {lw.city} · {lw.experience_years} yrs experience
                                      </p>
                                      <p className="text-white/40 text-xs">
                                        Fee: PKR {lw.consultation_fee} · Rating: {lw.rating}/5
                                      </p>
                                      {lw.bio && <p className="text-white/30 text-xs mt-1">{lw.bio}</p>}
                                    </div>
                                    <div className="text-right shrink-0">
                                      <p className="text-[#D4AF37] font-bold text-lg">{lw.score}%</p>
                                      <p className="text-white/30 text-[10px]">Match Score</p>
                                      <button
                                        onClick={() => assignLawyer(c, lw)}
                                        disabled={assigningId !== null}
                                        className="mt-2 text-xs font-semibold text-[#0A2540] bg-[#D4AF37] hover:bg-yellow-400 px-3 py-1.5 rounded-lg transition disabled:opacity-50"
                                      >
                                        {assigningId === lw.user_id ? "Assigning..." : "Choose this lawyer"}
                                      </button>
                                    </div>
                                  </div>
                                ))}
                                {!rec.all && rec.data.length >= 5 && (
                                  <button
                                    onClick={() => fetchRecommendations(c.id, true)}
                                    className="text-xs text-white/60 hover:text-white underline"
                                  >
                                    Show all verified lawyers
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ClientDashboard;