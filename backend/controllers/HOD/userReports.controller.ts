import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import User from "../../models/User.js";
import UserReport, { REPORT_REASONS, type ReportReason, type ReportStatus } from "../../models/UserReport.js";
import AlumniProfile from "../../models/alumniprofile.js";
import { notifyUser } from "../../utils/createNotification.js";
import { sendEmail } from "../../service/sendEmail.js";
import { notificationEmailsEnabled } from "../../utils/publishNotification.js";
import { getIO } from "../../config/socket.js";
import { notifyAdminReport } from "../../utils/notifyAdminReport.js";

const actor = (req: Request) => req.user as { id: string; role: string };
const validId = (id: unknown): id is string => typeof id === "string" && mongoose.isValidObjectId(id);
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));

export const submitUserReport = async (req: Request, res: Response): Promise<void> => {
  const { targetId, reason, description } = req.body ?? {};
  const user = actor(req);
  if (!["STUDENT", "ALUMNI"].includes(user.role)) { res.status(403).json({ message: "Only students and alumni can submit reports" }); return; }
  if (!validId(targetId) || targetId.toLowerCase() === user.id.toLowerCase() || !REPORT_REASONS.includes(reason) ||
      typeof description !== "string" || !description.trim() || description.trim().length > 3000) {
    res.status(400).json({ message: "Choose a reason and describe the incident (up to 3000 characters)" }); return;
  }
  if (!await User.exists({ _id: targetId })) { res.status(404).json({ message: "User not found" }); return; }
  const report = await UserReport.create({ reporter: user.id, target: targetId, reason: reason as ReportReason, description: description.trim() });
  await notifyAdminReport("user");
  res.status(201).json({ success: true, reportId: report._id });
};

export const listUserReports = async (req: Request, res: Response): Promise<void> => {
  const status = String(req.query.status || "PENDING").toUpperCase();
  if (!["ALL", "PENDING", "DISMISSED", "WARNED", "SUSPENDED", "RESTORED"].includes(status)) {
    res.status(400).json({ message: "Invalid report status" }); return;
  }
  const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(Number(req.query.limit) || 25)));
  // A reported admin must not see the reporter's identity or review their own case.
  const filter: { status?: ReportStatus; target: { $ne: string } } = {
    target: { $ne: actor(req).id },
    ...(status === "ALL" ? {} : { status: status as ReportStatus }),
  };
  const [reports, total] = await Promise.all([
    UserReport.find(filter).populate("reporter target", "name displayName email role isActive")
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    UserReport.countDocuments(filter),
  ]);
  res.json({ reports, total, page, limit });
};

export const reviewUserReport = async (req: Request, res: Response): Promise<void> => {
  const id = req.params.id;
  const { action, message = "" } = req.body ?? {};
  if (!validId(id) || !["DISMISSED", "WARNED", "SUSPENDED", "RESTORED"].includes(action) ||
      typeof message !== "string" || message.length > 1000 || (action === "WARNED" && !message.trim())) {
    res.status(400).json({ message: "Invalid action or warning message" }); return;
  }
  const adminId = actor(req).id;
  const target = await UserReport.findById(id).select("target").lean();
  if (target?.target.toString() === adminId) {
    res.status(403).json({ message: "Another admin must review this report" }); return;
  }
  const expected = action === "RESTORED" ? "SUSPENDED" : "PENDING";
  const review = { admin: new Types.ObjectId(adminId), action, message: message.trim(), at: new Date(),
    emailStatus: action === "WARNED" && notificationEmailsEnabled() ? "PENDING" : "NOT_APPLICABLE",
    notificationStatus: action === "WARNED" ? "PENDING" : "NOT_APPLICABLE" };
  const report = await UserReport.findOneAndUpdate(
    { _id: id, status: expected }, { $set: { status: action }, $push: { reviews: review } }, { returnDocument: "after" }
  );
  if (!report) { res.status(409).json({ message: "Report was already reviewed or does not exist" }); return; }
  try {
    if (action === "SUSPENDED" || action === "RESTORED") {
      const active = action === "RESTORED";
      const changed = await User.findOneAndUpdate(
        { _id: report.target, ...(active ? {} : { isActive: { $ne: false } }) },
        { $set: { isActive: active } }, { returnDocument: "after" }
      );
      if (!changed) throw new Error("Account unavailable or already suspended");
      if (!active) getIO()?.in(`user:${report.target.toString()}`).disconnectSockets(true);
    }
  } catch {
    await UserReport.updateOne({ _id: id, status: action }, { $set: { status: expected }, $pop: { reviews: 1 } });
    res.status(409).json({ message: "Could not update account access" }); return;
  }
  if (action === "WARNED") {
    const target = await User.findById(report.target).select("email role").lean();
    let sent = false;
    let notified = false;
    if (target) {
      try {
        await notifyUser({ recipientId: target._id, recipientRole: target.role, category: "other",
          typeLabel: "Account warning", description: message.trim(), context: "An administrator sent you a warning." },
          { throwOnError: true });
        notified = true;
      } catch { /* Record the failure for admin follow-up. */ }
      if (notificationEmailsEnabled()) {
        sent = await sendEmail(target.email, "VEC Connect account warning",
          `<p>An administrator sent you a warning.</p><p>${escapeHtml(message.trim()).replace(/\n/g, "<br>")}</p>`);
      }
    }
    const emailStatus = notificationEmailsEnabled() ? (sent ? "SENT" : "FAILED") : "NOT_APPLICABLE";
    await UserReport.updateOne({ _id: id, "reviews.action": "WARNED" },
      { $set: { "reviews.$[review].emailStatus": emailStatus,
        "reviews.$[review].notificationStatus": notified ? "SENT" : "FAILED" } },
      { arrayFilters: [{ "review.action": "WARNED", "review.notificationStatus": "PENDING" }] });
    res.json({ success: true, emailStatus, notificationStatus: notified ? "SENT" : "FAILED" }); return;
  }
  res.json({ success: true });
};

const dateParam = (value: unknown): Date | null => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return new Date(date.getTime() - 330 * 60 * 1000);
};

export const getUserReportAnalytics = async (req: Request, res: Response): Promise<void> => {
  const { from, to, role, status, department, batch } = req.query;
  const start = dateParam(from), end = dateParam(to);
  if ((from && !start) || (to && !end) || (start && end && start > end) ||
      (role && !["STUDENT", "ALUMNI"].includes(String(role))) ||
      (status && !["PENDING", "APPROVED", "REJECTED"].includes(String(status))) ||
      (department && typeof department !== "string") || (batch && typeof batch !== "string")) {
    res.status(400).json({ message: "Invalid analytics filters" }); return;
  }
  const match: Record<string, unknown> = { role: role || { $in: ["STUDENT", "ALUMNI"] } };
  if (status) match.status = status;
  if (start || end) {
    const dates: Record<string, Date> = {};
    if (start) dates.$gte = start;
    if (end) dates.$lt = new Date(end.getTime() + 86400000);
    match.createdAt = dates;
  }
  const profileMatch: Record<string, unknown> = {};
  if (department) profileMatch.department = String(department).trim();
  if (batch) profileMatch.batch = String(batch).trim();
  const result = await User.aggregate([
    { $match: match },
    { $lookup: { from: AlumniProfile.collection.name, let: { email: { $toLower: { $trim: { input: "$email" } } } },
      pipeline: [{ $match: { $expr: { $eq: [{ $toLower: { $trim: { input: { $ifNull: ["$email", ""] } } } }, "$$email"] } } },
        { $sort: { _id: 1 } }, { $limit: 1 }, { $project: { department: 1, batch: 1 } }], as: "profile" } },
    { $set: { department: { $ifNull: [{ $arrayElemAt: ["$profile.department", 0] }, "Unspecified"] },
      batch: { $ifNull: [{ $arrayElemAt: ["$profile.batch", 0] }, "Unspecified"] } } },
    { $set: { department: { $cond: [{ $eq: [{ $trim: { input: "$department" } }, ""] }, "Unspecified", { $trim: { input: "$department" } }] },
      batch: { $cond: [{ $eq: [{ $trim: { input: "$batch" } }, ""] }, "Unspecified", { $trim: { input: "$batch" } }] } } },
    { $match: profileMatch },
    { $facet: {
      roles: [{ $group: { _id: "$role", count: { $sum: 1 } } }],
      statuses: [{ $group: { _id: { $ifNull: ["$status", "PENDING"] }, count: { $sum: 1 } } }],
      departments: [{ $group: { _id: "$department", count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }],
      batches: [{ $group: { _id: "$batch", count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
      registrations: [{ $match: { createdAt: { $type: "date" } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "Asia/Kolkata" } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
    } },
  ]);
  const data = result[0] || {};
  const rows = (items: { _id: string; count: number }[] = []) => items.map(i => ({ label: i._id, total: i.count }));
  res.json({ analytics: { roles: rows(data.roles), statuses: rows(data.statuses), departments: rows(data.departments),
    batches: rows(data.batches), registrations: rows(data.registrations) } });
};
