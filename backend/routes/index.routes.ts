import express from "express";
const router = express.Router();
import uploadRoutes from "./uploadRoutes.js";
import authRoutes from "./auth/auth.route.js";
import alumniroute from "./alumni/alumni.routes.js"
import postRoutes from "./posts/post.routes.js";
import galleryRoutes from "./gallery/gallery.routes.js";
import hodRoutes from "./hod/hod.routes.js"
import eventRoutes from "./event/event.route.js";
import landingRoutes from "./landing/landing.routes.js";
import generalRoutes from "./general/general.routes.js";
import profileRoutes from "./profile/profile.routes.js";
import messageRoutes from "./message/message.routes.js";
import notificationRoutes from "./notification/notification.routes.js";

router.use("/event", eventRoutes);
router.use("/events", eventRoutes);
router.use("/posts", postRoutes);
router.use("/auth", authRoutes);
router.use("/upload", uploadRoutes);
router.use("/alumni",alumniroute)
router.use("/gallery", galleryRoutes);
router.use("/landing", landingRoutes);
router.use("/general", generalRoutes);
router.use("/profile", profileRoutes);
router.use("/messages", messageRoutes);
router.use("/notifications", notificationRoutes);

router.use("/hod", hodRoutes);

export default router;
