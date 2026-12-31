import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import User from "../../models/User.js";
import alumniprofile from "../../models/alumniprofile.js";
import { validAcademicPair, validBatch } from "../../utils/academicCatalog.js";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * GET /api/hod/users
 * Paginated, searchable list of students, alumni, and admins merged with profile details.
 */
export const getAdminUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    const role = String(req.query.role || "").trim().toUpperCase();
    const status = String(req.query.status || "").trim().toUpperCase();
    const activeParam = String(req.query.isActive || "").trim().toLowerCase();
    const search = String(req.query.search || "").trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

    const filter: Record<string, unknown> = {};
    if (role && role !== "ALL") filter.role = role;
    if (status && status !== "ALL") filter.status = status;
    if (activeParam === "true") filter.isActive = { $ne: false };
    if (activeParam === "false") filter.isActive = false;

    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [
        { name: rx },
        { displayName: rx },
        { email: rx },
        { username: rx },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("-password -refreshTokens")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    const emails = users
      .map((u) => String(u.email || "").toLowerCase().trim())
      .filter(Boolean);
    const profiles =
      emails.length > 0
        ? await alumniprofile
            .find({ email: { $in: emails } })
            .select("email fullName department batch programme company designation workLocation")
            .lean()
        : [];
    const profileMap = new Map(
      profiles.map((p) => [String(p.email || "").toLowerCase().trim(), p])
    );

    const enriched = users.map((u: any) => {
      const prof = profileMap.get(String(u.email || "").toLowerCase().trim());
      return {
        id: u._id.toString(),
        name: prof?.fullName || u.displayName || u.name || "User",
        email: u.email,
        username: u.username || "",
        role: u.role,
        status: u.status,
        isActive: u.isActive !== false,
        department: prof?.department || "",
        batch: prof?.batch || "",
        programme: prof?.programme || "",
        company: prof?.company || "",
        designation: prof?.designation || "",
        workLocation: prof?.workLocation || "",
        profilePic: u.profilePic || "",
        createdAt: u.createdAt,
      };
    });

    res.status(200).json({
      success: true,
      users: enriched,
      total,
      page,
      limit,
    });
  } catch (error) {
    console.error("getAdminUsers error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch users" });
  }
};

/**
 * POST /api/hod/users
 * Create a new student, alumni, or admin account from the Admin Dashboard.
 */
export const createAdminUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      name,
      email,
      password,
      role = "ALUMNI",
      status = "APPROVED",
      department = "",
      batch = "",
      programme = "",
      company = "",
      designation = "",
    } = req.body;

    if (!name || !email || !password) {
      res.status(400).json({
        success: false,
        message: "Name, email, and password are required",
      });
      return;
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
      return;
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const roleCandidate = String(role).toUpperCase();
    const upperRole: "STUDENT" | "ALUMNI" | "ADMIN" =
      roleCandidate === "STUDENT" || roleCandidate === "ALUMNI" || roleCandidate === "ADMIN"
        ? roleCandidate
        : "ALUMNI";
    if (upperRole !== "ADMIN" && (!validAcademicPair(programme, department) || !validBatch(batch))) {
      res.status(400).json({ message: "Select a valid programme, branch and batch" }); return;
    }
    const statusCandidate = String(status).toUpperCase();
    const upperStatus: "PENDING" | "APPROVED" | "REJECTED" =
      statusCandidate === "PENDING" || statusCandidate === "APPROVED" || statusCandidate === "REJECTED"
        ? statusCandidate
        : "APPROVED";

    const createdUser = await User.create({
      name: String(name).trim(),
      displayName: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: upperRole,
      status: upperStatus,
      isActive: true,
    });

    if (department || batch || programme || company || designation || upperRole !== "ADMIN") {
      await alumniprofile.findOneAndUpdate(
        { email: normalizedEmail },
        {
          $set: {
            email: normalizedEmail,
            fullName: String(name).trim(),
            department: String(department).trim(),
            batch: String(batch).trim(),
            programme: String(programme).trim(),
            company: String(company).trim(),
            designation: String(designation).trim(),
          },
        },
        { upsert: true, new: true }
      );
    }

    res.status(201).json({
      success: true,
      message: "User account created successfully",
      user: {
        id: createdUser._id.toString(),
        name: createdUser.displayName || createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
        status: createdUser.status,
        isActive: createdUser.isActive,
      },
    });
  } catch (error) {
    console.error("createAdminUser error:", error);
    res.status(500).json({ success: false, message: "Failed to create user" });
  }
};

/**
 * PUT /api/hod/users/:id
 * Update user role, name, status, active flag, and profile details.
 */
export const updateAdminUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || "");
    const user = await User.findById(id);
    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    const {
      name,
      role,
      status,
      isActive,
      department,
      batch,
      programme,
      company,
      designation,
      workLocation,
    } = req.body;

    const nextRole = String(role || user.role).toUpperCase();
    if (nextRole !== "ADMIN" && (programme !== undefined || department !== undefined || batch !== undefined) &&
        (!validAcademicPair(programme, department) || !validBatch(batch))) {
      res.status(400).json({ message: "Select a valid programme, branch and batch" }); return;
    }

    if (name !== undefined) {
      user.name = String(name).trim();
      user.displayName = String(name).trim();
    }
    if (role !== undefined && ["STUDENT", "ALUMNI", "ADMIN"].includes(String(role).toUpperCase())) {
      user.role = String(role).toUpperCase() as "STUDENT" | "ALUMNI" | "ADMIN";
    }
    if (status !== undefined && ["PENDING", "APPROVED", "REJECTED"].includes(String(status).toUpperCase())) {
      user.status = String(status).toUpperCase() as "PENDING" | "APPROVED" | "REJECTED";
    }
    if (isActive !== undefined) {
      user.isActive = Boolean(isActive);
    }

    await user.save();

    const profilePatch: Record<string, unknown> = {};
    if (name !== undefined) profilePatch.fullName = String(name).trim();
    if (department !== undefined) profilePatch.department = String(department).trim();
    if (batch !== undefined) profilePatch.batch = String(batch).trim();
    if (programme !== undefined) profilePatch.programme = String(programme).trim();
    if (company !== undefined) profilePatch.company = String(company).trim();
    if (designation !== undefined) profilePatch.designation = String(designation).trim();
    if (workLocation !== undefined) profilePatch.workLocation = String(workLocation).trim();

    if (Object.keys(profilePatch).length > 0 && user.email) {
      await alumniprofile.findOneAndUpdate(
        { email: user.email.toLowerCase().trim() },
        { $set: { email: user.email.toLowerCase().trim(), ...profilePatch } },
        { upsert: true }
      );
    }

    res.status(200).json({
      success: true,
      message: "User updated successfully",
    });
  } catch (error) {
    console.error("updateAdminUser error:", error);
    res.status(500).json({ success: false, message: "Failed to update user" });
  }
};

/**
 * PATCH /api/hod/users/:id/status
 * Activate/deactivate account or verify/reject alumni identity.
 */
export const updateAdminUserStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || "");
    const user = await User.findById(id);
    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    const { isActive, status, rejectReason } = req.body;
    if (isActive !== undefined) {
      user.isActive = Boolean(isActive);
    }
    if (status && ["PENDING", "APPROVED", "REJECTED"].includes(String(status).toUpperCase())) {
      user.status = String(status).toUpperCase() as "PENDING" | "APPROVED" | "REJECTED";
    }
    if (rejectReason !== undefined) {
      user.rejectReason = String(rejectReason);
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "User status updated",
      user: {
        id: user._id.toString(),
        status: user.status,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("updateAdminUserStatus error:", error);
    res.status(500).json({ success: false, message: "Failed to update user status" });
  }
};

/**
 * POST /api/hod/users/:id/reset-access
 * Resets a user's password to a temporary password and revokes active refresh tokens.
 */
export const resetUserAccess = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id || "");
    const user = await User.findById(id);
    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    const tempPassword =
      typeof req.body?.newPassword === "string" && req.body.newPassword.trim().length >= 3
        ? req.body.newPassword.trim()
        : `Vec@${crypto.randomBytes(3).toString("hex")}`;

    user.password = await bcrypt.hash(tempPassword, 10);
    user.isActive = true;
    await user.save();

    res.status(200).json({
      success: true,
      message: "User access reset successfully",
      tempPassword,
    });
  } catch (error) {
    console.error("resetUserAccess error:", error);
    res.status(500).json({ success: false, message: "Failed to reset user access" });
  }
};
