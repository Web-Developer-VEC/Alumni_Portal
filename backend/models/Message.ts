import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IMessageAttachment {
  url: string;
  key: string;
  fileName: string;
  mimeType: string;
  size: number;
  fileType: "image" | "document";
}

export interface IMessageReaction {
  emoji: string;
  userId: Types.ObjectId;
}

export interface IMessageReplyTo {
  id: Types.ObjectId;
  senderName: string;
  content: string;
  messageType: string;
}

export interface IMessage extends Document {
  conversationId: Types.ObjectId;
  sender: Types.ObjectId;
  receiver: Types.ObjectId;
  messageType?: string;
  text: string;
  attachments: IMessageAttachment[];
  sharedProfile?: Record<string, unknown> | null;
  sharedPost?: Record<string, unknown> | null;
  replyTo?: IMessageReplyTo | null;
  reactions: IMessageReaction[];
  readBy: Types.ObjectId[];
  editedAt?: Date;
  deletedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const attachmentSchema = new Schema<IMessageAttachment>(
  {
    url: { type: String, required: true },
    key: { type: String, required: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    fileType: { type: String, enum: ["image", "document"], required: true },
  },
  { _id: false }
);

const reactionSchema = new Schema<IMessageReaction>(
  {
    emoji: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { _id: false }
);

const replyToSchema = new Schema<IMessageReplyTo>(
  {
    id: { type: Schema.Types.ObjectId, ref: "Message", required: true },
    senderName: { type: String, default: "User" },
    content: { type: String, default: "" },
    messageType: { type: String, default: "text" },
  },
  { _id: false }
);

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    receiver: { type: Schema.Types.ObjectId, ref: "User", required: true },
    messageType: { type: String, default: "text" },
    text: { type: String, default: "" },
    attachments: { type: [attachmentSchema], default: [] },
    sharedProfile: { type: Schema.Types.Mixed, default: null },
    sharedPost: { type: Schema.Types.Mixed, default: null },
    replyTo: { type: replyToSchema, default: null },
    reactions: { type: [reactionSchema], default: [] },
    readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
    editedAt: { type: Date },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

const Message = mongoose.model<IMessage>("Message", messageSchema);

export default Message;
