import type { Request, Response } from "express";
import { Types } from "mongoose";
import User, { type IUser } from "../../models/User.js";
import alumniprofile from "../../models/alumniprofile.js";
import Conversation from "../../models/Conversation.js";
import Message, { type IMessageAttachment } from "../../models/Message.js";
import { uploadFileToS3 } from "../../service/s3Upload.js";
import { getIO, isUserOnline } from "../../config/socket.js";
import { notifyUser } from "../../utils/createNotification.js";

const MAX_PENDING_MESSAGES = 3;

interface AuthenticatedUser {
  id?: string;
  role?: string;
}

type UserSummary = Pick<
  IUser,
  "role" | "isActive" | "name" | "displayName" | "email" | "profilePic"
> & { _id: Types.ObjectId };

const isMessagingAllowed = (
  senderRole: IUser["role"],
  receiverRole: IUser["role"]
): boolean => {
  return (
    (senderRole === "STUDENT" && receiverRole === "ALUMNI") ||
    (senderRole === "ALUMNI" && receiverRole === "STUDENT") ||
    (senderRole === "ALUMNI" && receiverRole === "ALUMNI")
  );
};

const buildParticipantKey = (idA: string, idB: string): string => {
  return [idA, idB].sort().join("_");
};

const sanitizeFileName = (name: string): string => {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
};

const buildProfileMapByEmails = async (emails: string[]) => {
  const normalized = Array.from(
    new Set(
      emails
        .filter(Boolean)
        .flatMap((e) => [e.trim(), e.toLowerCase().trim()])
    )
  );
  if (normalized.length === 0) return new Map<string, Record<string, string>>();

  const docs = await alumniprofile
    .find({ email: { $in: normalized } })
    .select("email department batch programme company designation industry workLocation")
    .lean();

  const map = new Map<string, Record<string, string>>();
  for (const d of docs) {
    if (!d.email) continue;
    map.set(d.email.toLowerCase().trim(), {
      department: d.department || "",
      batch: d.batch || "",
      programme: d.programme || "",
      company: d.company || "",
      designation: d.designation || "",
      industry: d.industry || "",
      workLocation: d.workLocation || "",
    });
  }
  return map;
};

export const sendMessage = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const senderId = authUser?.id;

    if (!senderId || !Types.ObjectId.isValid(senderId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }

    const {
      receiverId,
      text,
      replyTo,
      messageType,
      sharedProfile,
      sharedPost,
      attachments: bodyAttachments,
    } = req.body as {
      receiverId?: string;
      text?: string;
      messageType?: string;
      sharedProfile?: Record<string, unknown> | string | null;
      sharedPost?: Record<string, unknown> | string | null;
      attachments?: IMessageAttachment[] | string;
      replyTo?: string | { id?: string; senderName?: string; content?: string; messageType?: string };
    };
    const trimmedText = typeof text === "string" ? text.trim() : "";

    const parseJsonField = <T>(val: unknown): T | null => {
      if (!val) return null;
      if (typeof val === "string") {
        try {
          return JSON.parse(val) as T;
        } catch {
          return null;
        }
      }
      return val as T;
    };

    const parsedSharedProfile = parseJsonField<Record<string, unknown>>(sharedProfile);
    const parsedSharedPost = parseJsonField<Record<string, unknown>>(sharedPost);
    const forwardedAttachments = parseJsonField<
      Array<Partial<IMessageAttachment> & { fileSize?: number; kind?: string }>
    >(bodyAttachments);

    let parsedReplyTo: {
      id: Types.ObjectId;
      senderName: string;
      content: string;
      messageType: string;
    } | null = null;
    if (replyTo) {
      try {
        const raw = typeof replyTo === "string" ? JSON.parse(replyTo) : replyTo;
        if (raw?.id && Types.ObjectId.isValid(raw.id)) {
          parsedReplyTo = {
            id: new Types.ObjectId(raw.id),
            senderName: String(raw.senderName || "User"),
            content: String(raw.content || ""),
            messageType: String(raw.messageType || "text"),
          };
        }
      } catch {
        parsedReplyTo = null;
      }
    }
    const uploadedFiles = Array.isArray(req.files)
      ? (req.files as Express.Multer.File[])
      : [];

    if (!receiverId || !Types.ObjectId.isValid(receiverId)) {
      res
        .status(400)
        .json({ success: false, message: "Valid receiverId is required" });
      return;
    }

    if (senderId === receiverId) {
      res
        .status(400)
        .json({ success: false, message: "Cannot send a message to yourself" });
      return;
    }

    const hasForwardedAttachments =
      Array.isArray(forwardedAttachments) && forwardedAttachments.length > 0;

    if (
      !trimmedText &&
      uploadedFiles.length === 0 &&
      !hasForwardedAttachments &&
      !parsedSharedProfile &&
      !parsedSharedPost
    ) {
      res.status(400).json({
        success: false,
        message: "Message text or at least one attachment/share item is required",
      });
      return;
    }

    const [sender, receiver] = await Promise.all([
      User.findById(senderId)
        .select("role isActive name displayName email profilePic")
        .lean<UserSummary>(),
      User.findById(receiverId)
        .select("role isActive name displayName email profilePic")
        .lean<UserSummary>(),
    ]);

    if (!sender || sender.isActive === false) {
      res
        .status(403)
        .json({ success: false, message: "Sender account is inactive or missing" });
      return;
    }

    if (!receiver || receiver.isActive === false) {
      res
        .status(404)
        .json({ success: false, message: "Recipient user not found" });
      return;
    }

    if (!isMessagingAllowed(sender.role, receiver.role)) {
      res.status(403).json({
        success: false,
        message:
          "Messaging is only allowed between Student and Alumni, or between Alumni",
      });
      return;
    }

    const participantKey = buildParticipantKey(senderId, receiverId);
    let conversation = await Conversation.findOne({ participantKey });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [
          new Types.ObjectId(senderId),
          new Types.ObjectId(receiverId),
        ],
        participantKey,
        initiator: new Types.ObjectId(senderId),
        recipient: new Types.ObjectId(receiverId),
        status: "PENDING",
        requestMessageCount: 0,
      });
    }

    const isInitiator = conversation.initiator.toString() === senderId;
    const isRecipient = conversation.recipient.toString() === senderId;

    if (conversation.status === "REJECTED") {
      res.status(403).json({
        success: false,
        message: "Your message request was declined by the recipient.",
      });
      return;
    }

    if (conversation.status === "BLOCKED") {
      res.status(403).json({
        success: false,
        message: "Messaging is disabled because this conversation is blocked.",
      });
      return;
    }

    if (conversation.status === "PENDING") {
      if (isInitiator && conversation.requestMessageCount >= MAX_PENDING_MESSAGES) {
        res.status(403).json({
          success: false,
          message:
            "Message limit reached (3 messages). Wait for the recipient to accept your message request.",
          limitReached: true,
        });
        return;
      }

      // If the recipient replies to a pending request, accept the conversation automatically
      if (isRecipient) {
        conversation.status = "ACCEPTED";
        conversation.acceptedAt = new Date();
      }
    }

    const attachments: IMessageAttachment[] = [];
    if (Array.isArray(forwardedAttachments)) {
      for (const att of forwardedAttachments) {
        if (!att?.url) continue;
        const mime = String(att.mimeType || att.fileType || "application/octet-stream");
        const isImg =
          att.fileType === "image" ||
          att.kind === "image" ||
          mime.startsWith("image/");
        attachments.push({
          url: String(att.url),
          key: String(att.key || att.url),
          fileName: String(att.fileName || "attachment"),
          mimeType: mime,
          size: Number(att.size || att.fileSize || 0),
          fileType: isImg ? "image" : "document",
        });
      }
    }
    for (const file of uploadedFiles) {
      const safeName = sanitizeFileName(file.originalname || "attachment");
      const key = `messages/${conversation._id.toString()}/${Date.now()}-${safeName}`;
      const url = await uploadFileToS3(file.buffer, key, file.mimetype);
      attachments.push({
        url,
        key,
        fileName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        fileType: file.mimetype.startsWith("image/") ? "image" : "document",
      });
    }

    const resolvedMessageType =
      messageType ||
      (parsedSharedProfile
        ? "sharedProfile"
        : parsedSharedPost
          ? "sharedPost"
          : attachments.length > 0
            ? attachments.every((a) => a.fileType === "image")
              ? "image"
              : "file"
            : "text");

    const message = await Message.create({
      conversationId: conversation._id,
      sender: new Types.ObjectId(senderId),
      receiver: new Types.ObjectId(receiverId),
      messageType: resolvedMessageType,
      text: trimmedText,
      attachments,
      sharedProfile: parsedSharedProfile,
      sharedPost: parsedSharedPost,
      replyTo: parsedReplyTo,
      readBy: [new Types.ObjectId(senderId)],
    });

    conversation.lastMessageText =
      trimmedText ||
      (parsedSharedProfile
        ? `Shared profile: ${String(parsedSharedProfile.name || "Member")}`
        : parsedSharedPost
          ? `Shared post: ${String(parsedSharedPost.title || "Post")}`
          : `[${attachments.length} attachment${attachments.length > 1 ? "s" : ""}]`);
    conversation.lastMessageAt = message.createdAt || new Date();

    if (conversation.status === "PENDING" && isInitiator) {
      conversation.requestMessageCount += 1;
    }

    await conversation.save();

    const populatedMessage = await Message.findById(message._id)
      .populate("sender", "name displayName email role profilePic")
      .populate("receiver", "name displayName email role profilePic");

    const io = getIO();
    if (io) {
      io.to(`user:${receiverId}`).emit("message:new", {
        conversationId: conversation._id.toString(),
        conversationStatus: conversation.status,
        message: populatedMessage,
      });
      io.to(`user:${senderId}`).emit("message:new", {
        conversationId: conversation._id.toString(),
        conversationStatus: conversation.status,
        message: populatedMessage,
      });
    }

    await notifyUser({
      recipientId: receiverId,
      recipientRole: receiver.role,
      senderId,
      category: "messages",
      typeLabel: "Message",
      description: "sent you a message:",
      preview:
        trimmedText ||
        (parsedSharedProfile
          ? `Shared profile: ${String(parsedSharedProfile.name || "Member")}`
          : "Sent an attachment"),
      context: "Direct message",
      targetUrl: "/messages",
      referenceId: conversation._id,
    });

    res.status(201).json({
      success: true,
      conversation: {
        id: conversation._id,
        status: conversation.status,
        requestMessageCount: conversation.requestMessageCount,
        remainingMessages:
          conversation.status === "PENDING" && isInitiator
            ? Math.max(0, MAX_PENDING_MESSAGES - conversation.requestMessageCount)
            : null,
      },
      message: populatedMessage,
    });
  } catch (error) {
    console.error("sendMessage Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const acceptMessageRequest = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const conversationId = String(req.params.conversationId || "");

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }

    if (!Types.ObjectId.isValid(conversationId)) {
      res
        .status(400)
        .json({ success: false, message: "Invalid conversationId" });
      return;
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      res
        .status(404)
        .json({ success: false, message: "Conversation not found" });
      return;
    }

    if (conversation.recipient.toString() !== userId) {
      res.status(403).json({
        success: false,
        message: "Only the recipient can accept this message request",
      });
      return;
    }

    if (conversation.status !== "ACCEPTED") {
      conversation.status = "ACCEPTED";
      conversation.acceptedAt = new Date();
      await conversation.save();
    }

    const io = getIO();
    if (io) {
      const payload = {
        conversationId: conversation._id.toString(),
        status: conversation.status,
        acceptedAt: conversation.acceptedAt,
      };
      io.to(`user:${conversation.initiator.toString()}`).emit(
        "message:accepted",
        payload
      );
      io.to(`user:${conversation.recipient.toString()}`).emit(
        "message:accepted",
        payload
      );
    }

    const initiatorUser = await User.findById(conversation.initiator)
      .select("role")
      .lean<{ role: IUser["role"] }>();
    if (initiatorUser) {
      await notifyUser({
        recipientId: conversation.initiator,
        recipientRole: initiatorUser.role,
        senderId: userId,
        category: "messages",
        typeLabel: "Message",
        description: "accepted your message request.",
        preview: "Request accepted. Full messaging is now enabled for this conversation.",
        context: "Direct message",
        targetUrl: "/messages",
        referenceId: conversation._id,
      });
    }

    res.status(200).json({
      success: true,
      message: "Message request accepted. User can now message without restriction.",
      conversation,
    });
  } catch (error) {
    console.error("acceptMessageRequest Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getConversations = async (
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

    const filter = (req.query.filter as string) || "accepted";
    const userObjectId = new Types.ObjectId(userId);

    const query: Record<string, unknown> = { participants: userObjectId };
    if (filter === "accepted") {
      query.status = "ACCEPTED";
    } else if (filter === "pending") {
      query.status = "PENDING";
    }

    const conversations = await Conversation.find(query)
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .populate("participants", "name displayName email role profilePic");

    const allEmails = conversations.flatMap((c) =>
      (c.participants as unknown as Array<{ email?: string }>).map(
        (p) => p?.email || ""
      )
    );
    const profileMap = await buildProfileMapByEmails(allEmails);

    const results = await Promise.all(
      conversations.map(async (conv) => {
        const unreadCount = await Message.countDocuments({
          conversationId: conv._id,
          receiver: userObjectId,
          readBy: { $ne: userObjectId },
        });
        const obj = conv.toObject();
        const enrichedParticipants = (
          obj.participants as unknown as Array<Record<string, unknown>>
        ).map((p) => {
          const emailKey = String(p?.email || "").toLowerCase().trim();
          const extra = profileMap.get(emailKey) || {};
          return {
            ...p,
            ...extra,
            online: isUserOnline(String(p?._id || p?.id || "")),
          };
        });
        return {
          ...obj,
          participants: enrichedParticipants,
          isArchived: Array.isArray(obj.archivedBy)
            ? obj.archivedBy.some((id: unknown) => String(id) === userId)
            : false,
          unreadCount,
        };
      })
    );

    res.status(200).json({ success: true, conversations: results });
  } catch (error) {
    console.error("getConversations Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getMessageRequests = async (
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

    const requests = await Conversation.find({
      recipient: new Types.ObjectId(userId),
      status: "PENDING",
    })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .populate("initiator", "name displayName email role profilePic");

    res.status(200).json({ success: true, requests });
  } catch (error) {
    console.error("getMessageRequests Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getMessages = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const conversationId = String(req.params.conversationId || "");

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }

    if (!Types.ObjectId.isValid(conversationId)) {
      res
        .status(400)
        .json({ success: false, message: "Invalid conversationId" });
      return;
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      res
        .status(404)
        .json({ success: false, message: "Conversation not found" });
      return;
    }

    const isParticipant = conversation.participants.some(
      (p) => p.toString() === userId
    );
    if (!isParticipant) {
      res.status(403).json({
        success: false,
        message: "You are not a participant in this conversation",
      });
      return;
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const skip = (page - 1) * limit;

    const userObjectId = new Types.ObjectId(userId);
    const updateResult = await Message.updateMany(
      {
        conversationId: conversation._id,
        receiver: userObjectId,
        readBy: { $ne: userObjectId },
      },
      { $addToSet: { readBy: userObjectId } }
    );

    if (updateResult.modifiedCount > 0) {
      const otherParticipant = conversation.participants.find(
        (p) => p.toString() !== userId
      );
      const io = getIO();
      if (io && otherParticipant) {
        io.to(`user:${otherParticipant.toString()}`).emit("message:read", {
          conversationId: conversation._id.toString(),
          readBy: userId,
        });
      }
    }

    const [newestMessages, total] = await Promise.all([
      Message.find({ conversationId: conversation._id })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate("sender", "name displayName email role profilePic")
        .populate("receiver", "name displayName email role profilePic"),
      Message.countDocuments({ conversationId: conversation._id }),
    ]);
    const messages = newestMessages.reverse();

    res.status(200).json({
      success: true,
      conversation,
      messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("getMessages Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const getEligibleUsers = async (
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

    const me = await User.findById(userId).select("role").lean<{ role: IUser["role"] }>();
    if (!me) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    const allowedTargetRoles: IUser["role"][] =
      me.role === "STUDENT"
        ? ["ALUMNI"]
        : me.role === "ALUMNI"
          ? ["STUDENT", "ALUMNI"]
          : [];

    if (allowedTargetRoles.length === 0) {
      res.status(200).json({ success: true, users: [] });
      return;
    }

    const users = await User.find({
      _id: { $ne: new Types.ObjectId(userId) },
      role: { $in: allowedTargetRoles },
      isActive: { $ne: false },
      status: "APPROVED",
    })
      .select("name displayName email role profilePic")
      .sort({ displayName: 1, name: 1 })
      .lean();

    const profileMap = await buildProfileMapByEmails(
      users.map((u) => u.email || "")
    );
    const enrichedUsers = users.map((u) => ({
      ...u,
      ...(profileMap.get((u.email || "").toLowerCase().trim()) || {}),
      online: isUserOnline(String(u._id)),
    }));

    res.status(200).json({ success: true, users: enrichedUsers });
  } catch (error) {
    console.error("getEligibleUsers Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const toggleReaction = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const messageId = String(req.params.messageId || "");
    const { emoji } = req.body as { emoji?: string };

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    if (!Types.ObjectId.isValid(messageId) || !emoji) {
      res.status(400).json({ success: false, message: "Valid messageId and emoji are required" });
      return;
    }

    const message = await Message.findById(messageId);
    if (!message || message.deletedAt) {
      res.status(404).json({ success: false, message: "Message not found" });
      return;
    }

    const isParticipant =
      message.sender.toString() === userId ||
      message.receiver.toString() === userId;
    if (!isParticipant) {
      res.status(403).json({ success: false, message: "Forbidden" });
      return;
    }

    const existingSameIdx = message.reactions.findIndex(
      (r) => r.userId.toString() === userId && r.emoji === emoji
    );
    if (existingSameIdx >= 0) {
      message.reactions = message.reactions.filter(
        (r) => r.userId.toString() !== userId
      );
    } else {
      message.reactions = [
        ...message.reactions.filter((r) => r.userId.toString() !== userId),
        { emoji, userId: new Types.ObjectId(userId) },
      ];
    }
    await message.save();

    const io = getIO();
    if (io) {
      const payload = {
        conversationId: message.conversationId.toString(),
        messageId: message._id.toString(),
        reactions: message.reactions,
      };
      io.to(`user:${message.sender.toString()}`).emit("message:reaction", payload);
      io.to(`user:${message.receiver.toString()}`).emit("message:reaction", payload);
    }

    res.status(200).json({
      success: true,
      messageId: message._id.toString(),
      reactions: message.reactions,
    });
  } catch (error) {
    console.error("toggleReaction Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const editMessage = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const messageId = String(req.params.messageId || "");
    const { text } = req.body as { text?: string };
    const trimmedText = typeof text === "string" ? text.trim() : "";

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    if (!Types.ObjectId.isValid(messageId) || !trimmedText) {
      res.status(400).json({ success: false, message: "Valid messageId and text are required" });
      return;
    }

    const message = await Message.findById(messageId);
    if (!message || message.deletedAt) {
      res.status(404).json({ success: false, message: "Message not found" });
      return;
    }

    if (message.sender.toString() !== userId) {
      res.status(403).json({ success: false, message: "Only the sender can edit this message" });
      return;
    }

    message.text = trimmedText;
    message.editedAt = new Date();
    await message.save();

    const io = getIO();
    if (io) {
      const payload = {
        conversationId: message.conversationId.toString(),
        messageId: message._id.toString(),
        text: message.text,
        editedAt: message.editedAt,
      };
      io.to(`user:${message.sender.toString()}`).emit("message:edited", payload);
      io.to(`user:${message.receiver.toString()}`).emit("message:edited", payload);
    }

    res.status(200).json({
      success: true,
      messageId: message._id.toString(),
      text: message.text,
      editedAt: message.editedAt,
    });
  } catch (error) {
    console.error("editMessage Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const deleteMessage = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const messageId = String(req.params.messageId || "");

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    if (!Types.ObjectId.isValid(messageId)) {
      res.status(400).json({ success: false, message: "Invalid messageId" });
      return;
    }

    const message = await Message.findById(messageId);
    if (!message) {
      res.status(404).json({ success: false, message: "Message not found" });
      return;
    }

    if (message.sender.toString() !== userId) {
      res.status(403).json({ success: false, message: "Only the sender can delete this message" });
      return;
    }

    message.deletedAt = new Date();
    message.text = "";
    message.attachments = [];
    await message.save();

    const io = getIO();
    if (io) {
      const payload = {
        conversationId: message.conversationId.toString(),
        messageId: message._id.toString(),
        deletedAt: message.deletedAt,
      };
      io.to(`user:${message.sender.toString()}`).emit("message:deleted", payload);
      io.to(`user:${message.receiver.toString()}`).emit("message:deleted", payload);
    }

    res.status(200).json({
      success: true,
      messageId: message._id.toString(),
      deletedAt: message.deletedAt,
    });
  } catch (error) {
    console.error("deleteMessage Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const rejectMessageRequest = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const conversationId = String(req.params.conversationId || "");

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    if (!Types.ObjectId.isValid(conversationId)) {
      res.status(400).json({ success: false, message: "Invalid conversationId" });
      return;
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      res.status(404).json({ success: false, message: "Conversation not found" });
      return;
    }

    if (conversation.recipient.toString() !== userId) {
      res.status(403).json({
        success: false,
        message: "Only the recipient can decline this message request",
      });
      return;
    }

    conversation.status = "REJECTED";
    await conversation.save();

    const io = getIO();
    if (io) {
      const payload = {
        conversationId: conversation._id.toString(),
        status: conversation.status,
      };
      io.to(`user:${conversation.initiator.toString()}`).emit("message:rejected", payload);
      io.to(`user:${conversation.recipient.toString()}`).emit("message:rejected", payload);
    }

    res.status(200).json({
      success: true,
      message: "Message request declined.",
      conversation,
    });
  } catch (error) {
    console.error("rejectMessageRequest Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const blockConversation = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const conversationId = String(req.params.conversationId || "");

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    if (!Types.ObjectId.isValid(conversationId)) {
      res.status(400).json({ success: false, message: "Invalid conversationId" });
      return;
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      res.status(404).json({ success: false, message: "Conversation not found" });
      return;
    }

    const isParticipant = conversation.participants.some(
      (p) => p.toString() === userId
    );
    if (!isParticipant) {
      res.status(403).json({ success: false, message: "Forbidden" });
      return;
    }

    conversation.status = "BLOCKED";
    conversation.blockedBy = new Types.ObjectId(userId);
    await conversation.save();

    const io = getIO();
    if (io) {
      const payload = {
        conversationId: conversation._id.toString(),
        status: conversation.status,
        blockedBy: userId,
      };
      for (const p of conversation.participants) {
        io.to(`user:${p.toString()}`).emit("message:blocked", payload);
      }
    }

    res.status(200).json({
      success: true,
      message: "User blocked.",
      conversation,
    });
  } catch (error) {
    console.error("blockConversation Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const unblockConversation = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const conversationId = String(req.params.conversationId || "");

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    if (!Types.ObjectId.isValid(conversationId)) {
      res.status(400).json({ success: false, message: "Invalid conversationId" });
      return;
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      res.status(404).json({ success: false, message: "Conversation not found" });
      return;
    }

    if (conversation.blockedBy?.toString() !== userId) {
      res.status(403).json({
        success: false,
        message: "Only the user who blocked this conversation can unblock it",
      });
      return;
    }

    conversation.status = "ACCEPTED";
    conversation.blockedBy = null;
    await conversation.save();

    const io = getIO();
    if (io) {
      const payload = {
        conversationId: conversation._id.toString(),
        status: conversation.status,
        blockedBy: null,
      };
      for (const p of conversation.participants) {
        io.to(`user:${p.toString()}`).emit("message:unblocked", payload);
      }
    }

    res.status(200).json({
      success: true,
      message: "User unblocked.",
      conversation,
    });
  } catch (error) {
    console.error("unblockConversation Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

export const toggleArchiveConversation = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;
    const userId = authUser?.id;
    const conversationId = String(req.params.conversationId || "");

    if (!userId || !Types.ObjectId.isValid(userId)) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    if (!Types.ObjectId.isValid(conversationId)) {
      res.status(400).json({ success: false, message: "Invalid conversationId" });
      return;
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      res.status(404).json({ success: false, message: "Conversation not found" });
      return;
    }

    const isParticipant = conversation.participants.some(
      (p) => p.toString() === userId
    );
    if (!isParticipant) {
      res.status(403).json({ success: false, message: "Forbidden" });
      return;
    }

    const currentArchived = (conversation.archivedBy || []).map((id) => id.toString());
    const alreadyArchived = currentArchived.includes(userId);

    if (alreadyArchived) {
      conversation.archivedBy = (conversation.archivedBy || []).filter(
        (id) => id.toString() !== userId
      );
    } else {
      conversation.archivedBy = [
        ...(conversation.archivedBy || []),
        new Types.ObjectId(userId),
      ];
    }
    await conversation.save();

    res.status(200).json({
      success: true,
      conversationId: conversation._id.toString(),
      isArchived: !alreadyArchived,
      message: !alreadyArchived ? "Conversation archived." : "Conversation restored.",
    });
  } catch (error) {
    console.error("toggleArchiveConversation Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};
