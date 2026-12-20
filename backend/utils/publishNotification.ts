import User from "../models/User.js";
import { notifyUsersByRole, type CreateNotificationInput } from "./createNotification.js";
import { sendEmail } from "../service/sendEmail.js";

export const notificationEmailsEnabled = () => process.env.NOTIFICATION_EMAILS_ENABLED === "true";

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));

export async function publishNotification(input: Omit<CreateNotificationInput, "recipientId" | "recipientRole">, title: string) {
  await Promise.all([notifyUsersByRole("STUDENT", input), notifyUsersByRole("ADMIN", input)]);
  if (!notificationEmailsEnabled()) return;
  const users = await User.find({ role: { $in: ["STUDENT", "ADMIN"] }, status: "APPROVED", isActive: { $ne: false } }).select("email").lean();
  // Limit concurrent SES requests to avoid bursts.
  for (let i = 0; i < users.length; i += 10) {
    await Promise.all(users.slice(i, i + 10).map(u => sendEmail(u.email, title,
      `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(input.description)}</p><p>${escapeHtml(input.preview || "")}</p>`)));
  }
}
