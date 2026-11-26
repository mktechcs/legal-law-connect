/**
 * Legal Law Connect - Main App Component
 * Public pages have no shell. Signed-in pages share the sidebar layout.
 */
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ClientDashboard from "./pages/ClientDashboard";
import LawyerDashboard from "./pages/LawyerDashboard";
import LawyersList from "./pages/LawyersList";
import LawyerProfileSetup from "./pages/LawyerProfileSetup";
import AdminDashboard from "./pages/AdminDashboard";
import Messages from "./pages/Messages";
import Settings from "./pages/Settings";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./components/AppLayout";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* One-time page right after a lawyer registers */}
        <Route
          path="/lawyer/setup"
          element={
            <ProtectedRoute roles={["LAWYER"]}>
              <LawyerProfileSetup />
            </ProtectedRoute>
          }
        />

        {/* Open to everyone: signed-in users see it inside the sidebar layout */}
        <Route element={<AppLayout allowGuest />}>
          <Route path="/lawyers" element={<LawyersList />} />
        </Route>

        {/* Signed-in pages */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute roles={["CLIENT"]}>
                <ClientDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lawyer/dashboard"
            element={
              <ProtectedRoute roles={["LAWYER"]}>
                <LawyerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute roles={["ADMIN"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/messages"
            element={
              <ProtectedRoute roles={["CLIENT", "LAWYER"]}>
                <Messages />
              </ProtectedRoute>
            }
          />
          <Route
            path="/messages/:caseId"
            element={
              <ProtectedRoute roles={["CLIENT", "LAWYER"]}>
                <Messages />
              </ProtectedRoute>
            }
          />
          <Route path="/settings" element={<Settings />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;