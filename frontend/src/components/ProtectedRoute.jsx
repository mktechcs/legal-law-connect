import { Navigate, useLocation } from "react-router-dom";

const HOME = {
  CLIENT: "/dashboard",
  LAWYER: "/lawyer/dashboard",
  ADMIN: "/admin/dashboard",
};

function readUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
}

/**
 * Lets a signed-in user through. With `roles`, only those roles may open the page;
 * anyone else is sent to their own dashboard.
 */
function ProtectedRoute({ children, roles }) {
  const location = useLocation();

  if (!localStorage.getItem("access_token")) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && roles.length) {
    const user = readUser();
    if (user.role && !roles.includes(user.role)) {
      return <Navigate to={HOME[user.role] || "/"} replace />;
    }
  }

  return children;
}

export default ProtectedRoute;