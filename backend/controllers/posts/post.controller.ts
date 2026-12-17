import { type Request, type Response } from "express";
import crypto from "crypto";
import path from "path";

import { uploadFileToS3 } from "../../service/s3Upload.js";
import Post from "../../models/post.js";
import PrePost from "../../models/prePost.js";
import { Types } from "mongoose";
import {
  extractOptionalUserId,
  buildUserRecommendationContext,
  scorePostForUser,
  applyAuthorDiversity,
} from "../../service/recommendation.service.js";
import { notifyUsersByRole } from "../../utils/createNotification.js";
import User from "../../models/User.js";

const JOB_FIELDS = [
  "company",
  "role",
  "eligibility",
  "location",
  "type",
  "freshers",
  "remote",
  "referralAvailable",
  "highVolumeReferrals",
  "directReferral",
  "package",
  "deadline",
  "ppo",
  "hiringLoop",
  "skills",
  "pledge",
  "tags",
  "applyLink",
  "applyLabel",
  "author",
] as const;

// =============================================
// CREATE POST
// =============================================

export const createPost = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    // -----------------------------------------
    // 1. User information
    // -----------------------------------------

    const { Userrole, email } = req.body;

    if (!Userrole || !email) {
      res.status(400).json({
        message: "User role and email are required",
      });
      return;
    }

    // -----------------------------------------
    // 2. Post data
    // -----------------------------------------

    const {
      title,
      content,
      link,
      startTime,
      endTime,
    } = req.body;

    if (!title || !content) {
      res.status(400).json({
        message: "Title and content are required",
      });
      return;
    }

    // -----------------------------------------
    // 3. Validate dates
    // -----------------------------------------

    if (startTime && endTime) {
      const start = new Date(startTime);
      const end = new Date(endTime);

      if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime())
      ) {
        res.status(400).json({
          message: "Invalid start or end time",
        });
        return;
      }

      if (end <= start) {
        res.status(400).json({
          message: "End time must be after start time",
        });
        return;
      }
    }

    // -----------------------------------------
    // 4. Find MongoDB user
    // -----------------------------------------

    const user = await User.findOne({
      role: Userrole,
      email: email,
    });

    if (!user) {
      res.status(404).json({
        message: "User not found in database",
      });
      return;
    }

    // -----------------------------------------
    // 5. Create deterministic username hash
    // -----------------------------------------

  

    const usernameHash = crypto
      .createHash("sha256")
      .update(email)
      .digest("hex")
      .slice(0, 10);

    // -----------------------------------------
    // 6. Upload files to S3
    // -----------------------------------------

    let fileUrls: string[] = [];

    const files = req.files as
      | Express.Multer.File[]
      | undefined;

    if (files && files.length > 0) {
      fileUrls = await Promise.all(
        files.map(async (file) => {
          // Generate random 5-character string
          const randomString = crypto
            .randomBytes(4)
            .toString("base64url")
            .slice(0, 5);

          // Get extension
          const extension = path.extname(
            file.originalname
          );

          // Final filename
          const fileName =
            `${usernameHash}_${randomString}${extension}`;

          // S3 path
          const s3Key =
            `posts/${usernameHash}/${fileName}`;

          // Upload to S3
          return uploadFileToS3(
            file.buffer,
            s3Key,
            file.mimetype
          );
        })
      );
    }

    // -----------------------------------------
    // 7. Job data
    // -----------------------------------------

    const jobData: Record<string, unknown> = {};

    for (const field of JOB_FIELDS) {
      const value = req.body[field];

      if (
        value !== undefined &&
        value !== ""
      ) {
        jobData[field] = value;
      }
    }

    // -----------------------------------------
    // 8. Parse skills
    // -----------------------------------------

    if (typeof jobData.skills === "string") {
      try {
        jobData.skills = JSON.parse(
          jobData.skills
        );
      } catch {
        jobData.skills = (
          jobData.skills as string
        )
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean);
      }
    }

    // -----------------------------------------
    // 9. Parse tags
    // -----------------------------------------

    if (typeof jobData.tags === "string") {
      try {
        jobData.tags = JSON.parse(
          jobData.tags
        );
      } catch {
        jobData.tags = (
          jobData.tags as string
        )
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean);
      }
    }

    // -----------------------------------------
    // 10. Create PrePost
    // -----------------------------------------

    const post = await PrePost.create({
      title,
      content,
      link,

      ...(startTime && {
        startTime,
      }),

      ...(endTime && {
        endTime,
      }),

      // MongoDB User _id
      author: user._id,

      // S3 file URLs
      fileUrls,

      // Job information
      ...jobData,

      // Waiting for HOD approval
      status: "PENDING",
    });

    await notifyUsersByRole("ADMIN", {
      senderId: user._id,
      category: "approvals",
      typeLabel: "Post Approval",
      description: "submitted a new post for approval.",
      preview: title,
      context: "Pending admin approval",
      targetUrl: "/post-approval",
      referenceId: post._id,
    });

    // -----------------------------------------
    // 11. Response
    // -----------------------------------------

    res.status(201).json({
      success: true,
      message:
        "Post submitted successfully and pending HOD approval",
      post,
    });

  } catch (error) {
    console.error(
      "Post creation error:",
      error
    );

    res.status(500).json({
      message:
        "Internal server error while creating post",
    });
  }
};

// =============================================
// GET POSTS
// =============================================

export const getPosts = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const mode = String(req.query.mode || "recommended");
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const userId = extractOptionalUserId(req.headers.authorization);
    const savedPostIds = new Set<string>();
    if (userId) {
      const me = await User.findById(userId).select("savedPosts").lean();
      for (const sid of me?.savedPosts || []) {
        savedPostIds.add(sid.toString());
      }
    }

    if (mode === "latest") {
      const [posts, total] = await Promise.all([
        Post.find()
          .populate("author", "name displayName email profilePic")
          .populate("comments.user", "name displayName username profilePic")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Post.countDocuments(),
      ]);

      const enriched = posts.map((post: any) => ({
        ...post,
        isLiked: Boolean(
          userId && post.likedBy?.some((id: any) => id.toString() === userId)
        ),
        isSaved: savedPostIds.has(post._id.toString()),
      }));

      res.status(200).json({
        success: true,
        mode,
        posts: enriched,
        page,
        limit,
        total,
        hasMore: skip + posts.length < total,
      });
      return;
    }

    const ctx = await buildUserRecommendationContext(userId);

    const candidates = await Post.find()
      .populate("author", "name displayName email profilePic")
      .populate("comments.user", "name displayName username profilePic")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const scored = candidates.map((post) => {
      const { score, reason } = scorePostForUser(post, ctx);
      return {
        ...post,
        isLiked: Boolean(
          userId && (post as any).likedBy?.some((id: any) => id.toString() === userId)
        ),
        isSaved: savedPostIds.has(post._id.toString()),
        _score: score,
        recommendationScore: score,
        recommendationReason: reason,
      };
    });

    const diversified = applyAuthorDiversity(scored);
    const total = diversified.length;
    const pagedPosts = diversified.slice(skip, skip + limit).map((p) => {
      const { _score, _diversifiedScore, viewedBy, ...clean } = p as any;
      return clean;
    });

    res.status(200).json({
      success: true,
      mode: "recommended",
      posts: pagedPosts,
      page,
      limit,
      total,
      hasMore: skip + pagedPosts.length < total,
    });
  } catch (error) {
    console.error("Fetch posts error:", error);

    res.status(500).json({
      message: "Internal server error while fetching posts",
    });
  }
};

export const recordPostView = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const postId = String(req.params.postId || req.body?.postId || "");
    if (!Types.ObjectId.isValid(postId)) {
      res.status(400).json({ success: false, message: "Valid postId is required" });
      return;
    }

    const userId = extractOptionalUserId(req.headers.authorization);
    const update: Record<string, unknown> = { $inc: { views: 1 } };
    if (userId) {
      update.$addToSet = { viewedBy: new Types.ObjectId(userId) };
    }

    const updated = await Post.findByIdAndUpdate(postId, update, {
      new: true,
    }).select("views");

    if (!updated) {
      res.status(404).json({ success: false, message: "Post not found" });
      return;
    }

    res.status(200).json({
      success: true,
      postId,
      views: updated.views,
    });
  } catch (error) {
    console.error("recordPostView error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};