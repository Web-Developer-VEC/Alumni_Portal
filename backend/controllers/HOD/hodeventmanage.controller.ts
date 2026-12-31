import type { Request, Response } from "express";
import Event from "../../models/event.js";
import User from "../../models/User.js";
import alumniprofile from "../../models/alumniprofile.js";
import { notifyUsersByRole } from "../../utils/createNotification.js";
import { extractOptionalUserId } from "../../service/recommendation.service.js";

/**
 * POST /api/event/:id/register
 * Registers the authenticated (or body-provided) student/alumni user for an event.
 */
export const registerForEvent = async (req: Request, res: Response): Promise<void> => {
  try {
    const eventId = String(req.params.id || "");
    const event: any = await Event.findById(eventId);
    if (!event) {
      res.status(404).json({ success: false, message: "Event not found" });
      return;
    }

    const userId = extractOptionalUserId(req.headers.authorization);
    let name = String(req.body?.name || "").trim();
    let email = String(req.body?.email || "").toLowerCase().trim();
    let role = String(req.body?.role || "STUDENT").toUpperCase();
    let department = String(req.body?.department || "").trim();
    let batch = String(req.body?.batch || "").trim();

    if (userId) {
      const user = await User.findById(userId).select("name displayName email role").lean();
      if (user) {
        name = name || user.displayName || user.name || "Member";
        email = email || String(user.email || "").toLowerCase().trim();
        role = user.role || role;
        const prof = await alumniprofile
          .findOne({ email })
          .select("fullName department batch")
          .lean();
        if (prof) {
          name = prof.fullName || name;
          department = prof.department || department;
          batch = prof.batch || batch;
        }
      }
    }

    if (!name || !email) {
      res.status(400).json({
        success: false,
        message: "Name and email are required to register",
      });
      return;
    }

    event.registrations = event.registrations || [];
    const already = event.registrations.some(
      (r: any) =>
        (userId && r.user?.toString() === userId) ||
        String(r.email || "").toLowerCase() === email
    );

    if (already) {
      res.status(200).json({
        success: true,
        message: "Already registered for this event",
        registeredCount: event.registrations.length,
      });
      return;
    }

    if (event.capacity && event.registrations.length >= Number(event.capacity)) {
      res.status(400).json({
        success: false,
        message: "Event registration capacity is full",
      });
      return;
    }

    event.registrations.push({
      user: userId || undefined,
      name,
      email,
      role,
      department,
      batch,
      registeredAt: new Date(),
      attended: false,
      checkedInAt: null,
    });

    await event.save();

    res.status(201).json({
      success: true,
      message: "Registered for event successfully",
      registeredCount: event.registrations.length,
    });
  } catch (error) {
    console.error("registerForEvent error:", error);
    res.status(500).json({ success: false, message: "Failed to register for event" });
  }
};

/**
 * GET /api/hod/events/:id/registrations
 * Returns registrations list and attendance summary for an event.
 */
export const getEventRegistrations = async (req: Request, res: Response): Promise<void> => {
  try {
    const event: any = await Event.findById(req.params.id)
      .select("title date venue category capacity registrations")
      .lean();

    if (!event) {
      res.status(404).json({ success: false, message: "Event not found" });
      return;
    }

    const registrations = Array.isArray(event.registrations) ? event.registrations : [];
    const attendedCount = registrations.filter((r: any) => r.attended).length;

    res.status(200).json({
      success: true,
      event: {
        id: event._id.toString(),
        title: event.title,
        date: event.date,
        venue: event.venue,
        category: event.category,
        capacity: event.capacity || null,
      },
      registrations,
      summary: {
        totalRegistered: registrations.length,
        attendedCount,
        attendanceRate:
          registrations.length > 0
            ? Math.round((attendedCount / registrations.length) * 100)
            : 0,
      },
    });
  } catch (error) {
    console.error("getEventRegistrations error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch registrations" });
  }
};

/**
 * PATCH /api/hod/events/:id/attendance/:regId
 * Toggles or sets attendance check-in for a registered participant.
 */
export const toggleEventAttendance = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, regId } = req.params;
    const event: any = await Event.findById(id);
    if (!event) {
      res.status(404).json({ success: false, message: "Event not found" });
      return;
    }

    const reg = event.registrations?.id(regId);
    if (!reg) {
      res.status(404).json({ success: false, message: "Registration not found" });
      return;
    }

    const nextAttended =
      req.body?.attended !== undefined ? Boolean(req.body.attended) : !reg.attended;
    reg.attended = nextAttended;
    reg.checkedInAt = nextAttended ? new Date() : null;
    await event.save();

    res.status(200).json({
      success: true,
      message: "Attendance updated",
      registration: reg,
    });
  } catch (error) {
    console.error("toggleEventAttendance error:", error);
    res.status(500).json({ success: false, message: "Failed to update attendance" });
  }
};

/**
 * POST /api/hod/events/:id/notify
 * Sends an event notification to students & alumni.
 */
export const sendEventNotification = async (req: Request, res: Response): Promise<void> => {
  try {
    const event: any = await Event.findById(req.params.id).lean();
    if (!event) {
      res.status(404).json({ success: false, message: "Event not found" });
      return;
    }

    const customMessage = String(req.body?.message || "").trim();
    const actorId =
      (req as any).user?.id ||
      (req as any).user?._id ||
      extractOptionalUserId(req.headers.authorization);

    const text =
      customMessage ||
      `Reminder: ${event.title} on ${new Date(event.date).toLocaleDateString("en-IN")} at ${event.venue}.`;

    const notifPayload = {
      sender: actorId || undefined,
      type: "NEW_POST" as const,
      category: "other" as const,
      typeLabel: "Event Update",
      title: `Event Update: ${event.title}`,
      description: text.slice(0, 160),
      message: text.slice(0, 160),
      link: `/student/events/${event._id.toString()}`,
      relatedId: event._id.toString(),
    };
    await Promise.all([
      notifyUsersByRole("STUDENT", notifPayload),
      notifyUsersByRole("ALUMNI", notifPayload),
    ]);

    res.status(200).json({
      success: true,
      message: "Event notifications sent to students and alumni",
    });
  } catch (error) {
    console.error("sendEventNotification error:", error);
    res.status(500).json({ success: false, message: "Failed to send event notifications" });
  }
};

/**
 * GET /api/hod/events/:id/report
 * Returns structured participation report data for an event.
 */
export const getEventParticipationReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const event: any = await Event.findById(req.params.id).lean();
    if (!event) {
      res.status(404).json({ success: false, message: "Event not found" });
      return;
    }

    const regs = Array.isArray(event.registrations) ? event.registrations : [];
    const attended = regs.filter((r: any) => r.attended).length;

    const byDept = new Map<string, { department: string; registered: number; attended: number }>();
    for (const r of regs) {
      const dept = String(r.department || "Unspecified").trim() || "Unspecified";
      const cur = byDept.get(dept) || { department: dept, registered: 0, attended: 0 };
      cur.registered += 1;
      if (r.attended) cur.attended += 1;
      byDept.set(dept, cur);
    }

    res.status(200).json({
      success: true,
      report: {
        eventId: event._id.toString(),
        title: event.title,
        date: event.date,
        venue: event.venue,
        category: event.category,
        capacity: event.capacity || null,
        totalRegistered: regs.length,
        totalAttended: attended,
        attendanceRate: regs.length > 0 ? Math.round((attended / regs.length) * 100) : 0,
        departmentBreakdown: Array.from(byDept.values()),
        participants: regs.map((r: any) => ({
          name: r.name,
          email: r.email,
          role: r.role,
          department: r.department || "",
          batch: r.batch || "",
          attended: Boolean(r.attended),
          registeredAt: r.registeredAt,
        })),
      },
    });
  } catch (error) {
    console.error("getEventParticipationReport error:", error);
    res.status(500).json({ success: false, message: "Failed to generate participation report" });
  }
};
