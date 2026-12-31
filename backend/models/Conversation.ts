import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IConversation extends Document {
  participants: Types.ObjectId[];
  participantKey: string;
  initiator: Types.ObjectId;
  recipient: Types.ObjectId;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "BLOCKED";
  blockedBy?: Types.ObjectId | null;
  archivedBy?: Types.ObjectId[];
  requestMessageCount: number;
  acceptedAt?: Date;
  lastMessageText?: string;
  lastMessageAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    participants: [
      { type: Schema.Types.ObjectId, ref: "User", required: true },
    ],
    participantKey: { type: String, required: true, unique: true, index: true },
    initiator: { type: Schema.Types.ObjectId, ref: "User", required: true },
    recipient: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "REJECTED", "BLOCKED"],
      default: "PENDING",
    },
    blockedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    archivedBy: { type: [Schema.Types.ObjectId], ref: "User", default: [] },
    requestMessageCount: { type: Number, default: 0 },
    acceptedAt: { type: Date },
    lastMessageText: { type: String, default: "" },
    lastMessageAt: { type: Date },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });
conversationSchema.index({ recipient: 1, status: 1 });

const Conversation = mongoose.model<IConversation>(
  "Conversation",
  conversationSchema
);

export default Conversation;
