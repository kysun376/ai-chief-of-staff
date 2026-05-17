import axios from "axios";
import { useAuthStore } from "../store/authStore";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000",
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// Module API helpers
export const authApi = {
  requestOtp: (email: string) => api.post("/auth/request-otp", { email }),
  verifyOtp: (email: string, code: string) => api.post("/auth/verify-otp", { email, code }),
  me: () => api.get("/auth/me"),
};

export const memoryApi = {
  getPreferences: () => api.get("/memory/preferences"),
  updatePreferences: (data: Record<string, string>) => api.post("/memory/preferences", data),
  uploadFile: (file: File, category = "document") => {
    const form = new FormData();
    form.append("file", file);
    return api.post(`/memory/upload?category=${category}`, form);
  },
  getContext: (query: string) => api.get(`/memory/context?query=${encodeURIComponent(query)}`),
};

export const commsApi = {
  run: () => api.post("/modules/comms/run"),
  results: () => api.get("/modules/comms/results"),
  status: () => api.get("/modules/comms/status"),
};

export const briefingApi = {
  run: (date?: string) => api.post(`/modules/briefing/run${date ? `?date=${date}` : ""}`),
  results: (date?: string) => api.get(`/modules/briefing/results${date ? `?date=${date}` : ""}`),
  status: () => api.get("/modules/briefing/status"),
  research: (meetingId: string, hints = "") => api.post(`/modules/briefing/meetings/${meetingId}/research`, { hints }),
  deleteMeeting: (meetingId: string) => api.delete(`/modules/briefing/meetings/${meetingId}`),
};

export const marketScanApi = {
  run: () => api.post("/modules/market-scan/run"),
  results: () => api.get("/modules/market-scan/results"),
  status: () => api.get("/modules/market-scan/status"),
  getSources: () => api.get("/modules/market-scan/sources"),
  addSource: (platform: string, handle: string, name: string) =>
    api.post(`/modules/market-scan/sources?platform=${platform}&handle_or_url=${encodeURIComponent(handle)}&display_name=${encodeURIComponent(name)}`),
  deleteSource: (id: string) => api.delete(`/modules/market-scan/sources/${id}`),
};

export const goalApi = {
  run: () => api.post("/modules/goal-setting/run"),
  results: () => api.get("/modules/goal-setting/results"),
  status: () => api.get("/modules/goal-setting/status"),
  getGoals: () => api.get("/modules/goal-setting/goals"),
  addGoal: (text: string) => api.post(`/modules/goal-setting/goals?goal_text=${encodeURIComponent(text)}`),
  deleteGoal: (id: string) => api.delete(`/modules/goal-setting/goals/${id}`),
};

export const actionItemsApi = {
  list: (status = "open") => api.get(`/modules/action-items/?status=${status}`),
  create: (data: { title: string; notes?: string; due_date?: string; priority?: string }) =>
    api.post("/modules/action-items/", data),
  update: (id: string, data: Record<string, unknown>) => api.patch(`/modules/action-items/${id}`, data),
  delete: (id: string) => api.delete(`/modules/action-items/${id}`),
  blockTime: (id: string, duration = 30) =>
    api.post(`/modules/action-items/${id}/block-time`, { duration_minutes: duration }),
  syncApple: (id: string) => api.post(`/modules/action-items/${id}/sync-apple`),
};
