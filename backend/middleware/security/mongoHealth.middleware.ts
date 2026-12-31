import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";

export type MongoConnectionState =
  | "disconnected"
  | "connected"
  | "connecting"
  | "disconnecting"
  | "uninitialized";

export interface MongoHealthStatus {
  status: "healthy" | "unhealthy";
  readyState: number;
  state: MongoConnectionState;
  latencyMs: number | null;
  host: string | null;
  database: string | null;
  checkedAt: string;
}

const STATE_MAP: Record<number, MongoConnectionState> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
  99: "uninitialized",
};

const DEFAULT_PING_TIMEOUT_MS = 3000;

const pingWithTimeout = async (timeoutMs: number): Promise<number> => {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("Database handle is unavailable");
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = performance.now();

  try {
    await Promise.race([
      db.admin().ping(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`MongoDB ping timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
    return Math.round((performance.now() - start) * 100) / 100;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/**
 * Checks MongoDB readyState and performs an admin ping.
 * Never exposes credentials, URIs, or raw stack traces.
 */
export const getMongoHealth = async (
  timeoutMs: number = DEFAULT_PING_TIMEOUT_MS
): Promise<MongoHealthStatus> => {
  const readyState = mongoose.connection.readyState;
  const state = STATE_MAP[readyState] ?? "disconnected";
  const checkedAt = new Date().toISOString();

  if (readyState !== 1) {
    return {
      status: "unhealthy",
      readyState,
      state,
      latencyMs: null,
      host: null,
      database: null,
      checkedAt,
    };
  }

  try {
    const latencyMs = await pingWithTimeout(timeoutMs);
    return {
      status: "healthy",
      readyState,
      state,
      latencyMs,
      host: mongoose.connection.host || null,
      database: mongoose.connection.name || null,
      checkedAt,
    };
  } catch {
    return {
      status: "unhealthy",
      readyState,
      state,
      latencyMs: null,
      host: null,
      database: null,
      checkedAt,
    };
  }
};

/**
 * Express route handler reporting MongoDB health status (200 healthy, 503 unhealthy).
 */
export const mongoHealthHandler = async (
  _req: Request,
  res: Response
): Promise<void> => {
  const health = await getMongoHealth();
  res.setHeader("Cache-Control", "no-store");
  res.status(health.status === "healthy" ? 200 : 503).json(health);
};

/**
 * Middleware that fails fast with 503 when MongoDB is not connected.
 */
export const requireMongoHealth = (
  _req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (mongoose.connection.readyState !== 1) {
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({
      status: "error",
      code: "DB_UNAVAILABLE",
      message: "Database is temporarily unavailable. Please try again shortly.",
    });
    return;
  }
  next();
};

export default mongoHealthHandler;
