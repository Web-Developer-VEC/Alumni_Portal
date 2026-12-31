import { type Request, type Response } from "express";
import path from "path";

import Event from "../../models/event.js";
import { publishNotification } from "../../utils/publishNotification.js";
import { uploadFileToS3 } from "../../service/s3Upload.js";
import {
  extractOptionalUserId,
  buildUserRecommendationContext,
  wasRecentlyShown,
  recordRecentImpressions,
} from "../../service/recommendation.service.js";


export const createEvent = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      title,
      description,
      date,
      startTime,
      endTime,
      venue,
      locationType,
      registrationLink,
      organizer,
      category,
      capacity,     
      guestSpeakers
    } = req.body;

    // -----------------------------------------
    // Validate required fields
    // -----------------------------------------

    if (
      !title ||
      !description ||
      !date ||
      !startTime ||
      !endTime ||
      !venue ||
      !organizer
    ) {
      res.status(400).json({
        message:
          "Title, description, date, start time, end time, venue and organizer are required",
      });

      return;
    }

    // -----------------------------------------
    // Validate date
    // -----------------------------------------

    const eventDate = new Date(date);

    if (isNaN(eventDate.getTime())) {
      res.status(400).json({
        message: "Invalid event date",
      });

      return;
    }

    // -----------------------------------------
    // Validate image
    // -----------------------------------------

    const file = req.file;

    let imageUrl = "";

    if (file) {
      const extension = path
        .extname(file.originalname)
        .toLowerCase();

      const randomString = Math.random()
        .toString(36)
        .substring(2, 8);

      const fileName =
        `events/${Date.now()}-${randomString}${extension}`;

      imageUrl = await uploadFileToS3(
        file.buffer,
        fileName,
        file.mimetype
      );
    }

    // -----------------------------------------
    // Create event
    // -----------------------------------------

    const event = await Event.create({
      title,
      description,
      date: eventDate,
      startTime,
      endTime,
      venue,
      locationType:
        locationType || "physical",
      imageUrl,
      registrationLink:
        registrationLink || "",
      organizer,
      category:
        category || "other",
      capacity:
        capacity
          ? Number(capacity)
          : null,
      guestSpeakers:
        guestSpeakers || [],
    });

    // -----------------------------------------
    // Response
    // -----------------------------------------

    await publishNotification({ category: "other", typeLabel: "New Event", description: "A new event was published.",
      preview: event.title, targetUrl: `/events/${event._id}`, referenceId: event._id }, `VEC Connect event: ${event.title}`);
    res.status(201).json({
      message: "Event created successfully",
      event,
    });
  } catch (error) {
    console.error(
      "Create event error:",
      error
    );

    res.status(500).json({
      message:
        "Internal server error while creating event",
    });
  }
};

// ======================================================
// GET ALL EVENTS
// GET /events
// ======================================================

export const getAllEvents = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const rawEvents = await Event.find()
      .sort({
        date: 1,
        startTime: 1,
      })
      .lean();

    const userId = extractOptionalUserId(req.headers.authorization);
    const nowMs = Date.now();
    let events = rawEvents;

    if (userId && rawEvents.length > 1) {
      const ctx = await buildUserRecommendationContext(userId);
      const upcoming: any[] = [];
      const past: any[] = [];
      for (const ev of rawEvents) {
        const evMs = ev.date ? new Date(ev.date).getTime() : 0;
        if (evMs >= nowMs - 24 * 60 * 60 * 1000) upcoming.push(ev);
        else past.push(ev);
      }

      upcoming.sort((a, b) => {
        const scoreEv = (ev: any) => {
          let s = 0;
          const text = `${ev.title || ""} ${ev.description || ""} ${ev.category || ""}`.toLowerCase();
          if (ctx.department && text.includes(ctx.department)) s += 14;
          for (const tok of ctx.interestTokens) {
            if (tok && text.includes(tok)) {
              s += 6;
              break;
            }
          }
          if (wasRecentlyShown("event", userId, String(ev._id))) s -= 25;
          else s += Math.random() * 8;
          return s;
        };
        return scoreEv(b) - scoreEv(a);
      });

      events = [...upcoming, ...past];
      recordRecentImpressions(
        "event",
        userId,
        upcoming.slice(0, 4).map((ev) => String(ev._id))
      );
    }

    res.status(200).json({
      message: "Events fetched successfully",
      events,
    });
  } catch (error) {
    console.error(
      "Get events error:",
      error
    );

    res.status(500).json({
      message:
        "Internal server error while fetching events",
    });
  }
};