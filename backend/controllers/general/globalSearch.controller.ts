import type { Request, Response } from "express";
import User from "../../models/User.js";
import Profile from "../../models/alumniprofile.js";
import Post from "../../models/post.js";
import Event from "../../models/event.js";
import Gallery from "../../models/gallery.js";

export const globalSearch = async (req: Request, res: Response): Promise<void> => {
  const q = String(req.query.q || "").trim().slice(0, 100);
  if (q.length < 2) { res.json({ members: [], events: [], posts: [], galleries: [], notifications: [] }); return; }
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const profiles = await Profile.find({ $or: [{ fullName: rx }, { department: rx }, { batch: rx }, { company: rx }] })
    .select("email fullName department batch company designation profilePic").limit(50).lean();
  const users = await User.find({ role: { $in: ["STUDENT", "ALUMNI"] }, isActive: { $ne: false }, status: "APPROVED",
    $or: [{ name: rx }, { displayName: rx }, { email: rx }, { email: { $in: profiles.map(p => p.email).filter(Boolean) } }] })
    .select("name displayName email role profilePic").limit(12).lean();
  const byEmail = new Map(profiles.map(p => [p.email?.toLowerCase(), p]));
  const [events, posts, galleries, announcements] = await Promise.all([
    Event.find({ $or: [{ title: rx }, { description: rx }, { venue: rx }, { category: rx }] }).select("title date venue category imageUrl description").limit(8).lean(),
    Post.find({ $or: [{ title: rx }, { content: rx }, { company: rx }, { role: rx }, { tags: rx }] })
      .select("title content company role author").populate("author", "name displayName profilePic").limit(8).lean(),
    Gallery.find({ caption: rx }).select("caption images").limit(6).lean(),
    Post.find({ isAnnouncement: true, $or: [{ title: rx }, { content: rx }] }).select("title content").limit(6).lean(),
  ]);
  res.json({ members: users.map(u => ({ ...byEmail.get(u.email.toLowerCase()), ...u, userId: u._id, id: u._id })),
    events, posts, galleries, notifications: announcements.map(p => ({ _id: p._id, title: p.title, message: p.content, referenceId: p._id })) });
};
