import api from "./api";

export const REPORT_REASONS = ["Harassment", "Spam", "Impersonation", "Inappropriate content", "Other"];
export const submitUserReport = async (data) => (await api.post("/user-reports", data)).data;
export const getUserReports = async (params) => (await api.get("/hod/user-reports", { params })).data;
export const reviewUserReport = async (id, data) => (await api.patch(`/hod/user-reports/${id}`, data)).data;
export const getUserReportAnalytics = async (params) => (await api.get("/hod/user-report-analytics", { params })).data;
