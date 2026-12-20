import type { Request, Response } from "express";
import mongoose from "mongoose";
import Post from "../../models/post.js";

export const editPost = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) { res.status(400).json({ message: "Invalid post" }); return; }
  const user = req.user as { id: string; role: string };
  const post = await Post.findById(id);
  if (!post) { res.status(404).json({ message: "Post not found" }); return; }
  if (user.role !== "ADMIN" && post.author.toString() !== user.id) {
    res.status(403).json({ message: "Only the author or an admin can edit this post" }); return;
  }
  const fields = ["title", "content", "role", "company", "location", "eligibility", "package", "applyLink"] as const;
  for (const key of fields) {
    if (req.body?.[key] !== undefined) {
      const value = req.body[key];
      if (typeof value !== "string" || value.length > (key === "content" ? 20000 : 2000) ||
          (["title", "content"].includes(key) && !value.trim()) ||
          (key === "applyLink" && value && !/^https?:\/\//i.test(value))) {
        res.status(400).json({ message: `Invalid ${key}` }); return;
      }
      post[key] = value.trim();
    }
  }
  await post.save();
  res.json({ post });
};
