/**
 * Lawyers List Page
 * Browse verified lawyers with search, filters and sorting.
 * Public page: inside the sidebar layout when signed in, with a top bar for visitors.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";

const SPECIALIZATIONS = [
  ["CRIMINAL", "Criminal"],
  ["CIVIL", "Civil"],
  ["FAMILY", "Family"],
  ["PROPERTY", "Property"],
  ["CORPORATE", "Corporate"],
  ["LABOUR", "Labour"],
  ["CONSUMER", "Consumer"],
];

const BADGE_STYLES = {
  CRIMINAL: "bg-red-500/20 text-red-300",
  CIVIL: "bg-blue-500/20 text-blue-300",
  FAMILY: "bg-pink-500/20 text-pink-300",
  PROPERTY: "bg-orange-500/20 text-orange-300",
  CORPORATE: "bg-purple-500/20 text-purple-300",
  LABOUR: "bg-yellow-500/20 text-yellow-300",
  CONSUMER: "bg-green-500/20 text-green-300",
};

const SORTERS = {
  rating: {
    label: "Best rated",
    fn: (a, b) => Number(b.rating) - Number(a.rating) || b.experience_years - a.experience_years,
  },
  experience: {
    label: "Most experienced",
    fn: (a, b) => b.experience_years - a.experience_years,
  },
  fee_low: {
    label: "Fee: low to high",
    fn: (a, b) => Number(a.consultation_fee) - Number(b.consultation_fee),
  },
  fee_high: {
    label: "Fee: high to low",
    fn: (a, b) => Number(b.consultation_fee) - Number(a.consultation_fee),
  },
};

const fieldClass =
  "w-full rounded-lg border border-white/20 px-4 py-3 text-sm text-white placeholder-white/30 focus:border-[#D4AF37] focus:outline-none";

function titleCase(value) {
  return value ? value.charAt(0) + value.slice(1).toLowerCase() : "";
}

function lawyerName(lawyer) {
  const u = lawyer.user_detail || {};
  const full = `${u.first_name || ""} ${u.last_name || ""}`.trim();
  return full || u.username || "Lawyer";
}

function initials(name) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function Stat({ value, label }) {
  return (
    <div className="rounded-lg bg-white/5 p-3 text-center">
      <p className="text-lg font-bold text-[#D4AF37]">{value}</p>
      <p className="text-xs text-white/40">{label}</p>
    </div>
  );
}

function LawyerCard({ lawyer, index }) {
  const name = lawyerName(lawyer);
  const rating = Number(lawyer.rating);

  return (
    <article
      className="llc-fade-up group rounded-xl border border-white/10 bg-white/5 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#D4AF37]/40 hover:shadow-lg hover:shadow-black/20"
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
    >
      <div className="mb-4 flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#D4AF37]/20 font-bold text-[#D4AF37]">
          {initials(name)}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 text-lg font-bold">
            <span className="truncate">{name}</span>
            <span title="Verified lawyer" className="shrink-0 text-sm text-green-400">
              ✓
            </span>
          </h3>
          <p className="text-xs text-white/40">{lawyer.city}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
            BADGE_STYLES[lawyer.specialization] || "bg-gray-500/20 text-gray-300"
          }`}
        >
          {titleCase(lawyer.specialization)}
        </span>
      </div>

      {lawyer.bio && <p className="mb-4 line-clamp-2 text-sm text-white/50">{lawyer.bio}</p>}

      <div className="grid grid-cols-3 gap-3">
        <Stat value={lawyer.experience_years} label="Years exp." />
        <Stat value={rating > 0 ? `⭐ ${rating.toFixed(1)}` : "New"} label="Rating" />
        <Stat value={Number(lawyer.consultation_fee).toLocaleString()} label="Fee (PKR)" />
      </div>
    </article>
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-xl border border-white/10 bg-white/5 p-6">
      <div className="mb-4 flex gap-4">
        <div className="h-12 w-12 rounded-full bg-white/10" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/2 rounded bg-white/10" />
          <div className="h-3 w-1/3 rounded bg-white/10" />
        </div>
      </div>
      <div className="mb-4 h-3 w-full rounded bg-white/10" />
      <div className="grid grid-cols-3 gap-3">
        <div className="h-14 rounded-lg bg-white/10" />
        <div className="h-14 rounded-lg bg-white/10" />
        <div className="h-14 rounded-lg bg-white/10" />
      </div>
    </div>
  );
}

function LawyersList() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const signedIn = Boolean(localStorage.getItem("access_token"));

  const [lawyers, setLawyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [city, setCity] = useState("");
  const [sort, setSort] = useState("rating");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiClient.get("/lawyers/");
      const list = Array.isArray(res.data) ? res.data : res.data.results || [];
      setLawyers(list.filter((l) => l.is_verified));
    } catch (err) {
      setError("Could not load lawyers. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    const c = city.trim().toLowerCase();
    const list = lawyers.filter(
      (l) =>
        (!specialization || l.specialization === specialization) &&
        (!c || (l.city || "").toLowerCase().includes(c)) &&
        (!q ||
          lawyerName(l).toLowerCase().includes(q) ||
          (l.user_detail?.username || "").toLowerCase().includes(q) ||
          (l.bio || "").toLowerCase().includes(q))
    );
    return [...list].sort(SORTERS[sort].fn);
  }, [lawyers, search, specialization, city, sort]);

  const filtersActive = Boolean(search || specialization || city);

  function resetFilters() {
    setSearch("");
    setSpecialization("");
    setCity("");
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-bold">Find a Lawyer</h1>
        <p className="mt-1 text-sm text-white/50">
          Browse verified legal professionals across Pakistan.
          {!loading && !error && ` ${results.length} of ${lawyers.length} shown.`}
        </p>
      </header>

      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-4">
        <input
          type="text"
          placeholder="Search by name or bio..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search lawyers"
          className={`${fieldClass} bg-white/10`}
        />
        <select
          value={specialization}
          onChange={(e) => setSpecialization(e.target.value)}
          aria-label="Specialization"
          className={`${fieldClass} bg-[#0A2540]`}
        >
          <option value="">All specializations</option>
          {SPECIALIZATIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Filter by city..."
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="City"
          className={`${fieldClass} bg-white/10`}
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort by"
          className={`${fieldClass} bg-[#0A2540]`}
        >
          {Object.entries(SORTERS).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-300">
          <p>{error}</p>
          <button
            type="button"
            onClick={load}
            className="mt-4 rounded-lg bg-white/10 px-5 py-2 text-sm text-white transition hover:bg-white/20"
          >
            Try again
          </button>
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-10 text-center">
          <p className="text-sm text-white/50">
            {lawyers.length === 0
              ? "No verified lawyers are available yet."
              : "No lawyers match your filters."}
          </p>
          {filtersActive && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg bg-white/10 px-5 py-2 text-sm transition hover:bg-white/20"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {results.map((lawyer, index) => (
            <LawyerCard key={lawyer.id} lawyer={lawyer} index={index} />
          ))}
        </div>
      )}

      {!loading && !error && (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-5">
          <p className="text-sm text-white/60">
            {signedIn && user.role === "CLIENT"
              ? "Want a personalised match? Submit your case and we rank lawyers for it."
              : "Create a free account to submit your case and get matched with the right lawyer."}
          </p>
          <button
            type="button"
            onClick={() => navigate(signedIn && user.role === "CLIENT" ? "/dashboard" : "/register")}
            className="rounded-lg bg-[#D4AF37] px-5 py-2 text-sm font-semibold text-[#0A2540] transition hover:bg-yellow-400"
          >
            {signedIn && user.role === "CLIENT" ? "Submit a case" : "Get started"}
          </button>
        </div>
      )}
    </div>
  );
}

export default LawyersList;