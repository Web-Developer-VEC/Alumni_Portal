import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { uploadMessageAttachments } from "../../middleware/messageUpload.middleware.js";
import {
  sendMessage,
  acceptMessageRequest,
  rejectMessageRequest,
  blockConversation,
  unblockConversation,
  toggleArchiveConversation,
  getConversations,
  getMessageRequests,
  getMessages,
  getEligibleUsers,
  toggleReaction,
  editMessage,
  deleteMessage,
} from "../../controllers/message/message.controller.js";

const router = Router();

router.use(authenticate);

router.get("/users", getEligibleUsers);
router.get("/conversations", getConversations);
router.get("/requests", getMessageRequests);
router.get("/:conversationId", getMessages);
router.post("/send", uploadMessageAttachments, sendMessage);
router.patch("/:conversationId/accept", acceptMessageRequest);
router.patch("/:conversationId/reject", rejectMessageRequest);
router.patch("/:conversationId/block", blockConversation);
router.patch("/:conversationId/unblock", unblockConversation);
router.patch("/:conversationId/archive", toggleArchiveConversation);
router.patch("/:messageId/react", toggleReaction);
router.patch("/:messageId", editMessage);
router.delete("/:messageId", deleteMessage);

export default router;
