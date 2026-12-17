import type { Request, Response, NextFunction } from "express";
import multer from "multer";

const ALLOWED_DOCUMENT_MIMES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
]);

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max per file
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype.startsWith("image/") ||
      ALLOWED_DOCUMENT_MIMES.has(file.mimetype)
    ) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Only images and documents (PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT) are allowed"
        )
      );
    }
  },
});

const uploadFields = upload.fields([
  { name: "attachments", maxCount: 5 },
  { name: "files", maxCount: 5 },
  { name: "file", maxCount: 5 },
]);

export const uploadMessageAttachments = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  uploadFields(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res
          .status(400)
          .json({ success: false, message: "Each file must be 10MB or smaller" });
        return;
      }
      if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
        res
          .status(400)
          .json({ success: false, message: "Maximum 5 attachments allowed per message" });
        return;
      }
      res
        .status(400)
        .json({ success: false, message: `File upload error: ${err.message}` });
      return;
    }

    if (err instanceof Error) {
      res.status(400).json({ success: false, message: err.message });
      return;
    }

    if (err) {
      res
        .status(400)
        .json({ success: false, message: "Unknown file upload error" });
      return;
    }

    // Normalize uploaded files from any supported field name onto req.files as an array
    if (req.files && !Array.isArray(req.files)) {
      const filesObj = req.files as Record<string, Express.Multer.File[]>;
      const combined = [
        ...(filesObj["attachments"] || []),
        ...(filesObj["files"] || []),
        ...(filesObj["file"] || []),
      ];
      req.files = combined;
    }

    next();
  });
};
