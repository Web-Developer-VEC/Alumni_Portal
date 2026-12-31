import type { Request, Response } from "express";
import Post from "../../models/post.js";
import User from "../../models/User.js";
import { publishNotification } from "../../utils/publishNotification.js";
import { extractOptionalUserId } from "../../service/recommendation.service.js";
import { notifyAdminReport } from "../../utils/notifyAdminReport.js";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * GET /api/hod/content/posts
 * Lists published posts for admin moderation (supports search & reportedOnly filter).
 */
export const getAdminContentPosts = async (req: Request, res: Response): Promise<void> => {
  try {
    const search = String(req.query.search || "").trim();
    const reportedOnly = req.query.reportedOnly === "true";
    const announcementsOnly = req.query.announcementsOnly === "true";
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    const filter: Record<string, unknown> = {};
    if (reportedOnly) filter.reportCount = { $gt: 0 };
    if (announcementsOnly) filter.isAnnouncement = true;
    if (req.query.postsOnly === "true") filter.isAnnouncement = { $ne: true };
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ title: rx }, { content: rx }, { company: rx }, { role: rx }];
    }

    const [posts, total] = await Promise.all([
      Post.find(filter)
        .populate("author", "name displayName email role profilePic")
        .populate("comments.user", "name displayName email profilePic")
        .populate("reports.user", "name displayName")
        .sort({ reportCount: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Post.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      posts,
      total,
      page,
      limit,
    });
  } catch (error) {
    console.error("getAdminContentPosts error:", error);
    res.status(500).json({ success: false, message: "Failed to load posts" });
  }
};

/**
 * DELETE /api/hod/content/posts/:id
 * Removes an inappropriate post from the feed.
 */
export const deleteAdminPost = async (req: Request, res: Response): Promise<void> => {
  try {
    const deleted = await Post.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Post not found" });
      return;
    }
    res.status(200).json({ success: true, message: "Post removed" });
  } catch (error) {
    console.error("deleteAdminPost error:", error);
    res.status(500).json({ success: false, message: "Failed to remove post" });
  }
};

/**
 * DELETE /api/hod/content/posts/:postId/comments/:commentId
 * Removes an inappropriate comment from a post.
 */
export const deleteAdminComment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { postId, commentId } = req.params;
    const post = await Post.findByIdAndUpdate(
      postId,
      { $pull: { comments: { _id: commentId } } },
      { new: true }
    );
    if (!post) {
      res.status(404).json({ success: false, message: "Post not found" });
      return;
    }
    res.status(200).json({ success: true, message: "Comment removed" });
  } catch (error) {
    console.error("deleteAdminComment error:", error);
    res.status(500).json({ success: false, message: "Failed to remove comment" });
  }
};

/**
 * PATCH /api/hod/content/posts/:id/dismiss-reports
 * Clears report flags on a post after admin review.
 */
export const dismissPostReports = async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await Post.findByIdAndUpdate(
      req.params.id,
      { $set: { reports: [], reportCount: 0 } },
      { new: true }
    );
    if (!updated) {
      res.status(404).json({ success: false, message: "Post not found" });
      return;
    }
    res.status(200).json({ success: true, message: "Reports dismissed" });
  } catch (error) {
    console.error("dismissPostReports error:", error);
    res.status(500).json({ success: false, message: "Failed to dismiss reports" });
  }
};

/**
 * POST /api/hod/content/announcements
 * Publishes an official announcement directly to the community feed and notifies users.
 */
export const publishAnnouncement = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, content, link } = req.body;
    if (!title || !content) {
      res.status(400).json({
        success: false,
        message: "Announcement title and content are required",
      });
      return;
    }

    const actorId =
      (req as any).user?.id ||
      (req as any).user?._id ||
      extractOptionalUserId(req.headers.authorization);

    let authorId = actorId;
    if (!authorId) {
      const adminUser = await User.findOne({ role: "ADMIN" }).select("_id").lean();
      authorId = adminUser?._id?.toString() || null;
    }

    if (!authorId) {
      res.status(400).json({ success: false, message: "Admin author not found" });
      return;
    }

    const post = await Post.create({
      title: String(title).trim(),
      content: String(content).trim(),
      link: link ? String(link).trim() : "",
      author: authorId,
      isAnnouncement: true,
      tags: ["Official Announcement"],
    });

    await publishNotification({
      senderId: authorId, category: "posts", typeLabel: "Announcement",
      description: String(content).trim().slice(0, 140), preview: String(title).trim(),
      targetUrl: `/#job-${post._id}`, referenceId: post._id,
    }, `VEC Connect announcement: ${String(title).trim()}`);

    res.status(201).json({
      success: true,
      message: "Official announcement published",
      post,
    });
  } catch (error) {
    console.error("publishAnnouncement error:", error);
    res.status(500).json({ success: false, message: "Failed to publish announcement" });
  }
};

/**
 * POST /api/posts/:postId/report
 * Persists a user report on a post so admins can review it in Content Management.
 */
export const reportPost = async (req: Request, res: Response): Promise<void> => {
  try {
    const postId = String(req.params.postId || "");
    const reason = String(req.body?.reason || "Inappropriate content").trim();
    const note = String(req.body?.note || "").trim();
    const userId = extractOptionalUserId(req.headers.authorization);

    const post = await Post.findById(postId);
    if (!post) {
      res.status(404).json({ success: false, message: "Post not found" });
      return;
    }

    post.reports = post.reports || [];
    post.reports.push({
      user: userId ? (userId as any) : undefined,
      reason,
      note,
      createdAt: new Date(),
    });
    post.reportCount = post.reports.length;
    await post.save();
    await notifyAdminReport("post");

    res.status(200).json({
      success: true,
      message: "Report submitted for admin review",
      reportCount: post.reportCount,
    });
  } catch (error) {
    console.error("reportPost error:", error);
    res.status(500).json({ success: false, message: "Failed to submit report" });
  }
};

export const updateAnnouncement = async (req: Request, res: Response): Promise<void> => {
  const { title, content, link = "" } = req.body ?? {};
  if (typeof title !== "string" || !title.trim() || typeof content !== "string" || !content.trim() || typeof link !== "string") {
    res.status(400).json({ message: "Title and content are required" }); return;
  }
  const post = await Post.findOneAndUpdate({ _id: String(req.params.id), isAnnouncement: true },
    { $set: { title: title.trim(), content: content.trim(), link: link.trim() } }, { returnDocument: "after" });
  if (!post) { res.status(404).json({ message: "Announcement not found" }); return; }
  res.json({ post });
};
