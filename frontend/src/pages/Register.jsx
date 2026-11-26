/**
 * Register Page
 * Creates a new user account (Client or Lawyer) and redirects to dashboard.
 */
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import apiClient from "../api/client";

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    password2: "",
    role: "CLIENT",
    phone_number: "",
    city: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (form.password !== form.password2) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    try {
      const res = await apiClient.post("/accounts/register/", form);
      localStorage.setItem("access_token", res.data.access);
      localStorage.setItem("refresh_token", res.data.refresh);
      localStorage.setItem("user", JSON.stringify(res.data.user));

      if (res.data.user.role === "LAWYER") {
        navigate("/lawyer/setup");
      } else {
        navigate("/dashboard");
      }
    } catch (err) {
      const data = err.response?.data;
      if (data) {
        const firstError = Object.values(data)[0];
        setError(Array.isArray(firstError) ? firstError[0] : firstError);
      } else {
        setError("Registration failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A2540] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <span className="text-4xl">⚖️</span>
          <h1 className="text-2xl font-bold text-[#D4AF37] mt-2">Legal Law Connect</h1>
          <p className="text-white/50 text-sm mt-1">Create your account</p>
        </div>

        {/* Card */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-8">
          <h2 className="text-white text-xl font-semibold mb-6">Get Started</h2>

          {error && (
            <div className="bg-red-500/20 border border-red-500/30 text-red-300 rounded-lg px-4 py-3 mb-5 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-white/70 text-sm mb-1 block">Username</label>
              <input
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                required
                placeholder="Choose a username"
                className="w-full bg-white/10 border border-white/20 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#D4AF37] placeholder-white/30"
              />
            </div>

            <div>
              <label className="text-white/70 text-sm mb-1 block">Email</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="Enter your email"
                className="w-full bg-white/10 border border-white/20 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#D4AF37] placeholder-white/30"
              />
            </div>

            <div>
              <label className="text-white/70 text-sm mb-1 block">I am a</label>
              <select
                name="role"
                value={form.role}
                onChange={handleChange}
                className="w-full bg-[#0A2540] border border-white/20 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="CLIENT">Client (I need legal help)</option>
                <option value="LAWYER">Lawyer (I provide legal services)</option>
              </select>
            </div>

            <div>
              <label className="text-white/70 text-sm mb-1 block">City</label>
              <input
                type="text"
                name="city"
                value={form.city}
                onChange={handleChange}
                placeholder="Your city"
                className="w-full bg-white/10 border border-white/20 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#D4AF37] placeholder-white/30"
              />
            </div>

            <div>
              <label className="text-white/70 text-sm mb-1 block">Phone Number</label>
              <input
                type="text"
                name="phone_number"
                value={form.phone_number}
                onChange={handleChange}
                placeholder="+92 300 0000000"
                className="w-full bg-white/10 border border-white/20 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#D4AF37] placeholder-white/30"
              />
            </div>

            <div>
              <label className="text-white/70 text-sm mb-1 block">Password</label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                required
                placeholder="Create a password"
                className="w-full bg-white/10 border border-white/20 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#D4AF37] placeholder-white/30"
              />
            </div>

            <div>
              <label className="text-white/70 text-sm mb-1 block">Confirm Password</label>
              <input
                type="password"
                name="password2"
                value={form.password2}
                onChange={handleChange}
                required
                placeholder="Repeat your password"
                className="w-full bg-white/10 border border-white/20 text-white rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-[#D4AF37] placeholder-white/30"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#D4AF37] text-[#0A2540] py-3 rounded-lg font-bold text-sm hover:bg-yellow-400 transition disabled:opacity-50 mt-2"
            >
              {loading ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <p className="text-white/40 text-sm text-center mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-[#D4AF37] hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Register;