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
import AlumniProfile from "../../models/alumniprofile.js";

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

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function parsePackageLpa(pkg: unknown): number | null {
  if (!pkg) return null;
  const s = String(pkg).toLowerCase().replace(/,/g, "");
  if (/month|\/\s*mo\b|\bpm\b|p\.m|stipend|week|hour|\bday\b/i.test(s)) return null;
  const matches = s.match(/\d+(\.\d+)?/g);
  if (!matches) return null;
  const nums = matches.map(Number).filter((n) => !Number.isNaN(n));
  if (!nums.length) return null;
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  if (/lpa|lakh|lac/.test(s)) return avg;
  if (avg >= 1000) return avg / 100000;
  return avg;
}

function getCompTier(post: any): string | null {
  const pkg = String(post?.package || "");
  if (
    post?.type === "Internship" ||
    /month|\/\s*mo\b|\bpm\b|p\.m|stipend|week|hour|\bday\b/i.test(pkg)
  ) {
    return "Stipend / Internship";
  }
  const val = parsePackageLpa(pkg);
  if (val == null) return null;
  if (val < 10) return "6 – 10 LPA (Standard Tier)";
  if (val < 15) return "10 – 15 LPA (Dream Tier)";
  return "15+ LPA (Super Dream)";
}

function buildPostFilterQuery(query: Request["query"]): Record<string, unknown> {
  const andConditions: Record<string, unknown>[] = [];

  const search = String(query.search || "").trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    andConditions.push({
      $or: [
        { title: rx },
        { content: rx },
        { role: rx },
        { company: rx },
        { location: rx },
        { eligibility: rx },
        { skills: rx },
        { tags: rx },
      ],
    });
  }

  if (query.referralOnly === "true") {
    andConditions.push({
      $or: [
        { referralAvailable: true },
        { highVolumeReferrals: true },
        { directReferral: { $exists: true, $nin: [null, ""] } },
        { pledge: { $exists: true, $nin: [null, ""] } },
      ],
    });
  }

  if (query.freshersOnly === "true") {
    andConditions.push({ freshers: true });
  }

  if (query.remoteOnly === "true") {
    andConditions.push({
      $or: [{ remote: true }, { location: /remote/i }],
    });
  }

  const domainsRaw = String(query.domains || "").trim();
  if (domainsRaw) {
    const domainList = domainsRaw
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);
    if (domainList.length > 0) {
      andConditions.push({
        $or: domainList.flatMap((d) => {
          const rx = new RegExp(escapeRegex(d), "i");
          return [
            { domain: rx },
            { role: rx },
            { title: rx },
            { content: rx },
            { skills: rx },
            { tags: rx },
          ];
        }),
      });
    }
  }

  const batch = String(query.batch || "").trim();
  if (batch) {
    const rx = new RegExp(escapeRegex(batch), "i");
    andConditions.push({
      $or: [{ batch: rx }, { eligibility: rx }],
    });
  }

  const location = String(query.location || "").trim();
  if (location) {
    andConditions.push({ location: new RegExp(escapeRegex(location), "i") });
  }

  const engagement = String(query.engagement || "").trim();
  if (engagement) {
    if (/ppo/i.test(engagement)) {
      andConditions.push({ type: /internship/i, ppo: true });
    } else {
      andConditions.push({ type: new RegExp(`^${escapeRegex(engagement)}$`, "i") });
    }
  }

  const experience = String(query.experience || "").trim();
  if (experience) {
    if (experience.startsWith("Fresher")) {
      andConditions.push({
        $or: [
          { freshers: true },
          { experience: /0\s*-\s*1|fresher|entry/i },
          { eligibility: /0\s*-\s*1|fresher|entry/i },
          { content: /0\s*-\s*1|fresher|entry/i },
        ],
      });
    } else if (experience.startsWith("Junior")) {
      andConditions.push({
        $or: [
          { experience: /1\s*-\s*3|2\+|junior/i },
          { eligibility: /1\s*-\s*3|2\+|junior/i },
          { content: /1\s*-\s*3|2\+|junior/i },
        ],
      });
    } else if (experience.startsWith("Mid")) {
      andConditions.push({
        $or: [
          { experience: /3\s*-\s*5|mid/i },
          { eligibility: /3\s*-\s*5|mid/i },
          { content: /3\s*-\s*5|mid/i },
        ],
      });
    } else if (experience.startsWith("Senior")) {
      andConditions.push({
        $or: [
          { experience: /5\+|senior|lead|staff/i },
          { eligibility: /5\+|senior|lead|staff/i },
          { content: /5\+|senior|lead|staff/i },
        ],
      });
    }
  }

  return andConditions.length > 0 ? { $and: andConditions } : {};
}

async function attachAuthorWork<T extends { author?: any }>(posts: T[]): Promise<T[]> {
  const emails = posts.map(p => p.author?.email).filter(Boolean);
  const profiles = await AlumniProfile.find({ email: { $in: emails } }).select("email company designation").lean();
  const byEmail = new Map(profiles.map(p => [p.email?.toLowerCase(), p]));
  return posts.map(p => {
    const profile = byEmail.get(p.author?.email?.toLowerCase());
    return { ...p, author: p.author ? { ...p.author, company: profile?.company || "", designation: profile?.designation || "" } : p.author };
  });
}

export const getPosts = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const mode = String(req.query.mode || "recommended");
    const sortParam = String(req.query.sort || "relevant");
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const mongoFilter = buildPostFilterQuery(req.query);
    const compsRaw = String(req.query.comps || "").trim();
    const compsSet = new Set(
      compsRaw
        ? compsRaw
            .split(",")
            .map((c) => c.trim())
            .filter(Boolean)
        : []
    );

    const userId = extractOptionalUserId(req.headers.authorization);
    const savedPostIds = new Set<string>();
    if (userId) {
      const me = await User.findById(userId).select("savedPosts").lean();
      for (const sid of me?.savedPosts || []) {
        savedPostIds.add(sid.toString());
      }
    }

    if (mode === "latest" || sortParam === "recent" || sortParam === "likes" || sortParam === "deadline") {
      const sortObj: Record<string, 1 | -1> =
        sortParam === "likes"
          ? { likes: -1, createdAt: -1 }
          : sortParam === "deadline"
            ? { deadline: 1, createdAt: -1 }
            : { createdAt: -1 };

      let posts = await Post.find(mongoFilter)
        .select("-reports")
        .populate("author", "name displayName email role profilePic")
        .populate("comments.user", "name displayName username profilePic")
        .sort(sortObj)
        .lean();

      if (compsSet.size > 0) {
        posts = posts.filter((p) => {
          const tier = getCompTier(p);
          return tier ? compsSet.has(tier) : false;
        });
      }

      const total = posts.length;
      const paged = posts.slice(skip, skip + limit);

      const enriched = paged.map((post: any) => ({
        ...post,
        isLiked: Boolean(
          userId && post.likedBy?.some((id: any) => id.toString() === userId)
        ),
        isSaved: savedPostIds.has(post._id.toString()),
      }));

      res.status(200).json({
        success: true,
        mode: sortParam === "recent" ? "latest" : mode,
        posts: await attachAuthorWork(enriched),
        page,
        limit,
        total,
        hasMore: skip + enriched.length < total,
      });
      return;
    }

    const ctx = await buildUserRecommendationContext(userId);

    let candidates = await Post.find(mongoFilter)
      .select("-reports")
      .populate("author", "name displayName email role profilePic")
      .populate("comments.user", "name displayName username profilePic")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    if (compsSet.size > 0) {
      candidates = candidates.filter((p) => {
        const tier = getCompTier(p);
        return tier ? compsSet.has(tier) : false;
      });
    }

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
      posts: await attachAuthorWork(pagedPosts),
      page,
      limit,
      total,
      hasMore: skip + pagedPosts.length < total,
    });

    // Mark shown recommended posts as seen for this user so next visit surfaces fresh items
    if (userId && !req.query.search && pagedPosts.length > 0) {
      const shownIds = pagedPosts.map((p: any) => p._id).filter(Boolean);
      if (shownIds.length > 0) {
        void Post.updateMany(
          { _id: { $in: shownIds } },
          { $addToSet: { viewedBy: new Types.ObjectId(userId) } }
        ).catch(() => {});
      }
    }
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
export const getPostById = async (req: Request, res: Response): Promise<void> => {
  if (!/^[a-f\d]{24}$/i.test(String(req.params.id))) { res.status(400).json({ message: "Invalid post ID" }); return; }
  const post = await Post.findById(req.params.id)
    .select("-reports")
    .populate("author", "name displayName email role profilePic")
    .populate("comments.user", "name displayName username profilePic").lean();
  if (!post) { res.status(404).json({ message: "Post not found" }); return; }
  const [enriched] = await attachAuthorWork([post]);
  const viewer = extractOptionalUserId(req.headers.authorization);
  res.json({ post: { ...enriched, isLiked: !!viewer && post.likedBy?.some(id => id.toString() === viewer),
    isSaved: !!viewer && !!(await User.exists({ _id: viewer, savedPosts: post._id })) } });
};
