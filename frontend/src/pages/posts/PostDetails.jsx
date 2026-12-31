import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal, flushSync } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Briefcase,
  GraduationCap,
  Mail,
  Phone,
  MapPin,
  Building2,
  Megaphone,
} from "lucide-react";
// import * as pdfjsLib from "pdfjs-dist";
// import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import heroBg from "../../assets/jobpostheroimg.jpg"
import styles from "./post.module.css";

import api from "../../api/api";
import { resolveMediaUrl } from "../../utils/mediaUrl";
import { Capacitor } from "@capacitor/core";
import { openOrDownloadUrl } from "../../utils/openExternal";
import { getUser, getRole, getToken } from "../../api/session";
import { FeedSkeleton, SkeletonBox, SkeletonCircle } from "../../components/common/Skeleton";
import InfiniteScrollLoader from "../../components/common/InfiniteScrollLoader";
import { fetchConversations, sendMessageApi } from "../../api/messages";

// pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

function FontStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700&display=swap');
    `}</style>
  );
}

/* -------------------------------------------------------------------------- */
/*  API layer: GET /api/posts/  →  job objects used by the UI                 */
/* -------------------------------------------------------------------------- */
const absUrl = (u) => resolveMediaUrl(u) || null;

const isPdfUrl = (u) => /\.pdf(\?.*)?$/i.test(u || "");
const isDocUrl = (u) => /\.(pdf|docx?|pptx?|xlsx?|txt)(\?.*)?$/i.test(u || "");

const formatDate = (d) => {
  if (!d) return null;
  const date = new Date(d);
  if (isNaN(date)) return null;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function timeAgo(ts) {
  if (!ts) return "";
  const mins = Math.round((Date.now() - new Date(ts).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(ts);
}

/* Works whether `author` is a populated user object or a bare ObjectId. */
const mapAuthor = (author) => {
  const a = author && typeof author === "object" ? author : {};
  return {
    id: a._id || (typeof author === "string" ? author : undefined),
    email: a.email || "",
    name: a.name || a.fullName || a.username || "Alumni",
    batch:
      a.batch ||
      (a.graduationYear ? `Batch '${String(a.graduationYear).slice(-2)}` : ""),
    designation: a.designation || a.role || "Alumni",
    company: a.company || "",
    role: a.role || "",
    avatar: absUrl(a.avatar || a.profilePic || a.profileImage),
    verified: a.verified ?? true,
  };
};

function mapPostToJob(p) {
  const files = (p.fileUrls || []).map(absUrl).filter(Boolean);
  const pdf = files.find(isDocUrl);
  const images = files.filter((f) => !isDocUrl(f)); // all images, not just the first
  const isAnnouncement =
    String(p.author?.role || "").toUpperCase() === "ADMIN" ||
    String(p.type || "").toLowerCase().includes("announcement") ||
    (Array.isArray(p.skills) &&
      p.skills.some((s) => /official announcement/i.test(String(s))));
  const role = isAnnouncement ? null : p.role || p.title;
  const company = isAnnouncement ? null : p.company || p.title;

  return {
    id: p._id,
    isAnnouncement,
    title: p.title || "",
    alumni: mapAuthor(p.author),
    postedAgo: timeAgo(p.createdAt),
    createdTs: p.createdAt ? new Date(p.createdAt).getTime() : 0,
    company,
    role,
    eligibility: p.eligibility,
    location: p.location,
    type: p.type,
    // Optional facet fields — only populated when the backend sends them.
    // The filter sidebar only shows a facet once real values appear here.
    domain: p.domain || p.category || p.specialization || null,
    batch: p.batch || p.graduationBatch || p.eligibleBatch || null,
    freshers: p.freshers,
    remote: p.remote,
    referralAvailable: p.referralAvailable,
    highVolumeReferrals: p.highVolumeReferrals,
    directReferral: p.directReferral,
    package: p.package,
    deadline: formatDate(p.deadline),
    deadlineTs: p.deadline ? new Date(p.deadline).getTime() : Infinity,
    ppo: p.ppo,
    hiringLoop: p.hiringLoop,
    skills: p.skills || [],
    description: p.content,
    pledge: p.pledge,
    tags: p.tags || [],
    images,
    pdf: pdf ? { url: pdf, title: `${role} · ${company}` } : undefined,
    applyLink: p.applyLink || p.link,
    applyLabel: p.applyLabel,
    views: p.views || 0,
    likes: p.likes || 0,
    liked: Boolean(p.isLiked),
    saved: Boolean(p.isSaved),
    recommendationScore: p.recommendationScore || 0,
    recommendationReason: p.recommendationReason || "",
    comments: (p.comments || []).map((c) => {
      const u = c.user && typeof c.user === "object" ? c.user : {};
      return {
        id: c._id,
        userId: u._id || (typeof c.user === "string" ? c.user : undefined),
        user: u.displayName || u.name || u.fullName || u.username || "User",
        tag: u.batch || "",
        text: c.text,
      };
    }),
  };
}

function usePosts(serverParams = {}) {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const paramsKey = useMemo(() => JSON.stringify(serverParams || {}), [serverParams]);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const parsedParams = JSON.parse(paramsKey);
        const res = await api.get("/posts/feed", {
          params: { mode: "recommended", page: 1, limit: 10, ...parsedParams },
          signal: controller.signal,
        });
        const data = res.data;
        const list = Array.isArray(data)
          ? data
          : data?.posts || data?.data || [];
        setJobs(list.map(mapPostToJob));
        setPage(1);
        setHasMore(Boolean(data?.hasMore));
      } catch (err) {
        if (err.code === "ERR_CANCELED" || err.name === "CanceledError") return;
        setError(
          err.response?.data?.message || err.message || "Something went wrong",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [reloadKey, paramsKey]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    try {
      setLoadingMore(true);
      const parsedParams = JSON.parse(paramsKey);
      const res = await api.get("/posts/feed", {
        params: { mode: "recommended", page: nextPage, limit: 10, ...parsedParams },
      });
      const data = res.data;
      const list = Array.isArray(data)
        ? data
        : data?.posts || data?.data || [];
      setJobs((prev) => {
        const seenIds = new Set(prev.map((j) => j.id));
        const nextItems = list.map(mapPostToJob).filter((j) => !seenIds.has(j.id));
        return [...prev, ...nextItems];
      });
      setPage(nextPage);
      setHasMore(Boolean(data?.hasMore));
    } catch (err) {
      console.error("Failed to load more posts:", err);
    } finally {
      setLoadingMore(false);
    }
  };

  return {
    jobs,
    setJobs,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    error,
    reload: () => setReloadKey((k) => k + 1),
  };
}

const REPORT_REASONS = [
  "Spam or misleading",
  "Fake or fraudulent job",
  "Asks for money / fees",
  "Inappropriate content",
  "Other",
];

/* -------------------------------------------------------------------------- */
/*  Icons — plain inline SVG, no external font/network dependency             */
/* -------------------------------------------------------------------------- */
function Icon({ name, className = "", filled = false }) {
  const base = {
    viewBox: "0 0 24 24",
    className,
    "aria-hidden": true,
  };
  const stroke = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  switch (name) {
    case "search":
    case "manage_search":
      return (
        <svg {...base} {...stroke}>
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
      );
    case "tune":
      return (
        <svg {...base} {...stroke}>
          <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0" />
          <circle cx="16" cy="6" r="2" />
          <circle cx="8" cy="12" r="2" />
          <circle cx="18" cy="18" r="2" />
        </svg>
      );
    case "verified":
      return (
        <svg
          {...base}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 13 4 4 10-10" />
        </svg>
      );
    case "verified_user":
      return (
        <svg {...base} {...stroke}>
          <path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6l-8-3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "more_vert":
      return (
        <svg {...base} viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="5.5" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="12" cy="18.5" r="1.7" />
        </svg>
      );
    case "link":
      return (
        <svg {...base} {...stroke}>
          <path d="M9.5 17H7a5 5 0 0 1 0-10h2.5" />
          <path d="M14.5 7H17a5 5 0 0 1 0 10h-2.5" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      );
    case "bookmark":
      return (
        <svg
          {...base}
          fill={filled ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 3.5h12a1 1 0 0 1 1 1V21l-7-4-7 4V4.5a1 1 0 0 1 1-1Z" />
        </svg>
      );
    case "flag":
      return (
        <svg {...base} {...stroke}>
          <path d="M5 21V4" />
          <path d="M5 4h11l-2 4 2 4H5" />
        </svg>
      );
    case "close":
      return (
        <svg {...base} {...stroke}>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      );
    case "school":
      return (
        <svg {...base} {...stroke}>
          <path d="m22 9-10-5L2 9l10 5 10-5Z" />
          <path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" />
        </svg>
      );
    case "favorite":
      return (
        <svg
          {...base}
          fill={filled ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20.8 5.6a5.2 5.2 0 0 0-7.4 0L12 7l-1.4-1.4a5.2 5.2 0 1 0-7.4 7.4L12 21.8l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z" />
        </svg>
      );
    case "chat_bubble":
    case "forum":
      return (
        <svg {...base} {...stroke}>
          <path d="M21 12a8 8 0 0 1-11.7 7.1L3 20.5l1.4-5.3A8 8 0 1 1 21 12Z" />
        </svg>
      );
    case "share":
      return (
        <svg {...base} {...stroke}>
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
        </svg>
      );
    case "visibility":
      return (
        <svg {...base} {...stroke}>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case "arrow_forward":
      return (
        <svg {...base} {...stroke}>
          <path d="M5 12h14" />
          <path d="m12 5 7 7-7 7" />
        </svg>
      );
    case "payments":
    case "account_balance_wallet":
      return (
        <svg {...base} {...stroke}>
          <path d="M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2Z" />
          <circle cx="16.5" cy="14.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "location_on":
      return (
        <svg {...base} {...stroke}>
          <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
      );
    case "event_available":
      return (
        <svg {...base} {...stroke}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
          <path d="m8.5 15.5 2 2 4-4" />
        </svg>
      );
    case "workspace_premium":
      return (
        <svg {...base} {...stroke}>
          <circle cx="12" cy="8" r="5" />
          <path d="m8.5 12.5-2 8 5.5-3 5.5 3-2-8" />
        </svg>
      );
    case "code":
      return (
        <svg {...base} {...stroke}>
          <path d="m9 18-6-6 6-6" />
          <path d="m15 6 6 6-6 6" />
        </svg>
      );
    case "unfold_more":
      return (
        <svg {...base} {...stroke}>
          <path d="m7 15 5 5 5-5" />
          <path d="m7 9 5-5 5 5" />
        </svg>
      );
    case "chevron_left":
      return (
        <svg {...base} {...stroke}>
          <path d="m15 18-6-6 6-6" />
        </svg>
      );
    case "chevron_right":
      return (
        <svg {...base} {...stroke}>
          <path d="m9 18 6-6-6-6" />
        </svg>
      );
    case "fullscreen":
      return (
        <svg {...base} {...stroke}>
          <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
        </svg>
      );
    case "download":
      return (
        <svg {...base} {...stroke}>
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 21h14" />
        </svg>
      );
    case "check_circle":
      return (
        <svg {...base} {...stroke}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.5 12.5 2.5 2.5 5-5" />
        </svg>
      );
    default:
      return null;
  }
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */
const cx = (...parts) => parts.filter(Boolean).join(" ");

const formatCount = (n) =>
  n >= 1000
    ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(".0", "")}k`
    : `${n}`;

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

// Snap any uploaded image to the closest supported portal aspect ratio:
// 16:9 (1.778), 3:2 (1.5), 1:1 (1.0), or 4:5 (0.8)
function detectStandardRatioClass(width, height) {
  if (!width || !height) return "heroRatio16x9";
  const r = width / height;
  if (r >= 1.63) return "heroRatio16x9";
  if (r >= 1.25) return "heroRatio3x2";
  if (r >= 0.9) return "heroRatio1x1";
  return "heroRatio4x5";
}

function useOutsideClick(ref, handler) {
  useEffect(() => {
    const listener = (e) => {
      if (ref.current && !ref.current.contains(e.target)) handler();
    };
    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);
    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
    };
  }, [ref, handler]);
}

function useMediaQuery(query) {
  const [matches, setMatches] = useState(
    () => window.matchMedia?.(query).matches ?? false,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

function isReferralJob(job) {
  return Boolean(
    job.referralAvailable ||
      job.directReferral ||
      job.highVolumeReferrals ||
      job.pledge,
  );
}

/* -------------------------------------------------------------------------- */
/*  Sidebar filter facets — every option and count below is derived from the  */
/*  jobs actually returned by the API. Nothing here is a hardcoded list; a    */
/*  section simply doesn't render if no job in the current data has a value  */
/*  for that field.                                                          */
/* -------------------------------------------------------------------------- */

// Extracts a numeric LPA figure from a free-text package string
// ("₹10-15 LPA", "12 LPA", "₹12,00,000 per annum"). Commas are stripped first
// so "60,000" is read as 60000, not "60" and "000".
function parsePackageValue(pkg) {
  if (!pkg) return null;
  const s = String(pkg).toLowerCase().replace(/,/g, "");
  const matches = s.match(/\d+(\.\d+)?/g);
  if (!matches) return null;
  const nums = matches.map(Number).filter((n) => !Number.isNaN(n));
  if (!nums.length) return null;
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  if (/lpa|lakh|lac/.test(s)) return avg;
  if (avg >= 1000) return avg / 100000; // plain annual rupees → LPA
  return avg;
}

// Monthly / hourly / weekly pay is a stipend, never an LPA package.
const isStipend = (job) =>
  job.type === "Internship" ||
  /month|\/\s*mo\b|\bpm\b|p\.m|stipend|week|hour|\bday\b/i.test(
    String(job.package || ""),
  );

function compensationTier(job) {
  if (isStipend(job)) return null; // keeps internship stipends out of LPA tiers
  const val = parsePackageValue(job.package);
  if (val == null) return null;
  if (val < 10) return "6 – 10 LPA (Standard Tier)";
  if (val < 15) return "10 – 15 LPA (Dream Tier)";
  return "15+ LPA (Super Dream)";
}

// Falls back to pulling a 4-digit year out of the eligibility text when the
// post has no explicit batch/graduationBatch field.
function extractBatch(job) {
  if (job.batch) return String(job.batch);
  const match = String(job.eligibility || "").match(/20\d{2}/);
  return match ? match[0] : null;
}

function engagementLabel(job) {
  if (!job.type) return null;
  return job.ppo ? `${job.type} + PPO` : job.type;
}

/* Shared width for banner, search row and cards while the filter panel is closed */
const NARROW_STYLE = { width: "100%", maxWidth: "77rem", margin: "0 auto" };

/* Sort options (shown in the sort card) */
const SORT_OPTIONS = [
  {
    value: "relevant",
    label: "Most Relevant",
    // desc: "Best match for your search, referrals & fresh posts",
  },
  { value: "recent", label: "Most Recent", /*desc: "Newest posts first" */},
  { value: "likes", label: "Most Popular",/* desc: "Most liked by the community" */},
  {
    value: "deadline",
    label: "Application Deadline",
    /*desc: "Closing soonest first",*/
  },
];

// Higher score = more relevant. Combines search match, referral availability,
// freshers-friendly, community likes and how recent the post is.
function relevanceScore(job, q) {
  let s = 0;
  if (q) {
    if (job.role?.toLowerCase().includes(q)) s += 5;
    if (job.company?.toLowerCase().includes(q)) s += 4;
    if (job.skills?.some((x) => x.toLowerCase().includes(q))) s += 3;
  }
  if (isReferralJob(job)) s += 3;
  if (job.freshers) s += 1;
  s += Math.min(job.likes || 0, 20) / 10;
  const days = (Date.now() - job.createdTs) / 86400000;
  s += Math.max(0, 3 - days / 10);
  return s;
}

/* Static fixed filter options so the sidebar stays consistent regardless of loaded posts */
const STATIC_DOMAINS = [
  "Software Engineering",
  "AI & Data Science",
  "Cloud & DevOps",
  "Cybersecurity",
  "UI/UX & Product",
  "Core Engineering",
  "Finance & FinTech",
  "Management & Consulting",
];

const STATIC_BATCHES = [
  "2020",
  "2021",
  "2022",
  "2023",
  "2024",
  "2025",
  "2026",
  "2027",
];

const STATIC_COMPS = [
  "6 – 10 LPA (Standard Tier)",
  "10 – 15 LPA (Dream Tier)",
  "15+ LPA (Super Dream)",
  "Stipend / Internship",
];

const STATIC_LOCATIONS = [
  "Chennai",
  "Bengaluru",
  "Hyderabad",
  "Pune",
  "Mumbai",
  "Delhi NCR",
  "Remote",
];

const STATIC_ENGAGEMENTS = [
  "Full-time",
  "Internship",
  "Internship + PPO",
  "Part-time",
  "Contract",
];

const STATIC_EXPERIENCE = [
  "Fresher (0-1 yrs)",
  "Junior (1-3 yrs)",
  "Mid-Level (3-5 yrs)",
  "Senior (5+ yrs)",
];

/* Filter state helpers */
const EMPTY_FILTERS = () => ({
  referralOnly: false,
  freshersOnly: false,
  remoteOnly: false,
  domains: new Set(),
  batch: null,
  comps: new Set(),
  location: null,
  engagement: null,
  experience: null,
});

const countActive = (f) =>
  (f.referralOnly ? 1 : 0) +
  (f.freshersOnly ? 1 : 0) +
  (f.remoteOnly ? 1 : 0) +
  f.domains.size +
  (f.batch ? 1 : 0) +
  f.comps.size +
  (f.location ? 1 : 0) +
  (f.engagement ? 1 : 0) +
  (f.experience ? 1 : 0);

const toggleInSet = (set, v) => {
  const next = new Set(set);
  if (next.has(v)) next.delete(v);
  else next.add(v);
  return next;
};

// Aggregates jobs into { value, count } facet options, most common first.
function useFacetCounts(jobs, getValue) {
  return useMemo(() => {
    const map = new Map();
    jobs.forEach((job) => {
      const v = getValue(job);
      if (!v) return;
      map.set(v, (map.get(v) || 0) + 1);
    });
    return [...map.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count);
  }, [jobs, getValue]);
}

/* -------------------------------------------------------------------------- */
/*  Toast                                                                     */
/* -------------------------------------------------------------------------- */
function useToast() {
  const [toast, setToast] = useState({ show: false, message: "" });
  const timerRef = useRef(null);

  const showToast = (message) => {
    clearTimeout(timerRef.current);
    setToast({ show: true, message });
    timerRef.current = setTimeout(
      () => setToast({ show: false, message }),
      2600,
    );
  };

  const Toast = () => null;

  return { showToast, Toast };
}

/* -------------------------------------------------------------------------- */
/*  Report modal                                                              */
/* -------------------------------------------------------------------------- */
function ReportModal({ onClose, onSubmit }) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [otherNote, setOtherNote] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 10);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const close = () => {
    setVisible(false);
    setTimeout(onClose, 180);
  };

  return createPortal(
    <div
      className={styles.reportOverlay}
      onPointerDown={(e) => {
        e.currentTarget.dataset.pressedBackdrop = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          e.currentTarget.dataset.pressedBackdrop === "true"
        ) {
          close();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Report opportunity"
    >
      <div
        className={cx(styles.reportModal, visible && styles.reportModalVisible)}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.reportHeader}>
          <div className={styles.reportHeaderLeft}>
            <div className={styles.reportIconWrap}>
              <Icon name="flag" className={styles.icon20} />
            </div>
            <div>
              <h3 className={styles.reportTitle}>Report Opportunity</h3>
              <p className={styles.reportSubtitle}>
                Flag inappropriate, expired, or fraudulent postings
              </p>
            </div>
          </div>
          <button
            onClick={close}
            aria-label="Close"
            className={styles.reportCloseBtn}
          >
            <Icon name="close" className={styles.icon20} />
          </button>
        </div>

        <div className={styles.reportReasons}>
          {REPORT_REASONS.map((r) => (
            <label key={r} className={styles.reportReasonLabel}>
              <input
                type="radio"
                name="report-reason"
                value={r}
                checked={reason === r}
                onChange={() => setReason(r)}
                className={styles.reportRadio}
              />
              <span className={styles.reportReasonText}>{r}</span>
            </label>
          ))}

          {reason === "Other" && (
            <textarea
              value={otherNote}
              onChange={(e) => setOtherNote(e.target.value)}
              rows={2}
              placeholder="Tell us more about the issue..."
              autoFocus
              className={styles.reportTextarea}
            />
          )}
        </div>

        <div className={styles.reportFooter}>
          <button onClick={close} className={styles.reportCancelBtn}>
            Cancel
          </button>
          <button
            disabled={reason === "Other" && !otherNote.trim()}
            onClick={() =>
              onSubmit(
                reason === "Other" ? { reason, note: otherNote } : { reason },
              )
            }
            className={styles.reportSubmitBtn}
          >
            Submit Report
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */
/*  Share modal                                                               */
/*  `conversations` should come from your chat/DM API:                        */
/*  [{ id, name, tag, avatar, isGroup, lastMessageAt (ms timestamp) }]        */
/*  Until that is wired up, the list is empty and "More" (native share /      */
/*  copy link) still works.                                                   */
/* -------------------------------------------------------------------------- */
function ShareModal({ job, conversations = [], onClose, onSend, showToast }) {
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const inputRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 10);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (window.matchMedia?.("(pointer: fine)").matches) {
      inputRef.current?.focus();
    }
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const close = () => {
    setVisible(false);
    setTimeout(onClose, 180);
  };

  const sorted = useMemo(
    () =>
      [...conversations].sort(
        (a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0),
      ),
    [conversations],
  );
  const filtered = sorted.filter((c) =>
    c.name.toLowerCase().includes(query.toLowerCase().trim()),
  );

  const shareUrl = `${window.location.origin}${window.location.pathname}#job-${job.id}`;
  const shareText = `${job.alumni.name} shared a job opening: ${job.role} at ${job.company}`;

  const toggleSelect = (contact) => {
    setSelectedIds((ids) =>
      ids.includes(contact.id)
        ? ids.filter((id) => id !== contact.id)
        : [...ids, contact.id],
    );
  };

  const handleShareSelected = () => {
    if (selectedIds.length === 0) return;
    const chosen = conversations.filter((c) => selectedIds.includes(c.id));
    chosen.forEach((c) => onSend?.(c, job));
    showToast(
      chosen.length === 1
        ? `Sent to ${chosen[0].name}`
        : `Sent to ${chosen.length} people`,
    );
    close();
  };

  const openMore = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${job.role} at ${job.company}`,
          text: shareText,
          url: shareUrl,
        });
        api.post(`/posts/${job.id}/share`).catch(() => {});
        close();
      } catch (err) {
        if (err?.name !== "AbortError") {
          console.error("Share failed:", err);
          showToast("Couldn't open the share sheet");
        }
      }
      return;
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement("textarea");
        ta.value = shareUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast("Link copied to clipboard");
    } catch {
      showToast("Sharing isn't supported on this browser");
    }
    close();
  };

  return createPortal(
    <div
      className={styles.shareOverlay}
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label="Share opportunity"
    >
      <div
        className={cx(styles.shareSheet, visible && styles.shareSheetVisible)}
        style={{
          maxHeight: "min(85dvh, 640px)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.shareDragHandle}>
          <span className={styles.shareDragHandleBar} />
        </div>

        <div className={styles.shareHeader}>
          <div className={styles.shareHeaderInfo}>
            <h3 className={styles.shareTitle}>Share</h3>
            <p className={styles.shareSubtitle}>
              {job.role} · {job.company}
            </p>
          </div>
          <button
            onClick={close}
            aria-label="Close"
            className={styles.shareCloseBtn}
          >
            <Icon name="close" className={styles.icon20} />
          </button>
        </div>

        <div className={styles.shareSearchWrap}>
          <div className={styles.shareSearchBox}>
            <Icon name="search" className={styles.shareSearchIcon} />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people..."
              className={styles.shareSearchInput}
            />
          </div>
        </div>

        <div className={styles.shareContactsWrap}>
          {!query && filtered.length > 0 && (
            <p className={styles.shareRecentLabel}>Recent</p>
          )}
          {filtered.length === 0 ? (
            <p className={styles.shareEmptyText}>
              {conversations.length === 0
                ? "No recent chats. Use More to share elsewhere."
                : "No one found."}
            </p>
          ) : (
            <div className={styles.shareGrid}>
              {filtered.map((c) => {
                const selected = selectedIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    onClick={() => toggleSelect(c)}
                    className={styles.shareContactBtn}
                  >
                    <div
                      className={cx(
                        styles.shareAvatar,
                        c.isGroup && styles.shareAvatarGroup,
                        selected && styles.shareAvatarSelected,
                      )}
                    >
                      {c.isGroup ? (
                        <Icon name="forum" className={styles.icon24} />
                      ) : (
                        initials(c.name)
                      )}
                      {selected && (
                        <span className={styles.shareSelectedBadge}>
                          <Icon name="verified" className={styles.icon12} />
                        </span>
                      )}
                    </div>
                    <span className={styles.shareContactName}>
                      {c.name.split(" ")[0]}
                    </span>
                    <span className={styles.shareContactMeta}>
                      {selected ? "Selected" : timeAgo(c.lastMessageAt)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className={styles.shareFooter}>
          <button
            onClick={handleShareSelected}
            disabled={selectedIds.length === 0}
            className={styles.shareBtn}
          >
            <Icon name="share" className={styles.icon16} />
            {selectedIds.length > 0 ? `Share (${selectedIds.length})` : "Share"}
          </button>
          <button onClick={openMore} className={styles.moreBtn}>
            <Icon name="more_vert" className={styles.icon16} /> More
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */
/*  Metadata pill                                                             */
/* -------------------------------------------------------------------------- */
function MetaPill({ icon, label, value }) {
  if (!value) return null;
  return (
    <div className={styles.metaPill}>
      <Icon name={icon} className={styles.metaPillIcon} />
      <div className={styles.metaPillTextWrap}>
        <span className={styles.metaPillLabel}>{label}</span>
        <span className={styles.metaPillValue}>{value}</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  PDF document viewer                                                       */
/* -------------------------------------------------------------------------- */
function PdfPage({ pdf, pageNumber }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    let task = null;

    (async () => {
      const page = await pdf.getPage(pageNumber);
      if (cancelled || !canvasRef.current) return;

      const canvas = canvasRef.current;
      const base = page.getViewport({ scale: 1 });
      const cssWidth = canvas.parentElement.clientWidth || 800;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.min(cssWidth * dpr, 1600) / base.width;
      const viewport = page.getViewport({ scale });

      const off = document.createElement("canvas");
      off.width = viewport.width;
      off.height = viewport.height;
      task = page.render({
        canvasContext: off.getContext("2d"),
        viewport,
      });
      try {
        await task.promise;
      } catch {
        return;
      }
      if (cancelled) return;
      canvas.width = off.width;
      canvas.height = off.height;
      canvas.getContext("2d").drawImage(off, 0, 0);
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, pageNumber]);

  return <canvas ref={canvasRef} className={styles.pdfCanvas} />;
}

function PdfStage({ pdf, error, page, numPages, onGo, className, style }) {
  const touchX = useRef(null);

  return (
    <div
      className={cx(styles.pdfStage, className)}
      style={style}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") onGo(1);
        if (e.key === "ArrowLeft") onGo(-1);
      }}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 45) onGo(dx < 0 ? 1 : -1);
      }}
    >
      {error ? (
        <div className={styles.pdfState}>Couldn't load this document</div>
      ) : !pdf ? (
        <div className={styles.pdfState}>
          <span className={styles.pdfSpinner} />
        </div>
      ) : (
        <PdfPage pdf={pdf} pageNumber={page} />
      )}

      {pdf && page > 1 && (
        <button
          aria-label="Previous page"
          onClick={() => onGo(-1)}
          className={cx(styles.pdfNav, styles.pdfNavPrev)}
        >
          <Icon name="chevron_left" className={styles.icon20} />
        </button>
      )}
      {pdf && page < numPages && (
        <button
          aria-label="Next page"
          onClick={() => onGo(1)}
          className={cx(styles.pdfNav, styles.pdfNavNext)}
        >
          <Icon name="chevron_right" className={styles.icon20} />
        </button>
      )}
    </div>
  );
}

function PdfLightbox({
  title,
  src,
  pdf,
  error,
  page,
  numPages,
  onGo,
  onClose,
}) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onGo(1);
      if (e.key === "ArrowLeft") onGo(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, onGo]);

  return createPortal(
    <div
      className={styles.pdfLightbox}
      style={{ zIndex: 2000 }}
      role="dialog"
      aria-modal="true"
    >
      <div className={styles.pdfLightboxBar}>
        <span className={styles.pdfLightboxTitle}>{title}</span>
        <span className={styles.pdfCount}>
          {page} / {numPages}
        </span>
        <a
          href={src}
          download
          onClick={(e) => {
            if (Capacitor.isNativePlatform()) {
              e.preventDefault();
              openOrDownloadUrl(src);
            }
          }}
          className={styles.pdfIconBtn}
          aria-label="Download"
        >
          <Icon name="download" className={styles.icon20} />
        </a>
        <button
          onClick={onClose}
          aria-label="Close"
          className={styles.pdfIconBtn}
        >
          <Icon name="close" className={styles.icon20} />
        </button>
      </div>
      <div className={styles.pdfLightboxBody}>
        <iframe
          src={
            !Capacitor.isNativePlatform() && isPdfUrl(src)
              ? `${src}#toolbar=1&navpanes=0`
              : `https://docs.google.com/gview?url=${encodeURIComponent(String(src || "").split("#")[0])}&embedded=true`
          }
          title={title}
          style={{
            width: "100%",
            height: "100%",
            minHeight: "82vh",
            border: "none",
            background: "#ffffff",
          }}
        />
      </div>
    </div>,
    document.body,
  );
}

function PdfViewer({ src, title }) {
  const [expanded, setExpanded] = useState(false);

  const cleanSrc = String(src || "").split("#")[0];
  const viewerSrc =
    !Capacitor.isNativePlatform() && isPdfUrl(cleanSrc)
      ? `${cleanSrc}#toolbar=0&navpanes=0&scrollbar=0`
      : `https://docs.google.com/gview?url=${encodeURIComponent(cleanSrc)}&embedded=true`;

  return (
    <div className={styles.pdfWrap}>
      <iframe
        src={viewerSrc}
        title={title}
        style={{
          width: "100%",
          height: "460px",
          border: "none",
          display: "block",
          background: "#ffffff",
        }}
      />
      <div className={styles.pdfBar}>
        <span className={styles.pdfTitle}>{title}</span>
        <a
          href={src}
          download
          onClick={(e) => {
            if (Capacitor.isNativePlatform()) {
              e.preventDefault();
              openOrDownloadUrl(src);
            }
          }}
          className={styles.pdfIconBtn}
          aria-label="Download Document"
        >
          <Icon name="download" className={styles.icon18} />
        </a>
        <button
          onClick={() => setExpanded(true)}
          aria-label="Open fullscreen"
          className={styles.pdfIconBtn}
        >
          <Icon name="fullscreen" className={styles.icon18} />
        </button>
      </div>

      {expanded && (
        <PdfLightbox
          title={title}
          src={src}
          pdf={null}
          error={false}
          page={1}
          numPages={1}
          onGo={() => {}}
          onClose={() => setExpanded(false)}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Image lightbox: fullscreen image, X at top, pinch / double-tap to zoom    */
/* -------------------------------------------------------------------------- */
function ImageLightbox({ images, index, onChange, onClose, alt }) {
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const [animate, setAnimate] = useState(false);
  const stageRef = useRef(null);
  const g = useRef({});
  const viewRef = useRef(view);
  viewRef.current = view;
  const multiple = images.length > 1;

  const go = (d) => onChange((index + d + images.length) % images.length);

  // reset zoom whenever the image changes
  useEffect(() => {
    setView({ s: 1, x: 0, y: 0 });
    g.current = {};
  }, [index]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (multiple && e.key === "ArrowRight")
        onChange((index + 1) % images.length);
      if (multiple && e.key === "ArrowLeft")
        onChange((index - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [index, images.length, multiple, onChange, onClose]);

  // keep the zoomed image from being dragged fully out of view
  const clamp = (s, x, y) => {
    const el = stageRef.current;
    const w = el?.clientWidth || 0;
    const h = el?.clientHeight || 0;
    const mx = (w * (s - 1)) / 2;
    const my = (h * (s - 1)) / 2;
    return {
      s,
      x: Math.max(-mx, Math.min(mx, x)),
      y: Math.max(-my, Math.min(my, y)),
    };
  };

  const dist = (t) =>
    Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  const onTouchStart = (e) => {
    setAnimate(false);
    const t = e.touches;
    const v = viewRef.current;
    if (t.length === 2) {
      g.current = { mode: "pinch", d0: dist(t), s0: v.s, x0: v.x, y0: v.y };
    } else if (t.length === 1) {
      g.current = {
        lastTap: g.current.lastTap,
        mode: v.s > 1 ? "pan" : "swipe",
        sx: t[0].clientX,
        sy: t[0].clientY,
        x0: v.x,
        y0: v.y,
        moved: false,
      };
    }
  };

  const onTouchMove = (e) => {
    const t = e.touches;
    const c = g.current;
    if (c.mode === "pinch" && t.length === 2) {
      const s = Math.min(5, Math.max(1, (c.s0 * dist(t)) / c.d0));
      setView(clamp(s, c.x0, c.y0));
    } else if (t.length === 1 && c.sx != null) {
      const dx = t[0].clientX - c.sx;
      const dy = t[0].clientY - c.sy;
      if (Math.abs(dx) + Math.abs(dy) > 8) c.moved = true;
      if (c.mode === "pan") {
        setView(clamp(viewRef.current.s, c.x0 + dx, c.y0 + dy));
      }
    }
  };

  const onTouchEnd = (e) => {
    const c = g.current;

    // one finger left after a pinch: carry on as a pan
    if (e.touches.length === 1) {
      const v = viewRef.current;
      g.current = {
        mode: v.s > 1 ? "pan" : "swipe",
        sx: e.touches[0].clientX,
        sy: e.touches[0].clientY,
        x0: v.x,
        y0: v.y,
        moved: true,
      };
      return;
    }
    if (e.touches.length > 0) return;

    const t = e.changedTouches[0];

    // swipe to change image (only when not zoomed)
    if (c.mode === "swipe" && multiple) {
      const dx = t.clientX - c.sx;
      const dy = t.clientY - c.sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
        go(dx < 0 ? 1 : -1);
        g.current = {};
        return;
      }
    }

    // double tap: toggle zoom
    if ((c.mode === "swipe" || c.mode === "pan") && !c.moved) {
      const now = Date.now();
      if (now - (c.lastTap || 0) < 300) {
        setAnimate(true);
        setView(
          viewRef.current.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.5, x: 0, y: 0 },
        );
        g.current = {};
      } else {
        g.current = { lastTap: now };
      }
      return;
    }

    // snap back to fit if pinched out to (almost) 1x
    if (viewRef.current.s < 1.02) setView({ s: 1, x: 0, y: 0 });
    g.current = {};
  };

  // desktop: mouse wheel zoom
  const onWheel = (e) => {
    setAnimate(false);
    const v = viewRef.current;
    const s = Math.min(5, Math.max(1, v.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    setView(clamp(s, v.x, v.y));
  };

  return createPortal(
    <div
      className={styles.imgLightbox}
      style={{ zIndex: 2000 }}
      role="dialog"
      aria-modal="true"
    >
      <div className={styles.imgLightboxBar}>
        {multiple ? (
          <span className={styles.imgLightboxCount}>
            {index + 1} / {images.length}
          </span>
        ) : (
          <span />
        )}
        <button
          onClick={onClose}
          aria-label="Close"
          className={styles.imgLightboxClose}
        >
          <Icon name="close" className={styles.icon24} />
        </button>
      </div>

      <div
        ref={stageRef}
        className={styles.imgLightboxStage}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onWheel={onWheel}
      >
        <img
          src={images[index]}
          alt={alt}
          draggable={false}
          className={styles.imgLightboxImg}
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`,
            transition: animate ? "transform 0.2s ease" : "none",
          }}
        />
      </div>

      {multiple && (
        <>
          <button
            aria-label="Previous image"
            onClick={() => go(-1)}
            className={cx(styles.imgNav, styles.imgNavPrev)}
          >
            <Icon name="chevron_left" className={styles.icon20} />
          </button>
          <button
            aria-label="Next image"
            onClick={() => go(1)}
            className={cx(styles.imgNav, styles.imgNavNext)}
          >
            <Icon name="chevron_right" className={styles.icon20} />
          </button>
        </>
      )}
    </div>,
    document.body,
  );
}

function ExpandableDescription({ text }) {
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const pRef = useRef(null);

  useEffect(() => {
    const check = () => {
      const el = pRef.current;
      if (!el || expanded) return;
      setCanExpand(el.scrollHeight > el.clientHeight + 2);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [text, expanded]);

  if (!text) return null;

  return (
    <>
      <p
        ref={pRef}
        className={cx(
          styles.descriptionText,
          !expanded && styles.descriptionClamped,
        )}
      >
        {text}
      </p>
      {(canExpand || expanded) && (
        <button
          type="button"
          className={styles.readMoreBtn}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Job card                                                                  */
/* -------------------------------------------------------------------------- */
function CommentText({ text }) {
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      if (!expanded) setOverflowing(el.scrollHeight > el.clientHeight + 1);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [text, expanded]);

  return (
    <>
      <p
        ref={ref}
        className={cx(styles.commentText, !expanded && styles.commentTextClamped)}
      >
        {text}
      </p>
      {(overflowing || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={styles.commentMoreBtn}
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </>
  );
}

function JobCard({ job, conversations, onReport, onDeletePost, showToast }) {
  const navigate = useNavigate();
  const currentUser = getUser();
  const myId = currentUser?.id || currentUser?._id;
  const isAdmin =
    String(getRole() || currentUser?.role || "").toUpperCase() === "ADMIN";
  const role = String(getRole() || currentUser?.role || "STUDENT").toUpperCase();
  const openAuthor = () => {
    if (!job.alumni.id) return;
    const base = role === "ADMIN" ? "/admin" : role === "ALUMNI" ? "/alumni" : "/student";
    navigate(`${base}/profile/${encodeURIComponent(job.alumni.id)}`);
  };
  const [liked, setLiked] = useState(Boolean(job.liked));
  const [likes, setLikes] = useState(job.likes);
  const [saved, setSaved] = useState(Boolean(job.saved));
  const [comments, setComments] = useState(job.comments || []);
  const [showComments, setShowComments] = useState(false);
  const [draft, setDraft] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const [ratioClass, setRatioClass] = useState("heroRatio16x9");

  // Image carousel (shown when a post has 2+ images)
  const images = job.images || [];
  const [imgIndex, setImgIndex] = useState(0);
  const currentImage = images[imgIndex] || null;
  const hasMultiple = images.length > 1;
  useEffect(() => {
    setPortrait(false);
    setRatioClass("heroRatio16x9");
  }, [imgIndex]);
  const imgTouchX = useRef(null);
  const swipedRef = useRef(false); // true when the last touch was a swipe, not a tap
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const goImage = (d) =>
    setImgIndex((i) => (i + d + images.length) % images.length);

  // Landscape/square images are shown at their natural size (no cropping).
  const fullImage = Boolean(currentImage) && !portrait;

  const menuRef = useRef(null);
  useOutsideClick(menuRef, () => setMenuOpen(false));

  const cardRef = useRef(null);
  const commentInputRef = useRef(null);
  useEffect(() => {
    if (!showComments) return;
    const handler = (e) => {
      const inputFocused =
        commentInputRef.current &&
        document.activeElement === commentInputRef.current;
      if (inputFocused) return;

      if (cardRef.current && !cardRef.current.contains(e.target)) {
        const anchor = e.target;
        const topBefore = anchor.getBoundingClientRect().top;

        flushSync(() => setShowComments(false));

        const delta = anchor.getBoundingClientRect().top - topBefore;
        if (delta) {
          window.scrollBy({ top: delta, left: 0, behavior: "instant" });
        }
      }
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [showComments]);

  const toggleLike = async () => {
    const prevLiked = liked;
    const prevLikes = likes;
    setLiked(!prevLiked);
    setLikes(prevLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1);
    try {
      const res = await api.post("/posts/like/toggle", { postId: job.id });
      if (typeof res.data?.liked === "boolean") setLiked(res.data.liked);
      if (typeof res.data?.likes === "number") setLikes(res.data.likes);
    } catch (err) {
      setLiked(prevLiked);
      setLikes(prevLikes);
      showToast(err.response?.data?.message || "Failed to update like");
    }
  };

  const copyLink = () => {
    const url = `${window.location.origin}${window.location.pathname}#job-${job.id}`;
    navigator.clipboard?.writeText(url);
    api.post(`/posts/${job.id}/share`).catch(() => {});
    showToast(`Link copied for ${job.company} ${job.role}`);
    setMenuOpen(false);
  };

  const handleShare = () => {
    setShareOpen(true);
    api.post(`/posts/${job.id}/view`).catch(() => {});
  };

  const toggleBookmark = async () => {
    const prevSaved = saved;
    setSaved(!prevSaved);
    setMenuOpen(false);
    try {
      const res = await api.post(`/posts/${job.id}/save`);
      const nextSaved = Boolean(res.data?.saved);
      setSaved(nextSaved);
      showToast(
        nextSaved
          ? "Post saved to your profile"
          : "Removed from saved posts",
      );
    } catch (err) {
      setSaved(prevSaved);
      showToast(err.response?.data?.message || "Failed to save post");
    }
  };

  const addComment = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    try {
      const res = await api.post("/posts/comments", {
        postId: job.id,
        text,
      });
      const created = res.data?.comment;
      const u = created?.user && typeof created.user === "object" ? created.user : {};
      setComments((c) => [
        ...c,
        {
          id: created?._id || Date.now(),
          userId: u._id || myId,
          user: u.displayName || u.name || u.username || "You",
          tag: "",
          text: created?.text || text,
        },
      ]);
      setDraft("");
      showToast("Comment published to alumni thread");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to publish comment");
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await api.delete("/posts/comments", {
        data: { postId: job.id, commentId },
      });
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      showToast("Comment deleted");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to delete comment");
    }
  };

  return (
    <article ref={cardRef} id={`job-${job.id}`} className={styles.jobCard}>
      {/* ---------- Alumni header ---------- */}
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderLeft}>
          <button type="button" className={styles.avatarWrap} onClick={openAuthor} disabled={!job.alumni.id} aria-label={`Open ${job.alumni.name}'s profile`}>
            {job.alumni.avatar ? (
              <img
                src={job.alumni.avatar}
                alt={job.alumni.name}
                className={styles.avatarImg}
              />
            ) : (
              <div className={styles.avatarFallback}>
                {initials(job.alumni.name)}
              </div>
            )}
          </button>
          <div className={styles.alumniInfo}>
            <div className={styles.alumniNameRow}>
              <button type="button" className={styles.alumniName} onClick={openAuthor} disabled={!job.alumni.id}>{job.alumni.name}</button>
              {job.alumni.batch && (
                <span className={styles.batchTag}>{job.alumni.batch}</span>
              )}
              {job.postedAgo && (
                <span className={styles.postedAgo}>· {job.postedAgo}</span>
              )}
            </div>
            <div className={styles.authorWork}>{[...new Set([job.alumni.designation, job.alumni.company, job.alumni.role].filter(Boolean))].join(" · ")}</div>
          </div>
        </div>

        <div className={styles.menuWrap} ref={menuRef}>
          <button
            aria-label="Card options"
            onClick={() => setMenuOpen((v) => !v)}
            className={styles.menuBtn}
          >
            <Icon name="more_vert" className={styles.icon20} />
          </button>
          {menuOpen && (
            <div className={styles.menuDropdown}>
              <button onClick={copyLink} className={styles.menuItem}>
                <Icon name="link" className={styles.icon18} /> Copy Link
              </button>
              <button onClick={toggleBookmark} className={styles.menuItem}>
                <Icon
                  name="bookmark"
                  className={cx(
                    "h-[18px] w-[18px]",
                    saved && styles.bookmarkActive,
                  )}
                  filled={saved}
                />{" "}
                Bookmark
              </button>
              {onDeletePost ? (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onDeletePost(job.id);
                  }}
                  className={cx(styles.menuItem, styles.menuItemDanger)}
                >
                  <Icon name="close" className={styles.icon18} /> Delete Post
                </button>
              ) : (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setReportOpen(true);
                  }}
                  className={cx(styles.menuItem, styles.menuItemDanger)}
                >
                  <Icon name="flag" className={styles.icon18} /> Report Post
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ---------- Hero banner / PDF document ---------- */}
      {job.pdf ? (
        <PdfViewer
          src={job.pdf.url}
          title={job.pdf.title || `${job.role} · ${job.company}`}
        />
      ) : currentImage ? (
        <div
          className={cx(
            styles.heroBanner,
            currentImage && styles[ratioClass],
          )}
          onTouchStart={(e) => {
            imgTouchX.current = e.touches[0].clientX;
            swipedRef.current = false;
          }}
          onTouchEnd={(e) => {
            if (imgTouchX.current == null || !hasMultiple) return;
            const dx = e.changedTouches[0].clientX - imgTouchX.current;
            imgTouchX.current = null;
            if (Math.abs(dx) > 45) {
              swipedRef.current = true;
              goImage(dx < 0 ? 1 : -1);
            }
          }}
        >
          <img
            key={currentImage}
            src={currentImage}
            alt={`${job.company} workplace`}
            loading="lazy"
            onClick={() => {
              if (swipedRef.current) {
                swipedRef.current = false;
                return;
              }
              setLightboxOpen(true);
            }}
            onLoad={(e) => {
              const { naturalWidth, naturalHeight } = e.currentTarget;
              setPortrait(naturalHeight > naturalWidth);
              setRatioClass(
                detectStandardRatioClass(naturalWidth, naturalHeight),
              );
            }}
            className={cx(
              styles.heroImg,
              portrait && styles.heroImgContain,
            )}
          />
          <div
            className={styles.heroOverlay}
            style={fullImage ? { display: "none" } : undefined}
          />

          {hasMultiple && (
            <>
              <span className={styles.imgCount}>
                {imgIndex + 1} / {images.length}
              </span>
              <button
                aria-label="Previous image"
                onClick={() => goImage(-1)}
                className={cx(styles.imgNav, styles.imgNavPrev)}
              >
                <Icon name="chevron_left" className={styles.icon20} />
              </button>
              <button
                aria-label="Next image"
                onClick={() => goImage(1)}
                className={cx(styles.imgNav, styles.imgNavNext)}
              >
                <Icon name="chevron_right" className={styles.icon20} />
              </button>
            </>
          )}
        </div>
      ) : null}

      {/* ---------- Body ---------- */}
      <div className={styles.cardBody}>
        {job.isAnnouncement && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              padding: "12px 14px",
              borderRadius: "14px",
              background: "linear-gradient(135deg, #fbf3e4 0%, #fffdf9 100%)",
              border: "1px solid #eadfd5",
              borderLeft: "4px solid #800000",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "3px 10px",
                  borderRadius: "999px",
                  background: "#800000",
                  color: "#ffd42a",
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "0.03em",
                  textTransform: "uppercase",
                }}
              >
                <Megaphone size={12} />
                <span>Official Announcement</span>
              </span>
            </div>
            {job.title && (
              <h3 className={styles.heroRoleHeading} style={{ margin: 0 }}>
                {job.title}
              </h3>
            )}
          </div>
        )}

        {!job.isAnnouncement && !job.pdf && (job.company || job.role) && (
          <div className={styles.heroBottomBar}>
            <div className={styles.heroTitleBlock}>
              {job.role && (
                <div className={styles.heroRoleRow}>
                  <span className={styles.heroRoleIcon} aria-hidden="true">
                    <Briefcase size={15} />
                  </span>
                  <h3 className={styles.heroRoleHeading}>{job.role}</h3>
                </div>
              )}
              {job.company && (
                <div className={styles.heroCompanyBadge}>
                  <Building2 size={13} aria-hidden="true" />
                  <span>{job.company}</span>
                </div>
              )}
            </div>
            {(job.directReferral || job.highVolumeReferrals) && (
              <div className={styles.heroReferralPill}>
                <Icon
                  name="verified_user"
                  className={styles.heroReferralIcon}
                />
                {job.directReferral || "Velammal Exclusive Priority"}
              </div>
            )}
          </div>
        )}

        {(job.type ||
          job.freshers ||
          job.remote ||
          job.referralAvailable ||
          job.highVolumeReferrals) && (
          <div className={styles.heroBadges}>
            {job.type && <span className={styles.badge}>{job.type}</span>}
            {job.freshers && (
              <span className={cx(styles.badge, styles.badgeFreshers)}>
                Freshers Welcome
              </span>
            )}
            {job.remote && (
              <span className={cx(styles.badge, styles.badgeRemote)}>
                Remote Eligible
              </span>
            )}
            {job.referralAvailable && (
              <span className={cx(styles.badge, styles.badgeReferral)}>
                Referral Available
              </span>
            )}
            {job.highVolumeReferrals && (
              <span className={cx(styles.badge, styles.badgeHighVolume)}>
                High Volume Referrals
              </span>
            )}
          </div>
        )}
        {job.directReferral && (
          <div className={styles.pledgeBox}>
            <Icon name="verified_user" className={styles.pledgeIcon} />
            <p className={styles.pledgeText}>
              <strong className={styles.pledgeStrong}>
                Referral contact:{" "}
              </strong>
              {job.directReferral}
            </p>
          </div>
        )}
        {job.pledge && (
          <div className={styles.pledgeBox}>
            <Icon name="school" className={styles.pledgeIcon} />
            <p className={styles.pledgeText}>
              <strong className={styles.pledgeStrong}>
                Alumni Referral Pledge:{" "}
              </strong>
              {job.pledge}
            </p>
          </div>
        )}


        {job.description && <ExpandableDescription text={job.description} />}

        {job.tags?.length > 0 && (
          <div className={styles.tagsRow}>
            {job.tags.map((t) => (
              <span key={t}>#{t}</span>
            ))}
          </div>
        )}

        <div className={styles.metaGrid}>
          <MetaPill
            icon="payments"
            label="Package"
            value={job.type !== "Internship" ? job.package : null}
          />
          <MetaPill
            icon="account_balance_wallet"
            label="Stipend"
            value={job.type === "Internship" ? job.package : null}
          />
          <MetaPill icon="location_on" label="Location" value={job.location} />
          <MetaPill
            icon="event_available"
            label="Deadline"
            value={job.deadline}
          />
          <MetaPill icon="school" label="Eligibility" value={job.eligibility} />
          <MetaPill
            icon="workspace_premium"
            label="PPO Conversion"
            value={job.ppo}
          />
          <MetaPill icon="code" label="Hiring Loop" value={job.hiringLoop} />
        </div>

        {job.skills?.filter((s) => !(job.isAnnouncement && /official announcement/i.test(String(s)))).length > 0 && (
          <div className={styles.skillsRow}>
            <span className={styles.skillsLabel}>Skills:</span>
            {job.skills
              .filter((s) => !(job.isAnnouncement && /official announcement/i.test(String(s))))
              .map((s) => (
                <span key={s} className={styles.skillChip}>
                  {s}
                </span>
              ))}
          </div>
        )}

        {job.applyLink && (
          <div className={styles.ctaWrap}>
            <a
              href={job.applyLink}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.ctaBtn}
            >
              <span>{job.isAnnouncement ? (job.applyLabel || "Open Announcement Link") : (job.applyLabel || "Apply Now")}</span>
              <Icon name="arrow_forward" className={styles.ctaIcon} />
            </a>
          </div>
        )}
      </div>

      {/* ---------- Social footer ---------- */}
      <div className={styles.socialFooter}>
        <div className={styles.socialLeft}>
          <button onClick={toggleLike} className={styles.likeBtn}>
            <Icon
              name="favorite"
              className={cx(styles.likeIcon, liked && styles.likeIconActive)}
              filled={liked}
            />
            <span className={styles.socialCount}>{likes}</span>
          </button>
          <button
            onClick={() => setShowComments((v) => !v)}
            className={styles.commentBtn}
          >
            <Icon name="chat_bubble" className={styles.icon20} />
            <span className={styles.socialCount}>{comments.length}</span>
          </button>
          <button onClick={handleShare} className={styles.shareCardBtn}>
            <Icon name="share" className={styles.icon20} />
            <span className={styles.shareLabel}>Share</span>
          </button>
        </div>
        <div className={styles.socialRight}>
          <div className={styles.viewsInfo}>
            <Icon name="visibility" className={styles.icon18} />
            <span>{formatCount(job.views)} views</span>
          </div>
          <button
            onClick={toggleBookmark}
            title="Save Role"
            className={styles.bookmarkBtn}
          >
            <Icon
              name="bookmark"
              className={cx(
                styles.bookmarkIconLarge,
                saved && styles.bookmarkActive,
              )}
              filled={saved}
            />
          </button>
        </div>
      </div>

      {/* ---------- Comments drawer ---------- */}
      {showComments && (
        <div className={styles.commentsDrawer}>
          {comments.length === 0 ? (
            <div className={styles.commentsEmpty}>
              <Icon name="forum" className={styles.commentsEmptyIcon} />
              <p className={styles.commentsEmptyTitle}>No queries posted yet</p>
              <p className={styles.commentsEmptyText}>
                Be the first to ask {job.alumni.name.split(" ")[0]} about this
                opportunity.
              </p>
            </div>
          ) : (
            <>
              <h4 className={styles.commentsHeading}>
                Discussion ({comments.length})
              </h4>
              <div className={styles.commentsList}>
                {comments.map((c) => (
                  <div key={c.id} className={styles.commentItem}>
                    <div className={styles.commentAvatar}>
                      {initials(c.user)}
                    </div>
                    <div className={styles.commentContent}>
                      <div className={styles.commentTop}>
                        <span className={styles.commentUser}>{c.user}</span>
                        {c.tag && (
                          <span className={styles.commentTag}>{c.tag}</span>
                        )}
                        {(isAdmin || (myId && c.userId === myId)) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            style={{
                              marginLeft: "auto",
                              border: "none",
                              background: "transparent",
                              color: "#dc2626",
                              fontSize: "12px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                      <CommentText text={c.text} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          <form onSubmit={addComment} className={styles.commentForm}>
            <input
              ref={commentInputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a comment or query..."
              className={styles.commentInput}
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className={styles.commentSendBtn}
            >
              Send
            </button>
          </form>
        </div>
      )}

      {lightboxOpen && images.length > 0 && (
        <ImageLightbox
          images={images}
          index={imgIndex}
          onChange={setImgIndex}
          onClose={() => setLightboxOpen(false)}
          alt={`${job.company} ${job.role}`}
        />
      )}

      {reportOpen && (
        <ReportModal
          onClose={() => setReportOpen(false)}
          onSubmit={async (payload) => {
            try {
              await api.post(`/posts/${job.id}/report`, payload);
            } catch {
              // Keep optimistic feedback if offline
            }
            onReport?.(job.id, payload);
            setReportOpen(false);
            showToast("Report submitted for moderator review.");
          }}
        />
      )}

      {shareOpen && (
        <ShareModal
          job={job}
          conversations={conversations}
          onClose={() => setShareOpen(false)}
          onSend={async (contact, sharedJob) => {
            if (!contact?.receiverId) return;
            try {
              await sendMessageApi({
                receiverId: contact.receiverId,
                messageType: "sharedPost",
                sharedPost: {
                  id: sharedJob.id,
                  title: sharedJob.role || sharedJob.company,
                  company: sharedJob.company || "",
                  location: sharedJob.location || "",
                  type: sharedJob.type || "",
                  package: sharedJob.package || "",
                  eligibility: sharedJob.eligibility || "",
                  content: sharedJob.description || "",
                  fileUrls: sharedJob.images || [],
                  author: { name: sharedJob.alumni?.name || "Alumni" },
                },
              });
              api.post(`/posts/${sharedJob.id}/share`).catch(() => {});
            } catch (err) {
              showToast(
                err.response?.data?.message || "Failed to share post in message"
              );
            }
          }}
          showToast={showToast}
        />
      )}
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/*  Stats banner (all values derived from the fetched posts)                  */
/* -------------------------------------------------------------------------- */
function StatsBanner({ jobs }) {
  const referrerCount = useMemo(() => {
    const ids = new Set();
    jobs.forEach((j) => {
      if (
        j.referralAvailable ||
        j.directReferral ||
        j.highVolumeReferrals ||
        j.pledge
      ) {
        ids.add(j.alumni.id || j.alumni.name);
      }
    });
    return ids.size;
  }, [jobs]);

  const latest = useMemo(
    () => jobs.reduce((max, j) => (j.createdTs > max ? j.createdTs : max), 0),
    [jobs],
  );

  return (
    <section
      className={styles.hero}
      style={{ backgroundImage: `url(${heroBg})` }}
    >
      <div className={styles.heroShade} />
      <div className={styles.heroInner}>
        <div className={styles.heroText}>
          <h1 className={styles.heroTitle}>JOB BOARD</h1>
          <p className={styles.heroDesc}>
            The exclusive gateway for Velammal Engineering College students to
            access premium career opportunities, referrals, and mentorship from
            our global alumni network.
          </p>
        </div>

        <div className={styles.heroStats}>
          <div className={styles.heroStatCard}>
            <span className={styles.heroStatLabel}>Active Openings</span>
            <span className={styles.heroStatValue}>{jobs.length}</span>
          </div>
          <div className={styles.heroStatCard}>
            <span className={styles.heroStatLabel}>Active Referrers</span>
            <span className={styles.heroStatValue}>{referrerCount}</span>
          </div>
          <div className={styles.heroStatCard}>
            <span className={styles.heroStatLabel}>Latest Post</span>
            <span className={styles.heroStatValue}>
              {latest ? timeAgo(latest) : "—"}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sort card (dropdown)                                                      */
/* -------------------------------------------------------------------------- */
function SortMenu({ sort, setSort }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOutsideClick(ref, () => setOpen(false));
  const current = SORT_OPTIONS.find((o) => o.value === sort) || SORT_OPTIONS[0];

  return (
    <div className={styles.sortMenuWrap} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={styles.sortMenuBtn}
      >
        <span>{current.label}</span>
        <Icon name="unfold_more" className={styles.icon18} />
      </button>
      {open && (
        <div className={styles.sortCard} role="listbox">
          <p className={styles.sortCardTitle}>Sort by</p>
          {SORT_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={sort === o.value}
              onClick={() => {
                setSort(o.value);
                setOpen(false);
              }}
              className={cx(
                styles.sortOption,
                sort === o.value && styles.sortOptionActive,
              )}
            >
              <span className={styles.sortOptionText}>
                <span className={styles.sortOptionLabel}>{o.label}</span>
                <span className={styles.sortOptionDesc}>{o.desc}</span>
              </span>
              {sort === o.value && (
                <Icon name="verified" className={styles.sortOptionCheck} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Search + sort + Filters button                                            */
/* -------------------------------------------------------------------------- */
function Controls({
  search,
  setSearch,
  sort,
  setSort,
  onOpenFilters,
  activeCount,
  isMobile,
}) {
  return (
    <div className={styles.controls}>
      <div className={styles.controlsLeft}>
        <div className={styles.searchWrap}>
          <Icon name="search" className={styles.searchInputIcon} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by role, company, or tech stack..."
            className={styles.controlsSearchInput}
          />
        </div>
        {!isMobile && <SortMenu sort={sort} setSort={setSort} />}
        <button
          type="button"
          onClick={onOpenFilters}
          className={cx(
            styles.filterToggleBtn,
            activeCount > 0 && styles.filterToggleBtnActive,
          )}
        >
          <Icon name="tune" className={styles.icon18} />
          Filters
          {activeCount > 0 && (
            <span className={styles.filterToggleCount}>{activeCount}</span>
          )}
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Empty / loading / error states                                            */
/* -------------------------------------------------------------------------- */
function EmptyState({ onReset }) {
  return (
    <div className={styles.emptyState}>
      <div className={styles.emptyIconWrap}>
        <Icon name="manage_search" className={styles.emptyIcon} />
      </div>
      <h3 className={styles.emptyTitle}>No alumni postings found</h3>
      <p className={styles.emptyText}>
        Try adjusting your filters, clearing your search query, or checking back
        soon as new cohorts share vacancies.
      </p>
      <button onClick={onReset} className={styles.emptyResetBtn}>
        Reset All Filters
      </button>
    </div>
  );
}

function LoadingState() {
  return <FeedSkeleton count={3} />;
}

function ErrorState({ message, onRetry }) {
  return (
    <div className={styles.emptyState}>
      <h3 className={styles.emptyTitle}>Couldn't load opportunities</h3>
      <p className={styles.emptyText}>{message}</p>
      <button onClick={onRetry} className={styles.emptyResetBtn}>
        Try Again
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Filter panel ("Filter Roles" card)                                        */
/*  Desktop: sidebar card with an X to close. Filters apply live.             */
/*  Mobile: sheet sliding from the top; changes apply only on "Apply".        */
/* -------------------------------------------------------------------------- */
function FilterCheckbox({ checked, onChange, label, count }) {
  return (
    <label className={styles.filterCheckboxLabel}>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className={styles.filterCheckbox}
      />
      <span className={styles.filterCheckboxText}>{label}</span>
      {typeof count === "number" && (
        <span className={styles.filterCount}>{count}</span>
      )}
    </label>
  );
}

function FilterPillButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(styles.filterPillBtn, active && styles.filterPillBtnActive)}
    >
      {children}
    </button>
  );
}

function FilterSidebar({
  jobs,
  value,
  onChange,
  sortValue,
  onSortChange,
  onReset,
  onClose,
  onApply,
  isMobile,
}) {
  const domainCounts = useMemo(() => {
    const m = new Map();
    jobs.forEach((j) => {
      if (j.domain) m.set(j.domain.toLowerCase(), (m.get(j.domain.toLowerCase()) || 0) + 1);
    });
    return m;
  }, [jobs]);

  const compCounts = useMemo(() => {
    const m = new Map();
    jobs.forEach((j) => {
      const c = isStipend(j) ? "Stipend / Internship" : compensationTier(j);
      if (c) m.set(c, (m.get(c) || 0) + 1);
    });
    return m;
  }, [jobs]);

  const set = (patch) => onChange({ ...value, ...patch });
  const hasActive =
    countActive(value) > 0 || (isMobile && sortValue !== "relevant");

  // mobile: slide-from-top animation + scroll lock
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!isMobile) return;
    const t = setTimeout(() => setVisible(true), 10);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [isMobile]);

  const closeAnimated = () => {
    if (!isMobile) return onClose();
    setVisible(false);
    setTimeout(onClose, 220);
  };
  const applyAnimated = () => {
    setVisible(false);
    setTimeout(onApply, 220);
  };

  const card = (
    <div className={styles.filterCard}>
      <div className={styles.filterCardHeader}>
        <h3 className={styles.filterCardTitle}>Filter Roles</h3>
        <div className={styles.filterHeaderActions}>
          {hasActive && (
            <button
              type="button"
              onClick={onReset}
              className={styles.filterResetBtn}
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={closeAnimated}
            aria-label="Close filters"
            className={styles.filterCloseBtn}
          >
            <Icon name="close" className={styles.icon20} />
          </button>
        </div>
      </div>

      {isMobile && (
        <div className={cx(styles.filterSection, styles.filterToggleSection)}>
          <span className={styles.filterSectionTitle}>Sort By</span>
          <div className={styles.filterPillGrid}>
            {SORT_OPTIONS.map((o) => (
              <FilterPillButton
                key={o.value}
                active={sortValue === o.value}
                onClick={() => onSortChange?.(o.value)}
              >
                {o.label}
              </FilterPillButton>
            ))}
          </div>
        </div>
      )}

      <div
        className={cx(
          styles.filterSection,
          !isMobile && styles.filterToggleSection,
        )}
      >
        <div className={styles.filterToggleGrid}>
          <div className={styles.filterToggleRow}>
            <div>
              <p className={styles.filterToggleLabel}>Alumni Referral</p>
              <p className={styles.filterToggleSub}>
                Only jobs with verified alum referrals
              </p>
            </div>
            <label className={styles.toggleSwitch}>
              <input
                type="checkbox"
                checked={value.referralOnly}
                onChange={() => set({ referralOnly: !value.referralOnly })}
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.filterToggleRow}>
            <div>
              <p className={styles.filterToggleLabel}>Freshers Welcome</p>
              <p className={styles.filterToggleSub}>
                Entry-level &amp; 0–1 year friendly roles
              </p>
            </div>
            <label className={styles.toggleSwitch}>
              <input
                type="checkbox"
                checked={value.freshersOnly}
                onChange={() => set({ freshersOnly: !value.freshersOnly })}
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.filterToggleRow}>
            <div>
              <p className={styles.filterToggleLabel}>Remote Eligible</p>
              <p className={styles.filterToggleSub}>
                Work-from-home &amp; hybrid opportunities
              </p>
            </div>
            <label className={styles.toggleSwitch}>
              <input
                type="checkbox"
                checked={value.remoteOnly}
                onChange={() => set({ remoteOnly: !value.remoteOnly })}
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>
        </div>
      </div>

      <div className={styles.filterSection}>
        <div className={styles.filterSectionHeader}>
          <span className={styles.filterSectionTitle}>
            Domain / Specialty
          </span>
          {value.domains.size > 0 && (
            <span className={styles.filterSelectedTag}>
              Selected {value.domains.size}
            </span>
          )}
        </div>
        <div className={styles.filterList}>
          {STATIC_DOMAINS.map((v) => (
            <FilterCheckbox
              key={v}
              checked={value.domains.has(v)}
              onChange={() => set({ domains: toggleInSet(value.domains, v) })}
              label={v}
              count={domainCounts.get(v.toLowerCase()) || 0}
            />
          ))}
        </div>
      </div>

      <div className={styles.filterSection}>
        <span className={styles.filterSectionTitle}>Experience Level</span>
        <div className={styles.filterPillGrid}>
          {STATIC_EXPERIENCE.map((v) => (
            <FilterPillButton
              key={v}
              active={value.experience === v}
              onClick={() => set({ experience: value.experience === v ? null : v })}
            >
              {v}
            </FilterPillButton>
          ))}
        </div>
      </div>

      <div className={styles.filterSection}>
        <span className={styles.filterSectionTitle}>Graduating Batch</span>
        <div className={styles.filterPillGrid}>
          {STATIC_BATCHES.map((v) => (
            <FilterPillButton
              key={v}
              active={value.batch === v}
              onClick={() => set({ batch: value.batch === v ? null : v })}
            >
              {v}
            </FilterPillButton>
          ))}
        </div>
      </div>

      <div className={styles.filterSection}>
        <div className={styles.filterSectionHeader}>
          <span className={styles.filterSectionTitle}>
            Compensation Range
          </span>
          {value.comps.size > 0 && (
            <span className={styles.filterSelectedTag}>
              Selected {value.comps.size}
            </span>
          )}
        </div>
        <div className={styles.filterList}>
          {STATIC_COMPS.map((v) => (
            <FilterCheckbox
              key={v}
              checked={value.comps.has(v)}
              onChange={() => set({ comps: toggleInSet(value.comps, v) })}
              label={v}
              count={compCounts.get(v) || 0}
            />
          ))}
        </div>
      </div>

      <div className={styles.filterSection}>
        <span className={styles.filterSectionTitle}>Primary Location</span>
        <div className={styles.filterPillGrid}>
          {STATIC_LOCATIONS.map((v) => (
            <FilterPillButton
              key={v}
              active={value.location === v}
              onClick={() =>
                set({ location: value.location === v ? null : v })
              }
            >
              {v}
            </FilterPillButton>
          ))}
        </div>
      </div>

      <div className={cx(styles.filterSection, styles.filterSectionLast)}>
        <span className={styles.filterSectionTitle}>Engagement Type</span>
        <div className={styles.filterPillGrid}>
          {STATIC_ENGAGEMENTS.map((v) => (
            <FilterPillButton
              key={v}
              active={value.engagement === v}
              onClick={() =>
                set({ engagement: value.engagement === v ? null : v })
              }
            >
              {v}
            </FilterPillButton>
          ))}
        </div>
      </div>
    </div>
  );

  // Desktop: same sidebar card as before
  if (!isMobile) return <aside className={styles.filterSidebar}>{card}</aside>;

  // Mobile: sheet from the top + Apply button
  return createPortal(
    <div
      className={styles.filterSheetOverlay}
      onClick={closeAnimated}
      role="dialog"
      aria-modal="true"
      aria-label="Filter roles"
    >
      <div
        className={cx(styles.filterSheet, visible && styles.filterSheetVisible)}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.filterSheetBody}>{card}</div>
        <div className={styles.filterSheetFooter}>
          <button
            type="button"
            onClick={applyAnimated}
            className={styles.filterApplyBtn}
          >
            Apply{countActive(value) > 0 ? ` (${countActive(value)})` : ""}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */
export default function AlumniJobFeed({ onReport, conversations = [] }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState("relevant");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 767px)");
  const [filters, setFilters] = useState(EMPTY_FILTERS); // applied
  const [draft, setDraft] = useState(EMPTY_FILTERS); // mobile, until Apply
  const [draftSort, setDraftSort] = useState("relevant"); // mobile, until Apply

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  const serverParams = useMemo(() => {
    const params = {
      mode: sort === "recent" ? "latest" : "recommended",
      sort,
    };
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (filters.referralOnly) params.referralOnly = "true";
    if (filters.freshersOnly) params.freshersOnly = "true";
    if (filters.remoteOnly) params.remoteOnly = "true";
    if (filters.domains.size > 0) params.domains = Array.from(filters.domains).join(",");
    if (filters.batch) params.batch = filters.batch;
    if (filters.comps.size > 0) params.comps = Array.from(filters.comps).join(",");
    if (filters.location) params.location = filters.location;
    if (filters.engagement) params.engagement = filters.engagement;
    if (filters.experience) params.experience = filters.experience;
    return params;
  }, [debouncedSearch, sort, filters]);

  const { jobs, setJobs, loading, loadingMore, hasMore, loadMore, error, reload } =
    usePosts(serverParams);
  const [loadedConversations, setLoadedConversations] = useState([]);
  const loadMoreRef = useRef(null);
  const handledHashRef = useRef("");
  const pauseLoadMoreRef = useRef(false);

  useEffect(() => {
    if (conversations.length > 0 || !getToken()) return;
    const me = getUser();
    const myId = me?.id || me?._id;
    fetchConversations("all")
      .then((res) => {
        const mapped = (res?.conversations || [])
          .filter((c) => c.status !== "REJECTED" && c.status !== "BLOCKED")
          .map((c) => {
            const other =
              (c.participants || []).find((p) => (p._id || p.id) !== myId) ||
              c.participants?.[0] ||
              {};
            return {
              id: c._id,
              receiverId: other._id || other.id,
              name: other.displayName || other.name || other.email || "User",
              avatar: other.profilePic || "",
              role: other.role || "",
              lastMessageAt: c.lastMessageAt || c.updatedAt,
            };
          })
          .filter((c) => c.receiverId);
        setLoadedConversations(mapped);
      })
      .catch(() => {});
  }, [conversations.length]);

  const effectiveConversations =
    conversations.length > 0 ? conversations : loadedConversations;

  useEffect(() => {
    if (loading) return;
    const hash = location.hash;
    if (!hash || !hash.startsWith("#job-")) {
      handledHashRef.current = "";
      return;
    }
    if (handledHashRef.current === hash) return;
    handledHashRef.current = hash;

    const targetId = hash.slice(5);
    pauseLoadMoreRef.current = true;

    const finishScroll = () => {
      // Clear #job- hash so future searches/reloads do not re-trigger scroll or reset search
      navigate(`${location.pathname}${location.search}`, { replace: true });
      const enableLoadMore = () => {
        pauseLoadMoreRef.current = false;
      };
      // Only re-enable infinite scroll once the user scrolls or after layout settles
      setTimeout(() => {
        window.addEventListener("wheel", enableLoadMore, { once: true, passive: true });
        window.addEventListener("touchmove", enableLoadMore, { once: true, passive: true });
      }, 400);
    };

    const scrollToTarget = () => {
      const el = document.getElementById(`job-${targetId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        finishScroll();
        return true;
      }
      return false;
    };

    // Pin target post to the top of the feed so images/loadMore above never shift it
    const existingIdx = jobs.findIndex((j) => String(j.id) === String(targetId));
    if (existingIdx > 0) {
      setJobs((prev) => {
        const idx = prev.findIndex((j) => String(j.id) === String(targetId));
        if (idx <= 0) return prev;
        const target = prev[idx];
        return [target, ...prev.slice(0, idx), ...prev.slice(idx + 1)];
      });
      setTimeout(() => {
        if (!scrollToTarget()) finishScroll();
      }, 80);
      return;
    }

    if (scrollToTarget()) return;

    api
      .get(`/posts/${encodeURIComponent(targetId)}`)
      .then((res) => {
        const list = res.data?.post ? [res.data.post] : [];
        const mapped = list.map(mapPostToJob);
        setJobs((prev) => {
          const seen = new Set(prev.map((j) => j.id));
          const missing = mapped.filter((j) => !seen.has(j.id));
          return missing.length > 0 ? [...missing, ...prev] : prev;
        });
        setTimeout(() => {
          if (!scrollToTarget()) finishScroll();
        }, 120);
      })
      .catch(() => {
        finishScroll();
      });
  }, [loading, jobs, setJobs, location.hash, location.pathname, location.search, navigate]);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingMore && !pauseLoadMoreRef.current) {
          loadMore();
        }
      },
      { rootMargin: "250px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loadMore]);
  const { showToast, Toast } = useToast();

  // Fetch real logged-in user profile for the left Profile Overview card
  const sessionUser = getUser();
  const currentRole = String(
    getRole() ||
      sessionUser?.role ||
      sessionUser?.userRole ||
      sessionUser?.user_role ||
      ""
  )
    .trim()
    .toUpperCase();
  const basePath =
    currentRole === "ADMIN"
      ? "/admin"
      : currentRole === "ALUMNI"
        ? "/alumni"
        : "/student";

  const [profileData, setProfileData] = useState(sessionUser || null);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.get("/general/profile");
        const data = res?.data?.data || res?.data?.profile;
        if (active && res?.data?.success && data) {
          setProfileData(data);
        }
      } catch {
        // Fallback gracefully to sessionUser if offline or unauthenticated
      } finally {
        if (active) setProfileLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const profileName =
    profileData?.fullName ||
    profileData?.displayName ||
    profileData?.name ||
    profileData?.username ||
    "Member";
  const profileAvatar = absUrl(
    profileData?.profilePic ||
      profileData?.profilePhoto ||
      profileData?.avatar
  );
  const profileHeadline =
    profileData?.designation && profileData?.company
      ? `${profileData.designation} at ${profileData.company}`
      : profileData?.designation ||
        profileData?.jobTitle ||
        (currentRole === "ADMIN"
          ? "Administrator"
          : currentRole === "ALUMNI"
            ? "Alumni Member"
            : "Student");
  const profileDepartment = profileData?.department || "";
  const profileBatch = profileData?.batch || "";
  const profileCollege = profileData?.collegeName || "";
  const profileLocation =
    profileData?.workLocation ||
    [profileData?.city, profileData?.state].filter(Boolean).join(", ");
  const isVerified =
    Boolean(profileData?.verified) || profileData?.status === "APPROVED";
  const myId = String(profileData?.userId || profileData?.id || profileData?._id || "");
  const myPostsCount = useMemo(
    () =>
      myId
        ? jobs.filter((j) => String(j.alumni?.id || "") === myId).length
        : 0,
    [jobs, myId]
  );

  const openFilters = () => {
    if (filtersOpen) {
      setFiltersOpen(false);
      return;
    }
    setDraft(filters);
    setDraftSort(sort);
    setFiltersOpen(true);
  };
  const applyFilters = () => {
    setFilters(draft);
    if (isMobile) setSort(draftSort);
    setFiltersOpen(false);
  };
  const resetPanel = () => {
    if (isMobile) {
      setDraft(EMPTY_FILTERS());
      setDraftSort("relevant");
    } else {
      setFilters(EMPTY_FILTERS());
    }
  };

  const visibleJobs = useMemo(() => {
    const q = search.toLowerCase().trim();
    let list = jobs.filter((job) => {
      const matchesSearch =
        !q ||
        job.company?.toLowerCase().includes(q) ||
        job.role?.toLowerCase().includes(q) ||
        job.alumni?.name?.toLowerCase().includes(q) ||
        job.description?.toLowerCase().includes(q) ||
        job.skills?.some((s) => s.toLowerCase().includes(q));
      const jobDomain = (job.domain || "").toLowerCase();
      const jobLoc = (job.location || "").toLowerCase();
      const jobEng = (engagementLabel(job) || "").toLowerCase();
      const jobComp = isStipend(job) ? "Stipend / Internship" : compensationTier(job);
      const jobExpText = `${job.experience || ""} ${job.eligibility || ""} ${job.description || ""}`.toLowerCase();
      const matchesExp =
        !filters.experience ||
        (filters.experience.startsWith("Fresher") && (job.freshers || /0\s*-\s*1|fresher|entry/i.test(jobExpText))) ||
        (filters.experience.startsWith("Junior") && /1\s*-\s*3|2\+|junior/i.test(jobExpText)) ||
        (filters.experience.startsWith("Mid") && /3\s*-\s*5|mid/i.test(jobExpText)) ||
        (filters.experience.startsWith("Senior") && /5\+|senior|lead|staff/i.test(jobExpText));

      return (
        matchesSearch &&
        (!filters.referralOnly || isReferralJob(job)) &&
        (!filters.freshersOnly || Boolean(job.freshers)) &&
        (!filters.remoteOnly || Boolean(job.remote) || jobLoc.includes("remote")) &&
        (filters.domains.size === 0 ||
          [...filters.domains].some((d) => jobDomain.includes(d.toLowerCase()))) &&
        (!filters.batch || (extractBatch(job) || "").includes(filters.batch)) &&
        (filters.comps.size === 0 || (jobComp && filters.comps.has(jobComp))) &&
        (!filters.location || jobLoc.includes(filters.location.toLowerCase())) &&
        (!filters.engagement || jobEng === filters.engagement.toLowerCase()) &&
        matchesExp
      );
    });

    if (sort === "relevant")
      list = [...list].sort((a, b) =>
        q
          ? relevanceScore(b, q) - relevanceScore(a, q)
          : (b.recommendationScore || 0) - (a.recommendationScore || 0) ||
            relevanceScore(b, q) - relevanceScore(a, q),
      );
    if (sort === "recent")
      list = [...list].sort((a, b) => b.createdTs - a.createdTs);
    if (sort === "likes") list = [...list].sort((a, b) => b.likes - a.likes);
    if (sort === "deadline")
      list = [...list].sort((a, b) => a.deadlineTs - b.deadlineTs);

    return list;
  }, [jobs, search, sort, filters]);

  const resetFilters = () => {
    setSearch("");
    setFilters(EMPTY_FILTERS());
    setDraft(EMPTY_FILTERS());
  };

  return (
    <div className={styles.page}>
      <FontStyles />
      <main className={styles.main}>
        <div className={styles.container}>
          <div className={styles.homeTwoCol}>
            {/* LEFT COLUMN: Profile Overview Card */}
            <aside className={styles.leftProfileCol}>
              {profileLoading ? (
                <div className={styles.profileOverviewCard} style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }} role="status" aria-label="Loading profile sidebar">
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <SkeletonCircle size={60} />
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                      <SkeletonBox width="70%" height={15} />
                      <SkeletonBox width="48%" height={11} />
                    </div>
                  </div>
                  <SkeletonBox width="100%" height={1} />
                  <SkeletonBox width="88%" height={13} />
                  <SkeletonBox width="74%" height={13} />
                  <SkeletonBox width="82%" height={13} />
                  <SkeletonBox width="64%" height={13} />
                  <SkeletonBox width="100%" height={38} radius={12} />
                </div>
              ) : (
              <div className={styles.profileOverviewCard}>
                <div className={styles.profileOverviewBody}>
                  <div
                    className={styles.profileTopRow}
                    onClick={() => navigate(`${basePath}/profile`)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        navigate(`${basePath}/profile`);
                      }
                    }}
                  >
                    <div className={styles.profileAvatarWrap}>
                      {profileAvatar ? (
                        <img
                          src={profileAvatar}
                          alt={profileName}
                          className={styles.profileOverviewAvatar}
                        />
                      ) : (
                        <div className={styles.profileOverviewFallback}>
                          {initials(profileName)}
                        </div>
                      )}
                      {isVerified && (
                        <span
                          className={styles.profileVerifiedDot}
                          title="Verified Member"
                        >
                          <Icon name="verified" className={styles.icon12} />
                        </span>
                      )}
                    </div>

                    <div className={styles.profileIdentity}>
                      <h2 className={styles.profileOverviewName}>
                        {profileName}
                      </h2>
                      {profileBatch && (
                        <p className={styles.profileBatchText}>
                          Batch {profileBatch}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className={styles.profileImportantDetails}>
                    {profileHeadline && (
                      <div className={styles.profileDetailRow}>
                        <span className={styles.profileDetailIcon} aria-hidden="true">
                          <Briefcase size={14} />
                        </span>
                        <div className={styles.profileDetailText}>
                          <span>Role</span>
                          <strong>{profileHeadline}</strong>
                        </div>
                      </div>
                    )}
                    {profileDepartment && (
                      <div className={styles.profileDetailRow}>
                        <span className={styles.profileDetailIcon} aria-hidden="true">
                          <GraduationCap size={14} />
                        </span>
                        <div className={styles.profileDetailText}>
                          <span>Department</span>
                          <strong>{profileDepartment}</strong>
                        </div>
                      </div>
                    )}
                    {profileData?.email && (
                      <div className={styles.profileDetailRow}>
                        <span className={styles.profileDetailIcon} aria-hidden="true">
                          <Mail size={14} />
                        </span>
                        <div className={styles.profileDetailText}>
                          <span>Email</span>
                          <strong>{profileData.email}</strong>
                        </div>
                      </div>
                    )}
                    {profileData?.mobileNumber && (
                      <div className={styles.profileDetailRow}>
                        <span className={styles.profileDetailIcon} aria-hidden="true">
                          <Phone size={14} />
                        </span>
                        <div className={styles.profileDetailText}>
                          <span>Phone</span>
                          <strong>{profileData.mobileNumber}</strong>
                        </div>
                      </div>
                    )}
                    {profileLocation && (
                      <div className={styles.profileDetailRow}>
                        <span className={styles.profileDetailIcon} aria-hidden="true">
                          <MapPin size={14} />
                        </span>
                        <div className={styles.profileDetailText}>
                          <span>Location</span>
                          <strong>{profileLocation}</strong>
                        </div>
                      </div>
                    )}
                    {profileCollege && (
                      <div className={styles.profileDetailRow}>
                        <span className={styles.profileDetailIcon} aria-hidden="true">
                          <Building2 size={14} />
                        </span>
                        <div className={styles.profileDetailText}>
                          <span>College</span>
                          <strong>{profileCollege}</strong>
                        </div>
                      </div>
                    )}
                  </div>

                  {myPostsCount > 0 && (
                    <div className={styles.profileStatsBox}>
                      <div className={styles.profileStatRow}>
                        <span>Your Posts</span>
                        <strong>{myPostsCount}</strong>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    className={styles.viewProfileBtn}
                    onClick={() => navigate(`${basePath}/profile`)}
                  >
                    View Profile
                  </button>
                </div>
              </div>
              )}

            </aside>

            {/* RIGHT COLUMN: Controls + Posts Feed */}
            <div className={styles.rightFeedCol}>

              {filtersOpen && isMobile && (
                <FilterSidebar
                  jobs={jobs}
                  value={draft}
                  onChange={setDraft}
                  sortValue={draftSort}
                  onSortChange={setDraftSort}
                  onReset={resetPanel}
                  onClose={() => setFiltersOpen(false)}
                  onApply={applyFilters}
                  isMobile={true}
                />
              )}

              <div className={styles.stickyControls}>
                <Controls
                  search={search}
                  setSearch={setSearch}
                  sort={sort}
                  setSort={setSort}
                  onOpenFilters={openFilters}
                  activeCount={countActive(filters)}
                  isMobile={isMobile}
                />

                {filtersOpen && !isMobile && (
                  <div className={styles.floatingFilterBox}>
                    <FilterSidebar
                      jobs={jobs}
                      value={filters}
                      onChange={setFilters}
                      onReset={resetPanel}
                      onClose={() => setFiltersOpen(false)}
                      onApply={applyFilters}
                      isMobile={false}
                    />
                  </div>
                )}
              </div>

              {loading ? (
                <LoadingState />
              ) : error ? (
                <ErrorState message={error} onRetry={reload} />
              ) : visibleJobs.length === 0 ? (
                <EmptyState onReset={resetFilters} />
              ) : (
                <div className={styles.jobList}>
                  {visibleJobs.map((job) => (
                    <div key={job.id} data-post-id={job.id}>
                      <JobCard
                        job={job}
                        conversations={effectiveConversations}
                        onReport={onReport}
                        showToast={showToast}
                      />
                    </div>
                  ))}
                  {hasMore && (
                    <InfiniteScrollLoader
                      ref={loadMoreRef}
                      loading={loadingMore}
                      label="Loading more posts..."
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className={styles.footer}></footer>

      <Toast />
    </div>
  );
}

export { FontStyles, JobCard, mapPostToJob, usePosts, useToast, absUrl, initials };
