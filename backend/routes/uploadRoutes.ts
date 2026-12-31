import express, { type Request, type Response } from "express";
import multer from "multer";
import { uploadFileToS3 } from "../service/s3Upload.js";
import { authenticate } from "../middleware/authenticate.js";
import {
  buildSafeObjectKey,
  validateGeneralUploads,
} from "../middleware/security/index.js";

const router = express.Router();

// Configure multer with strict in-memory limits before uploading to S3.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max
    files: 1,
  },
});

router.post(
  "/",
  authenticate,
  upload.single("file"),
  validateGeneralUploads,
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ message: "No file uploaded" });
        return;
      }

      const { buffer, mimetype } = req.file;

      // Never trust client-supplied filenames for S3 object keys.
      const uniqueFileName = buildSafeObjectKey("uploads", mimetype);

      const fileUrl = await uploadFileToS3(buffer, uniqueFileName, mimetype);

      res.status(200).json({
        message: "File uploaded successfully",
        url: fileUrl,
      });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({ message: "Internal server error during upload" });
    }
  }
);

export default router;
