import type { NextFunction, Request, Response } from "express";

export interface XmlInjectionOptions {
  /** Route prefixes explicitly permitted to receive XML Content-Types. */
  allowedXmlPaths?: string[];
  /** Field names to skip (e.g. passwords or tokens). */
  ignoreFields?: string[];
  /** Route prefixes to bypass string inspection. */
  ignorePaths?: string[];
  /** Maximum recursion depth when inspecting payloads. */
  maxDepth?: number;
  /** Maximum allowed numeric/named XML entity references in a single string. */
  maxEntityCount?: number;
  /** Log blocked attempts without dumping raw user input. */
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
const DEFAULT_MAX_ENTITY_COUNT = 25;

interface XmlPattern {
  name: string;
  regex: RegExp;
}

const XML_INJECTION_PATTERNS: XmlPattern[] = [
  {
    name: "doctype_declaration",
    regex: /<!DOCTYPE\b/i,
  },
  {
    name: "entity_declaration",
    regex: /<!ENTITY\b/i,
  },
  {
    name: "dtd_declaration",
    regex: /<!(?:ELEMENT|ATTLIST)\b/i,
  },
  {
    name: "xml_processing_instruction",
    regex: /<\?xml(?:-stylesheet)?\b/i,
  },
  {
    name: "cdata_section",
    regex: /<!\[CDATA\[/i,
  },
  {
    name: "external_entity_ref",
    regex: /\b(?:SYSTEM|PUBLIC)\s+["'](?:file|http|https|ftp|php|expect|gopher):/i,
  },
  {
    name: "xslt_or_soap_tag",
    regex: /<\s*(?:xsl|soap|soapenv):[a-z_][\w-]*/i,
  },
];

const ENTITY_REF_REGEX = /&(?:#\d+|#x[\da-fA-F]+|[A-Za-z_][\w.-]*);/g;

const isXmlContentType = (headerValue: string | undefined): boolean => {
  if (!headerValue) return false;
  const mediaType = headerValue.split(";", 1)[0]?.trim().toLowerCase() ?? "";
  return (
    mediaType === "application/xml" ||
    mediaType === "text/xml" ||
    mediaType.endsWith("+xml")
  );
};

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== "object" || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/**
 * Escapes XML special characters for safe output encoding.
 */
export const escapeXml = (input: string): string => {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
};

/**
 * Inspects a string for XXE, XML injection, XSLT/SOAP tags, or entity expansion floods.
 * Returns the matched rule name or null.
 */
export const detectXmlInjection = (
  input: string,
  maxEntityCount: number = DEFAULT_MAX_ENTITY_COUNT
): string | null => {
  if (!input) return null;

  let decoded = input;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    // Keep original string if input contains malformed percent-encoding.
  }

  for (const pattern of XML_INJECTION_PATTERNS) {
    if (pattern.regex.test(input) || pattern.regex.test(decoded)) {
      return pattern.name;
    }
  }

  const entityMatches = decoded.match(ENTITY_REF_REGEX);
  if (entityMatches && entityMatches.length > maxEntityCount) {
    return "entity_expansion_flood";
  }

  return null;
};

const scanValue = (
  value: unknown,
  ignoreFields: Set<string>,
  maxDepth: number,
  maxEntityCount: number,
  depth = 0,
  seen = new WeakSet<object>()
): { field: string; rule: string } | null => {
  if (depth > maxDepth || value === null || value === undefined) return null;

  if (typeof value === "string") {
    const rule = detectXmlInjection(value, maxEntityCount);
    return rule ? { field: "(value)", rule } : null;
  }

  if (typeof value !== "object") return null;
  if (seen.has(value)) return null;
  seen.add(value);

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = scanValue(
        value[i],
        ignoreFields,
        maxDepth,
        maxEntityCount,
        depth + 1,
        seen
      );
      if (hit) {
        return {
          field: `[${i}]${hit.field === "(value)" ? "" : `.${hit.field}`}`,
          rule: hit.rule,
        };
      }
    }
    return null;
  }

  if (isPlainObject(value)) {
    for (const key of Object.getOwnPropertyNames(value)) {
      if (ignoreFields.has(key)) continue;

      const keyRule = detectXmlInjection(key, maxEntityCount);
      if (keyRule) return { field: key, rule: keyRule };

      const hit = scanValue(
        value[key],
        ignoreFields,
        maxDepth,
        maxEntityCount,
        depth + 1,
        seen
      );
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
 * Convenience helper returning true if any value contains XML/XXE injection patterns.
 */
export const hasXmlInjection = (
  value: unknown,
  options: Pick<XmlInjectionOptions, "ignoreFields" | "maxDepth" | "maxEntityCount"> = {}
): boolean => {
  const ignoreFields = options.ignoreFields
    ? new Set(options.ignoreFields)
    : DEFAULT_IGNORE_FIELDS;
  return (
    scanValue(
      value,
      ignoreFields,
      options.maxDepth ?? DEFAULT_MAX_DEPTH,
      options.maxEntityCount ?? DEFAULT_MAX_ENTITY_COUNT
    ) !== null
  );
};

/**
 * Express 5-safe middleware blocking unexpected XML payloads and XXE / XML injection
 * patterns across Content-Type headers, req.query, req.params, and req.body.
 */
export const createXmlInjectionMiddleware = (
  options: XmlInjectionOptions = {}
) => {
  const allowedXmlPaths = options.allowedXmlPaths ?? [];
  const ignoreFields = new Set([
    ...DEFAULT_IGNORE_FIELDS,
    ...(options.ignoreFields ?? []),
  ]);
  const ignorePaths = options.ignorePaths ?? [];
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxEntityCount = options.maxEntityCount ?? DEFAULT_MAX_ENTITY_COUNT;
  const logBlocked = options.logBlocked ?? true;

  return (req: Request, res: Response, next: NextFunction): void => {
    if (ignorePaths.some((prefix) => req.path.startsWith(prefix))) {
      next();
      return;
    }

    const contentType = req.headers["content-type"];
    const allowsXml = allowedXmlPaths.some((prefix) =>
      req.path.startsWith(prefix)
    );
    if (!allowsXml && isXmlContentType(contentType)) {
      if (logBlocked) {
        console.warn(
          `[Security:XML] Rejected XML Content-Type "${contentType}" on ${req.method} ${req.path}`
        );
      }
      res.status(415).json({
        status: "error",
        code: "XML_CONTENT_NOT_ALLOWED",
        message: "XML payloads are not accepted by this endpoint.",
      });
      return;
    }

    const sources: Array<{ name: string; data: unknown }> = [
      { name: "query", data: req.query },
      { name: "params", data: req.params },
      { name: "body", data: req.body },
    ];

    for (const source of sources) {
      const hit = scanValue(source.data, ignoreFields, maxDepth, maxEntityCount);
      if (hit) {
        if (logBlocked) {
          console.warn(
            `[Security:XML] Blocked rule "${hit.rule}" in ${source.name}.${hit.field} on ${req.method} ${req.path}`
          );
        }
        res.status(400).json({
          status: "error",
          code: "XML_INJECTION_DETECTED",
          message: "Request rejected due to potentially unsafe XML content.",
        });
        return;
      }
    }

    next();
  };
};

export const xmlInjectionMiddleware = createXmlInjectionMiddleware();

export default xmlInjectionMiddleware;
