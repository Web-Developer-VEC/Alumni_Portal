import api from "./api";

export const fetchConversations = async (filter = "all") => {
  const res = await api.get(`/messages/conversations`, { params: { filter } });
  return res.data;
};

export const fetchMessageRequests = async () => {
  const res = await api.get(`/messages/requests`);
  return res.data;
};

export const fetchMessages = async (conversationId, page = 1, limit = 50) => {
  const res = await api.get(`/messages/${conversationId}`, {
    params: { page, limit },
  });
  return res.data;
};

export const fetchEligibleUsers = async () => {
  const res = await api.get(`/messages/users`);
  return res.data;
};

export const sendMessageApi = async ({
  receiverId,
  text = "",
  files = [],
  replyTo = null,
  messageType = undefined,
  sharedProfile = null,
  sharedPost = null,
  attachments = null,
}) => {
  if (files && files.length > 0) {
    const formData = new FormData();
    formData.append("receiverId", receiverId);
    if (text) formData.append("text", text);
    if (replyTo) formData.append("replyTo", JSON.stringify(replyTo));
    if (messageType) formData.append("messageType", messageType);
    if (sharedProfile) formData.append("sharedProfile", JSON.stringify(sharedProfile));
    if (sharedPost) formData.append("sharedPost", JSON.stringify(sharedPost));
    files.forEach((file) => {
      formData.append("attachments", file);
    });
    const res = await api.post(`/messages/send`, formData);
    return res.data;
  }

  const res = await api.post(`/messages/send`, {
    receiverId,
    text,
    replyTo,
    messageType,
    sharedProfile,
    sharedPost,
    attachments,
  });
  return res.data;
};

export const acceptMessageRequestApi = async (conversationId) => {
  const res = await api.patch(`/messages/${conversationId}/accept`);
  return res.data;
};

export const rejectMessageRequestApi = async (conversationId) => {
  const res = await api.patch(`/messages/${conversationId}/reject`);
  return res.data;
};

export const blockConversationApi = async (conversationId) => {
  const res = await api.patch(`/messages/${conversationId}/block`);
  return res.data;
};

export const unblockConversationApi = async (conversationId) => {
  const res = await api.patch(`/messages/${conversationId}/unblock`);
  return res.data;
};

export const toggleArchiveApi = async (conversationId) => {
  const res = await api.patch(`/messages/${conversationId}/archive`);
  return res.data;
};

export const toggleReactionApi = async (messageId, emoji) => {
  const res = await api.patch(`/messages/${messageId}/react`, { emoji });
  return res.data;
};

export const editMessageApi = async (messageId, text) => {
  const res = await api.patch(`/messages/${messageId}`, { text });
  return res.data;
};

export const deleteMessageApi = async (messageId) => {
  const res = await api.delete(`/messages/${messageId}`);
  return res.data;
};
