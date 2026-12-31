import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import User from "../../models/User.js";
import Profile from "../../models/alumniprofile.js";

export const getStudentOnboarding = async (req: Request, res: Response) => {
  const id = (req.user as { id: string }).id;
  const user = await User.findById(id).select("role email needsStudentOnboarding").lean();
  if (!user || user.role !== "STUDENT") { res.status(403).json({ message: "Student access required" }); return; }
  const profile = await Profile.findOne({ email: user.email }).select("dateOfBirth gender address city state country pincode").lean();
  res.json({ required: !!user.needsStudentOnboarding, profile: profile || {} });
};

export const completeStudentOnboarding = async (req: Request, res: Response) => {
  const id = (req.user as { id: string }).id;
  const user = await User.findById(id);
  if (!user || user.role !== "STUDENT" || !user.needsStudentOnboarding) {
    res.status(403).json({ message: "No student onboarding is pending" }); return;
  }
  const keys = ["dateOfBirth", "gender", "address", "city", "state", "country", "pincode"] as const;
  const details = Object.fromEntries(keys.map(k => [k, typeof req.body?.[k] === "string" ? req.body[k].trim() : ""]));
  const { currentPassword, newPassword } = req.body ?? {};
  if (keys.some(k => !details[k] || details[k].length > 300) || !/^\d{4}-\d{2}-\d{2}$/.test(details.dateOfBirth || "") ||
      typeof currentPassword !== "string" || typeof newPassword !== "string" ||
      Buffer.byteLength(newPassword) < 8 || Buffer.byteLength(newPassword) > 72 || currentPassword === newPassword) {
    res.status(400).json({ message: "Complete all fields and choose a different password of 8–72 bytes" }); return;
  }
  if (!await bcrypt.compare(currentPassword, user.password)) { res.status(400).json({ message: "Current password is incorrect" }); return; }
  await Profile.updateOne({ email: user.email }, { $set: details }, { upsert: true });
  user.password = await bcrypt.hash(newPassword, 12);
  user.needsStudentOnboarding = false;
  await user.save();
  res.json({ success: true });
};
