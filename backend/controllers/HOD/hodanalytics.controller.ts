import type { Request, Response } from "express";
import User from "../../models/User.js";
import alumniprofile from "../../models/alumniprofile.js";
import Post from "../../models/post.js";
import PrePost from "../../models/prePost.js";
import Event from "../../models/event.js";
import MentorApplication from "../../models/MentorApplication.js";
import UserReport from "../../models/UserReport.js";

/**
 * GET /api/hod/dashboard/overview
 * Returns live KPI counts and recent pending items for Admin Overview.
 */
export const getAdminOverview = async (_req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();

    const [
      totalStudents,
      totalAlumni,
      verifiedAlumni,
      pendingUsers,
      pendingPosts,
      activeUsers,
      totalPosts,
      upcomingEvents,
      totalEvents,
      jobOpportunities,
      reportedPosts,
      openUserReports,
      recentPendingUsers,
      recentPendingPosts,
      recentReportedPosts,
    ] = await Promise.all([
      User.countDocuments({ role: "STUDENT" }),
      User.countDocuments({ role: "ALUMNI" }),
      User.countDocuments({ role: "ALUMNI", status: "APPROVED" }),
      User.countDocuments({ status: "PENDING" }),
      PrePost.countDocuments({ status: "PENDING" }),
      User.countDocuments({ isActive: { $ne: false } }),
      Post.countDocuments(),
      Event.countDocuments({ date: { $gte: now } }),
      Event.countDocuments(),
      Post.countDocuments({
        $or: [
          { company: { $exists: true, $nin: ["", null] } },
          { role: { $exists: true, $nin: ["", null] } },
          { applyLink: { $exists: true, $nin: ["", null] } },
        ],
      }),
      Post.countDocuments({ reportCount: { $gt: 0 } }),
      UserReport.countDocuments({ status: "PENDING" }),
      User.find({ status: "PENDING" })
        .select("name displayName email role status createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      PrePost.find({ status: "PENDING" })
        .populate("author", "name displayName email")
        .select("title company role author createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Post.find({ reportCount: { $gt: 0 } })
        .select("title company role reportCount reports createdAt")
        .sort({ reportCount: -1, createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      overview: {
        totalStudents,
        totalAlumni,
        verifiedAlumni,
        pendingVerification: pendingUsers + pendingPosts,
        pendingUsers,
        pendingPosts,
        activeUsers,
        totalPosts,
        upcomingEvents,
        totalEvents,
        jobOpportunities,
        reportedPosts,
        openUserReports,
      },
      queues: {
        pendingUsers: recentPendingUsers,
        pendingPosts: recentPendingPosts,
        reportedPosts: recentReportedPosts,
      },
    });
  } catch (error) {
    console.error("getAdminOverview error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load admin overview",
    });
  }
};

/**
 * GET /api/hod/analytics
 * Returns department, batch, company, mentorship, and placement/referral statistics.
 */
export const getAdminAnalytics = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [
      alumniUsers,
      allProfiles,
      mentorshipByStatus,
      mentorshipByDept,
      postSummary,
      topHiringCompanies,
      eventParticipation,
    ] = await Promise.all([
      User.find({ role: "ALUMNI" }).select("email status").lean(),
      alumniprofile.find().select("email department batch company").lean(),
      MentorApplication.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      MentorApplication.aggregate([
        {
          $group: {
            _id: { $ifNull: ["$department", "Unspecified"] },
            total: { $sum: 1 },
            approved: {
              $sum: { $cond: [{ $eq: ["$status", "APPROVED"] }, 1, 0] },
            },
          },
        },
        { $sort: { total: -1 } },
        { $limit: 12 },
      ]),
      Post.aggregate([
        {
          $group: {
            _id: null,
            totalPosts: { $sum: 1 },
            jobPosts: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $gt: [{ $strLenCP: { $ifNull: ["$company", ""] } }, 0] },
                      { $gt: [{ $strLenCP: { $ifNull: ["$role", ""] } }, 0] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            referralPosts: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $eq: ["$referralAvailable", true] },
                      { $eq: ["$highVolumeReferrals", true] },
                      { $gt: [{ $strLenCP: { $ifNull: ["$directReferral", ""] } }, 0] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            internships: {
              $sum: { $cond: [{ $eq: ["$type", "Internship"] }, 1, 0] },
            },
            fullTime: {
              $sum: { $cond: [{ $eq: ["$type", "Full-time"] }, 1, 0] },
            },
            totalViews: { $sum: { $ifNull: ["$views", 0] } },
            totalLikes: { $sum: { $ifNull: ["$likes", 0] } },
          },
        },
      ]),
      Post.aggregate([
        {
          $match: {
            company: { $exists: true, $nin: ["", null] },
          },
        },
        {
          $group: {
            _id: "$company",
            posts: { $sum: 1 },
            referrals: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $eq: ["$referralAvailable", true] },
                      { $eq: ["$highVolumeReferrals", true] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        { $sort: { posts: -1 } },
        { $limit: 12 },
      ]),
      Event.find()
        .select("title date category capacity registrations")
        .sort({ date: -1 })
        .limit(10)
        .lean(),
    ]);

    const alumniStatusByEmail = new Map<string, string>();
    for (const u of alumniUsers) {
      if (u.email) alumniStatusByEmail.set(u.email.toLowerCase().trim(), u.status);
    }

    const deptMap = new Map<string, { label: string; total: number; verified: number }>();
    const batchMap = new Map<string, { label: string; total: number }>();
    const companyMap = new Map<string, { label: string; total: number }>();

    for (const p of allProfiles) {
      const emailKey = String(p.email || "").toLowerCase().trim();
      const isAlumni = alumniStatusByEmail.has(emailKey);
      const isVerified = alumniStatusByEmail.get(emailKey) === "APPROVED";

      if (isAlumni || !emailKey) {
        const dept = String(p.department || "Unspecified").trim() || "Unspecified";
        const dEntry = deptMap.get(dept) || { label: dept, total: 0, verified: 0 };
        dEntry.total += 1;
        if (isVerified) dEntry.verified += 1;
        deptMap.set(dept, dEntry);

        const batch = String(p.batch || "Unspecified").trim() || "Unspecified";
        const bEntry = batchMap.get(batch) || { label: batch, total: 0 };
        bEntry.total += 1;
        batchMap.set(batch, bEntry);
      }

      const comp = String(p.company || "").trim();
      if (comp) {
        const cEntry = companyMap.get(comp) || { label: comp, total: 0 };
        cEntry.total += 1;
        companyMap.set(comp, cEntry);
      }
    }

    const departmentStats = Array.from(deptMap.values()).sort((a, b) => b.total - a.total);
    const batchStats = Array.from(batchMap.values()).sort((a, b) => b.label.localeCompare(a.label));
    const companyStats = Array.from(companyMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 12);

    const mentorshipCounts = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
    };
    for (const row of mentorshipByStatus) {
      if (row._id === "PENDING" || row._id === "APPROVED" || row._id === "REJECTED") {
        const key = row._id as "PENDING" | "APPROVED" | "REJECTED";
        mentorshipCounts[key] = row.count;
      }
    }

    const pSummary = postSummary[0] || {
      totalPosts: 0,
      jobPosts: 0,
      referralPosts: 0,
      internships: 0,
      fullTime: 0,
      totalViews: 0,
      totalLikes: 0,
    };

    const eventStats = eventParticipation.map((ev: any) => {
      const regs = Array.isArray(ev.registrations) ? ev.registrations : [];
      const attended = regs.filter((r: any) => r.attended).length;
      return {
        id: ev._id.toString(),
        title: ev.title,
        date: ev.date,
        category: ev.category,
        capacity: ev.capacity || null,
        registered: regs.length,
        attended,
      };
    });

    res.status(200).json({
      success: true,
      analytics: {
        departmentStats,
        batchStats,
        companyStats,
        mentorshipStats: {
          ...mentorshipCounts,
          total:
            mentorshipCounts.PENDING +
            mentorshipCounts.APPROVED +
            mentorshipCounts.REJECTED,
          byDepartment: mentorshipByDept.map((d: any) => ({
            department: d._id,
            total: d.total,
            approved: d.approved,
          })),
        },
        placementStats: {
          ...pSummary,
          topCompanies: topHiringCompanies.map((c: any) => ({
            company: c._id,
            posts: c.posts,
            referrals: c.referrals,
          })),
        },
        eventStats,
      },
    });
  } catch (error) {
    console.error("getAdminAnalytics error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load admin analytics",
    });
  }
};
