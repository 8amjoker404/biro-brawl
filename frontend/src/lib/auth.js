import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3000",
  timeout: 6000,
  headers: { "Content-Type": "application/json" },
});

export async function googleSignIn(credential) {
  const { data } = await api.post("/api/auth/google", { credential });
  return data;
}

export async function adminSignIn(email, password) {
  const { data } = await api.post("/api/admin/auth/login", { email, password });
  return data;
}

export async function loadAdminDashboard(token) {
  const { data } = await api.get("/api/admin/dashboard", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export async function registerAccount(email, password, displayName) {
  const { data } = await api.post("/api/auth/register", { email, password, displayName });
  return data;
}

export async function loginAccount(email, password) {
  const { data } = await api.post("/api/auth/login", { email, password });
  return data;
}

export async function loadAccount(token) {
  const { data } = await api.get("/api/account/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export async function saveAccount(token, save) {
  const { data } = await api.put(
    "/api/account/save",
    { save },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data;
}

export function errorMessage(error, fallback) {
  return error.response?.data?.error || fallback;
}
