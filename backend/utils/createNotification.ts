import { Types } from "mongoose";
import Notification, { type NotificationCategory } from "../models/Notification.js";
import User, { type IUser } from "../models/User.js";
import { getIO } from "../config/socket.js";

export const MAX_NOTIFICATIONS_PER_USER = 20;

/**
 * Keep only the newest `keepCount` notifications per recipient and delete older ones.
 */
export const pruneExcessNotifications = async (
  recipientIds: Types.ObjectId[],
  keepCount = MAX_NOTIFICATIONS_PER_USER
): Promise<void> => {
  if (!recipientIds.length) return;
  try {
    await Promise.all(
      recipientIds.map(async (recipientId) => {
        const stale = await Notification.find({ recipient: recipientId })
          .sort({ createdAt: -1, _id: -1 })
          .skip(keepCount)
          .select("_id")
          .lean();
        if (stale.length > 0) {
          await Notification.deleteMany({
            _id: { $in: stale.map((d) => d._id) },
          });
        }
      })
    );
  } catch (err) {
    console.error("pruneExcessNotifications error:", err);
  }
};

export interface CreateNotificationInput {
  recipientId: string | Types.ObjectId;
  recipientRole: "STUDENT" | "ALUMNI" | "ADMIN";
  senderId?: string | Types.ObjectId | null;
  category: NotificationCategory;
  typeLabel: string;
  description: string;
  preview?: string;
  context?: string;
  targetUrl?: string;
  referenceId?: string | Types.ObjectId | null;
}

export const notifyUser = async (
  input: CreateNotificationInput,
  options: { throwOnError?: boolean } = {}
): Promise<void> => {
  try {
    const doc = await Notification.create({
      recipient: new Types.ObjectId(input.recipientId),
      recipientRole: input.recipientRole,
      sender: input.senderId ? new Types.ObjectId(input.senderId) : null,
      category: input.category,
      typeLabel: input.typeLabel,
      description: input.description,
      preview: input.preview || "",
      context: input.context || "",
      targetUrl: input.targetUrl || "",
      referenceId: input.referenceId
        ? new Types.ObjectId(input.referenceId)
        : null,
      unread: true,
    });

    const populated = await Notification.findById(doc._id)
      .populate("sender", "name displayName email role profilePic")
      .lean();

    const io = getIO();
    if (io && populated) {
      io.to(`user:${input.recipientId.toString()}`).emit(
        "notification:new",
        populated
      );
    }

    void pruneExcessNotifications([new Types.ObjectId(input.recipientId)]);
  } catch (err) {
    console.error("notifyUser error:", err);
    if (options.throwOnError) throw err;
  }
};

export const notifyUsersByRole = async (
  role: IUser["role"],
  input: Omit<CreateNotificationInput, "recipientId" | "recipientRole">
): Promise<void> => {
  try {
    const query: Record<string, unknown> = {
      role,
      isActive: { $ne: false },
      status: "APPROVED",
    };
    if (input.senderId && Types.ObjectId.isValid(input.senderId.toString())) {
      query._id = { $ne: new Types.ObjectId(input.senderId.toString()) };
    }

    const recipients = await User.find(query).select("_id").lean();
    if (recipients.length === 0) return;

    const docs = await Notification.insertMany(
      recipients.map((r) => ({
        recipient: r._id,
        recipientRole: role,
        sender: input.senderId ? new Types.ObjectId(input.senderId) : null,
        category: input.category,
        typeLabel: input.typeLabel,
        description: input.description,
        preview: input.preview || "",
        context: input.context || "",
        targetUrl: input.targetUrl || "",
        referenceId: input.referenceId
          ? new Types.ObjectId(input.referenceId)
          : null,
        unread: true,
      }))
    );

    const io = getIO();
    if (io && docs.length > 0) {
      const populatedList = await Notification.find({
        _id: { $in: docs.map((d) => d._id) },
      })
        .populate("sender", "name displayName email role profilePic")
        .lean();

      for (const notif of populatedList) {
        io.to(`user:${notif.recipient.toString()}`).emit(
          "notification:new",
          notif
        );
      }
    }

    void pruneExcessNotifications(
      recipients.map((r) => new Types.ObjectId(String(r._id)))
    );
  } catch (err) {
    console.error("notifyUsersByRole error:", err);
  }
};
