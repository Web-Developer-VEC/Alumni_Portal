import type { Request, Response } from "express";
import mongoose from "mongoose";
import PrePost from "../../models/prePost.js";

export const editPendingPost = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) { res.status(400).json({ message: "Invalid post" }); return; }
  const patch: Record<string, string> = {};
  for (const key of ["title", "content", "role", "company", "location", "eligibility", "package", "applyLink"] as const) {
    const value = req.body?.[key];
    if (value === undefined) continue;
    if (typeof value !== "string" || value.length > (key === "content" ? 20000 : 2000) ||
        (["title", "content"].includes(key) && !value.trim()) ||
        (key === "applyLink" && value && !/^https?:\/\//i.test(value))) {
      res.status(400).json({ message: `Invalid ${key}` }); return;
    }
    patch[key] = value.trim();
  }
  const post = await PrePost.findOneAndUpdate({ _id: id, status: "PENDING" }, { $set: patch }, { returnDocument: "after" });
  if (!post) { res.status(404).json({ message: "Pending post not found" }); return; }
  res.json({ post });
};
