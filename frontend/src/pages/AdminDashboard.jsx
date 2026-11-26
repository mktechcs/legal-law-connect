/**
 * Admin Dashboard
 * Platform statistics, user directory and lawyer verification.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import apiClient from "../api/client";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "users", label: "Users" },
  { id: "lawyers", label: "Lawyers" },
];

const ROLE_STYLES = {
  CLIENT: "bg-blue-500/20 text-blue-300",
  LAWYER: "bg-purple-500/20 text-purple-300",
  ADMIN: "bg-red-500/20 text-red-300",
};

const fieldClass =
  "rounded-lg border border-white/20 px-4 py-2.5 text-sm text-white placeholder-white/30 focus:border-[#D4AF37] focus:outline-none";

function prettify(value) {
  if (!value) return "Uncategorized";
  const text = String(value).replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function lawyerName(lw) {
  const u = lw.user_detail || {};
  const full = `${u.first_name || ""} ${u.last_name || ""}`.trim();
  return full || u.username || "Lawyer";
}

function asList(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function StatCard({ label, value, hint }) {
  return (
    <div className="llc-fade-up rounded-2xl border border-white/10 bg-white/5 p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#D4AF37]/30">
      <p className="mb-1 text-sm text-white/40">{label}</p>
      <p className="text-3xl font-bold text-[#D4AF37]">{value}</p>
      {hint && <p className="mt-1 text-xs text-white/30">{hint}</p>}
    </div>
  );
}

function BarList({ title, entries }) {
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  return (
    <div className="llc-fade-up rounded-2xl border border-white/10 bg-white/5 p-6">
      <h3 className="mb-4 font-semibold">{title}</h3>
      {entries.length === 0 ? (
        <p className="text-sm text-white/40">No data yet.</p>
      ) : (
        <div className="space-y-4">
          {entries.map(([label, count]) => {
            const pct = total ? Math.round((count / total) * 100) : 0;
            return (
              <div key={label}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-white/70">{prettify(label)}</span>
                  <span className="font-semibold text-[#D4AF37]">
                    {count} <span className="text-xs font-normal text-white/30">({pct}%)</span>
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#D4AF37] transition-all duration-700"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AdminDashboard() {
  const [tab, setTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [lawyers, setLawyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [userSearch, setUserSearch] = useState("");
  const [userRole, setUserRole] = useState("");
  const [lawyerSearch, setLawyerSearch] = useState("");
  const [lawyerFilter, setLawyerFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsRes, usersRes, lawyersRes] = await Promise.all([
        apiClient.get("/cases/stats/"),
        apiClient.get("/accounts/users/"),
        apiClient.get("/lawyers/all/"),,
      ]);
      setStats(statsRes.data);
      setUsers(asList(usersRes.data));
      setLawyers(asList(lawyersRes.data));
    } catch (err) {
      setError(
        err.response?.status === 403
          ? "You do not have permission to view the admin dashboard."
          : "Could not load the admin data. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleVerify(lw) {
    const next = !lw.is_verified;
    if (
      !next &&
      !window.confirm(
        `Remove verification from ${lawyerName(lw)}? They will no longer be recommended to clients.`
      )
    ) {
      return;
    }
    setBusyId(lw.id);
    setActionError("");
    try {
      const res = await apiClient.patch(`/lawyers/${lw.id}/verify/`, { is_verified: next });
      setLawyers((prev) =>
        prev.map((x) => (x.id === lw.id ? { ...x, is_verified: res.data.is_verified } : x))
      );
    } catch (err) {
      setActionError("Could not update the verification status. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = lawyers.filter((l) => !l.is_verified).length;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!userRole || u.role === userRole) &&
        (!q ||
          (u.username || "").toLowerCase().includes(q) ||
          (u.email || "").toLowerCase().includes(q) ||
          (u.city || "").toLowerCase().includes(q))
    );
  }, [users, userSearch, userRole]);

  const filteredLawyers = useMemo(() => {
    const q = lawyerSearch.trim().toLowerCase();
    return lawyers.filter(
      (l) =>
        (lawyerFilter === "all" ||
          (lawyerFilter === "verified" ? l.is_verified : !l.is_verified)) &&
        (!q ||
          lawyerName(l).toLowerCase().includes(q) ||
          (l.city || "").toLowerCase().includes(q) ||
          (l.specialization || "").toLowerCase().includes(q))
    );
  }, [lawyers, lawyerSearch, lawyerFilter]);

  const categoryEntries = stats
    ? Object.entries(stats.by_category || {}).sort((a, b) => b[1] - a[1])
    : [];
  const statusEntries = stats
    ? Object.entries(stats.by_status || {}).sort((a, b) => b[1] - a[1])
    : [];

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-white/50">
          Monitor the platform, manage users and verify lawyers.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/20 px-4 py-3 text-sm text-red-300"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={load}
            className="rounded-lg bg-white/10 px-4 py-1.5 text-white transition hover:bg-white/20"
          >
            Try again
          </button>
        </div>
      )}

      <div className="mb-8 flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => {
          const count =
            t.id === "users" ? users.length : t.id === "lawyers" ? lawyers.length : null;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition ${
                tab === t.id
                  ? "bg-[#D4AF37] text-[#0A2540]"
                  : "bg-white/5 text-white/60 hover:bg-white/10"
              }`}
            >
              {t.label}
              {count !== null && !loading && (
                <span className={`text-xs ${tab === t.id ? "text-[#0A2540]/70" : "text-white/40"}`}>
                  {count}
                </span>
              )}
              {t.id === "lawyers" && pendingCount > 0 && !loading && (
                <span className="rounded-full bg-yellow-400 px-1.5 text-[10px] font-bold text-[#0A2540]">
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/5" />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-2xl bg-white/5" />
        </div>
      ) : (
        <>
          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <StatCard label="Total cases" value={stats ? stats.total_cases : "-"} />
                <StatCard
                  label="Users"
                  value={users.length}
                  hint={`${users.filter((u) => u.role === "CLIENT").length} clients`}
                />
                <StatCard
                  label="Lawyers"
                  value={lawyers.length}
                  hint={`${lawyers.length - pendingCount} verified`}
                />
                <StatCard label="Awaiting verification" value={pendingCount} />
              </div>

              {pendingCount > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-5 py-4 text-sm text-yellow-200">
                  <span>
                    {pendingCount} lawyer{pendingCount === 1 ? " is" : "s are"} waiting for verification.
                    Only verified lawyers are shown to clients.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setLawyerFilter("pending");
                      setTab("lawyers");
                    }}
                    className="rounded-lg bg-yellow-400 px-4 py-1.5 font-semibold text-[#0A2540] transition hover:bg-yellow-300"
                  >
                    Review now
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <BarList title="Cases by category" entries={categoryEntries} />
                <BarList title="Cases by status" entries={statusEntries} />
              </div>
            </div>
          )}

          {/* USERS */}
          {tab === "users" && (
            <div className="llc-fade-up">
              <div className="mb-4 flex flex-wrap gap-3">
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by username, email or city..."
                  aria-label="Search users"
                  className={`${fieldClass} min-w-[240px] flex-1 bg-white/10`}
                />
                <select
                  value={userRole}
                  onChange={(e) => setUserRole(e.target.value)}
                  aria-label="Filter by role"
                  className={`${fieldClass} bg-[#0A2540]`}
                >
                  <option value="">All roles</option>
                  <option value="CLIENT">Clients</option>
                  <option value="LAWYER">Lawyers</option>
                  <option value="ADMIN">Admins</option>
                </select>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/5">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-white/5 text-left text-white/50">
                    <tr>
                      <th className="px-6 py-3 font-medium">Username</th>
                      <th className="px-6 py-3 font-medium">Email</th>
                      <th className="px-6 py-3 font-medium">Role</th>
                      <th className="px-6 py-3 font-medium">City</th>
                      <th className="px-6 py-3 font-medium">Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-10 text-center text-white/40">
                          No users match your search.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => (
                        <tr key={u.id} className="border-t border-white/10 transition hover:bg-white/5">
                          <td className="px-6 py-3 font-medium">{u.username}</td>
                          <td className="px-6 py-3 text-white/60">{u.email || "-"}</td>
                          <td className="px-6 py-3">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-medium ${
                                ROLE_STYLES[u.role] || "bg-gray-500/20 text-gray-300"
                              }`}
                            >
                              {prettify(u.role)}
                            </span>
                          </td>
                          <td className="px-6 py-3 text-white/60">{u.city || "-"}</td>
                          <td className="px-6 py-3 text-xs text-white/40">
                            {new Date(u.date_joined).toLocaleDateString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* LAWYERS */}
          {tab === "lawyers" && (
            <div className="llc-fade-up">
              <div className="mb-4 flex flex-wrap gap-3">
                <input
                  value={lawyerSearch}
                  onChange={(e) => setLawyerSearch(e.target.value)}
                  placeholder="Search by name, city or specialization..."
                  aria-label="Search lawyers"
                  className={`${fieldClass} min-w-[240px] flex-1 bg-white/10`}
                />
                <select
                  value={lawyerFilter}
                  onChange={(e) => setLawyerFilter(e.target.value)}
                  aria-label="Filter by verification"
                  className={`${fieldClass} bg-[#0A2540]`}
                >
                  <option value="all">All lawyers</option>
                  <option value="pending">Awaiting verification</option>
                  <option value="verified">Verified</option>
                </select>
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-500/30 bg-red-500/20 px-4 py-3 text-sm text-red-300"
                >
                  {actionError}
                </div>
              )}

              <div className="space-y-3">
                {filteredLawyers.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-white/5 p-10 text-center text-sm text-white/40">
                    No lawyers match your filters.
                  </div>
                ) : (
                  filteredLawyers.map((lw) => (
                    <div
                      key={lw.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-5 transition hover:border-white/20"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">{lawyerName(lw)}</p>
                        <p className="mt-1 text-xs text-white/40">
                          {prettify(lw.specialization)} · {lw.city} · {lw.experience_years} yrs · Fee: PKR{" "}
                          {Number(lw.consultation_fee).toLocaleString()} · Rating: {lw.rating}/5
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            lw.is_verified
                              ? "bg-green-500/20 text-green-300"
                              : "bg-yellow-500/20 text-yellow-300"
                          }`}
                        >
                          {lw.is_verified ? "Verified" : "Unverified"}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleVerify(lw)}
                          disabled={busyId === lw.id}
                          className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0A2540] transition hover:bg-yellow-400 disabled:opacity-50"
                        >
                          {busyId === lw.id ? "Updating..." : lw.is_verified ? "Unverify" : "Verify"}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default AdminDashboard;