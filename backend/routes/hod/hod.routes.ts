import express, { type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import { authenticate } from "../../middleware/authenticate.js";
import {
  getAdminOverview,
  getAdminAnalytics,
} from "../../controllers/HOD/hodanalytics.controller.js";
import {
  getAdminUsers,
  createAdminUser,
  updateAdminUser,
  updateAdminUserStatus,
  resetUserAccess,
} from "../../controllers/HOD/hodusers.controller.js";
import {
  getAdminContentPosts,
  deleteAdminPost,
  deleteAdminComment,
  dismissPostReports,
  publishAnnouncement,
  updateAnnouncement,
} from "../../controllers/HOD/hodcontent.controller.js";
import {
  getEventRegistrations,
  toggleEventAttendance,
  sendEventNotification,
  getEventParticipationReport,
} from "../../controllers/HOD/hodeventmanage.controller.js";
import {
  getPendingAlumni,
  getPendingUserById,
  approveUser,
  rejectUser,
} from "../../controllers/HOD/hodapproval.controller.js";
import {
  getPendingPosts,
  getPendingPostById,
  approvePost,
  rejectPost,
  deletePrePost,
  createHODEvent,
  getHODEvents,
  updateHODEvent,
  deleteHODEvent,
} from "../../controllers/HOD/hodpost.controller.js";

import { downloadUserTemplate, importStudents } from "../../controllers/HOD/userImport.controller.js";
import { academicCatalog } from "../../utils/academicCatalog.js";
import { editPendingPost } from "../../controllers/HOD/editPendingPost.controller.js";
import { listUserReports, reviewUserReport, getUserReportAnalytics } from "../../controllers/HOD/userReports.controller.js";

const router = express.Router();

const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
  void authenticate(req, res, () => {
    if ((req.user as { role?: string } | undefined)?.role !== "ADMIN") {
      res.status(403).json({ success: false, message: "Admin access required" });
      return;
    }
    next();
  });
};

// The event list is also used by members. All other HOD routes require an active admin.
router.use((req, res, next) => {
  if (req.method === "GET" && req.path === "/getevents") { next(); return; }
  requireAdmin(req, res, next);
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max
  },
});

// =============================================
// USER / ALUMNI APPROVAL ROUTES
// =============================================
// Get all pending alumni waiting for HOD approval
router.get("/users/pending", getPendingAlumni);
router.get("/alumni/pending", getPendingAlumni);
router.get("/pending", getPendingAlumni);

// Get single pending alumni by id
router.get("/users/pending/:id", getPendingUserById);
router.get("/alumni/pending/:id", getPendingUserById);

// USER APPROVAL ROUTES
// =============================================
// Approve user profile
router.patch("/approve/:id", approveUser);
router.patch("/users/approve/:id", approveUser);
router.patch("/alumni/approve/:id", approveUser);

// Reject user profile with reason in request body
router.patch("/reject/:id", rejectUser);
router.patch("/users/reject/:id", rejectUser);
router.patch("/alumni/reject/:id", rejectUser);

// =============================================
// POST APPROVAL ROUTES (pre_post -> post)
// =============================================
// Get all pending posts waiting for HOD approval
router.get("/posts/pending", getPendingPosts);

// Get single pending post by id
router.get("/posts/pending/:id", getPendingPostById);
router.patch("/posts/pending/:id", editPendingPost);

// Approve post and move from pre_post collection to post collection
router.patch("/posts/approve/:id", approvePost);
router.patch("/approve-post/:id", approvePost);

// Reject post in pre_post collection with reason
router.patch("/posts/reject/:id", rejectPost);
router.patch("/reject-post/:id", rejectPost);

// Delete pending post from pre_post collection
router.delete("/posts/pending/:id", deletePrePost);

// =============================================
// HOD EVENT MANAGEMENT ROUTES
// =============================================
// Create and post event by HOD (supports single image upload)
router.post("/events", upload.single("image"), createHODEvent);
router.post("/event", upload.single("image"), createHODEvent);

// Get all events for HOD management
router.get("/getevents", getHODEvents);

// Update event by HOD (supports single image replacement)
router.put("/updateevents/:id", upload.single("image"), updateHODEvent);
router.patch("/updateevents/:id", upload.single("image"), updateHODEvent);

// Delete event by HOD
router.delete("/deleteevents/:id", deleteHODEvent);

// =============================================
// 5. ADMIN DASHBOARD (OVERVIEW, USERS, CONTENT, EVENTS, ANALYTICS)
// =============================================
router.get("/users/import/template", downloadUserTemplate);
router.get("/academic-catalog", (_req, res) => { res.json({ catalog: academicCatalog }); });
router.post("/users/import", multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, fieldSize: 5 * 1024 * 1024, files: 1 } }).single("file"), importStudents);
router.get("/user-reports", listUserReports);
router.patch("/user-reports/:id", reviewUserReport);
router.get("/user-report-analytics", getUserReportAnalytics);
router.get("/dashboard/overview", getAdminOverview);
router.get("/analytics", getAdminAnalytics);

router.get("/users", getAdminUsers);
router.post("/users", createAdminUser);
router.put("/users/:id", updateAdminUser);
router.patch("/users/:id/status", updateAdminUserStatus);
router.post("/users/:id/reset-access", resetUserAccess);

router.get("/content/posts", getAdminContentPosts);
router.delete("/content/posts/:id", deleteAdminPost);
router.delete("/content/posts/:postId/comments/:commentId", deleteAdminComment);
router.patch("/content/posts/:id/dismiss-reports", dismissPostReports);
router.post("/content/announcements", publishAnnouncement);
router.patch("/content/announcements/:id", updateAnnouncement);

router.get("/events/:id/registrations", getEventRegistrations);
router.patch("/events/:id/attendance/:regId", toggleEventAttendance);
router.post("/events/:id/notify", sendEventNotification);
router.get("/events/:id/report", getEventParticipationReport);

export default router;
