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

import { authenticate } from "../middleware/authenticate.js";
import { submitUserReport } from "../controllers/HOD/userReports.controller.js";

// Reject suspended accounts even on routes that also support public access.
router.use((req, res, next) => {
  if (req.path.startsWith("/auth/") || !req.headers.authorization?.startsWith("Bearer ")) { next(); return; }
  void authenticate(req, res, () => {
    if (res.locals.needsStudentOnboarding && req.path !== "/general/student-onboarding") {
      res.status(403).json({ message: "Complete your student profile before continuing", code: "STUDENT_ONBOARDING_REQUIRED" });
      return;
    }
    next();
  });
});
import { globalSearch } from "../controllers/general/globalSearch.controller.js";
import { academicCatalog, programmeDurations } from "../utils/academicCatalog.js";
router.get("/academic-catalog", (_req, res) => { res.json({ catalog: academicCatalog, durations: programmeDurations }); });
router.get("/search", authenticate, globalSearch);
router.post("/user-reports", authenticate, submitUserReport);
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
