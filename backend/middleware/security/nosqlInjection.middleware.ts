import type { NextFunction, Request, Response } from "express";

export type NoSqlProtectionMode = "block" | "sanitize";

export interface NoSqlProtectionOptions {
  /**
   * "block" (default) rejects requests containing unsafe keys with HTTP 400.
   * "sanitize" strips unsafe keys from mutable req.body / req.params objects
   * and still blocks unsafe keys found in Express 5 read-only req.query.
   */
  mode?: NoSqlProtectionMode;
  /** Allow dots (`.`) in object keys if a specific API requires them. */
  allowDots?: boolean;
  /** Maximum recursion depth when inspecting payloads. */
  maxDepth?: number;
  /** Log blocked attempts without dumping sensitive field values. */
  logBlocked?: boolean;
}

const PROTOTYPE_POLLUTION_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

const DEFAULT_MAX_DEPTH = 20;

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

const isDangerousKey = (key: string, allowDots: boolean): boolean => {
  if (PROTOTYPE_POLLUTION_KEYS.has(key)) return true;
  if (key.startsWith("$")) return true;
  // Also catch Express 5 "simple" query parser flat keys like "email[$ne]".
  if (/\[\s*\$/.test(key)) return true;
  if (!allowDots && key.includes(".")) return true;
  return false;
};

const findDangerousKey = (
  value: unknown,
  allowDots: boolean,
  maxDepth: number,
  depth = 0,
  seen = new WeakSet<object>()
): string | null => {
  if (depth > maxDepth) return "__max_depth_exceeded__";
  if (typeof value !== "object" || value === null) return null;

  if (seen.has(value)) return null;
  seen.add(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findDangerousKey(item, allowDots, maxDepth, depth + 1, seen);
      if (hit) return hit;
    }
    return null;
  }

  if (isPlainObject(value)) {
    for (const key of Object.getOwnPropertyNames(value)) {
      if (isDangerousKey(key, allowDots)) {
        return key;
      }
      const hit = findDangerousKey(
        value[key],
        allowDots,
        maxDepth,
        depth + 1,
        seen
      );
      if (hit) return hit;
    }
  }

  return null;
};

/**
 * Checks whether an input contains MongoDB operator or prototype-pollution keys.
 */
export const hasNoSqlInjection = (
  value: unknown,
  options: Pick<NoSqlProtectionOptions, "allowDots" | "maxDepth"> = {}
): boolean => {
  return (
    findDangerousKey(
      value,
      options.allowDots ?? false,
      options.maxDepth ?? DEFAULT_MAX_DEPTH
    ) !== null
  );
};

/**
 * Recursively strips unsafe keys from a mutable object/array in place.
 * Returns the number of removed keys.
 */
export const sanitizeMongoObject = (
  value: unknown,
  options: Pick<NoSqlProtectionOptions, "allowDots" | "maxDepth"> = {},
  depth = 0,
  seen = new WeakSet<object>()
): number => {
  const allowDots = options.allowDots ?? false;
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;

  if (depth > maxDepth || typeof value !== "object" || value === null) {
    return 0;
  }
  if (seen.has(value)) return 0;
  seen.add(value);

  let removed = 0;

  if (Array.isArray(value)) {
    for (const item of value) {
      removed += sanitizeMongoObject(item, options, depth + 1, seen);
    }
    return removed;
  }

  if (isPlainObject(value)) {
    for (const key of Object.getOwnPropertyNames(value)) {
      if (isDangerousKey(key, allowDots)) {
        delete value[key];
        removed += 1;
        continue;
      }
      removed += sanitizeMongoObject(value[key], options, depth + 1, seen);
    }
  }

  return removed;
};

/**
 * Express 5-safe middleware protecting against NoSQL (MongoDB operator) injection
 * and prototype pollution across req.body, req.query, and req.params.
 */
export const createNoSqlInjectionMiddleware = (
  options: NoSqlProtectionOptions = {}
) => {
  const mode = options.mode ?? "block";
  const allowDots = options.allowDots ?? false;
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const logBlocked = options.logBlocked ?? true;

  return (req: Request, res: Response, next: NextFunction): void => {
    const queryHit = findDangerousKey(req.query, allowDots, maxDepth);
    if (queryHit) {
      if (logBlocked) {
        console.warn(
          `[Security:NoSQL] Blocked unsafe query key "${queryHit}" on ${req.method} ${req.path}`
        );
      }
      res.status(400).json({
        status: "error",
        code: "NOSQL_INJECTION_DETECTED",
        message: "Request rejected due to invalid query parameters.",
      });
      return;
    }

    if (mode === "sanitize") {
      const removedBody = sanitizeMongoObject(req.body, { allowDots, maxDepth });
      const removedParams = sanitizeMongoObject(req.params, { allowDots, maxDepth });
      if (logBlocked && (removedBody > 0 || removedParams > 0)) {
        console.warn(
          `[Security:NoSQL] Sanitized ${removedBody + removedParams} unsafe key(s) on ${req.method} ${req.path}`
        );
      }
      next();
      return;
    }

    const bodyHit = findDangerousKey(req.body, allowDots, maxDepth);
    const paramsHit = findDangerousKey(req.params, allowDots, maxDepth);
    const hit = bodyHit ?? paramsHit;

    if (hit) {
      if (logBlocked) {
        const source = bodyHit ? "body" : "params";
        console.warn(
          `[Security:NoSQL] Blocked unsafe ${source} key "${hit}" on ${req.method} ${req.path}`
        );
      }
      res.status(400).json({
        status: "error",
        code: "NOSQL_INJECTION_DETECTED",
        message: "Request rejected due to invalid input structure.",
      });
      return;
    }

    next();
  };
};

export const nosqlInjectionMiddleware = createNoSqlInjectionMiddleware();

export default nosqlInjectionMiddleware;
