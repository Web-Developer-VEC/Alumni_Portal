import jwt from "jsonwebtoken";
import { getJwtSecret } from "../config/env.js";
import { Types } from "mongoose";
import User, { type IUser } from "../models/User.js";
import alumniprofile from "../models/alumniprofile.js";
import Post from "../models/post.js";
import Conversation from "../models/Conversation.js";

export interface UserRecommendationContext {
  userId?: string | undefined;
  role?: IUser["role"] | undefined;
  email?: string | undefined;
  department: string;
  programme: string;
  batch: string;
  city: string;
  workLocation: string;
  industry: string;
  company: string;
  interestTokens: Set<string>;
  preferredCompanies: Set<string>;
  connectedUserIds: Set<string>;
}

const normalize = (val: unknown): string =>
  typeof val === "string" ? val.trim().toLowerCase() : "";

// Lightweight per-user impression cache (15-min TTL) so alumni & event recommendations rotate fresh items
const IMPRESSION_TTL_MS = 15 * 60 * 1000;
const recentImpressions = new Map<string, Map<string, number>>();

export const wasRecentlyShown = (
  scope: "alumni" | "event",
  userId: string | undefined,
  itemId: string
): boolean => {
  if (!userId || !itemId) return false;
  const bucket = recentImpressions.get(`${scope}:${userId}`);
  if (!bucket) return false;
  const ts = bucket.get(itemId);
  if (!ts) return false;
  if (Date.now() - ts > IMPRESSION_TTL_MS) {
    bucket.delete(itemId);
    return false;
  }
  return true;
};

export const recordRecentImpressions = (
  scope: "alumni" | "event",
  userId: string | undefined,
  itemIds: string[]
): void => {
  if (!userId || itemIds.length === 0) return;
  const key = `${scope}:${userId}`;
  if (!recentImpressions.has(key)) {
    if (recentImpressions.size > 500) {
      const oldestKey = recentImpressions.keys().next().value;
      if (oldestKey) recentImpressions.delete(oldestKey);
    }
    recentImpressions.set(key, new Map());
  }
  const bucket = recentImpressions.get(key)!;
  const now = Date.now();
  for (const id of itemIds) {
    if (id) bucket.set(id, now);
  }
  // Keep at most 120 tracked IDs per user/scope
  if (bucket.size > 120) {
    for (const [k, t] of bucket) {
      if (now - t > IMPRESSION_TTL_MS || bucket.size > 120) {
        bucket.delete(k);
      }
    }
  }
};

const extractBatchEndYear = (batch?: string): number | null => {
  if (!batch) return null;
  const years = batch.match(/\d{4}/g);
  if (!years || years.length === 0) return null;
  const lastYear = years[years.length - 1];
  return lastYear ? parseInt(lastYear, 10) : null;
};

export const extractOptionalUserId = (authHeader?: string): string | undefined => {
  if (!authHeader?.startsWith("Bearer ")) return undefined;
  const token = authHeader.split(" ")[1];
  if (!token) return undefined;
  try {
    const decoded = jwt.verify(
      token,
      getJwtSecret()
    ) as { id?: string };
    return decoded?.id && Types.ObjectId.isValid(decoded.id)
      ? decoded.id
      : undefined;
  } catch {
    return undefined;
  }
};

export const buildUserRecommendationContext = async (
  userId?: string
): Promise<UserRecommendationContext> => {
  const empty: UserRecommendationContext = {
    department: "",
    programme: "",
    batch: "",
    city: "",
    workLocation: "",
    industry: "",
    company: "",
    interestTokens: new Set(),
    preferredCompanies: new Set(),
    connectedUserIds: new Set(),
  };

  if (!userId || !Types.ObjectId.isValid(userId)) return empty;

  const user = await User.findById(userId)
    .select("role email savedPosts")
    .lean<{ role: IUser["role"]; email?: string; savedPosts?: Types.ObjectId[] }>();
  if (!user) return empty;

  const userObjId = new Types.ObjectId(userId);
  const emailNorm = normalize(user.email);
  const savedIds = Array.isArray(user.savedPosts) ? user.savedPosts : [];

  const [profile, interactedPosts, savedPostsDocs, conversations] = await Promise.all([
    emailNorm
      ? alumniprofile
          .findOne({ email: { $in: [user.email, emailNorm].filter((e): e is string => Boolean(e)) } })
          .select("department programme batch city workLocation industry company skills")
          .lean<{
            department?: string;
            programme?: string;
            batch?: string;
            city?: string;
            workLocation?: string;
            industry?: string;
            company?: string;
            skills?: string[];
          }>()
      : null,
    Post.find({
      $or: [
        { likedBy: userObjId },
        { sharedBy: userObjId },
        { "comments.user": userObjId },
      ],
    })
      .select("skills tags company")
      .limit(50)
      .lean(),
    savedIds.length > 0
      ? Post.find({ _id: { $in: savedIds } })
          .select("skills tags company")
          .limit(30)
          .lean()
      : Promise.resolve([]),
    Conversation.find({ participants: userObjId })
      .select("participants")
      .lean(),
  ]);

  const interestTokens = new Set<string>();
  const preferredCompanies = new Set<string>();
  // Seed with user's own profile skills
  for (const s of profile?.skills || []) {
    const n = normalize(s);
    if (n) interestTokens.add(n);
  }
  for (const p of [...interactedPosts, ...savedPostsDocs]) {
    for (const s of p.skills || []) {
      const n = normalize(s);
      if (n) interestTokens.add(n);
    }
    for (const t of p.tags || []) {
      const n = normalize(t);
      if (n) interestTokens.add(n);
    }
    const comp = normalize(p.company);
    if (comp) preferredCompanies.add(comp);
  }

  const connectedUserIds = new Set<string>();
  for (const c of conversations) {
    for (const pid of c.participants || []) {
      const idStr = pid.toString();
      if (idStr !== userId) connectedUserIds.add(idStr);
    }
  }

  return {
    userId,
    role: user.role,
    email: user.email,
    department: normalize(profile?.department),
    programme: normalize(profile?.programme),
    batch: normalize(profile?.batch),
    city: normalize(profile?.city),
    workLocation: normalize(profile?.workLocation),
    industry: normalize(profile?.industry),
    company: normalize(profile?.company),
    interestTokens,
    preferredCompanies,
    connectedUserIds,
  };
};

export const scorePostForUser = (
  post: any,
  ctx: UserRecommendationContext
): { score: number; reason: string } => {
  let score = 0;
  let topReason = "";
  let topSignal = 0;

  const setReason = (weight: number, label: string) => {
    if (weight > topSignal) {
      topSignal = weight;
      topReason = label;
    }
  };

  // 0. Official Admin Announcements stay visible near the top while recent
  const isAnnouncement =
    String(post.author?.role || "").toUpperCase() === "ADMIN" ||
    String(post.type || "").toLowerCase().includes("announcement") ||
    (Array.isArray(post.skills) &&
      post.skills.some((s: any) => /official announcement/i.test(String(s))));
  if (isAnnouncement) {
    const ageDays = post.createdAt
      ? (Date.now() - new Date(post.createdAt).getTime()) / (1000 * 60 * 60 * 24)
      : 30;
    const boost = ageDays <= 3 ? 45 : ageDays <= 14 ? 30 : 12;
    score += boost;
    setReason(boost, "Official Announcement");
  }

  // 1. Profile Match (0 - 40)
  const hay = [
    post.title,
    post.content,
    post.eligibility,
    ...(post.skills || []),
    ...(post.tags || []),
  ]
    .map(normalize)
    .join(" ");

  if (ctx.department && hay.includes(ctx.department)) {
    score += 15;
    setReason(15, `Matches ${post.eligibility ? "eligibility" : "your department"}`);
  }
  if (ctx.programme && hay.includes(ctx.programme)) {
    score += 6;
  }
  const myEndYear = extractBatchEndYear(ctx.batch);
  if (myEndYear && hay.includes(String(myEndYear))) {
    score += 8;
    setReason(8, `Fits Batch ${myEndYear}`);
  }

  const postLoc = normalize(post.location);
  if (post.remote) {
    score += 5;
  } else if (
    postLoc &&
    ((ctx.city && postLoc.includes(ctx.city)) ||
      (ctx.workLocation && postLoc.includes(ctx.workLocation)))
  ) {
    score += 8;
    setReason(8, `Near ${post.location}`);
  }

  if (ctx.role === "STUDENT") {
    if (post.freshers) {
      score += 8;
      setReason(8, "Freshers Friendly");
    }
    if (post.type === "Internship") {
      score += 6;
      setReason(6, "Internship Opportunity");
    }
    if (post.referralAvailable) {
      score += 6;
      setReason(6, "Referral Available");
    }
  } else if (ctx.role === "ALUMNI") {
    if (post.type === "Full-time") score += 6;
    if (ctx.industry && hay.includes(ctx.industry)) {
      score += 8;
      setReason(8, "Matches your industry");
    }
  }

  const authorId =
    typeof post.author === "object" && post.author !== null
      ? post.author._id?.toString()
      : post.author?.toString();
  if (authorId && ctx.connectedUserIds.has(authorId)) {
    score += 10;
    setReason(10, "From your network");
  }

  // 2. Behavioral Interest Match (0 - 25)
  const postTokens = [...(post.skills || []), ...(post.tags || [])].map(normalize);
  const overlapCount = postTokens.filter((t) => ctx.interestTokens.has(t)).length;
  if (overlapCount > 0) {
    const behaviorPts = Math.min(18, overlapCount * 6);
    score += behaviorPts;
    setReason(behaviorPts, "Based on your interests");
  }
  const postCompany = normalize(post.company);
  if (postCompany && ctx.preferredCompanies.has(postCompany)) {
    score += 7;
    setReason(7, `Similar to ${post.company}`);
  }

  // 3. Community Engagement + Gravity Time-Decay (0 - 25)
  const likes = Number(post.likes || 0);
  const commentsCount = Array.isArray(post.comments) ? post.comments.length : 0;
  const shares = Number(post.shares || 0);
  const views = Number(post.views || 0);
  const engagement = Math.log1p(likes * 2 + commentsCount * 3 + shares * 4 + views * 0.2) * 3.5;
  score += Math.min(12, engagement);

  const ageHours = post.createdAt
    ? Math.max(0, (Date.now() - new Date(post.createdAt).getTime()) / 3600000)
    : 720;
  const recency = 15 / Math.pow(ageHours / 24 + 1, 0.8);
  score += recency;

  if (!topReason) {
    topReason =
      engagement >= 7
        ? "Trending in community"
        : ageHours <= 48
          ? "Recently posted"
          : "Recommended for you";
  }

  // 4. Deadline Urgency & Expired Penalty
  if (post.deadline) {
    const deadlineMs = new Date(post.deadline).getTime();
    if (Number.isFinite(deadlineMs)) {
      const daysLeft = (deadlineMs - Date.now()) / (1000 * 60 * 60 * 24);
      if (daysLeft < 0) {
        score -= 25;
      } else if (daysLeft <= 7) {
        score += 12;
        setReason(12, "Closing soon");
      }
    }
  }

  // 5. Seen-Item Down-Ranking (-45) + Fresh Exploration Jitter (+0..8)
  const alreadyViewed =
    Boolean(ctx.userId) &&
    Array.isArray(post.viewedBy) &&
    post.viewedBy.some((id: Types.ObjectId) => id.toString() === ctx.userId);
  if (alreadyViewed) {
    score -= 45;
  } else {
    score += Math.random() * 8;
  }

  return { score: Number(score.toFixed(2)), reason: topReason };
};

export const applyAuthorDiversity = <
  T extends { author?: any; company?: string; _score: number }
>(
  items: T[]
): T[] => {
  const sorted = [...items].sort((a, b) => b._score - a._score);
  const authorCounts = new Map<string, number>();
  const companyCounts = new Map<string, number>();

  return sorted
    .map((item) => {
      const aid =
        typeof item.author === "object" && item.author !== null
          ? item.author._id?.toString()
          : item.author?.toString() || "unknown";
      const seenCount = authorCounts.get(aid) || 0;
      authorCounts.set(aid, seenCount + 1);

      const compKey = normalize(item.company);
      const compCount = compKey ? companyCounts.get(compKey) || 0 : 0;
      if (compKey) companyCounts.set(compKey, compCount + 1);

      // Dampen repeated posts from the same author or company so top feed stays varied
      return {
        ...item,
        _diversifiedScore: item._score - seenCount * 8 - compCount * 4,
      };
    })
    .sort((a, b) => b._diversifiedScore - a._diversifiedScore);
};

export const scoreAlumniForUser = (
  alumni: any,
  ctx: UserRecommendationContext,
  activePosterEmails: Set<string>
): { score: number; reason: string } => {
  let score = 0;
  let topReason = "";
  let topSignal = 0;

  const setReason = (weight: number, label: string) => {
    if (weight > topSignal) {
      topSignal = weight;
      topReason = label;
    }
  };

  const alDept = normalize(alumni.department);
  const alProg = normalize(alumni.programme);
  const alLoc = normalize(alumni.workLocation || alumni.city || alumni.state);
  const alIndustry = normalize(alumni.industry);
  const alEmail = normalize(alumni.email);
  const alCompany = normalize(alumni.company);

  if (ctx.department && alDept && alDept === ctx.department) {
    score += 22;
    setReason(22, "Same Department");
  }
  if (ctx.programme && alProg && alProg === ctx.programme) {
    score += 5;
  }

  if (ctx.city && alLoc && alLoc.includes(ctx.city)) {
    score += 8;
    setReason(8, alumni.city || "Same City");
  } else if (ctx.workLocation && alLoc && alLoc.includes(ctx.workLocation)) {
    score += 8;
    setReason(8, alumni.workLocation || "Same Location");
  }

  const alPassout = extractBatchEndYear(alumni.batch);
  const myPassout = extractBatchEndYear(ctx.batch);
  if (ctx.role === "STUDENT") {
    if (alPassout) {
      const yearsOut = new Date().getFullYear() - alPassout;
      if (yearsOut >= 1 && yearsOut <= 8) {
        score += 10;
      }
    }
    if (alumni.company && alumni.designation) {
      score += 12;
      setReason(12, `${alumni.designation} at ${alumni.company}`);
    }
  } else {
    if (alPassout && myPassout && Math.abs(alPassout - myPassout) <= 2) {
      score += 10;
      setReason(10, `Batch ${alumni.batch}`);
    }
    if (ctx.industry && alIndustry && alIndustry === ctx.industry) {
      score += 10;
      setReason(10, alumni.industry);
    }
  }

  const alSkills = Array.isArray(alumni.skills) ? alumni.skills.map(normalize) : [];
  const skillMatches = alSkills.filter((s: string) => ctx.interestTokens.has(s)).length;
  if (skillMatches > 0) {
    const pts = Math.min(14, skillMatches * 5);
    score += pts;
    setReason(pts, "Matches your skills");
  }

  if (alCompany && ctx.preferredCompanies.has(alCompany)) {
    score += 8;
    setReason(8, `Works at ${alumni.company}`);
  }

  if (alEmail && activePosterEmails.has(alEmail)) {
    score += 6;
    setReason(6, "Active Contributor");
  }

  if (alumni.linkedInUrl && alumni.company) {
    score += 4;
  }

  // Demote recently shown alumni for this user + add exploration jitter so recommendations rotate
  const alumId = String(alumni.id || alumni._id || "");
  if (alumId && wasRecentlyShown("alumni", ctx.userId, alumId)) {
    score -= 30;
  } else {
    score += Math.random() * 10;
  }

  if (!topReason) {
    topReason = alumni.company
      ? `${alumni.designation ? `${alumni.designation} • ` : ""}${alumni.company}`
      : alumni.department || "Alumni Network";
  }

  return { score: Number(score.toFixed(2)), reason: topReason };
};
