import type { Request, Response, NextFunction } from "express";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import User from "../../models/User.js";
import Profile from "../../models/alumniprofile.js";
import Challenge from "../../models/RegistrationChallenge.js";
import { sendEmail } from "../../service/sendEmail.js";

const secret = () => (process.env.JWT_SECRET || "alumni_portal_jwt_secret") + "_registration_resubmission";
const digest = (email: string, code: string) => createHmac("sha256", secret()).update(email + ":" + code).digest("hex");
const emailFrom = (req: Request) => String(req.body?.email || "").trim().toLowerCase();

export const signResubmissionToken = (userId: string) =>
  jwt.sign({ sub: userId, purpose: "registration-resubmission" }, secret(), { expiresIn: "15m" });

export async function sendResubmissionOtp(req: Request, res: Response) {
  const email = emailFrom(req);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { res.status(400).json({ message: "Enter a valid email" }); return; }
  const user = await User.findOne({ email, status: "REJECTED" }).select("_id").lean();
  if (!user) { res.status(400).json({ message: "No rejected application available for this email" }); return; }
  const now = new Date();
  const code = String(randomInt(100000, 1000000));
  try {
    const challenge = await Challenge.findOneAndUpdate(
      { email, sentAt: { $lte: new Date(now.getTime() - 60000) } },
      { $set: { digest: digest(email, code), sentAt: now, expiresAt: new Date(now.getTime() + 300000), attempts: 0 } },
      { upsert: true, returnDocument: "after" }
    );
    if (!await sendEmail(email, "Registration verification code", `<p>Your verification code is <strong>${code}</strong>. It expires in 5 minutes.</p>`)) {
      await Challenge.deleteOne({ _id: challenge._id, sentAt: now });
      res.status(503).json({ message: "Could not send the verification email" }); return;
    }
    res.json({ message: "Verification code sent" });
  } catch (err: any) {
    if (err?.code === 11000) { res.status(429).json({ message: "Wait one minute before requesting another code" }); return; }
    throw err;
  }
}

export async function verifyResubmissionOtp(req: Request, res: Response) {
  const email = emailFrom(req);
  const code = String(req.body?.otp || "");
  if (!/^\d{6}$/.test(code)) { res.status(400).json({ message: "Enter the six digit code" }); return; }
  const challenge = await Challenge.findOneAndUpdate(
    { email, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } }, { returnDocument: "after" }
  );
  const expected = Buffer.from(digest(email, code));
  if (!challenge || !timingSafeEqual(Buffer.from(challenge.digest), expected)) {
    res.status(400).json({ message: "Invalid or expired code" }); return;
  }
  const consumed = await Challenge.deleteOne({ _id: challenge._id, digest: challenge.digest });
  if (!consumed.deletedCount) { res.status(400).json({ message: "Code already used" }); return; }
  const user = await User.findOne({ email, status: "REJECTED" }).select("_id").lean();
  if (!user) { res.status(400).json({ message: "Application is no longer rejected" }); return; }
  const profile = await Profile.findOne({ email }).lean();
  const token = signResubmissionToken(user._id.toString());
  res.json({ token, profile: profile || { email } });
}

export async function authorizeResubmission(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.get("X-Registration-Token");
    const payload = jwt.verify(token || "", secret()) as { sub: string; purpose: string };
    if (payload.purpose !== "registration-resubmission") throw new Error();
    const user = await User.findOne({ _id: payload.sub, status: "REJECTED" }).select("email").lean();
    if (!user) throw new Error();
    res.locals.resubmissionUser = user;
    next();
  } catch { res.status(401).json({ message: "Verification expired. Request a new code." }); }
}
