import express from "express";
import multer from "multer";

import {
  uploadGalleryPhotos,
  getGalleryPhotos,
  getGalleryById,
  deleteGalleries,
  deleteGalleryImages,
  addGalleryImages,
} from "../../controllers/gallery/gallery.controller.js";
import { requireAdmin } from "../../middleware/authenticate.js";
import { validateImageUploads } from "../../middleware/security/index.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 20,
  },
});

// Create a gallery (caption + N images) - Admin only
router.post(
  "/",
  requireAdmin,
  upload.array("photos", 20),
  validateImageUploads,
  uploadGalleryPhotos
);

// List all galleries (public read)
router.get("/", getGalleryPhotos);

// Delete whole galleries -> body: { galleryIds: [...] } - Admin only
// (must be declared before "/:galleryId" routes)
router.post("/delete", requireAdmin, deleteGalleries);

// Get one gallery (public read)
router.get("/:galleryId", getGalleryById);

// Add images to an existing gallery - Admin only
router.post(
  "/:galleryId/images",
  requireAdmin,
  upload.array("photos", 20),
  validateImageUploads,
  addGalleryImages
);

// Delete specific images in a gallery -> body: { imageIds: [...] } - Admin only
router.post("/:galleryId/images/delete", requireAdmin, deleteGalleryImages);

export default router;
