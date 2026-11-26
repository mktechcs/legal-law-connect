/**
 * Settings
 * One page for everything a user can change about themselves:
 *   - Account details (all roles)
 *   - Professional profile (lawyers only)
 *   - Password (all roles)
 */
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";
import AppNav from "../components/AppNav";

const SPECIALIZATIONS = [
  ["CRIMINAL", "Criminal"],
  ["CIVIL", "Civil"],
  ["FAMILY", "Family"],
  ["PROPERTY", "Property"],
  ["CORPORATE", "Corporate"],
  ["LABOUR", "Labour"],
  ["CONSUMER", "Consumer"],
];
const ROLE_LABELS = { CLIENT: "Client", LAWYER: "Lawyer", ADMIN: "Admin" };

const BIO_MAX = 1500;
const MAX_EXPERIENCE = 70;
const MAX_FEE = 1000000;

const ACCOUNT_FIELDS = ["first_name", "last_name", "email", "phone_number", "city"];
const PROFILE_FIELDS = ["specialization", "city", "experience_years", "consultation_fee", "bio"];
const PASSWORD_FIELDS = ["old_password", "new_password", "new_password2"];
const PASSWORD_FIELD_MAP = { old_password: "current", new_password: "next", new_password2: "confirm" };

/* ---------- styling helpers ---------- */

const baseInput =
  "w-full text-white rounded-lg px-4 py-3 text-sm focus:outline-none placeholder-white/30 border disabled:opacity-60 disabled:cursor-not-allowed";

function inputClass(error) {
  return `${baseInput} bg-white/10 ${
    error ? "border-red-500/60 focus:border-red-400" : "border-white/20 focus:border-[#D4AF37]"
  }`;
}

function selectClass(error) {
  return `${baseInput} bg-[#0A2540] ${
    error ? "border-red-500/60 focus:border-red-400" : "border-white/20 focus:border-[#D4AF37]"
  }`;
}

/* ---------- data helpers ---------- */

function displayName(user) {
  const full = `${user.first_name || ""} ${user.last_name || ""}`.trim();
  return full || user.username || "";
}

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
}

function toAccountForm(u) {
  return {
    first_name: u.first_name || "",
    last_name: u.last_name || "",
    email: u.email || "",
    phone_number: u.phone_number || "",
    city: u.city || "",
  };
}

function toProfileForm(p) {
  return {
    specialization: p.specialization || "CRIMINAL",
    city: p.city || "",
    experience_years: String(p.experience_years ?? 0),
    consultation_fee: String(Number(p.consultation_fee ?? 0)),
    bio: p.bio || "",
  };
}

// Turns a DRF error response into { fields: {name: message}, general: message }
function parseErrors(err, fallback, known) {
  const fields = {};
  let general = "";
  const data = err.response?.data;

  if (!err.response) {
    return { fields, general: "Could not reach the server. Check your connection and try again." };
  }
  if (!data || typeof data !== "object") {
    return { fields, general: fallback };
  }

  Object.entries(data).forEach(([key, val]) => {
    const msg = Array.isArray(val) ? val.join(" ") : typeof val === "string" ? val : "";
    if (!msg) return;
    if (known.includes(key)) fields[key] = msg;
    else general = key === "detail" || key === "error" || key === "non_field_errors" ? msg : `${key}: ${msg}`;
  });

  if (!general && Object.keys(fields).length === 0) general = fallback;
  return { fields, general };
}

/* ---------- client-side validation (same rules as the server) ---------- */

function validateAccount(f) {
  const errors = {};
  if (f.first_name.trim().length > 150) errors.first_name = "First name is too long.";
  if (f.last_name.trim().length > 150) errors.last_name = "Last name is too long.";

  const email = f.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";

  const phone = f.phone_number.trim();
  if (phone) {
    if (!/^[0-9+\-() ]+$/.test(phone)) {
      errors.phone_number = "Use digits, spaces and + - ( ) only.";
    } else {
      const digits = phone.replace(/\D/g, "").length;
      if (digits < 7 || digits > 15) errors.phone_number = "Enter a valid phone number (7 to 15 digits).";
    }
  }
  if (f.city.trim().length > 100) errors.city = "City name is too long.";
  return errors;
}

function validateProfile(f) {
  const errors = {};
  if (!f.city.trim()) errors.city = "City is required.";
  else if (f.city.trim().length > 100) errors.city = "City name is too long.";

  const years = Number(f.experience_years);
  if (f.experience_years === "" || !Number.isInteger(years) || years < 0 || years > MAX_EXPERIENCE) {
    errors.experience_years = `Enter a whole number between 0 and ${MAX_EXPERIENCE}.`;
  }

  const fee = Number(f.consultation_fee);
  if (f.consultation_fee === "" || Number.isNaN(fee) || fee < 0 || fee > MAX_FEE) {
    errors.consultation_fee = `Enter an amount between 0 and ${MAX_FEE.toLocaleString()}.`;
  }
  if (f.bio.trim().length > BIO_MAX) errors.bio = `Bio can have at most ${BIO_MAX} characters.`;
  return errors;
}

function validatePasswords(p) {
  const errors = {};
  if (!p.current) errors.current = "Enter your current password.";

  if (!p.next) errors.next = "Enter a new password.";
  else if (p.next.length < 8) errors.next = "Use at least 8 characters.";
  else if (/^\d+$/.test(p.next)) errors.next = "The password cannot be only numbers.";
  else if (p.next === p.current) errors.next = "The new password must be different from the current one.";

  if (!p.confirm) errors.confirm = "Confirm your new password.";
  else if (p.next && p.confirm !== p.next) errors.confirm = "Passwords do not match.";
  return errors;
}

/* ---------- small UI pieces ---------- */

function Field({ label, htmlFor, error, hint, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-white/70 text-sm mb-1 block">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-red-300 text-xs mt-1">{error}</p>
      ) : hint ? (
        <p className="text-white/30 text-xs mt-1">{hint}</p>
      ) : null}
    </div>
  );
}

function Banner({ type, children }) {
  const styles =
    type === "error"
      ? "bg-red-500/20 border-red-500/30 text-red-300"
      : type === "warning"
      ? "bg-yellow-500/10 border-yellow-500/30 text-yellow-300"
      : "bg-green-500/20 border-green-500/30 text-green-300";
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`border rounded-lg px-4 py-3 mb-5 text-sm ${styles}`}
    >
      {children}
    </div>
  );
}

function Card({ title, subtitle, children }) {
  return (
    <section className="bg-white/5 border border-white/10 rounded-2xl p-6 md:p-8">
      <h2 className="text-lg font-bold text-[#D4AF37]">{title}</h2>
      {subtitle && <p className="text-white/50 text-sm mt-1 mb-6">{subtitle}</p>}
      {!subtitle && <div className="mb-6" />}
      {children}
    </section>
  );
}

function FormActions({ dirty, saving, onDiscard, saveLabel = "Save changes" }) {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-2">
      <button
        type="submit"
        disabled={!dirty || saving}
        className="bg-[#D4AF37] text-[#0A2540] px-6 py-2.5 rounded-lg font-bold text-sm hover:bg-yellow-400 transition disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {saving ? "Saving..." : saveLabel}
      </button>
      <button
        type="button"
        onClick={onDiscard}
        disabled={!dirty || saving}
        className="bg-white/10 hover:bg-white/20 px-6 py-2.5 rounded-lg text-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Discard
      </button>
      {dirty && !saving && <span className="text-yellow-300/80 text-xs">You have unsaved changes</span>}
    </div>
  );
}

/* ---------- page ---------- */

function Settings() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [tab, setTab] = useState("account");
  const [notice, setNotice] = useState(null); // { section, type, text }

  const [accountForm, setAccountForm] = useState(null);
  const [accountBase, setAccountBase] = useState(null);
  const [accountErrors, setAccountErrors] = useState({});
  const [savingAccount, setSavingAccount] = useState(false);

  const [profileForm, setProfileForm] = useState(null);
  const [profileBase, setProfileBase] = useState(null);
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwErrors, setPwErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const meRes = await apiClient.get("/accounts/me/");
      const me = meRes.data;
      setUser(me);
      const form = toAccountForm(me);
      setAccountForm(form);
      setAccountBase(form);

      if (me.role === "LAWYER") {
        try {
          const res = await apiClient.get("/lawyers/me/");
          const pf = toProfileForm(res.data);
          setProfile(res.data);
          setProfileForm(pf);
          setProfileBase(pf);
          setProfileMissing(false);
        } catch (err) {
          if (err.response?.status === 404) {
            setProfile(null);
            setProfileMissing(true);
          } else {
            throw err;
          }
        }
      }
    } catch (err) {
      setLoadError("Could not load your settings. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const accountDirty = Boolean(
    accountForm && accountBase && JSON.stringify(accountForm) !== JSON.stringify(accountBase)
  );
  const profileDirty = Boolean(
    profileForm && profileBase && JSON.stringify(profileForm) !== JSON.stringify(profileBase)
  );
  const passwordDirty = Boolean(pw.current || pw.next || pw.confirm);

  // Warn before the tab is closed with unsaved profile/account changes
  useEffect(() => {
    if (!accountDirty && !profileDirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [accountDirty, profileDirty]);

  // Success messages disappear by themselves
  useEffect(() => {
    if (!notice || notice.type !== "success") return undefined;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  /* ----- account ----- */

  function handleAccountChange(e) {
    const { name, value } = e.target;
    setAccountForm((prev) => ({ ...prev, [name]: value }));
    setAccountErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
  }

  function discardAccount() {
    setAccountForm(accountBase);
    setAccountErrors({});
    setNotice(null);
  }

  async function saveAccount(e) {
    e.preventDefault();
    const clientErrors = validateAccount(accountForm);
    if (Object.keys(clientErrors).length) {
      setAccountErrors(clientErrors);
      setNotice({ section: "account", type: "error", text: "Please fix the highlighted fields." });
      return;
    }

    setSavingAccount(true);
    setNotice(null);
    setAccountErrors({});

    const payload = {
      first_name: accountForm.first_name.trim(),
      last_name: accountForm.last_name.trim(),
      email: accountForm.email.trim(),
      phone_number: accountForm.phone_number.trim(),
    };
    if (user.role !== "LAWYER") payload.city = accountForm.city.trim();

    try {
      const res = await apiClient.patch("/accounts/me/", payload);
      const saved = res.data;
      setUser(saved);
      const form = toAccountForm(saved);
      setAccountForm(form);
      setAccountBase(form);

      const stored = JSON.parse(localStorage.getItem("user") || "{}");
      localStorage.setItem("user", JSON.stringify({ ...stored, ...saved }));

      setNotice({ section: "account", type: "success", text: "Your account details have been updated." });
    } catch (err) {
      const { fields, general } = parseErrors(err, "Could not save your changes. Please try again.", ACCOUNT_FIELDS);
      setAccountErrors(fields);
      setNotice({ section: "account", type: "error", text: general || "Please fix the highlighted fields." });
    } finally {
      setSavingAccount(false);
    }
  }

  /* ----- professional profile ----- */

  function handleProfileChange(e) {
    const { name, value } = e.target;
    setProfileForm((prev) => ({ ...prev, [name]: value }));
    setProfileErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
  }

  function discardProfile() {
    setProfileForm(profileBase);
    setProfileErrors({});
    setNotice(null);
  }

  async function saveProfile(e) {
    e.preventDefault();
    const clientErrors = validateProfile(profileForm);
    if (Object.keys(clientErrors).length) {
      setProfileErrors(clientErrors);
      setNotice({ section: "profile", type: "error", text: "Please fix the highlighted fields." });
      return;
    }

    setSavingProfile(true);
    setNotice(null);
    setProfileErrors({});

    try {
      const res = await apiClient.patch("/lawyers/me/", {
        specialization: profileForm.specialization,
        city: profileForm.city.trim(),
        experience_years: parseInt(profileForm.experience_years, 10),
        consultation_fee: Number(profileForm.consultation_fee),
        bio: profileForm.bio.trim(),
      });
      const form = toProfileForm(res.data);
      setProfile(res.data);
      setProfileForm(form);
      setProfileBase(form);
      setNotice({
        section: "profile",
        type: "success",
        text: "Your professional profile has been updated. Clients see the changes immediately.",
      });
    } catch (err) {
      const { fields, general } = parseErrors(err, "Could not save your profile. Please try again.", PROFILE_FIELDS);
      setProfileErrors(fields);
      setNotice({ section: "profile", type: "error", text: general || "Please fix the highlighted fields." });
    } finally {
      setSavingProfile(false);
    }
  }

  /* ----- password ----- */

  function handlePasswordChange(e) {
    const { name, value } = e.target;
    setPw((prev) => ({ ...prev, [name]: value }));
    setPwErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
  }

  function discardPassword() {
    setPw({ current: "", next: "", confirm: "" });
    setPwErrors({});
    setNotice(null);
  }

  async function savePassword(e) {
    e.preventDefault();
    const clientErrors = validatePasswords(pw);
    if (Object.keys(clientErrors).length) {
      setPwErrors(clientErrors);
      setNotice({ section: "security", type: "error", text: "Please fix the highlighted fields." });
      return;
    }

    setSavingPw(true);
    setNotice(null);
    setPwErrors({});

    try {
      await apiClient.post("/accounts/change-password/", {
        old_password: pw.current,
        new_password: pw.next,
        new_password2: pw.confirm,
      });
      setPw({ current: "", next: "", confirm: "" });
      setNotice({ section: "security", type: "success", text: "Your password has been changed." });
    } catch (err) {
      const { fields, general } = parseErrors(err, "Could not change your password. Please try again.", PASSWORD_FIELDS);
      const mapped = {};
      Object.entries(fields).forEach(([key, msg]) => {
        mapped[PASSWORD_FIELD_MAP[key] || key] = msg;
      });
      setPwErrors(mapped);
      setNotice({ section: "security", type: "error", text: general || "Please fix the highlighted fields." });
    } finally {
      setSavingPw(false);
    }
  }

  /* ----- render ----- */

  const isLawyer = user?.role === "LAWYER";
  const tabs = [
    { id: "account", label: "Account", dirty: accountDirty },
    ...(isLawyer ? [{ id: "profile", label: "Professional profile", dirty: profileDirty }] : []),
    { id: "security", label: "Security", dirty: passwordDirty },
  ];
  const sectionNotice = notice && notice.section === tab ? notice : null;

  return (
    <div className="flex flex-col text-white">
      <AppNav />

      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-10">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-white/50 text-sm mt-1 mb-8">Manage your account, profile and security.</p>

        {loading ? (
          <div className="space-y-4">
            <div className="h-28 rounded-2xl bg-white/5 animate-pulse" />
            <div className="h-72 rounded-2xl bg-white/5 animate-pulse" />
          </div>
        ) : loadError ? (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 rounded-xl p-6 text-sm">
            <p>{loadError}</p>
            <button
              onClick={load}
              className="mt-4 bg-white/10 hover:bg-white/20 px-5 py-2 rounded-lg text-sm text-white transition"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {/* Identity card */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6 flex flex-wrap items-center gap-5">
              <div className="w-16 h-16 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] text-xl font-bold flex items-center justify-center shrink-0">
                {initials(displayName(user))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold truncate">{displayName(user)}</p>
                <p className="text-white/50 text-sm truncate">@{user.username}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-[10px] px-2.5 py-1 rounded-full bg-white/10 text-white/70">
                    {ROLE_LABELS[user.role] || user.role}
                  </span>
                  {isLawyer && profile && (
                    <span
                      className={`text-[10px] px-2.5 py-1 rounded-full ${
                        profile.is_verified
                          ? "bg-green-500/20 text-green-300"
                          : "bg-yellow-500/20 text-yellow-300"
                      }`}
                    >
                      {profile.is_verified ? "✓ Verified lawyer" : "Pending verification"}
                    </span>
                  )}
                  <span className="text-[10px] text-white/40">Member since {formatDate(user.date_joined)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-6">
              {/* Section navigation */}
              <nav className="md:w-56 shrink-0 flex md:flex-col gap-2 overflow-x-auto" aria-label="Settings sections">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`text-left text-sm px-4 py-2.5 rounded-lg whitespace-nowrap flex items-center justify-between gap-3 transition ${
                      tab === t.id ? "bg-white/10 text-[#D4AF37] font-semibold" : "text-white/60 hover:bg-white/5"
                    }`}
                  >
                    {t.label}
                    {t.dirty && <span className="w-2 h-2 rounded-full bg-yellow-400" title="Unsaved changes" />}
                  </button>
                ))}
              </nav>

              <div className="flex-1 min-w-0">
                {sectionNotice && <Banner type={sectionNotice.type}>{sectionNotice.text}</Banner>}

                {/* ACCOUNT */}
                {tab === "account" && (
                  <Card title="Account details" subtitle="Your contact information. Lawyers and clients see only what is needed to work together.">
                    <form onSubmit={saveAccount} noValidate className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="Username" htmlFor="username" hint="Your username cannot be changed.">
                          <input id="username" value={user.username} disabled className={inputClass()} />
                        </Field>
                        <Field label="Account type" htmlFor="role">
                          <input id="role" value={ROLE_LABELS[user.role] || user.role} disabled className={inputClass()} />
                        </Field>
                        <Field label="First name" htmlFor="first_name" error={accountErrors.first_name}>
                          <input
                            id="first_name"
                            name="first_name"
                            value={accountForm.first_name}
                            onChange={handleAccountChange}
                            autoComplete="given-name"
                            className={inputClass(accountErrors.first_name)}
                          />
                        </Field>
                        <Field label="Last name" htmlFor="last_name" error={accountErrors.last_name}>
                          <input
                            id="last_name"
                            name="last_name"
                            value={accountForm.last_name}
                            onChange={handleAccountChange}
                            autoComplete="family-name"
                            className={inputClass(accountErrors.last_name)}
                          />
                        </Field>
                        <Field label="Email" htmlFor="email" error={accountErrors.email}>
                          <input
                            id="email"
                            name="email"
                            type="email"
                            value={accountForm.email}
                            onChange={handleAccountChange}
                            autoComplete="email"
                            placeholder="name@example.com"
                            className={inputClass(accountErrors.email)}
                          />
                        </Field>
                        <Field label="Phone number" htmlFor="phone_number" error={accountErrors.phone_number}>
                          <input
                            id="phone_number"
                            name="phone_number"
                            value={accountForm.phone_number}
                            onChange={handleAccountChange}
                            autoComplete="tel"
                            placeholder="e.g. +92 300 1234567"
                            className={inputClass(accountErrors.phone_number)}
                          />
                        </Field>
                        {!isLawyer && (
                          <Field label="City" htmlFor="city" error={accountErrors.city}>
                            <input
                              id="city"
                              name="city"
                              value={accountForm.city}
                              onChange={handleAccountChange}
                              autoComplete="address-level2"
                              placeholder="e.g. Islamabad"
                              className={inputClass(accountErrors.city)}
                            />
                          </Field>
                        )}
                      </div>
                      {isLawyer && (
                        <p className="text-white/30 text-xs">
                          Your city is managed in the Professional profile section.
                        </p>
                      )}
                      <FormActions dirty={accountDirty} saving={savingAccount} onDiscard={discardAccount} />
                    </form>
                  </Card>
                )}

                {/* PROFESSIONAL PROFILE */}
                {tab === "profile" && isLawyer && (
                  <Card
                    title="Professional profile"
                    subtitle="This information is shown to clients and used to match you with cases."
                  >
                    {profileMissing ? (
                      <Banner type="warning">
                        You have not created your lawyer profile yet.{" "}
                        <button
                          type="button"
                          onClick={() => navigate("/lawyer/setup")}
                          className="underline font-semibold"
                        >
                          Create it now
                        </button>
                      </Banner>
                    ) : (
                      <form onSubmit={saveProfile} noValidate className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field label="Specialization" htmlFor="specialization" error={profileErrors.specialization}>
                            <select
                              id="specialization"
                              name="specialization"
                              value={profileForm.specialization}
                              onChange={handleProfileChange}
                              className={selectClass(profileErrors.specialization)}
                            >
                              {SPECIALIZATIONS.map(([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="City" htmlFor="profile_city" error={profileErrors.city}>
                            <input
                              id="profile_city"
                              name="city"
                              value={profileForm.city}
                              onChange={handleProfileChange}
                              placeholder="e.g. Islamabad"
                              className={inputClass(profileErrors.city)}
                            />
                          </Field>
                          <Field label="Experience (years)" htmlFor="experience_years" error={profileErrors.experience_years}>
                            <input
                              id="experience_years"
                              name="experience_years"
                              type="number"
                              min="0"
                              max={MAX_EXPERIENCE}
                              value={profileForm.experience_years}
                              onChange={handleProfileChange}
                              className={inputClass(profileErrors.experience_years)}
                            />
                          </Field>
                          <Field label="Consultation fee (PKR)" htmlFor="consultation_fee" error={profileErrors.consultation_fee}>
                            <input
                              id="consultation_fee"
                              name="consultation_fee"
                              type="number"
                              min="0"
                              max={MAX_FEE}
                              value={profileForm.consultation_fee}
                              onChange={handleProfileChange}
                              className={inputClass(profileErrors.consultation_fee)}
                            />
                          </Field>
                        </div>

                        <Field label="Bio" htmlFor="bio" error={profileErrors.bio}>
                          <textarea
                            id="bio"
                            name="bio"
                            rows={5}
                            value={profileForm.bio}
                            onChange={handleProfileChange}
                            placeholder="Briefly describe your practice, courts and areas of expertise..."
                            className={`${inputClass(profileErrors.bio)} resize-none`}
                          />
                          <p
                            className={`text-xs mt-1 text-right ${
                              profileForm.bio.length > BIO_MAX ? "text-red-300" : "text-white/30"
                            }`}
                          >
                            {profileForm.bio.length} / {BIO_MAX}
                          </p>
                        </Field>

                        {profile && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white/5 border border-white/10 rounded-lg p-4 text-sm">
                            <div>
                              <p className="text-white/40 text-xs mb-1">Rating</p>
                              <p>⭐ {profile.rating} / 5 (set by the platform)</p>
                            </div>
                            <div>
                              <p className="text-white/40 text-xs mb-1">Verification</p>
                              <p className={profile.is_verified ? "text-green-300" : "text-yellow-300"}>
                                {profile.is_verified
                                  ? "Verified by the platform admin"
                                  : "Waiting for admin verification. Only verified lawyers are recommended to clients."}
                              </p>
                            </div>
                          </div>
                        )}

                        <FormActions dirty={profileDirty} saving={savingProfile} onDiscard={discardProfile} />
                      </form>
                    )}
                  </Card>
                )}

                {/* SECURITY */}
                {tab === "security" && (
                  <Card title="Change password" subtitle="Use a strong password that you do not use anywhere else.">
                    <form onSubmit={savePassword} noValidate className="space-y-4 max-w-md">
                      <Field label="Current password" htmlFor="current" error={pwErrors.current}>
                        <input
                          id="current"
                          name="current"
                          type={showPw ? "text" : "password"}
                          value={pw.current}
                          onChange={handlePasswordChange}
                          autoComplete="current-password"
                          className={inputClass(pwErrors.current)}
                        />
                      </Field>
                      <Field
                        label="New password"
                        htmlFor="next"
                        error={pwErrors.next}
                        hint="At least 8 characters. Avoid common passwords and your username."
                      >
                        <input
                          id="next"
                          name="next"
                          type={showPw ? "text" : "password"}
                          value={pw.next}
                          onChange={handlePasswordChange}
                          autoComplete="new-password"
                          className={inputClass(pwErrors.next)}
                        />
                      </Field>
                      <Field label="Confirm new password" htmlFor="confirm" error={pwErrors.confirm}>
                        <input
                          id="confirm"
                          name="confirm"
                          type={showPw ? "text" : "password"}
                          value={pw.confirm}
                          onChange={handlePasswordChange}
                          autoComplete="new-password"
                          className={inputClass(pwErrors.confirm)}
                        />
                      </Field>
                      <label className="flex items-center gap-2 text-xs text-white/60 cursor-pointer">
                        <input type="checkbox" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} />
                        Show passwords
                      </label>
                      <FormActions
                        dirty={passwordDirty}
                        saving={savingPw}
                        onDiscard={discardPassword}
                        saveLabel="Change password"
                      />
                      <p className="text-white/30 text-xs">You stay signed in on this device after changing your password.</p>
                    </form>
                  </Card>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default Settings;