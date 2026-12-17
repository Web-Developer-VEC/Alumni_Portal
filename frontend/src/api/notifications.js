import api from "./api";

export const fetchNotifications = async (category = "all", page = 1, limit = 50) => {
  const res = await api.get("/notifications", {
    params: { category, page, limit },
  });
  return res.data;
};

export const markNotificationReadApi = async (id) => {
  const res = await api.patch(`/notifications/${id}/read`);
  return res.data;
};

export const markAllNotificationsReadApi = async () => {
  const res = await api.patch("/notifications/read-all");
  return res.data;
};
