import type { Request, Response } from "express";
import type { Types } from "mongoose";
import User, { type IUser } from "../../models/User.js";
import alumniprofile from "../../models/alumniprofile.js";
import Post from "../../models/post.js";

interface AuthenticatedUser {
  id?: string;
  email?: string;
  displayName?: string;
  role?: string;
}

type UserRecord = Omit<IUser, "password"> & { _id: Types.ObjectId };

export const getProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const authUser = req.user as AuthenticatedUser | undefined;

    if (!authUser?.id && !authUser?.email) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }

    const user = authUser.id
      ? await User.findById(authUser.id).select("-password").lean<UserRecord>()
      : await User.findOne({ email: authUser.email!.toLowerCase() } as Record<string, unknown>)
          .select("-password")
          .lean<UserRecord>();

    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    const normalizedEmail = user.email.toLowerCase().trim();
    const profileDoc = await alumniprofile.findOne({
      email: { $in: [user.email, normalizedEmail] },
    });

    if (user.role === "ADMIN") {
      res.status(200).json({
        success: true,
        profile: {
          role: user.role,
          personal: {
            fullName: profileDoc?.fullName || user.displayName || user.name || "",
            email: user.email,
            mobile: profileDoc?.mobileNumber || "",
            department: profileDoc?.department || "Administration",
            profilePic: profileDoc?.profilePic || user.profilePic || "",
          },
        },
      });
      return;
    }

    const userPosts = await Post.find({ author: user._id })
      .sort({ createdAt: -1 })
      .select("title content createdAt");

    res.status(200).json({
      success: true,
      profile: {
        role: user.role,
        personal: {
          fullName: profileDoc?.fullName || user.displayName || user.name || "",
          dateOfBirth: profileDoc?.dateOfBirth || "",
          gender: profileDoc?.gender || "",
          mobile: profileDoc?.mobileNumber || "",
          email: user.email,
          profilePic: profileDoc?.profilePic || user.profilePic || "",
        },
        education: {
          registerNumber: profileDoc?.registerNumber || "",
          programme: profileDoc?.programme || "",
          department: profileDoc?.department || "",
          batch: profileDoc?.batch || "",
        },
        address: {
          address: profileDoc?.address || "",
          city: profileDoc?.city || "",
          state: profileDoc?.state || "",
          country: profileDoc?.country || "",
          pincode: profileDoc?.pincode || "",
        },
        status: {
          currentStatus:
            user.role === "ALUMNI"
              ? profileDoc?.company
                ? "Working"
                : ""
              : "Currently Studying",
          organization: profileDoc?.company || "",
          designation: profileDoc?.designation || "",
          industry: profileDoc?.industry || "",
          workLocation: profileDoc?.workLocation || "",
          officialEmail: profileDoc?.officialEmail || "",
          linkedin: profileDoc?.linkedInUrl || "",
        },
        posts: userPosts.map((post) => {
          const createdAt = (post as { createdAt?: Date }).createdAt;
          return {
            id: post._id.toString(),
            title: post.title,
            description: post.content,
            date: createdAt
              ? new Date(createdAt).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })
              : "",
          };
        }),
      },
    });
  } catch (error) {
    console.error("getProfile Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};
