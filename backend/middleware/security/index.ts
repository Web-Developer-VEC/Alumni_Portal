export {
  helmetMiddleware,
  createHelmetMiddleware,
  defaultHelmetOptions,
} from "./helmet.middleware.js";

export {
  mongoHealthHandler,
  requireMongoHealth,
  getMongoHealth,
  type MongoConnectionState,
  type MongoHealthStatus,
} from "./mongoHealth.middleware.js";

export {
  nosqlInjectionMiddleware,
  createNoSqlInjectionMiddleware,
  hasNoSqlInjection,
  sanitizeMongoObject,
  type NoSqlProtectionMode,
  type NoSqlProtectionOptions,
} from "./nosqlInjection.middleware.js";

export {
  sqlInjectionMiddleware,
  createSqlInjectionMiddleware,
  hasSqlInjection,
  detectSqlInjection,
  type SqlInjectionOptions,
} from "./sqlInjection.middleware.js";

export {
  xmlInjectionMiddleware,
  createXmlInjectionMiddleware,
  hasXmlInjection,
  detectXmlInjection,
  escapeXml,
  type XmlInjectionOptions,
} from "./xmlInjection.middleware.js";

export {
  globalRateLimiter,
  authRateLimiter,
  otpSendRateLimiter,
  otpVerifyRateLimiter,
} from "./rateLimit.middleware.js";

export {
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_UPLOAD_MIME_TYPES,
  ALLOWED_POST_MIME_TYPES,
  buildSafeObjectKey,
  createFileValidationMiddleware,
  validateImageUploads,
  validateGeneralUploads,
  validatePostUploads,
} from "./fileValidation.middleware.js";
