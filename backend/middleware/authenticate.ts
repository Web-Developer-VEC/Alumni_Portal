import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { getJwtSecret } from "../config/env.js";

interface JwtPayload { id: string; displayName?: string; email?: string; photo?: string; }

export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  if (res.locals.activeAccountVerified) { next(); return; }
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.split(" ")[1] : undefined;
  if (!token) { res.status(401).json({ message: "No token provided" }); return; }
  let decoded: JwtPayload;
  try {
    decoded = jwt.verify(token, getJwtSecret()) as JwtPayload;
  } catch {
    res.status(401).json({ message: "Invalid or expired token" }); return;
  }
  try {
    if (!mongoose.isValidObjectId(decoded.id)) { res.status(401).json({ message: "Invalid account" }); return; }
    const user = await User.findById(decoded.id).select("role isActive needsStudentOnboarding").lean();
    if (!user || user.isActive === false) { res.status(403).json({ message: "Account access is suspended" }); return; }
    req.user = { ...decoded, role: user.role };
    res.locals.needsStudentOnboarding = user.role === "STUDENT" && !!user.needsStudentOnboarding;
    res.locals.activeAccountVerified = true;
    next();
  } catch {
    res.status(500).json({ message: "Unable to verify account access" });
  }
};

export const requireAdmin = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  void authenticate(req, res, () => {
    if ((req.user as { role?: string } | undefined)?.role !== "ADMIN") {
      res.status(403).json({ success: false, message: "Admin access required" });
      return;
    }
    next();
  });
};
