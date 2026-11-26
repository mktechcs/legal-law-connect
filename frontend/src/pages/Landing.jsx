/**
 * Landing Page
 * Public homepage with hero section, features, and call-to-action buttons.
 */
import { useNavigate } from "react-router-dom";

function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#0A2540] text-white">
      {/* Navbar */}
      <nav className="flex justify-between items-center px-8 py-5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="text-2xl">⚖️</span>
          <span className="text-xl font-bold text-[#D4AF37]">Legal Law Connect</span>
        </div>
        <div className="flex gap-4">
          <button
            onClick={() => navigate("/lawyers")}
            className="text-white/80 hover:text-white px-4 py-2 transition"
          >
            Find Lawyers
          </button>
          <button
            onClick={() => navigate("/login")}
            className="text-white/80 hover:text-white px-4 py-2 transition"
          >
            Login
          </button>
          <button
            onClick={() => navigate("/register")}
            className="bg-[#D4AF37] text-[#0A2540] px-5 py-2 rounded-lg font-semibold hover:bg-yellow-400 transition"
          >
            Get Started
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="flex flex-col items-center justify-center text-center px-6 py-24">
        <h1 className="text-5xl font-bold mb-6 leading-tight">
          AI-Based Legal Case Classification
          <br />
          <span className="text-[#D4AF37]">& Lawyer Recommendation</span>
        </h1>
        <p className="text-white/70 text-lg max-w-2xl mb-10">
          Describe your legal issue in Urdu or English. Our AI will classify
          your case and connect you with the most suitable lawyer instantly.
        </p>
        <div className="flex gap-4">
          <button
            onClick={() => navigate("/register")}
            className="bg-[#D4AF37] text-[#0A2540] px-8 py-3 rounded-lg font-bold text-lg hover:bg-yellow-400 transition"
          >
            Submit Your Case
          </button>
          <button
            onClick={() => navigate("/lawyers")}
            className="border border-white/30 text-white px-8 py-3 rounded-lg font-bold text-lg hover:bg-white/10 transition"
          >
            Browse Lawyers
          </button>
        </div>
      </div>

      {/* Features Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 px-12 pb-20">
        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
          <div className="text-3xl mb-3">🤖</div>
          <h3 className="text-lg font-bold text-[#D4AF37] mb-2">AI Classification</h3>
          <p className="text-white/60 text-sm">
            BERT multilingual model classifies your case into Criminal, Civil,
            Family, Property, Corporate, Labour, or Consumer law with up to 85%
            accuracy.
          </p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
          <div className="text-3xl mb-3">🔍</div>
          <h3 className="text-lg font-bold text-[#D4AF37] mb-2">Smart Matching</h3>
          <p className="text-white/60 text-sm">
            Our weighted algorithm matches you with the best lawyer based on
            specialization, location, experience, fee, and rating.
          </p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
          <div className="text-3xl mb-3">🇵🇰</div>
          <h3 className="text-lg font-bold text-[#D4AF37] mb-2">Urdu & English</h3>
          <p className="text-white/60 text-sm">
            Fully supports both Urdu and English case descriptions, making
            legal help accessible to all Pakistani citizens.
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-white/30 text-sm pb-8">
        © 2025 Legal Law Connect — Ibadat International University, Islamabad
      </div>
    </div>
  );
}

export default Landing;