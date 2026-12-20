import express from "express";
import multer from "multer";
import { authenticate } from "../../middleware/authenticate.js";

import {
  createEvent,
  getAllEvents,
} from "../../controllers/event/event.controller.js";
import { registerForEvent } from "../../controllers/HOD/hodeventmanage.controller.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

// Create event
router.post(
  "/",
  authenticate,
  (req, res, next) => {
    if ((req.user as { role?: string } | undefined)?.role !== "ADMIN") { res.status(403).json({ message: "Admin access required" }); return; }
    next();
  },
  upload.single("image"),
  createEvent
);

// Get all events
router.get(
  "/",
  getAllEvents
);

// Register for an event
router.post("/:id/register", authenticate, registerForEvent);

export default router;