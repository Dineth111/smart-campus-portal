import axios from "axios";

const envVite = import.meta.env.VITE_API_BASE_URL

/**
 * - Dev, unset: `''` so axios + fetch use `/api/...` on the Vite dev origin; Vite proxies to 8081 (no
 *   cross-origin requests for attachment blobs — a common cause of "Failed" in the PHOTOS column).
 * - Dev, explicit: `VITE_API_BASE_URL=` or full URL in .env
 * - Prod, unset: fall back to `http://localhost:8081` (override via `VITE_API_BASE_URL` in production).
 */
function resolveApiBase() {
  if (envVite !== undefined && envVite !== null) {
    return String(envVite).replace(/\/$/, "")
  }
  if (import.meta.env.DEV) {
    return ""
  }
  return "http://localhost:8081"
}

export const apiBaseUrl = resolveApiBase()

export const http = axios.create({
  baseURL: apiBaseUrl,
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem("cc_token");
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
