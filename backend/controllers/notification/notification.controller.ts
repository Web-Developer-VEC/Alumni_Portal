import type { Request, Response } from "express";
import { Types } from "mongoose";
import Notification from "../../models/Notification.js";
import { pruneExcessNotifications } from "../../utils/createNotification.js";

interface AuthenticatedUser {
  id?: string;
  role?: string;
}

export const getNotifications = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }

    const category = String(req.query.category || "all");
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const userObjectId = new Types.ObjectId(userId);
    await pruneExcessNotifications([userObjectId]);

    const filter: Record<string, unknown> = { recipient: userObjectId };
    if (category !== "all") {
      filter.category = category;
    }

    const [notifications, totalCount, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("sender", "name displayName email role profilePic")
        .lean(),
      Notification.countDocuments({ recipient: userObjectId }),
      Notification.countDocuments({ recipient: userObjectId, unread: true }),
    ]);

    res.status(200).json({
      success: true,
      notifications,
      totalCount,
      unreadCount,
    });
  } catch (error) {
    console.error("getNotifications Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const markNotificationAsRead = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const id = String(req.params.id || "");

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid notification id" });
      return;
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: id, recipient: new Types.ObjectId(userId) },
      { $set: { unread: false } },
      { new: true }
    );

    if (!updated) {
      res.status(404).json({ success: false, message: "Notification not found" });
      return;
    }

    res.status(200).json({ success: true, notification: updated });
  } catch (error) {
    console.error("markNotificationAsRead Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const markAllNotificationsAsRead = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }

    await Notification.updateMany(
      { recipient: new Types.ObjectId(userId), unread: true },
      { $set: { unread: false } }
    );

    res.status(200).json({
      success: true,
      message: "All notifications marked as read",
    });
  } catch (error) {
    console.error("markAllNotificationsAsRead Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};
