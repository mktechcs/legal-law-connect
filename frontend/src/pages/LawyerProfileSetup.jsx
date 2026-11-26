/**
 * Lawyer Profile Setup Page
 * Shown once, right after a lawyer registers, to create the professional profile.
 * Later changes are made in Settings.
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import apiClient from "../api/client";

const SPECIALIZATIONS = [
  { value: "CRIMINAL", label: "Criminal" },
  { value: "CIVIL", label: "Civil" },
  { value: "FAMILY", label: "Family" },
  { value: "PROPERTY", label: "Property" },
  { value: "CORPORATE", label: "Corporate" },
  { value: "LABOUR", label: "Labour" },
  { value: "CONSUMER", label: "Consumer" },
];

const BIO_MAX = 1500;
const MAX_EXPERIENCE = 70;
const MAX_FEE = 1000000;
const FIELDS = ["specialization", "city", "experience_years", "consultation_fee", "bio"];
const OTHER_HOME = { CLIENT: "/dashboard", ADMIN: "/admin/dashboard" };

const baseInput =
  "w-full text-white rounded-lg px-4 py-3 text-sm focus:outline-none placeholder-white/30 border";

function inputClass(error) {
  return `${baseInput} bg-white/10 ${
    error ? "border-red-500/60 focus:border-red-400" : "border-white/20 focus:border-[#D4AF37]"
  }`;
}

function validate(f) {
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

function LawyerProfileSetup() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [form, setForm] = useState({
    specialization: "CRIMINAL",
    city: "",
    experience_years: "",
    consultation_fee: "",
    bio: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Only lawyers belong here, and only if they have no profile yet.
  useEffect(() => {
    let cancelled = false;
    const user = JSON.parse(localStorage.getItem("user") || "{}");

    async function guard() {
      if (user.role && user.role !== "LAWYER") {
        navigate(OTHER_HOME[user.role] || "/", { replace: true });
        return;
      }
      try {
        await apiClient.get("/lawyers/me/");
        if (!cancelled) navigate("/lawyer/dashboard", { replace: true });
      } catch (err) {
        if (!cancelled && err.response && err.response.status !== 404) {
          setError("Could not check your profile status. You can still try to create it.");
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    guard();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const clientErrors = validate(form);
    if (Object.keys(clientErrors).length) {
      setFieldErrors(clientErrors);
      setError("Please fix the highlighted fields.");
      return;
    }

    setLoading(true);
    setFieldErrors({});
    try {
      await apiClient.post("/lawyers/", {
        specialization: form.specialization,
        city: form.city.trim(),
        experience_years: parseInt(form.experience_years, 10),
        consultation_fee: Number(form.consultation_fee),
        bio: form.bio.trim(),
      });
      navigate("/lawyer/dashboard");
    } catch (err) {
      const data = err.response?.data;
      if (!err.response) {
        setError("Could not reach the server. Check your connection and try again.");
      } else if (data && typeof data === "object") {
        const fields = {};
        let general = "";
        Object.entries(data).forEach(([key, val]) => {
          const msg = Array.isArray(val) ? val.join(" ") : typeof val === "string" ? val : "";
          if (!msg) return;
          if (FIELDS.includes(key)) fields[key] = msg;
          else general = msg;
        });
        if (/already exists/i.test(general)) {
          navigate("/lawyer/dashboard", { replace: true });
          return;
        }
        setFieldErrors(fields);
        setError(general || "Please fix the highlighted fields.");
      } else {
        setError("Profile setup failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0A2540] flex items-center justify-center text-white/50 text-sm">
        Checking your profile...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A2540] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <span className="text-4xl">⚖️</span>
          <h1 className="text-2xl font-bold text-[#D4AF37] mt-2">Legal Law Connect</h1>
          <p className="text-white/50 text-sm mt-1">Complete your lawyer profile</p>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
          <h2 className="text-white text-xl font-semibold mb-2">Setup Your Profile</h2>
          <p className="text-white/40 text-sm mb-6">
            This information will be shown to clients looking for a lawyer. You can change it later in Settings.
          </p>

          {error && (
            <div
              role="alert"
              className="bg-red-500/20 border border-red-500/30 text-red-300 rounded-lg px-4 py-3 mb-5 text-sm"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="specialization" className="text-white/70 text-sm mb-1 block">
                Specialization
              </label>
              <select
                id="specialization"
                name="specialization"
                value={form.specialization}
                onChange={handleChange}
                className={`${inputClass(fieldErrors.specialization)} bg-[#0A2540]`}
              >
                {SPECIALIZATIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              {fieldErrors.specialization && (
                <p className="text-red-300 text-xs mt-1">{fieldErrors.specialization}</p>
              )}
            </div>

            <div>
              <label htmlFor="city" className="text-white/70 text-sm mb-1 block">
                City
              </label>
              <input
                id="city"
                type="text"
                name="city"
                value={form.city}
                onChange={handleChange}
                placeholder="e.g. Islamabad"
                className={inputClass(fieldErrors.city)}
              />
              {fieldErrors.city && <p className="text-red-300 text-xs mt-1">{fieldErrors.city}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="experience_years" className="text-white/70 text-sm mb-1 block">
                  Experience (Years)
                </label>
                <input
                  id="experience_years"
                  type="number"
                  name="experience_years"
                  value={form.experience_years}
                  onChange={handleChange}
                  min="0"
                  max={MAX_EXPERIENCE}
                  placeholder="e.g. 5"
                  className={inputClass(fieldErrors.experience_years)}
                />
                {fieldErrors.experience_years && (
                  <p className="text-red-300 text-xs mt-1">{fieldErrors.experience_years}</p>
                )}
              </div>
              <div>
                <label htmlFor="consultation_fee" className="text-white/70 text-sm mb-1 block">
                  Consultation Fee (PKR)
                </label>
                <input
                  id="consultation_fee"
                  type="number"
                  name="consultation_fee"
                  value={form.consultation_fee}
                  onChange={handleChange}
                  min="0"
                  max={MAX_FEE}
                  placeholder="e.g. 3000"
                  className={inputClass(fieldErrors.consultation_fee)}
                />
                {fieldErrors.consultation_fee && (
                  <p className="text-red-300 text-xs mt-1">{fieldErrors.consultation_fee}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="bio" className="text-white/70 text-sm mb-1 block">
                Bio (optional)
              </label>
              <textarea
                id="bio"
                name="bio"
                value={form.bio}
                onChange={handleChange}
                rows={3}
                placeholder="Brief description about yourself and your practice..."
                className={`${inputClass(fieldErrors.bio)} resize-none`}
              />
              <p
                className={`text-xs mt-1 text-right ${
                  form.bio.length > BIO_MAX ? "text-red-300" : "text-white/30"
                }`}
              >
                {form.bio.length} / {BIO_MAX}
              </p>
              {fieldErrors.bio && <p className="text-red-300 text-xs">{fieldErrors.bio}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#D4AF37] text-[#0A2540] py-3 rounded-lg font-bold text-sm hover:bg-yellow-400 transition disabled:opacity-50 mt-2"
            >
              {loading ? "Saving..." : "Complete Profile"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default LawyerProfileSetup;