/**
 * Axios client for the Legal Law Connect backend.
 * - Sends the JWT access token on private requests only.
 * - Refreshes an expired access token once (shared by parallel requests) and retries.
 * - Signs the user out only when the session really cannot be restored.
 */
import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// Endpoints that must never receive a token (and must never trigger a logout).
const PUBLIC_ENDPOINTS = ["/accounts/login/", "/accounts/register/", "/accounts/token/refresh/"];
// Pages that stay open for visitors who are not signed in.
const PUBLIC_PAGES = ["/", "/login", "/register", "/lawyers"];

function isPublicRequest(config) {
  const url = config?.url || "";
  if (PUBLIC_ENDPOINTS.some((p) => url.includes(p))) return true;
  const method = (config?.method || "get").toLowerCase();
  return method === "get" && /^\/lawyers\/?(\?.*)?$/.test(url);
}

function clearSession() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("user");
}

function redirectToLogin() {
  if (!PUBLIC_PAGES.includes(window.location.pathname)) {
    window.location.assign("/login");
  }
}

let refreshPromise = null;

// One refresh at a time: parallel requests that fail together share the same refresh call.
function refreshAccessToken() {
  if (!refreshPromise) {
    const refresh = localStorage.getItem("refresh_token");
    if (!refresh) {
      const err = new Error("No refresh token");
      err.noToken = true;
      return Promise.reject(err);
    }
    refreshPromise = axios
      .post(`${API_BASE_URL}/accounts/token/refresh/`, { refresh })
      .then((res) => {
        localStorage.setItem("access_token", res.data.access);
        if (res.data.refresh) localStorage.setItem("refresh_token", res.data.refresh);
        return res.data.access;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token && !isPublicRequest(config)) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const unauthorized = error.response?.status === 401;

    if (!unauthorized || !original || original._retry || isPublicRequest(original)) {
      return Promise.reject(error);
    }
    original._retry = true;

    try {
      const access = await refreshAccessToken();
      original.headers.Authorization = `Bearer ${access}`;
      return apiClient(original);
    } catch (refreshError) {
      // Sign out only if the session is truly dead, not on a temporary network problem.
      if (refreshError.noToken || refreshError.response) {
        clearSession();
        redirectToLogin();
      }
      return Promise.reject(error);
    }
  }
);

export default apiClient;