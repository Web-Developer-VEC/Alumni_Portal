import { Router } from "express";
import * as alumni from "../../controllers/mentorship/Mentorship.controller.js";
import * as hod from "../../controllers/mentorship/Mentorshiphod.controller.js";
import { authenticate, requireAdmin } from "../../middleware/authenticate.js";

const router = Router();

/* Alumni (authenticated) */
router.post("/applications", authenticate, alumni.submitApplication);
router.get("/applications/mine", authenticate, alumni.getMyApplications);

/* HOD (admin only) */
router.get("/hod/applications", requireAdmin, hod.getApplications);
router.get("/hod/applications/:id", requireAdmin, hod.getApplicationById);
router.patch("/hod/applications/:id/approve", requireAdmin, hod.approveApplication);
router.patch("/hod/applications/:id/reject", requireAdmin, hod.rejectApplication);
router.delete("/hod/applications/:id", requireAdmin, hod.deleteApplication);

export default router;
