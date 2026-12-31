import axios from "axios";
import { clearSession, getRefreshToken, getToken, setSession } from "./session";
import { BACKEND_URL } from "../utils/apiBase";

const api = axios.create({
  baseURL: BACKEND_URL + "/api",
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const url = originalRequest?.url || "";
    if (status === 403 && error.response?.data?.message === "Account access is suspended") {
      clearSession();
      if (window.location.pathname !== "/") window.location.href = "/";
      return Promise.reject(error);
    }

    const isAuthRoute =
      url.includes("/auth/login") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/register") ||
      url.includes("/auth/send-otp") ||
      url.includes("/auth/set-password") ||
      url.includes("/auth/oauth/exchange");

    if (status === 401 && !originalRequest?._retry && !isAuthRoute) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          const refreshToken = getRefreshToken();
          refreshPromise = axios
            .post(
              BACKEND_URL + "/api/auth/refresh",
              refreshToken ? { refreshToken } : {},
              { withCredentials: true }
            )
            .then((res) => {
              const { token: newToken, refreshToken: newRefresh, user } = res.data || {};
              if (!newToken) throw new Error("Missing refreshed token");
              setSession({
                token: newToken,
                refreshToken: newRefresh,
                role: user?.role ? String(user.role).toUpperCase() : undefined,
                user,
              });
              return newToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const freshToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${freshToken}`;
        return api(originalRequest);
      } catch (refreshErr) {
        clearSession();
        if (typeof window !== "undefined" && window.location.pathname !== "/") {
          window.location.href = "/";
        }
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
