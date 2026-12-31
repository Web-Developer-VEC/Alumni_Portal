import User from "../models/User.js";
import { notifyUser } from "./createNotification.js";
import { sendEmail } from "../service/sendEmail.js";

export async function notifyAdminReport(kind: "user" | "post") {
  try {
    const admins = await User.find({ role: "ADMIN", status: "APPROVED", isActive: { $ne: false } }).select("email").lean();
    const title = `New ${kind} report`;
    await Promise.allSettled(admins.map(async admin => {
      await notifyUser({ recipientId: admin._id, recipientRole: "ADMIN", category: "other",
        typeLabel: title, description: `A ${kind} report is ready for review.`,
        targetUrl: "/admin/dashboard?tab=userReports" });
      await sendEmail(admin.email, `VEC Connect: ${title}`, `<p>A ${kind} report is ready for review. Open the portal and go to Dashboard → Reports.</p>`);
    }));
  } catch (error) { console.error("Admin report alert failed:", error); }
}
