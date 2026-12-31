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

function shuffleArray<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Controller to fetch all data needed for the public Landing Page:
 * - Real Statistics (alumni count, events count, departments, years)
 * - Hero Featured Alumni Stack (randomized 5 alumni with profile photos)
 * - Alumni Showcase Marquee (randomized up to 12 alumni with profile photos)
 * - Upcoming Events
 */
export const getLandingPageData = async (_req: Request, res: Response): Promise<void> => {
  try {
    if (cachedLandingPayload && Date.now() < cachedLandingExpiresAt) {
      const pool = Array.isArray((cachedLandingPayload as any)._alumniPool)
        ? (cachedLandingPayload as any)._alumniPool
        : [];
      const randomized = shuffleArray(pool).slice(0, 12);
      const { _alumniPool: _omit, ...publicCached } = cachedLandingPayload as any;
      res.status(200).json({
        ...publicCached,
        heroAlumni: randomized.slice(0, 5),
        showcaseAlumni: randomized,
      });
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

    // 2. Fetch ONLY approved ALUMNI profiles who have a profile photo/logo
    const alumniUsers = await User.find({
      role: "ALUMNI",
      status: "APPROVED",
      isActive: { $ne: false },
    })
      .select("email profilePic")
      .lean();
    const userPicMap = new Map<string, string>(
      alumniUsers
        .map((u) => [String(u.email || "").toLowerCase().trim(), String(u.profilePic || "").trim()] as [string, string])
        .filter(([email]) => Boolean(email))
    );
    const alumniEmails = Array.from(userPicMap.keys());

    const alumniFromDb =
      alumniEmails.length > 0
        ? await alumniprofile
            .find({
              email: { $in: alumniEmails },
              profilePic: { $exists: true, $nin: ["", null] },
            } as any)
            .select("email fullName designation company batch department profilePic")
            .lean()
        : [];

    const formattedAlumniPool = alumniFromDb
      .map((al: any) => {
        const emailKey = String(al.email || "").toLowerCase().trim();
        const image = String(al.profilePic || userPicMap.get(emailKey) || "").trim();
        if (!image) return null;

        const companyPart = al.company ? ` @ ${al.company}` : "";
        const roleText = al.designation ? `${al.designation}${companyPart}` : (al.company || "Alumni Member");
        const batchText = al.batch ? (al.batch.startsWith("Batch") ? al.batch : `Batch of ${al.batch.split("-")[0] || al.batch}`) : "Alumni";

        return {
          id: al._id.toString(),
          name: al.fullName || "Alumni Member",
          role: roleText,
          batch: batchText,
          company: al.company || "",
          department: al.department || "",
          image,
        };
      })
      .filter(Boolean);

    const formattedAlumni = shuffleArray(formattedAlumniPool).slice(0, 12);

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

    cachedLandingPayload = {
      ...payload,
      _alumniPool: formattedAlumniPool,
    };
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
