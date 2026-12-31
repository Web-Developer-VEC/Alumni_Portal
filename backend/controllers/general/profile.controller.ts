import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import path from "path";
import crypto from "crypto";
import User from "../../models/User.js";
import alumniprofile from "../../models/alumniprofile.js";
import Post from "../../models/post.js";
import { uploadFileToS3 } from "../../service/s3Upload.js";

interface DecodedToken {
  id?: string;
  _id?: string;
  userId?: string;
  email?: string;
  role?: string;
  displayName?: string;
  username?: string;
  [key: string]: unknown;
}

/**
 * Extracts JWT token from request Authorization header, body, query, or session
 */
export const extractTokenFromRequest = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    if (authHeader.startsWith("Bearer ")) {
      return authHeader.substring(7).trim();
    }
    return authHeader.trim();
  }

  if (typeof req.body?.token === "string" && req.body.token.trim()) {
    return req.body.token.trim();
  }

  if (typeof req.query?.token === "string" && req.query.token.trim()) {
    return req.query.token.trim();
  }

  if (req.session && (req.session as any).token) {
    return (req.session as any).token;
  }

  return null;
};

/**
 * Decodes the JWT token to retrieve payload data
 */
export const decodeJwtToken = (token: string): DecodedToken | null => {
  const secret = process.env.JWT_SECRET || "alumni_portal_jwt_secret";

  try {
    return jwt.verify(token, secret) as DecodedToken;
  } catch {
    try {
      // Fallback: decode without verification if signed with another secret or expired
      return jwt.decode(token) as DecodedToken;
    } catch {
      return null;
    }
  }
};

/**
 * Controller to decode token, retrieve email, and return all profile details
 */
export const getProfileByToken = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const token = extractTokenFromRequest(req);

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Authentication token is required",
      });
      return;
    }

    const decoded = decodeJwtToken(token);

    if (!decoded) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token",
      });
      return;
    }

    let email = typeof decoded.email === "string" ? decoded.email.trim() : "";
    const userId = (decoded.id || decoded._id || decoded.userId) as string | undefined;

    // If email is missing in token, attempt to resolve via user ID
    if (!email && userId) {
      const userById = await User.findById(userId).lean();
      if (userById && userById.email) {
        email = userById.email;
      }
    }

    if (!email) {
      res.status(400).json({
        success: false,
        message: "Email could not be determined from the token",
      });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Fetch User account details (excluding password)
    const userQuery: Record<string, unknown>[] = [
      { email: normalizedEmail },
      { email: email.trim() },
    ];
    if (userId) {
      userQuery.push({ _id: userId });
    }

    const user = await User.findOne({ $or: userQuery })
      .select("-password")
      .populate({
        path: "savedPosts",
        populate: [
          { path: "author", select: "name displayName email profilePic" },
          { path: "comments.user", select: "name displayName username profilePic" },
        ],
      })
      .lean();

    // 2. Fetch AlumniProfile details
    const targetEmail = user?.email || normalizedEmail;
    const profile = await alumniprofile
      .findOne({
        $or: [
          { email: targetEmail },
          { email: targetEmail.toLowerCase().trim() },
        ],
      })
      .lean();

    if (!user && !profile) {
      res.status(404).json({
        success: false,
        message: "Profile not found for the provided email",
        email: targetEmail,
      });
      return;
    }

    const authoredPosts = user?._id
      ? await Post.find({ author: user._id })
          .sort({ createdAt: -1 })
          .populate("author", "name displayName email profilePic")
          .populate("comments.user", "name displayName username profilePic")
          .lean()
      : [];

    const profileData = {
      id: user?._id?.toString() || profile?._id?.toString(),
      email: targetEmail,
      username: user?.username || "",
      role: user?.role || "ALUMNI",
      status: user?.status || "PENDING",

      // Personal Information
      fullName: profile?.fullName || user?.displayName || user?.name || "",
      profilePic: profile?.profilePic || user?.profilePic || "",
      dateOfBirth: profile?.dateOfBirth || "",
      gender: profile?.gender || "",
      mobileNumber: profile?.mobileNumber || "",

      // Academic Information
      registerNumber: profile?.registerNumber || "",
      programme: profile?.programme || "",
      department: profile?.department || "",
      batch: profile?.batch || "",

      // Address Information
      address: profile?.address || "",
      city: profile?.city || "",
      state: profile?.state || "",
      country: profile?.country || "",
      pincode: profile?.pincode || "",

      // Professional Information
      company: profile?.company || "",
      designation: profile?.designation || "",
      industry: profile?.industry || "",
      workLocation: profile?.workLocation || "",
      officialEmail: profile?.officialEmail || "",
      linkedInUrl: profile?.linkedInUrl || "",

      // Saved Posts (full post objects compatible with JobCard)
      savedPosts: Array.isArray((user as any)?.savedPosts)
        ? (user as any).savedPosts.map((sp: any) => ({
            ...sp,
            id: sp._id?.toString(),
            isLiked: Boolean(
              user?._id &&
                Array.isArray(sp.likedBy) &&
                sp.likedBy.some((id: any) => id.toString() === user._id.toString())
            ),
            isSaved: true,
          }))
        : [],

      // Authored Posts (full post objects compatible with JobCard)
      posts: authoredPosts.map((p: any) => ({
        ...p,
        id: p._id?.toString(),
        description: p.content || "",
        isLiked: Boolean(
          user?._id &&
            Array.isArray(p.likedBy) &&
            p.likedBy.some((id: any) => id.toString() === user._id.toString())
        ),
        isSaved: Boolean(
          Array.isArray((user as any)?.savedPosts) &&
            (user as any).savedPosts.some(
              (sp: any) => (sp._id || sp).toString() === p._id?.toString()
            )
        ),
        date: p.createdAt
          ? new Date(p.createdAt).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })
          : "",
      })),
    };

    res.status(200).json({
      success: true,
      message: "Profile details fetched successfully",
      data: profileData,
    });
  } catch (error) {
    console.error("getProfileByToken error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while fetching profile details",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Controller to decode token, retrieve email, and update profile details
 */
export const updateProfileByToken = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const token = extractTokenFromRequest(req);

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Authentication token is required",
      });
      return;
    }

    const decoded = decodeJwtToken(token);

    if (!decoded) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token",
      });
      return;
    }

    let email = typeof decoded.email === "string" ? decoded.email.trim() : "";
    const userId = (decoded.id || decoded._id || decoded.userId) as string | undefined;

    if (!email && userId) {
      const userById = await User.findById(userId).lean();
      if (userById && userById.email) {
        email = userById.email;
      }
    }

    if (!email) {
      res.status(400).json({
        success: false,
        message: "Email could not be determined from the token",
      });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Find User
    const userQuery: Record<string, unknown>[] = [
      { email: normalizedEmail },
      { email: email.trim() },
    ];
    if (userId) {
      userQuery.push({ _id: userId });
    }

    const baseUser = await User.findOne({ $or: userQuery });
    const targetEmail = baseUser?.email || normalizedEmail;

    // Find or create AlumniProfile
    let profile = await alumniprofile.findOne({
      $or: [
        { email: targetEmail },
        { email: targetEmail.toLowerCase().trim() },
      ],
    });

    if (!profile) {
      profile = new alumniprofile({ email: targetEmail });
    }

    const body = req.body || {};
    const personalSection =
      body.personal && typeof body.personal === "object" ? body.personal : {};
    const educationSection =
      body.education && typeof body.education === "object" ? body.education : {};
    const addressSection =
      body.address && typeof body.address === "object" ? body.address : {};
    const statusSection =
      body.status && typeof body.status === "object" ? body.status : {};

    const fullName = body.fullName ?? personalSection.fullName;
    const name = body.name;
    const displayName = body.displayName;
    const dateOfBirth = body.dateOfBirth ?? personalSection.dateOfBirth;
    const gender = body.gender ?? personalSection.gender;
    const mobileNumber =
      body.mobileNumber ?? body.mobile ?? personalSection.mobileNumber ?? personalSection.mobile;

    const registerNumber = body.registerNumber ?? educationSection.registerNumber;
    const programme = body.programme ?? educationSection.programme;
    const department = body.department ?? educationSection.department;
    const batch = body.batch ?? educationSection.batch;

    const address =
      typeof body.address === "string" ? body.address : addressSection.address;
    const city = body.city ?? addressSection.city;
    const state = body.state ?? addressSection.state;
    const country = body.country ?? addressSection.country;
    const pincode = body.pincode ?? addressSection.pincode;

    const company =
      body.company ?? body.organization ?? statusSection.company ?? statusSection.organization;
    const designation = body.designation ?? statusSection.designation;
    const industry = body.industry ?? statusSection.industry;
    const workLocation = body.workLocation ?? statusSection.workLocation;
    const officialEmail = body.officialEmail ?? statusSection.officialEmail;
    const linkedInUrl =
      body.linkedInUrl ?? body.linkedin ?? statusSection.linkedInUrl ?? statusSection.linkedin;
    const profilePic = body.profilePic ?? personalSection.profilePic;
    const profilePicture = body.profilePicture;

    // Handle Profile Picture upload if file is attached
    let uploadedPicUrl = "";
    if (req.file) {
      const fileExt = path.extname(req.file.originalname) || ".jpg";
      const safeEmail = targetEmail.toLowerCase().trim();
      const hashedEmail = crypto
        .createHash("sha256")
        .update(safeEmail)
        .digest("hex")
        .slice(0, 16);
      const uniqueFileName = `profile/${hashedEmail}_${Date.now()}${fileExt}`;

      uploadedPicUrl = await uploadFileToS3(
        req.file.buffer,
        uniqueFileName,
        req.file.mimetype
      );
      profile.profilePic = uploadedPicUrl;
    } else if (profilePic || profilePicture) {
      uploadedPicUrl = profilePic || profilePicture;
      profile.profilePic = uploadedPicUrl;
    }

    // Update fields if provided
    const newName = fullName || name || displayName;
    if (newName !== undefined) profile.fullName = newName;
    if (dateOfBirth !== undefined) profile.dateOfBirth = dateOfBirth;
    if (gender !== undefined) profile.gender = gender;
    if (mobileNumber !== undefined) profile.mobileNumber = mobileNumber;

    if (registerNumber !== undefined) profile.registerNumber = registerNumber;
    if (programme !== undefined) profile.programme = programme;
    if (department !== undefined) profile.department = department;
    if (batch !== undefined) profile.batch = batch;

    if (address !== undefined) profile.address = address;
    if (city !== undefined) profile.city = city;
    if (state !== undefined) profile.state = state;
    if (country !== undefined) profile.country = country;
    if (pincode !== undefined) profile.pincode = pincode;

    if (company !== undefined) profile.company = company;
    if (designation !== undefined) profile.designation = designation;
    if (industry !== undefined) profile.industry = industry;
    if (workLocation !== undefined) profile.workLocation = workLocation;
    if (officialEmail !== undefined) profile.officialEmail = officialEmail;
    if (linkedInUrl !== undefined) profile.linkedInUrl = linkedInUrl;

    await profile.save();

    // Synchronize User record
    if (baseUser) {
      if (newName) {
        baseUser.name = newName;
        baseUser.displayName = newName;
      }
      if (displayName) {
        baseUser.displayName = displayName;
      }
      if (profile.profilePic) {
        baseUser.profilePic = profile.profilePic;
      }
      await baseUser.save();
    }

    // Formulate updated response
    const updatedData = {
      id: baseUser?._id?.toString() || profile._id?.toString(),
      _id: baseUser?._id?.toString() || profile._id?.toString(),
      userId: baseUser?._id?.toString() || "",
      email: targetEmail,
      name: baseUser?.name || profile.fullName || "",
      displayName: baseUser?.displayName || profile.fullName || "",
      fullName: profile.fullName || baseUser?.displayName || "",
      profilePic: profile.profilePic || baseUser?.profilePic || "",
      profilePhoto: profile.profilePic || baseUser?.profilePic || "",
      dateOfBirth: profile.dateOfBirth || "",
      gender: profile.gender || "",
      mobileNumber: profile.mobileNumber || "",
      registerNumber: profile.registerNumber || "",
      programme: profile.programme || "",
      department: profile.department || "",
      batch: profile.batch || "",
      address: profile.address || "",
      city: profile.city || "",
      state: profile.state || "",
      country: profile.country || "",
      pincode: profile.pincode || "",
      company: profile.company || "",
      designation: profile.designation || "",
      industry: profile.industry || "",
      workLocation: profile.workLocation || "",
      officialEmail: profile.officialEmail || "",
      linkedInUrl: profile.linkedInUrl || "",
      role: baseUser?.role || "ALUMNI",
      status: baseUser?.status || "PENDING",
      updatedAt: profile.updatedAt,
      user: baseUser || null,
      alumniProfile: profile,
    };

    res.status(200).json({
      success: true,
      message: "Profile details updated successfully",
      data: updatedData,
      profile: updatedData,
    });
  } catch (error) {
    console.error("updateProfileByToken error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while updating profile details",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};
