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

export async function deleteBiroPlayer(token, id) {
  const { data } = await api.delete("/api/admin/biro-players/" + encodeURIComponent(id), {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export async function saveBiroPlayer(token, player) {
  const { data } = await api.post("/api/admin/biro-players", player, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export async function loadAdminUsers(token, query = "") {
  const { data } = await api.get("/api/admin/users", {
    params: { q: query },
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export async function loadAccount(token) {
  const { data } = await api.get("/api/users/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export async function saveAccount(token, save) {
  const { data } = await api.put(
    "/api/users/me/save",
    { save },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data;
}

export async function resetAccountSave(token, save) {
  const { data } = await api.post(
    "/api/users/me/reset",
    { save },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data;
}

export async function logoutAccount(token) {
  const { data } = await api.post(
    "/api/users/logout",
    {},
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data;
}

export async function loadUserAttendance(token, claim, day) {
  const { data } = await api.post(
    "/api/users/attendance",
    { claim, day },
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return data;
}

export function errorMessage(error, fallback) {
  return error.response?.data?.error || fallback;
}

export async function loadAdminHealth(token) {
  const { data } = await api.get("/api/admin/health", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

export async function community(path,method="GET",data,token=localStorage.biroAuthToken) {
  const response=await api.request({
    url:"/api/community"+path,method,data,
    headers:token?{Authorization:"Bearer "+token}:{},
  });
  return response.data;
}
