import express from "express";
import { getLandingPageData } from "../../controllers/landing/landing.controller.js";

const router = express.Router();

// Public landing page aggregate data (protected with minimal showcase fields & cache)
router.get("/", getLandingPageData);

export default router;
