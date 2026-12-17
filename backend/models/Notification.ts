import mongoose, { Schema, type Document, type Types } from "mongoose";

export type NotificationCategory =
  | "messages"
  | "posts"
  | "comments"
  | "likes"
  | "approvals"
  | "other";

export interface INotification extends Document {
  recipient: Types.ObjectId;
  recipientRole: "STUDENT" | "ALUMNI" | "ADMIN";
  sender?: Types.ObjectId | null;
  category: NotificationCategory;
  typeLabel: string;
  description: string;
  preview?: string;
  context?: string;
  targetUrl?: string;
  referenceId?: Types.ObjectId | null;
  unread: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipient: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    recipientRole: {
      type: String,
      enum: ["STUDENT", "ALUMNI", "ADMIN"],
      required: true,
    },
    sender: { type: Schema.Types.ObjectId, ref: "User", default: null },
    category: {
      type: String,
      enum: ["messages", "posts", "comments", "likes", "approvals", "other"],
      default: "other",
    },
    typeLabel: { type: String, required: true },
    description: { type: String, required: true },
    preview: { type: String, default: "" },
    context: { type: String, default: "" },
    targetUrl: { type: String, default: "" },
    referenceId: { type: Schema.Types.ObjectId, default: null },
    unread: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });

const Notification = mongoose.model<INotification>(
  "Notification",
  notificationSchema
);

export default Notification;
