import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:8000" : ""),
  timeout: 30000,
  headers: { "Content-Type": "application/json" },
});

export const getHealth = () => api.get("/health").then(({ data }) => data);
export const getDashboard = () => api.get("/dashboard").then(({ data }) => data);
export const getAnalytics = () => api.get("/analytics").then(({ data }) => data);
export const getWildfires = (params = {}) => api.get("/wildfires", { params }).then(({ data }) => data);
export const predictFire = (payload) => api.post("/predict", payload).then(({ data }) => data);
export const getHistory = (params = {}) => api.get("/history", { params }).then(({ data }) => data);
export const deleteHistory = (id) => api.delete(`/history/${id}`).then(({ data }) => data);
export const getModelResults = () => api.get("/results").then(({ data }) => data);

export function getApiError(error) {
  return error.response?.data?.detail || error.message || "The request could not be completed.";
}
