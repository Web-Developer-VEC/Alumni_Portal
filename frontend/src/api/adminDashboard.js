import api from "./api";

export const getAdminOverview = async () => {
  const res = await api.get("/hod/dashboard/overview");
  return res.data;
};

export const getAdminAnalytics = async () => {
  const res = await api.get("/hod/analytics");
  return res.data;
};

export const getAdminUsers = async (params = {}) => {
  const res = await api.get("/hod/users", { params });
  return res.data;
};

export const createAdminUser = async (payload) => {
  const res = await api.post("/hod/users", payload);
  return res.data;
};

export const updateAdminUser = async (id, payload) => {
  const res = await api.put(`/hod/users/${id}`, payload);
  return res.data;
};

export const updateAdminUserStatus = async (id, payload) => {
  const res = await api.patch(`/hod/users/${id}/status`, payload);
  return res.data;
};

export const resetAdminUserAccess = async (id, newPassword) => {
  const res = await api.post(`/hod/users/${id}/reset-access`, { newPassword });
  return res.data;
};

export const getAdminContentPosts = async (params = {}) => {
  const res = await api.get("/hod/content/posts", { params });
  return res.data;
};

export const deleteAdminPost = async (id) => {
  const res = await api.delete(`/hod/content/posts/${id}`);
  return res.data;
};

export const deleteAdminComment = async (postId, commentId) => {
  const res = await api.delete(`/hod/content/posts/${postId}/comments/${commentId}`);
  return res.data;
};

export const dismissAdminPostReports = async (id) => {
  const res = await api.patch(`/hod/content/posts/${id}/dismiss-reports`);
  return res.data;
};

export const publishAdminAnnouncement = async (payload) => {
  const res = await api.post("/hod/content/announcements", payload);
  return res.data;
};

export const getPendingPostsAdmin = async (status = "PENDING") => {
  const res = await api.get("/hod/posts/pending", { params: { status } });
  return res.data;
};

export const approvePostAdmin = async (id) => {
  const res = await api.patch(`/hod/posts/approve/${id}`);
  return res.data;
};

export const rejectPostAdmin = async (id, reason = "") => {
  const res = await api.patch(`/hod/posts/reject/${id}`, { rejectReason: reason });
  return res.data;
};

export const getEventRegistrationsAdmin = async (eventId) => {
  const res = await api.get(`/hod/events/${eventId}/registrations`);
  return res.data;
};

export const toggleEventAttendanceAdmin = async (eventId, regId, attended) => {
  const res = await api.patch(`/hod/events/${eventId}/attendance/${regId}`, {
    attended,
  });
  return res.data;
};

export const sendEventNotificationAdmin = async (eventId, message) => {
  const res = await api.post(`/hod/events/${eventId}/notify`, { message });
  return res.data;
};

export const getEventReportAdmin = async (eventId) => {
  const res = await api.get(`/hod/events/${eventId}/report`);
  return res.data;
};
