import "dotenv/config";
import mongoose from "mongoose";
import Event from "../models/event.js";
import Gallery from "../models/gallery.js";

const MONGO_URI =
  process.env.MONGO_URI || "mongodb://localhost:27017/alumni_portal";

const eventsData = [
  {
    title: "VEC Annual Alumni Meet 2027",
    description:
      "Reconnect with batchmates, faculty, and old friends at the grand annual alumni homecoming on campus.",
    date: new Date("2027-01-24T10:00:00.000Z"),
    startTime: "10:00 AM",
    endTime: "04:00 PM",
    venue: "Main Auditorium, Velammal Engineering College",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1511578314322-379afb476865?w=900&q=80",
    registrationLink: "https://forms.gle/vec-alumni-meet-2027",
    organizer: "VEC Alumni Association",
    category: "alumni-meet" as const,
    capacity: 500,
    guestSpeakers: ["Arun Kumar (VP, Google)", "Priya Subramanian (Director, Microsoft)"],
  },
  {
    title: "Silver Jubilee Reunion — Batch of 2002",
    description:
      "Celebrating 25 years of graduation for the Class of 2002 with campus tours, cultural night, and gala dinner.",
    date: new Date("2027-02-14T16:00:00.000Z"),
    startTime: "04:00 PM",
    endTime: "09:30 PM",
    venue: "Velammal Convention Centre, Ambattur",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=900&q=80",
    registrationLink: "https://forms.gle/vec-silver-jubilee-2002",
    organizer: "2002 Batch Reunion Committee",
    category: "reunion" as const,
    capacity: 250,
    guestSpeakers: ["Ramesh Babu (Founder, CloudScale)", "Dr. Meenakshi S"],
  },
  {
    title: "GenAI & LLM Engineering Workshop",
    description:
      "Hands-on technical workshop on building production RAG pipelines, tool-calling agents, and prompt evaluation.",
    date: new Date("2027-01-10T09:30:00.000Z"),
    startTime: "09:30 AM",
    endTime: "03:30 PM",
    venue: "AI & DS Innovation Lab, VEC",
    locationType: "hybrid" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1531482615713-2afd69097998?w=900&q=80",
    registrationLink: "https://forms.gle/vec-genai-workshop",
    organizer: "Department of AI & Data Science",
    category: "workshop" as const,
    capacity: 120,
    guestSpeakers: ["Karthik Raja (Staff ML Engineer, Meta)", "Divya Nair (AI Architect, AWS)"],
  },
  {
    title: "Chennai Tech Alumni Networking Night",
    description:
      "An informal evening mixer for VEC alumni working across software, fintech, SaaS, and core engineering in Chennai.",
    date: new Date("2027-01-30T18:30:00.000Z"),
    startTime: "06:30 PM",
    endTime: "09:30 PM",
    venue: "ITC Grand Chola, Guindy, Chennai",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=900&q=80",
    registrationLink: "https://forms.gle/vec-chennai-mixer",
    organizer: "Chennai Chapter Alumni Cell",
    category: "networking" as const,
    capacity: 180,
    guestSpeakers: ["Keerthana R (Product Lead, Stripe)", "Vignesh M (Eng Manager, Zoho)"],
  },
  {
    title: "Cracking FAANG & Product Interviews",
    description:
      "Live mentorship session covering DSA strategies, system design fundamentals, and behavioral interview prep.",
    date: new Date("2027-01-05T18:00:00.000Z"),
    startTime: "06:00 PM",
    endTime: "08:00 PM",
    venue: "Online via Google Meet",
    locationType: "online" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=900&q=80",
    registrationLink: "https://forms.gle/vec-faang-prep",
    organizer: "Career & Placement Cell",
    category: "career" as const,
    capacity: 400,
    guestSpeakers: ["Harish Kumar (SDE II, Amazon)", "Sneha Krishnan (SWE, Google)"],
  },
  {
    title: "Cloud-Native Kubernetes & DevOps Bootcamp",
    description:
      "Deep-dive into Docker, Kubernetes orchestration, GitOps, and observability with real production case studies.",
    date: new Date("2027-02-07T10:00:00.000Z"),
    startTime: "10:00 AM",
    endTime: "04:00 PM",
    venue: "CSE Seminar Hall & Zoom",
    locationType: "hybrid" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=900&q=80",
    registrationLink: "https://forms.gle/vec-k8s-bootcamp",
    organizer: "Department of Computer Science",
    category: "workshop" as const,
    capacity: 150,
    guestSpeakers: ["Praveen Kumar (Principal SRE, Freshworks)"],
  },
  {
    title: "Startup Founders & Angel Investors Summit",
    description:
      "VEC alumni founders pitch their ventures and share lessons on fundraising, product-market fit, and scaling.",
    date: new Date("2027-02-20T10:30:00.000Z"),
    startTime: "10:30 AM",
    endTime: "03:30 PM",
    venue: "WeWork Prestige Central, Bengaluru",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=900&q=80",
    registrationLink: "https://forms.gle/vec-founders-summit",
    organizer: "VEC Entrepreneurship Cell",
    category: "networking" as const,
    capacity: 200,
    guestSpeakers: ["Rahul V (Co-Founder, FinBridge)", "Swetha P (Partner, SeedVentures)"],
  },
  {
    title: "Cybersecurity & Ethical Hacking Webinar",
    description:
      "Explore modern threat landscapes, zero-trust architectures, and career paths in offensive and defensive security.",
    date: new Date("2027-01-16T17:00:00.000Z"),
    startTime: "05:00 PM",
    endTime: "06:45 PM",
    venue: "Online via Zoom",
    locationType: "online" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=900&q=80",
    registrationLink: "https://forms.gle/vec-cybersec-webinar",
    organizer: "Cyber Security Club",
    category: "webinar" as const,
    capacity: 500,
    guestSpeakers: ["Surya Prakash (Security Lead, Palo Alto Networks)"],
  },
  {
    title: "Semiconductor & VLSI Design Seminar",
    description:
      "Industry experts from Qualcomm and Intel discuss ASIC verification, RTL design, and semiconductor trends in India.",
    date: new Date("2027-02-12T09:30:00.000Z"),
    startTime: "09:30 AM",
    endTime: "01:00 PM",
    venue: "ECE Auditorium, Velammal Engineering College",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1518770660439-4636190af475?w=900&q=80",
    registrationLink: "https://forms.gle/vec-vlsi-seminar",
    organizer: "Department of ECE",
    category: "seminar" as const,
    capacity: 220,
    guestSpeakers: ["Deepak Sundaram (Staff Engineer, Qualcomm)", "Anitha G (Intel)"],
  },
  {
    title: "Higher Studies Abroad: MS & PhD Guidance",
    description:
      "Alumni studying and working in the US, Germany, and UK share advice on SOPs, GRE, scholarships, and university selection.",
    date: new Date("2027-01-21T19:00:00.000Z"),
    startTime: "07:00 PM",
    endTime: "08:30 PM",
    venue: "Online via Google Meet",
    locationType: "online" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=900&q=80",
    registrationLink: "https://forms.gle/vec-higher-studies",
    organizer: "Global Alumni Chapter",
    category: "career" as const,
    capacity: 350,
    guestSpeakers: ["Aishwarya V (MS CS, Georgia Tech)", "Nikhil T (TU Munich)"],
  },
  {
    title: "EV & Sustainable Mobility Conclave",
    description:
      "Panel discussion on battery management systems, power electronics, and EV manufacturing opportunities.",
    date: new Date("2027-03-04T10:00:00.000Z"),
    startTime: "10:00 AM",
    endTime: "02:30 PM",
    venue: "EEE Conference Hall, VEC",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=900&q=80",
    registrationLink: "https://forms.gle/vec-ev-conclave",
    organizer: "Department of EEE & Mechanical",
    category: "seminar" as const,
    capacity: 160,
    guestSpeakers: ["Manoj Kumar (R&D Lead, Ather Energy)", "Vikram S (Ola Electric)"],
  },
  {
    title: "Bengaluru Chapter Alumni Brunch",
    description:
      "Weekend brunch and casual catch-up for VEC alumni based in Bengaluru across all graduating batches.",
    date: new Date("2027-02-28T11:00:00.000Z"),
    startTime: "11:00 AM",
    endTime: "02:00 PM",
    venue: "Taj MG Road, Bengaluru",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=900&q=80",
    registrationLink: "https://forms.gle/vec-blr-brunch",
    organizer: "Bengaluru Alumni Chapter",
    category: "alumni-meet" as const,
    capacity: 120,
    guestSpeakers: ["Sanjay Narayanan (VP Engineering, Flipkart)"],
  },
  {
    title: "UI/UX & Product Design Portfolio Review",
    description:
      "Bring your Figma prototypes and case studies for live 1-on-1 feedback from alumni product designers.",
    date: new Date("2027-01-27T17:30:00.000Z"),
    startTime: "05:30 PM",
    endTime: "07:30 PM",
    venue: "Online via Figma & Zoom",
    locationType: "online" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1561070791-2526d30994b5?w=900&q=80",
    registrationLink: "https://forms.gle/vec-ux-review",
    organizer: "Design & Innovation Cell",
    category: "workshop" as const,
    capacity: 80,
    guestSpeakers: ["Pooja Menon (Senior Product Designer, Razorpay)"],
  },
  {
    title: "Data Engineering & Modern Lakehouse Webinar",
    description:
      "Architectural deep-dive into Apache Spark, Iceberg, dbt, and real-time streaming pipelines at scale.",
    date: new Date("2027-02-03T18:00:00.000Z"),
    startTime: "06:00 PM",
    endTime: "07:30 PM",
    venue: "Online via Microsoft Teams",
    locationType: "online" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=900&q=80",
    registrationLink: "https://forms.gle/vec-data-eng",
    organizer: "Department of IT",
    category: "webinar" as const,
    capacity: 300,
    guestSpeakers: ["Gautham R (Principal Data Engineer, Databricks)"],
  },
  {
    title: "Decade Reunion — Class of 2017",
    description:
      "Ten years since graduation! Join your 2017 batchmates for campus nostalgia, sports matches, and an evening bonfire.",
    date: new Date("2027-03-14T15:00:00.000Z"),
    startTime: "03:00 PM",
    endTime: "09:00 PM",
    venue: "Velammal Engineering College Campus Grounds",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=900&q=80",
    registrationLink: "https://forms.gle/vec-2017-reunion",
    organizer: "2017 Batch Coordinators",
    category: "reunion" as const,
    capacity: 300,
    guestSpeakers: [],
  },
  {
    title: "Research Paper Writing & Patent Filing Clinic",
    description:
      "Learn how to structure IEEE/ACM papers, run reproducible experiments, and file software or hardware patents.",
    date: new Date("2027-02-18T10:00:00.000Z"),
    startTime: "10:00 AM",
    endTime: "01:00 PM",
    venue: "Central Library Seminar Hall, VEC",
    locationType: "hybrid" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=900&q=80",
    registrationLink: "https://forms.gle/vec-research-clinic",
    organizer: "R&D Cell, VEC",
    category: "seminar" as const,
    capacity: 140,
    guestSpeakers: ["Dr. Gokul R (Research Scientist)", "Prof. Kavitha M"],
  },
  {
    title: "Resume Clinic & Mock Interview Drive",
    description:
      "Alumni mentors conduct rapid 20-minute mock interviews and ATS resume reviews for final-year students.",
    date: new Date("2027-01-12T09:00:00.000Z"),
    startTime: "09:00 AM",
    endTime: "05:00 PM",
    venue: "Placement Block, Velammal Engineering College",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=900&q=80",
    registrationLink: "https://forms.gle/vec-mock-drive",
    organizer: "Training & Placement Cell",
    category: "career" as const,
    capacity: 250,
    guestSpeakers: ["15+ Alumni Interviewers from Top Tech Firms"],
  },
  {
    title: "Women in Engineering Leadership Forum",
    description:
      "Inspiring stories, mentorship circles, and leadership strategies shared by accomplished VEC alumnae.",
    date: new Date("2027-03-08T14:00:00.000Z"),
    startTime: "02:00 PM",
    endTime: "05:30 PM",
    venue: "Main Auditorium, VEC",
    locationType: "hybrid" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1573164713988-8665fc963095?w=900&q=80",
    registrationLink: "https://forms.gle/vec-women-forum",
    organizer: "VEC Women Empowerment Cell",
    category: "networking" as const,
    capacity: 300,
    guestSpeakers: ["Lakshmi Priya (VP, PayPal)", "Nandini K (Engineering Director, Swiggy)"],
  },
  {
    title: "Open Source Contribution Sprint",
    description:
      "A full-day hackathon-style sprint helping students make their first merged PRs to popular open-source repositories.",
    date: new Date("2027-02-22T09:30:00.000Z"),
    startTime: "09:30 AM",
    endTime: "04:30 PM",
    venue: "Open Source Lab, CSE Block",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=900&q=80",
    registrationLink: "https://forms.gle/vec-oss-sprint",
    organizer: "VEC FOSS Community",
    category: "workshop" as const,
    capacity: 100,
    guestSpeakers: ["Aravind S (Maintainer, CNCF Project)"],
  },
  {
    title: "Alumni Endowment & Scholarship Felicitation",
    description:
      "Annual ceremony honoring alumni donors and awarding merit-cum-means scholarships to deserving VEC students.",
    date: new Date("2027-03-20T10:30:00.000Z"),
    startTime: "10:30 AM",
    endTime: "01:00 PM",
    venue: "Velammal Auditorium, Chennai",
    locationType: "physical" as const,
    imageUrl:
      "https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?w=900&q=80",
    registrationLink: "https://forms.gle/vec-scholarship-day",
    organizer: "VEC Alumni Trust",
    category: "other" as const,
    capacity: 350,
    guestSpeakers: ["Principal Dr. S. Satish Kumar", "Trustees of VEC Alumni Foundation"],
  },
];

const galleryData = [
  {
    caption: "Annual Alumni Homecoming 2026 — Main Auditorium",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1511578314322-379afb476865?w=1000&q=80" },
      { imageUrl: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1000&q=80" },
    ],
  },
  {
    caption: "Graduation Day Celebrations & Convocation",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1000&q=80" },
      { imageUrl: "https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?w=1000&q=80" },
    ],
  },
  {
    caption: "GenAI & Cloud Engineering Hands-On Workshop",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1531482615713-2afd69097998?w=1000&q=80" },
    ],
  },
  {
    caption: "Chennai Chapter Networking Mixer",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=1000&q=80" },
      { imageUrl: "https://images.unsplash.com/photo-1528605248644-14dd04022da1?w=1000&q=80" },
    ],
  },
  {
    caption: "Startup Pitch & Entrepreneurship Summit",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=1000&q=80" },
    ],
  },
  {
    caption: "24-Hour Campus Hackathon & Coding Sprint",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1000&q=80" },
      { imageUrl: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1000&q=80" },
    ],
  },
  {
    caption: "Alumni Mentorship & Career Guidance Session",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1000&q=80" },
    ],
  },
  {
    caption: "Silver Jubilee Batch Reunion Memories",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=1000&q=80" },
      { imageUrl: "https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=1000&q=80" },
    ],
  },
  {
    caption: "Women in Tech Leadership Panel Discussion",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1573164713988-8665fc963095?w=1000&q=80" },
    ],
  },
  {
    caption: "VLSI & Embedded Systems Lab Showcase",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=1000&q=80" },
    ],
  },
  {
    caption: "Research Symposium & Poster Presentation",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1000&q=80" },
    ],
  },
  {
    caption: "Mock Interview & Placement Readiness Drive",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=1000&q=80" },
    ],
  },
  {
    caption: "Velammal Campus Green Quadrangle & Academic Block",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1562774053-701939374585?w=1000&q=80" },
      { imageUrl: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1000&q=80" },
    ],
  },
  {
    caption: "Annual Cultural & Sports Fest — VEC Utsav",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1000&q=80" },
    ],
  },
  {
    caption: "Robotics & IoT Innovation Exhibition",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=1000&q=80" },
    ],
  },
  {
    caption: "UI/UX Design Thinking & Prototyping Jam",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1561070791-2526d30994b5?w=1000&q=80" },
    ],
  },
  {
    caption: "Bengaluru Alumni Chapter Meet & Dinner",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=1000&q=80" },
    ],
  },
  {
    caption: "Central Library & Digital Knowledge Centre",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=1000&q=80" },
    ],
  },
  {
    caption: "Alumni Scholarship & Felicitation Ceremony",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=1000&q=80" },
    ],
  },
  {
    caption: "EV & Clean Energy Student-Alumni Project Demo",
    images: [
      { imageUrl: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?w=1000&q=80" },
    ],
  },
];

async function seedEventsAndGallery() {
  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGO_URI);

    let eventsInserted = 0;
    for (const item of eventsData) {
      const exists = await Event.findOne({ title: item.title });
      if (!exists) {
        await Event.create(item);
        eventsInserted++;
      }
    }

    let galleryInserted = 0;
    for (const item of galleryData) {
      const exists = await Gallery.findOne({ caption: item.caption });
      if (!exists) {
        await Gallery.create(item);
        galleryInserted++;
      }
    }

    const totalEvents = await Event.countDocuments();
    const totalGallery = await Gallery.countDocuments();

    console.log(
      `Inserted ${eventsInserted} events (Total Events in DB: ${totalEvents})`
    );
    console.log(
      `Inserted ${galleryInserted} gallery items (Total Gallery in DB: ${totalGallery})`
    );
  } catch (err) {
    console.error("Seed error:", err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedEventsAndGallery();
