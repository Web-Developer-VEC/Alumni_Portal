import mongoose, { Schema, type Types } from "mongoose";

export const REPORT_REASONS = ["Harassment", "Spam", "Impersonation", "Inappropriate content", "Other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type ReportStatus = "PENDING" | "DISMISSED" | "WARNED" | "SUSPENDED" | "RESTORED";
type ReviewAction = {
  admin: Types.ObjectId;
  action: Exclude<ReportStatus, "PENDING">;
  message: string;
  at: Date;
  emailStatus: "NOT_APPLICABLE" | "PENDING" | "SENT" | "FAILED";
  notificationStatus: "NOT_APPLICABLE" | "PENDING" | "SENT" | "FAILED";
};
interface IUserReport {
  reporter: Types.ObjectId;
  target: Types.ObjectId;
  reason: ReportReason;
  description: string;
  status: ReportStatus;
  reviews: ReviewAction[];
  createdAt: Date;
}
const reviewSchema = new Schema<ReviewAction>({
  admin: { type: Schema.Types.ObjectId, ref: "User", required: true },
  action: { type: String, enum: ["DISMISSED", "WARNED", "SUSPENDED", "RESTORED"], required: true },
  message: { type: String, default: "", maxlength: 1000 },
  at: { type: Date, required: true },
  emailStatus: { type: String, enum: ["NOT_APPLICABLE", "PENDING", "SENT", "FAILED"], default: "NOT_APPLICABLE" },
  notificationStatus: { type: String, enum: ["NOT_APPLICABLE", "PENDING", "SENT", "FAILED"], default: "NOT_APPLICABLE" },
}, { _id: false });
const reportSchema = new Schema<IUserReport>({
  reporter: { type: Schema.Types.ObjectId, ref: "User", required: true },
  target: { type: Schema.Types.ObjectId, ref: "User", required: true },
  reason: { type: String, enum: REPORT_REASONS, required: true },
  description: { type: String, required: true, maxlength: 3000 },
  status: { type: String, enum: ["PENDING", "DISMISSED", "WARNED", "SUSPENDED", "RESTORED"], default: "PENDING" },
  reviews: { type: [reviewSchema], default: [] },
}, { timestamps: true });
reportSchema.index({ status: 1, createdAt: -1 });
export default mongoose.model<IUserReport>("UserReport", reportSchema);
