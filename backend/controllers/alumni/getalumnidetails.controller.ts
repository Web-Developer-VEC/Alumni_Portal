import type { Request, Response } from "express";
import mongoose from "mongoose";
import alumniprofile from "../../models/alumniprofile.js";
import User from "../../models/User.js";
import Post from "../../models/post.js";
import {
  extractOptionalUserId,
  buildUserRecommendationContext,
  scoreAlumniForUser,
  recordRecentImpressions,
} from "../../service/recommendation.service.js";

/**
 * Controller to fetch all alumni records from the database with optional filtering
 */
export const getAllAlumniDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      search,
      department,
      batch,
      company,
      location,
      role,
    } = req.query as Record<string, string | undefined>;

    const filterQuery: Record<string, any> = {};

    if (department && department !== "All") {
      filterQuery.department = { $regex: new RegExp(`^${department.trim()}$`, "i") };
    }

    if (batch && batch !== "All") {
      filterQuery.batch = { $regex: new RegExp(batch.trim(), "i") };
    }

    if (company && company !== "All") {
      filterQuery.company = { $regex: new RegExp(`^${company.trim()}$`, "i") };
    }

    if (location && location !== "All") {
      filterQuery.$or = [
        { workLocation: { $regex: new RegExp(location.trim(), "i") } },
        { city: { $regex: new RegExp(location.trim(), "i") } },
        { state: { $regex: new RegExp(location.trim(), "i") } },
      ];
    }

    if (role && role !== "All") {
      filterQuery.designation = { $regex: new RegExp(role.trim(), "i") };
    }

    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      filterQuery.$or = [
        { fullName: searchRegex },
        { email: searchRegex },
        { registerNumber: searchRegex },
        { company: searchRegex },
        { designation: searchRegex },
        { department: searchRegex },
      ];
    }

    // Fetch only ALUMNI users from User collection so ADMIN/STUDENT profiles are excluded
    const users = await User.find({
      role: "ALUMNI",
      status: "APPROVED",
      isActive: { $ne: false },
    })
      .select("email status profilePic")
      .lean();
    const userMap = new Map(
      users.map((u) => [u.email ? u.email.toLowerCase().trim() : "", u])
    );

    const alumniList = (
      await alumniprofile.find(filterQuery).sort({ createdAt: -1 }).lean()
    ).filter((al: any) => {
      const emailKey = (al.email || "").toLowerCase().trim();
      return emailKey && userMap.has(emailKey);
    });

    const enrichedAlumni = alumniList.map((al: any) => {
      const emailKey = (al.email || "").toLowerCase().trim();
      const matchedUser = userMap.get(emailKey);
      const isApproved = matchedUser ? matchedUser.status === "APPROVED" : true;
      const userPic = matchedUser?.profilePic;

      // Calculate approximate experience from graduation year
      let workExperience = "1-3 Years";
      if (al.batch) {
        const years = al.batch.match(/\d{4}/g);
        if (years && years.length > 0) {
          const passout = parseInt(years[years.length - 1], 10);
          const currentYear = new Date().getFullYear();
          const diff = currentYear - passout;
          if (diff <= 1) workExperience = "0-1 Years";
          else if (diff <= 3) workExperience = "1-3 Years";
          else if (diff <= 5) workExperience = "3-5 Years";
          else if (diff <= 10) workExperience = "5-10 Years";
          else workExperience = "10+ Years";
        }
      }

      // Default skills based on department if not populated
      const defaultSkills: Record<string, string[]> = {
        "Computer Science and Engineering": ["Full Stack", "Data Structures", "Cloud Architecture"],
        "Information Technology": ["React", "Node.js", "AWS", "Python"],
        "AI & Data Science": ["Machine Learning", "Python", "Deep Learning", "SQL"],
        "Electronics and Communication": ["VLSI", "Embedded Systems", "IoT", "MATLAB"],
        "Electrical and Electronics": ["Power Systems", "PLC", "Automation", "Embedded C"],
        "Mechanical Engineering": ["AutoCAD", "SolidWorks", "ANSYS", "Product Design"],
        "Management Studies": ["Product Management", "Marketing", "Strategy", "HR Operations"],
      };

      const deptSkills = defaultSkills[al.department] || ["Engineering", "Problem Solving", "Collaboration"];
      const skills = (Array.isArray(al.skills) && al.skills.length > 0) ? al.skills : deptSkills;

      const { mobileNumber: _omitMobile, ...safeAl } = al;
      return {
        ...safeAl,
        id: al._id.toString(),
        userId: matchedUser?._id ? String(matchedUser._id) : undefined,
        name: al.fullName || "Alumni Member",
        profilePhoto: al.profilePic || userPic || "",
        location: al.workLocation || al.city || al.state || "Chennai",
        linkedIn: al.linkedInUrl || "https://linkedin.com",
        workExperience,
        skills,
        verified: isApproved,
      };
    });

    const userId = extractOptionalUserId(req.headers.authorization);
    const ctx = await buildUserRecommendationContext(userId);
    const posterIds = await Post.distinct("author");
    const posterUsers = await User.find({ _id: { $in: posterIds } })
      .select("email")
      .lean();
    const activePosterEmails = new Set(
      posterUsers.map((u) => (u.email || "").toLowerCase().trim()).filter(Boolean)
    );

    const rankedAlumni = enrichedAlumni
      .map((al: any) => {
        const { score, reason } = scoreAlumniForUser(al, ctx, activePosterEmails);
        return {
          ...al,
          recommendationScore: score,
          recommendationReason: reason,
        };
      })
      .sort((a: any, b: any) => b.recommendationScore - a.recommendationScore);

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;
    const pagedData = rankedAlumni.slice(skip, skip + limit);

    res.status(200).json({
      success: true,
      message: "Alumni details fetched successfully",
      count: pagedData.length,
      total: rankedAlumni.length,
      page,
      limit,
      hasMore: skip + pagedData.length < rankedAlumni.length,
      recommended: rankedAlumni.slice(0, 4),
      data: pagedData,
    });

    if (userId && !search) {
      recordRecentImpressions(
        "alumni",
        userId,
        pagedData.slice(0, 6).map((a: any) => String(a.id || a._id || ""))
      );
    }
  } catch (error) {
    console.error("getAllAlumniDetails Error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while fetching alumni details",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Controller to fetch a single alumni record by MongoDB _id
 */
export const getAlumniById = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = (req.params.id || req.query.id || req.body?.id) as string | undefined;

    if (!id) {
      res.status(400).json({
        success: false,
        message: "Alumni ID is required (pass via path parameter or ?id= query parameter)",
      });
      return;
    }

    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid Alumni ID format",
      });
      return;
    }

    let alumni: any = await alumniprofile.findById(id).lean();
    let matchedUser: any = null;

    if (alumni) {
      const emailKey = (alumni.email || "").toLowerCase().trim();
      if (emailKey) {
        matchedUser = await User.findOne({
          email: { $in: [alumni.email, emailKey] },
        })
          .select("-password")
          .lean();
      }
    } else {
      // Also support looking up by User._id (e.g., from Post author or Messages)
      matchedUser = await User.findById(id).select("-password").lean();
      if (matchedUser?.email) {
        const emailKey = matchedUser.email.toLowerCase().trim();
        alumni = await alumniprofile
          .findOne({ email: { $in: [matchedUser.email, emailKey] } })
          .lean();
      }
    }

    if (!alumni && !matchedUser) {
      res.status(404).json({
        success: false,
        message: "Alumni not found",
      });
      return;
    }

    const viewerId = extractOptionalUserId(req.headers.authorization);
    const viewerSavedIds = new Set<string>();
    if (viewerId) {
      const viewer = await User.findById(viewerId).select("savedPosts").lean();
      for (const sid of viewer?.savedPosts || []) {
        viewerSavedIds.add(sid.toString());
      }
    }

    const authorId = matchedUser?._id;
    const rawPosts = authorId
      ? await Post.find({ author: authorId })
          .sort({ createdAt: -1 })
          .populate("author", "name displayName email profilePic")
          .populate("comments.user", "name displayName username profilePic")
          .lean()
      : [];

    const posts = rawPosts.map((p: any) => ({
      ...p,
      id: p._id?.toString(),
      isLiked: Boolean(
        viewerId &&
          Array.isArray(p.likedBy) &&
          p.likedBy.some((uid: any) => uid.toString() === viewerId)
      ),
      isSaved: viewerSavedIds.has(p._id?.toString()),
    }));

    const batch = alumni?.batch || "";
    let workExperience = "";
    if (batch) {
      const years = batch.match(/\d{4}/g);
      if (years && years.length > 0) {
        const passout = parseInt(years[years.length - 1], 10);
        const diff = new Date().getFullYear() - passout;
        if (diff <= 1) workExperience = "0-1 Years";
        else if (diff <= 3) workExperience = "1-3 Years";
        else if (diff <= 5) workExperience = "3-5 Years";
        else if (diff <= 10) workExperience = "5-10 Years";
        else workExperience = "10+ Years";
      }
    }

    const enriched = {
      ...(alumni || {}),
      id: alumni?._id?.toString() || matchedUser?._id?.toString(),
      _id: alumni?._id?.toString() || matchedUser?._id?.toString(),
      userId: matchedUser?._id?.toString() || "",
      email: alumni?.email || matchedUser?.email || "",
      fullName:
        alumni?.fullName ||
        matchedUser?.displayName ||
        matchedUser?.name ||
        "Alumni Member",
      name:
        alumni?.fullName ||
        matchedUser?.displayName ||
        matchedUser?.name ||
        "Alumni Member",
      role: matchedUser?.role || "ALUMNI",
      status: matchedUser?.status || "APPROVED",
      verified: matchedUser ? matchedUser.status === "APPROVED" : true,
      profilePhoto: alumni?.profilePic || matchedUser?.profilePic || "",
      profilePic: alumni?.profilePic || matchedUser?.profilePic || "",
      location:
        alumni?.workLocation || alumni?.city || alumni?.state || "Chennai",
      mobileNumber: undefined,
      linkedIn: alumni?.linkedInUrl || "",
      workExperience,
    };

    res.status(200).json({
      success: true,
      message: "Alumni details fetched successfully",
      data: enriched,
      posts,
    });
  } catch (error) {
    console.error("getAlumniById Error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while fetching alumni details",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

// Aliases for flexible imports
export const getAlumniDetails = getAllAlumniDetails;
export const getAllAlumni = getAllAlumniDetails;

export default getAllAlumniDetails;
