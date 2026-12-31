import type { NextFunction, Request, Response } from "express";

export interface SqlInjectionOptions {
  /** Field names to skip (e.g. passwords or tokens). */
  ignoreFields?: string[];
  /** Route prefixes to bypass inspection. */
  ignorePaths?: string[];
  /** Maximum recursion depth when inspecting payloads. */
  maxDepth?: number;
  /** Log blocked attempts without echoing raw user input. */
  logBlocked?: boolean;
}

const DEFAULT_IGNORE_FIELDS = new Set([
  "password",
  "newPassword",
  "currentPassword",
  "confirmPassword",
  "token",
  "refreshToken",
  "idToken",
]);

const DEFAULT_MAX_DEPTH = 20;

interface SqlPattern {
  name: string;
  regex: RegExp;
}

// Tuned to detect common SQLi payloads while minimizing false positives on normal prose.
const SQL_INJECTION_PATTERNS: SqlPattern[] = [
  {
    name: "union_select",
    regex: /\bUNION\s+(?:ALL\s+)?SELECT\b/i,
  },
  {
    name: "stacked_query_dml_ddl",
    regex: /;\s*(?:DROP|DELETE|TRUNCATE|ALTER|CREATE|INSERT|UPDATE|EXEC|EXECUTE|SHUTDOWN)\b/i,
  },
  {
    name: "boolean_tautology",
    regex:
      /(?:['"]\s*(?:OR|AND)\s+['"]?\s*\d+\s*['"]?\s*=\s*['"]?\s*\d+|['"]\s*(?:OR|AND)\s+['"]\w+['"]\s*=\s*['"]\w+['"]|\b(?:OR|AND)\s+1\s*=\s*1\b)/i,
  },
  {
    name: "comment_termination",
    regex: /(?:['"]\s*(?:--|#)\s*$|['"]\s*\/\*|\*\/--\s*$|\/\*!\d+)/i,
  },
  {
    name: "time_based_sqli",
    regex: /\b(?:SLEEP|BENCHMARK|PG_SLEEP)\s*\(|\bWAITFOR\s+DELAY\b/i,
  },
  {
    name: "system_metadata_probe",
    regex:
      /\b(?:INFORMATION_SCHEMA|SYSOBJECTS|SYSCOLUMNS|XP_CMDSHELL|LOAD_FILE|INTO\s+OUTFILE)\b/i,
  },
];

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/**
 * Checks a single string against SQL injection signatures.
 * Returns the matched rule name or null.
 */
export const detectSqlInjection = (input: string): string | null => {
  if (!input) return null;

  let decoded = input;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    // Keep original string if input contains malformed percent-encoding.
  }

  for (const pattern of SQL_INJECTION_PATTERNS) {
    if (pattern.regex.test(input) || pattern.regex.test(decoded)) {
      return pattern.name;
    }
  }
  return null;
};

const scanValue = (
  value: unknown,
  ignoreFields: Set<string>,
  maxDepth: number,
  depth = 0,
  seen = new WeakSet<object>()
): { field: string; rule: string } | null => {
  if (depth > maxDepth || value === null || value === undefined) return null;

  if (typeof value === "string") {
    const rule = detectSqlInjection(value);
    return rule ? { field: "(value)", rule } : null;
  }

  if (typeof value !== "object") return null;
  if (seen.has(value)) return null;
  seen.add(value);

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = scanValue(value[i], ignoreFields, maxDepth, depth + 1, seen);
      if (hit) {
        return { field: `[${i}]${hit.field === "(value)" ? "" : `.${hit.field}`}`, rule: hit.rule };
      }
    }
    return null;
  }

  if (isPlainObject(value)) {
    for (const key of Object.getOwnPropertyNames(value)) {
      if (ignoreFields.has(key)) continue;

      const keyRule = detectSqlInjection(key);
      if (keyRule) return { field: key, rule: keyRule };

      const hit = scanValue(value[key], ignoreFields, maxDepth, depth + 1, seen);
      if (hit) {
        return {
          field: hit.field === "(value)" ? key : `${key}.${hit.field}`,
          rule: hit.rule,
        };
      }
    }
  }

  return null;
};

/**
 * Convenience helper returning true if any value contains SQLi signatures.
 */
export const hasSqlInjection = (
  value: unknown,
  options: Pick<SqlInjectionOptions, "ignoreFields" | "maxDepth"> = {}
): boolean => {
  const ignoreFields = options.ignoreFields
    ? new Set(options.ignoreFields)
    : DEFAULT_IGNORE_FIELDS;
  return (
    scanValue(value, ignoreFields, options.maxDepth ?? DEFAULT_MAX_DEPTH) !== null
  );
};

/**
 * Defense-in-depth Express 5-safe middleware blocking common SQL injection patterns
 * across req.query, req.params, req.body, and req.path.
 */
export const createSqlInjectionMiddleware = (
  options: SqlInjectionOptions = {}
) => {
  const ignoreFields = new Set([
    ...DEFAULT_IGNORE_FIELDS,
    ...(options.ignoreFields ?? []),
  ]);
  const ignorePaths = options.ignorePaths ?? [];
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const logBlocked = options.logBlocked ?? true;

  return (req: Request, res: Response, next: NextFunction): void => {
    if (ignorePaths.some((prefix) => req.path.startsWith(prefix))) {
      next();
      return;
    }

    const pathRule = detectSqlInjection(req.path);
    if (pathRule) {
      if (logBlocked) {
        console.warn(
          `[Security:SQLi] Blocked rule "${pathRule}" in path on ${req.method} ${req.path}`
        );
      }
      res.status(400).json({
        status: "error",
        code: "SQL_INJECTION_DETECTED",
        message: "Request rejected due to potentially unsafe input.",
      });
      return;
    }

    const sources: Array<{ name: string; data: unknown }> = [
      { name: "query", data: req.query },
      { name: "params", data: req.params },
      { name: "body", data: req.body },
    ];

    for (const source of sources) {
      const hit = scanValue(source.data, ignoreFields, maxDepth);
      if (hit) {
        if (logBlocked) {
          console.warn(
            `[Security:SQLi] Blocked rule "${hit.rule}" in ${source.name}.${hit.field} on ${req.method} ${req.path}`
          );
        }
        res.status(400).json({
          status: "error",
          code: "SQL_INJECTION_DETECTED",
          message: "Request rejected due to potentially unsafe input.",
        });
        return;
      }
    }

    next();
  };
};

export const sqlInjectionMiddleware = createSqlInjectionMiddleware();

export default sqlInjectionMiddleware;
