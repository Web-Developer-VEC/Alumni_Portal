import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { getProfile } from "../../controllers/profile/profile.controller.js";

const router = Router();

router.get("/", authenticate, getProfile);

export default router;
