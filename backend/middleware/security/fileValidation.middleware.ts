import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { fileTypeFromBuffer } from "file-type";

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  "application/pdf",
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

export const ALLOWED_POST_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "application/pdf",
]);

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
};

/**
 * Builds a safe, collision-resistant S3 object key without trusting client filenames.
 */
export const buildSafeObjectKey = (prefix: string, mimeType: string): string => {
  const safePrefix = prefix.replace(/^\/+|\/+$/g, "");
  const ext = EXTENSION_BY_MIME[mimeType] ?? ".bin";
  return `${safePrefix}/${crypto.randomUUID()}${ext}`;
};

const collectFiles = (req: Request): Express.Multer.File[] => {
  const collected: Express.Multer.File[] = [];
  if (req.file) {
    collected.push(req.file);
  }
  if (Array.isArray(req.files)) {
    collected.push(...req.files);
  } else if (req.files && typeof req.files === "object") {
    for (const group of Object.values(req.files)) {
      if (Array.isArray(group)) {
        collected.push(...group);
      }
    }
  }
  return collected;
};

/**
 * Validates uploaded Multer in-memory files using magic bytes (file-type)
 * and rewrites file.mimetype to the detected canonical MIME type.
 */
export const createFileValidationMiddleware = (
  allowedMimeTypes: Set<string>,
  options: { label?: string } = {}
) => {
  const label = options.label ?? "file";

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const files = collectFiles(req);
    if (files.length === 0) {
      next();
      return;
    }

    try {
      for (const file of files) {
        if (!file.buffer || file.buffer.length === 0) {
          res.status(400).json({
            status: "error",
            code: "INVALID_FILE",
            message: `Empty or unreadable ${label} upload.`,
          });
          return;
        }

        const detected = await fileTypeFromBuffer(file.buffer);
        if (!detected || !allowedMimeTypes.has(detected.mime)) {
          res.status(400).json({
            status: "error",
            code: "DISALLOWED_FILE_TYPE",
            message: `Unsupported ${label} type. Upload rejected.`,
          });
          return;
        }

        // Trust detected magic bytes rather than the client-supplied Content-Type header.
        file.mimetype = detected.mime;
        file.originalname = `${crypto.randomUUID()}${EXTENSION_BY_MIME[detected.mime] ?? `.${detected.ext}`}`;
      }
      next();
    } catch {
      res.status(400).json({
        status: "error",
        code: "FILE_VALIDATION_FAILED",
        message: `Unable to validate uploaded ${label}.`,
      });
    }
  };
};

export const validateImageUploads = createFileValidationMiddleware(
  ALLOWED_IMAGE_MIME_TYPES,
  { label: "image" }
);

export const validateGeneralUploads = createFileValidationMiddleware(
  ALLOWED_UPLOAD_MIME_TYPES,
  { label: "file" }
);

export const validatePostUploads = createFileValidationMiddleware(
  ALLOWED_POST_MIME_TYPES,
  { label: "media file" }
);
