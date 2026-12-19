import type { Request, Response } from "express";
import Event from "../../models/event.js";
import alumniprofile from "../../models/alumniprofile.js";
import User from "../../models/User.js";
import Post from "../../models/post.js";

// Month abbreviations helper
const MONTHS = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"
];

const LANDING_CACHE_TTL_MS = 30_000;
let cachedLandingPayload: Record<string, unknown> | null = null;
let cachedLandingExpiresAt = 0;

/**
 * Controller to fetch all data needed for the public Landing Page:
 * - Real Statistics (alumni count, events count, departments, years)
 * - Hero Featured Alumni Stack (limited to 5, public fields only)
 * - Alumni Showcase Marquee (limited to 12, public fields only)
 * - Upcoming Events
 */
export const getLandingPageData = async (_req: Request, res: Response): Promise<void> => {
  try {
    if (cachedLandingPayload && Date.now() < cachedLandingExpiresAt) {
      res.status(200).json(cachedLandingPayload);
      return;
    }
    // 1. Fetch Events from MongoDB
    const eventsFromDb = await Event.find().sort({ date: 1 }).lean();

    const formattedEvents = eventsFromDb.map((ev: any) => {
      const d = ev.date ? new Date(ev.date) : new Date();
      const day = String(d.getDate()).padStart(2, "0");
      const month = MONTHS[d.getMonth()] || "MAR";

      return {
        id: ev._id.toString(),
        title: ev.title,
        description: ev.description,
        date: ev.date,
        day,
        month,
        startTime: ev.startTime || "10:00 AM",
        endTime: ev.endTime || "04:00 PM",
        venue: ev.venue || "Velammal Engineering College",
        category: (ev.category || "reunion").toUpperCase(),
        locationType: ev.locationType || "physical",
        imageUrl: ev.imageUrl || "",
        registrationLink: ev.registrationLink || "",
        organizer: ev.organizer || "VEC Alumni Cell",
      };
    });

    // 2. Fetch ONLY approved ALUMNI profiles from MongoDB (limited to 12 for showcase, 5 for hero)
    const alumniUsers = await User.find({
      role: "ALUMNI",
      status: "APPROVED",
      isActive: { $ne: false },
    })
      .select("email")
      .lean();
    const alumniEmailSet = new Set(
      alumniUsers.map((u) => (u.email || "").toLowerCase().trim()).filter(Boolean)
    );
    const alumniEmails = Array.from(alumniEmailSet);

    const alumniFromDb =
      alumniEmails.length > 0
        ? await alumniprofile
            .find({ email: { $in: alumniEmails } })
            .select("fullName designation company batch department profilePic")
            .sort({ createdAt: -1 })
            .limit(12)
            .lean()
        : [];

    const formattedAlumni = alumniFromDb.map((al: any) => {
      const companyPart = al.company ? ` @ ${al.company}` : "";
      const roleText = al.designation ? `${al.designation}${companyPart}` : (al.company || "Alumni Member");
      const batchText = al.batch ? (al.batch.startsWith("Batch") ? al.batch : `Batch of ${al.batch.split("-")[0] || al.batch}`) : "Alumni";
      const image = al.profilePic || "";

      return {
        id: al._id.toString(),
        name: al.fullName || "Alumni Member",
        role: roleText,
        batch: batchText,
        company: al.company || "",
        department: al.department || "",
        image,
      };
    });

    // 3. Compute dynamic statistics
    const totalAlumni = alumniUsers.length;
    const totalEvents = eventsFromDb.length;
    const yearsOfExcellence = Math.max(1, new Date().getFullYear() - 1995);
    const distinctCompanies = await alumniprofile.distinct("company");
    const companiesCount = distinctCompanies
      .map((c) => String(c || "").trim())
      .filter(Boolean).length;
    const opportunitiesCount = await Post.countDocuments();

    const stats = {
      yearsOfExcellence,
      alumniCount: totalAlumni >= 1000 ? Math.floor(totalAlumni / 1000) : totalAlumni,
      alumniSuffix: totalAlumni >= 1000 ? "K+" : "+",
      departmentsCount: 15,
      eventsCount: totalEvents,
      companiesCount,
      opportunitiesCount,
    };

    // Hero alumni (first 5)
    const heroAlumni = formattedAlumni.slice(0, 5);

    const payload = {
      success: true,
      message: "Landing page data fetched successfully",
      stats,
      heroAlumni,
      showcaseAlumni: formattedAlumni,
      events: formattedEvents,
    };

    cachedLandingPayload = payload;
    cachedLandingExpiresAt = Date.now() + LANDING_CACHE_TTL_MS;

    res.status(200).json(payload);
  } catch (error) {
    console.error("getLandingPageData Error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while fetching landing page data",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};
