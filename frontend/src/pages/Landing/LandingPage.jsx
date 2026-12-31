import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import { useNavigate, Link } from "react-router-dom";
import styles from "./LandingPage.module.css";

const s = (...classes) => {
  const result = new Set();
  for (const c of classes) {
    if (!c) continue;
    const str = typeof c === "string" ? c : String(c);
    const parts = str.trim().split(/\s+/);
    for (const part of parts) {
      if (!part) continue;
      if (styles[part]) {
        result.add(styles[part]);
      }
      result.add(part);
    }
  }
  return Array.from(result).join(" ");
};
import vecLogo from "../../assets/VEC_Logo.png";
import socialLinkedin from "../../assets/social-linkedin.png";
import socialInstagram from "../../assets/social-instagram.png";
import socialX from "../../assets/social-x.png";
import socialFacebook from "../../assets/social-facebook.jpg";
import googlePlayIcon from "../../assets/google-play.png";
import { openApkDownload } from "../../utils/appDownload";
import { getLandingData, getCachedLandingData } from "../../api/landing";
import { SkeletonBox } from "../../components/common/Skeleton";
import { getToken, getRole, getUser } from "../../api/session";
import {
  AnimatedTrophyIcon,
  AnimatedCommunityIcon,
  AnimatedGradCapIcon,
  AnimatedCalendarIcon,
  AnimatedSparkBulbIcon,
  AnimatedLaptopIcon,
  AnimatedMicroscopeIcon,
  AnimatedMedalIcon,
} from "../../components/common/AnimatedStatIcons";
import {
  Users,
  GraduationCap,
  Calendar,
  Landmark,
  Trophy,
  Rocket,
  Star,
  Target,
  Heart,
  Laptop,
  Microscope,
  Medal,
  MapPin,
  MessageCircle,
  Images,
  Home,
  PlayCircle,
  Apple,
  Briefcase,
  ArrowRight,
} from "lucide-react";

/* =========================================================
   INLINE SOCIAL ICONS
   (lucide-react no longer ships brand/logo icons)
========================================================= */

function InstagramIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

function LinkedinIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <rect
        x="3"
        y="3"
        width="18"
        height="18"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M7 10v7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="7" cy="7" r="1.1" fill="currentColor" />
      <path
        d="M11 17v-4.5c0-1.5 1-2.5 2.3-2.5 1.2 0 1.7 1 1.7 2.5V17"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 10v7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TwitterIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path
        d="M4 4l7.5 9.6L4.3 20H6.9l5.8-5.6 4.6 5.6H20l-8-9.9L18.9 4h-2.6l-5.3 5.2L6.8 4H4z"
        fill="currentColor"
      />
    </svg>
  );
}

function FacebookIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M13.5 21v-6.5H15.5L15.8 12H13.5V10.3c0-.7.2-1.2 1.2-1.2H16V6.6c-.2 0-1-.1-1.9-.1-1.9 0-3.1 1.1-3.1 3.2V12H9v2.5h2V21"
        fill="currentColor"
      />
    </svg>
  );
}

/* =========================================================
   HOOK: useReveal
========================================================= */

function useReveal(threshold = 0.18) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;

    if (!node) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReduced) {
      setVisible(true);
      return;
    }

    const isMobile =
      typeof window !== "undefined" && window.innerWidth <= 768;
    const effectiveThreshold = isMobile ? 0.05 : threshold;
    const effectiveRootMargin = isMobile
      ? "0px 0px 20px 0px"
      : "0px 0px -60px 0px";

    const checkInView = () => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        setVisible(true);
        observer.unobserve(node);
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(node);
        }
      },
      {
        threshold: effectiveThreshold,
        rootMargin: effectiveRootMargin,
      },
    );

    observer.observe(node);
    checkInView();
    document.addEventListener("visibilitychange", checkInView);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", checkInView);
    };
  }, [threshold]);

  return [ref, visible];
}

/* =========================================================
   HOOK: useCountUp
========================================================= */

function useCountUp(target, visible, duration = 1600) {
  const [value, setValue] = useState(0);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!visible) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReduced) {
      setValue(target);
      return;
    }

    const start = performance.now();

    const tick = (now) => {
      const elapsed = now - start;

      const progress = Math.min(elapsed / duration, 1);

      const eased = 1 - Math.pow(1 - progress, 3);

      setValue(Math.floor(eased * target));

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setValue(target);
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [visible, target, duration]);

  return value;
}

/* =========================================================
   HOOK: useTilt
========================================================= */

function useTilt(strength = 6) {
  const ref = useRef(null);

  const handleMove = useCallback(
    (e) => {
      const node = ref.current;

      if (!node) return;

      const rect = node.getBoundingClientRect();

      const x = e.clientX - rect.left;

      const y = e.clientY - rect.top;

      const px = x / rect.width - 0.5;

      const py = y / rect.height - 0.5;

      node.style.setProperty("--tiltX", `${(-py * strength).toFixed(2)}deg`);

      node.style.setProperty("--tiltY", `${(px * strength).toFixed(2)}deg`);

      node.style.setProperty("--glowX", `${x}px`);

      node.style.setProperty("--glowY", `${y}px`);
    },
    [strength],
  );

  const handleLeave = useCallback(() => {
    const node = ref.current;

    if (!node) return;

    node.style.setProperty("--tiltX", "0deg");

    node.style.setProperty("--tiltY", "0deg");
  }, []);

  return {
    ref,
    handleMove,
    handleLeave,
  };
}

/* =========================================================
   COMPONENT: Reveal
========================================================= */

function Reveal({
  as: Tag = "div",
  className = "",
  delay = 0,
  children,
  ...rest
}) {
  const [ref, visible] = useReveal();

  return (
    <Tag
      ref={ref}
      className={s(`reveal ${visible ? "is-visible" : ""} ${className}`)}
      style={{
        "--reveal-delay": `${delay}ms`,
      }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/* =========================================================
   COMPONENT: TiltCard
========================================================= */

function TiltCard({ className = "", children, ...rest }) {
  const { ref, handleMove, handleLeave } = useTilt(6);

  return (
    <article
      ref={ref}
      className={s(`tilt-card ${className}`)}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      {...rest}
    >
      <span className={s("tilt-glow")} aria-hidden="true" />

      {children}
    </article>
  );
}

/* =========================================================
   COMPONENT: Words
   Splits a string into individually-staggered <span> words.
========================================================= */

function Words({ text, visible, startIndex = 0, wordDelay = 55 }) {
  const words = text.split(" ").filter(Boolean);

  return (
    <>
      {words.map((word, i) => (
        <span
          key={i}
          className={s(`reveal-word ${visible ? "is-visible" : ""}`)}
          style={{
            transitionDelay: `${(startIndex + i) * wordDelay}ms`,
          }}
        >
          {word}
          {i < words.length - 1 ? "\u00A0" : ""}
        </span>
      ))}
    </>
  );
}

/* =========================================================
   COMPONENT: RevealHeading
   Wraps a heading tag, watches it with IntersectionObserver,
   and hands "visible" to a render-prop so words inside can
   fly in from a given direction (up / down / left / right).
========================================================= */

function RevealHeading({
  as: Tag = "h2",
  direction = "up",
  className = "",
  children,
}) {
  const [ref, visible] = useReveal(0.3);

  return (
    <Tag
      ref={ref}
      className={s(`word-stagger word-stagger-${direction} ${className}`)}
    >
      {children(visible)}
    </Tag>
  );
}

/* =========================================================
   COMPONENT: Stat
========================================================= */

function Stat({ target, suffix, label, icon: Icon }) {
  const [ref, visible] = useReveal(0.4);

  const value = useCountUp(target, visible);

  return (
    <div
      ref={ref}
      className={s(`stat-item reveal ${visible ? "is-visible" : ""}`)}
    >
      {Icon && (
        <div className={s("stat-icon-wrap")} aria-hidden="true">
          <Icon size={54} />
        </div>
      )}

      <strong className={s("stat-number")}>
        {value}
        {suffix}
      </strong>

      <span>{label}</span>
    </div>
  );
}

function PhoneMockupPreview({ stats, alumniItems }) {
  const [tab, setTab] = useState("home");
  const [applied, setApplied] = useState(false);
  const [rsvped, setRsvped] = useState(false);

  const sampleAlumni = (alumniItems && alumniItems.length > 0
    ? alumniItems.slice(0, 3)
    : [
        { name: "VASANTHA RAJA S", batch: "Batch of 2022", role: "Frontend Developer" },
        { name: "SAMUEL STEPHEN L", batch: "Batch of 2022", role: "Team Lead" },
        { name: "SIDDHARTH R", batch: "Batch of 2023", role: "Data Analyst" },
      ]);

  return (
    <div className={s("phone-frame")}>
      {/* Titanium hardware side buttons */}
      <span className={s("phone-btn-left-1")} aria-hidden="true" />
      <span className={s("phone-btn-left-2")} aria-hidden="true" />
      <span className={s("phone-btn-right")} aria-hidden="true" />

      {/* Dynamic Island with camera lens */}
      <div className={s("phone-notch")} aria-hidden="true">
        <span className={s("phone-camera-lens")} />
      </div>

      <div className={s("phone-screen")}>
        {/* Top App Bar */}
        <div className={s("phone-app-topbar")}>
          <div className={s("phone-app-brand")}>
            <img src={vecLogo} alt="VEC" />
            <span>VEC CONNECT</span>
          </div>
          <div className={s("phone-app-avatar")}>
            <span>V</span>
            <i />
          </div>
        </div>

        {/* Interactive Tab Content */}
        {tab === "home" && (
          <>
            <div className={s("phone-app-search-row")}>
              <span className={s("phone-app-search")}>Search jobs, alumni...</span>
              <span className={s("phone-app-filter")}>Filters</span>
            </div>

            <div className={s("phone-feed-card")}>
              <div className={s("phone-feed-head")}>
                <span className={s("phone-feed-avatar")}>S</span>
                <div>
                  <strong>VEC Alumni</strong>
                  <small>Software Engineer • Batch 2022</small>
                </div>
              </div>
              <div className={s("phone-feed-role")}>
                <Briefcase size={13} />
                <span>Full Stack Developer</span>
              </div>
              <div className={s("phone-feed-tags")}>
                <span>React</span>
                <span>Node.js</span>
                <span>Referral</span>
              </div>
              <button
                type="button"
                className={s(`phone-feed-cta ${applied ? "phone-cta-done" : ""}`)}
                onClick={() => setApplied((v) => !v)}
              >
                {applied ? "Applied ✓" : "Apply Now →"}
              </button>
            </div>

            <div className={s("phone-stat-row")}>
              <div>
                <strong>
                  {stats.alumniCount ?? 0}
                  {stats.alumniSuffix || "+"}
                </strong>
                <small>Verified Alumni</small>
              </div>
              <div>
                <strong>{stats.eventsCount ?? 0}+</strong>
                <small>Campus Events</small>
              </div>
            </div>

            <div className={s("phone-feature-pills")}>
              <button type="button" onClick={() => setTab("gallery")}>
                <Images size={11} /> Gallery
              </button>
              <button type="button" onClick={() => setTab("alumni")}>
                <GraduationCap size={11} /> Mentorship
              </button>
            </div>

            <div className={s("phone-event-card")}>
              <div className={s("phone-event-date")}>
                <strong>24</strong>
                <small>JAN</small>
              </div>
              <div className={s("phone-event-info")}>
                <strong>Annual Alumni Meet</strong>
                <small>VEC Main Auditorium • 10:00 AM</small>
              </div>
              <button
                type="button"
                className={s("phone-event-rsvp")}
                onClick={() => setTab("events")}
              >
                View
              </button>
            </div>
          </>
        )}

        {tab === "alumni" && (
          <div className={s("phone-subview")}>
            <div className={s("phone-subview-title")}>Alumni Directory</div>
            {sampleAlumni.map((person, idx) => (
              <div key={idx} className={s("phone-mini-row")}>
                <span className={s("phone-feed-avatar")}>
                  {(person.name || "V").charAt(0)}
                </span>
                <div className={s("phone-mini-info")}>
                  <strong>{person.name}</strong>
                  <small>{person.role || person.batch}</small>
                </div>
                <span className={s("phone-mini-pill")}>Connect</span>
              </div>
            ))}
          </div>
        )}

        {tab === "events" && (
          <div className={s("phone-subview")}>
            <div className={s("phone-subview-title")}>Upcoming Events</div>
            <div className={s("phone-event-card")}>
              <div className={s("phone-event-date")}>
                <strong>24</strong>
                <small>JAN</small>
              </div>
              <div className={s("phone-event-info")}>
                <strong>Annual Alumni Meet</strong>
                <small>Main Auditorium • 10:00 AM</small>
              </div>
              <button
                type="button"
                className={s("phone-event-rsvp")}
                onClick={() => setRsvped((v) => !v)}
              >
                {rsvped ? "Joined ✓" : "RSVP"}
              </button>
            </div>
            <div className={s("phone-event-card")}>
              <div className={s("phone-event-date")}>
                <strong>08</strong>
                <small>FEB</small>
              </div>
              <div className={s("phone-event-info")}>
                <strong>Tech Career Summit</strong>
                <small>Placement Cell • 2:00 PM</small>
              </div>
              <span className={s("phone-mini-pill")}>Open</span>
            </div>
          </div>
        )}

        {tab === "gallery" && (
          <div className={s("phone-subview")}>
            <div className={s("phone-subview-title")}>Campus Gallery</div>
            <div className={s("phone-gallery-grid")}>
              <div className={s("phone-gallery-tile")}><span>Convocation</span></div>
              <div className={s("phone-gallery-tile")}><span>Alumni Meet</span></div>
              <div className={s("phone-gallery-tile")}><span>Tech Fest</span></div>
              <div className={s("phone-gallery-tile")}><span>Campus</span></div>
            </div>
          </div>
        )}

        {/* Interactive Maroon Bottom Nav */}
        <div className={s("phone-bottom-nav")}>
          <button
            type="button"
            className={s(tab === "home" ? "phone-nav-active" : "")}
            onClick={() => setTab("home")}
          >
            <Home size={11} />
            Home
          </button>
          <button
            type="button"
            className={s(tab === "alumni" ? "phone-nav-active" : "")}
            onClick={() => setTab("alumni")}
          >
            <Users size={11} />
            Alumni
          </button>
          <button
            type="button"
            className={s(tab === "events" ? "phone-nav-active" : "")}
            onClick={() => setTab("events")}
          >
            <Calendar size={11} />
            Events
          </button>
          <button
            type="button"
            className={s(tab === "gallery" ? "phone-nav-active" : "")}
            onClick={() => setTab("gallery")}
          >
            <Images size={11} />
            Gallery
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   COMPONENT: HeroCardStack
========================================================= */

function HeroCardStack({ items = [], interval = 2600, loading = false }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!items || items.length === 0) return;
    setActive(0);

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReduced) return;

    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setActive((prev) => (prev + 1) % items.length);
    }, interval);

    return () => clearInterval(id);
  }, [items?.length, interval]);

  if (!items || items.length === 0) {
    if (!loading) return null;
    return (
      <div className={s("hero-carousel")} aria-hidden="true">
        <div className={s("hero-carousel-stage")}>
          <div
            className={s("hero-carousel-card is-front")}
            style={{
              "--rel": 0,
              "--dist": 0,
              background: "linear-gradient(135deg, #f3ebe6 0%, #e7dcd5 100%)",
            }}
          />
        </div>
        <div className={s("hero-carousel-label")}>
          <SkeletonBox width={150} height={14} style={{ margin: "0 auto 6px" }} />
          <div className={s("hero-carousel-label-meta")}>
            <SkeletonBox width={110} height={11} style={{ margin: "0 auto" }} />
          </div>
        </div>
      </div>
    );
  }

  const count = items.length;
  const safeActive = ((active % count) + count) % count;
  const front = items[safeActive] || items[0] || {};

  return (
    <div className={s("hero-carousel")}>
      <div className={s("hero-carousel-stage")} aria-hidden="true">
        {items.map((person, i) => {
          // position relative to the active card, wrapped into shortest signed distance
          let rel = i - safeActive;
          if (rel > count / 2) rel -= count;
          if (rel < -count / 2) rel += count;

          const isFront = rel === 0;
          const dist = Math.abs(rel);

          const cardStyle = {
            "--rel": rel,
            "--dist": dist,
          };

          return (
            <div
              className={s(`hero-carousel-card ${isFront ? "is-front" : ""}`)}
              style={cardStyle}
              key={person.id || i}
            >
              <img src={person.image} alt={person.name} />
            </div>
          );
        })}
      </div>

      <div className={s("hero-carousel-label")}>
        <strong>{front.name}</strong>
        <div className={s("hero-carousel-label-meta")}>
          <span>{front.batch}</span>
          <span className={s("hero-carousel-dot")} />
          <span>{front.role}</span>
        </div>
      </div>
    </div>
  );
}

/* =================================================
   ALUMNI ROLLING CARD
================================================= */

function AlumniRollingCard({ image, name, role }) {
  return (
    <article className={s("alumni-rolling-card")}>
      <div className={s("alumni-photo-wrapper")}>
        <img src={image} alt={name} className={s("alumni-photo")} />

        <span className={s("alumni-live-dot")}></span>
      </div>

      <div className={s("alumni-rolling-info")}>
        <h3>{name}</h3>

        <p>{role}</p>
      </div>

      <span className={s("alumni-card-arrow")}>↗</span>
    </article>
  );
}
/* =================================================
   EVENT CARD
================================================= */

function EventCard({ ev }) {
  const [imgFailed, setImgFailed] = useState(false);
  const eventImg = ev.image || ev.imageUrl || "";
  const showImage = Boolean(eventImg) && !imgFailed;

  return (
    <article className={s("event-card")}>
      <div className={s("event-media")}>
        {showImage ? (
          <img
            src={eventImg}
            alt={ev.title}
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className={s("event-media-fallback")} aria-hidden="true">
            <Calendar size={40} />
          </div>
        )}

        <div className={s("event-date")}>
          <strong>{ev.day}</strong>
          <span>{ev.month}</span>
        </div>

        <span className={s("event-type")}>{ev.category || "EVENT"}</span>
      </div>

      <div className={s("event-info")}>
        <h3>{ev.title}</h3>
        <p>{ev.description}</p>
        <span className={s("event-location")}>
          <MapPin size={11} /> {ev.venue}
        </span>
      </div>
    </article>
  );
}

/* =================================================
   DISCUSSION CARD
================================================= */

function DiscussionCard({ initials, name, time, message, replies, likes }) {
  return (
    <Reveal as={TiltCard} className={s("discussion-card")}>
      <div className={s("discussion-avatar")}>{initials}</div>

      <div className={s("discussion-body")}>
        <div className={s("discussion-meta")}>
          <strong>{name}</strong>
          <span>{time}</span>
        </div>

        <p>{message}</p>

        <div className={s("discussion-actions")}>
          <span className={s("discussion-stat")}>
            <MessageCircle size={13} /> {replies} Replies
          </span>
          <span className={s("discussion-stat")}>
            <Heart size={13} /> {likes} Likes
          </span>
          <span className={s("discussion-cta")}>View Thread →</span>
        </div>
      </div>
    </Reveal>
  );
}

/* =========================================================
   FALLBACK DATASETS (used if backend is slow/offline)
========================================================= */

const heroAlumniStack = [
  {
    id: "s1",
    name: "Arun Kumar",
    batch: "Batch of 2019",
    role: "Software Engineer @ Zoho",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "s2",
    name: "Priya S",
    batch: "Batch of 2020",
    role: "Data Analyst @ TCS",
    image:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "s3",
    name: "Rahul V",
    batch: "Batch of 2018",
    role: "AI Engineer @ Presidio",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "s4",
    name: "Keerthana R",
    batch: "Batch of 2021",
    role: "Product Designer @ Freshworks",
    image:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "s5",
    name: "Vignesh M",
    batch: "Batch of 2017",
    role: "Cloud Engineer @ Infosys",
    image:
      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80",
  },
];

const fallbackShowcaseAlumni = [
  {
    id: "f1",
    name: "Arun Kumar",
    role: "Software Engineer @ Zoho",
    image:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f2",
    name: "Priya S",
    role: "Data Analyst @ TCS",
    image:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f3",
    name: "Rahul V",
    role: "AI Engineer @ Presidio",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f4",
    name: "Keerthana R",
    role: "Product Designer @ Freshworks",
    image:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f5",
    name: "Vignesh M",
    role: "Cloud Engineer @ Infosys",
    image:
      "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f6",
    name: "Harish Kumar",
    role: "Full Stack Developer @ Amazon",
    image:
      "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f7",
    name: "Divya S",
    role: "Business Analyst @ Deloitte",
    image:
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f8",
    name: "Sanjay Kumar",
    role: "DevOps Engineer @ Microsoft",
    image:
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f9",
    name: "Nithya R",
    role: "HR Manager @ Google",
    image:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f10",
    name: "Karthik S",
    role: "Software Architect @ Cisco",
    image:
      "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f11",
    name: "Swetha P",
    role: "UX Designer",
    image:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
  },
  {
    id: "f12",
    name: "Adithya R",
    role: "Machine Learning Engineer",
    image:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80",
  },
];

const fallbackEvents = [
  {
    id: "fe1",
    day: "15",
    month: "MAR",
    category: "REUNION",
    title: "VEC Alumni Meet 2026",
    description: "Reconnect with classmates and revisit your college memories.",
    venue: "Velammal Engineering College",
  },
  {
    id: "fe2",
    day: "22",
    month: "APR",
    category: "NETWORKING",
    title: "Alumni Industry Connect",
    description:
      "Meet professionals from different industries and build meaningful connections.",
    venue: "Chennai Trade Centre",
  },
  {
    id: "fe3",
    day: "10",
    month: "MAY",
    category: "MENTORSHIP",
    title: "Alumni Mentorship Session",
    description:
      "Experienced alumni share career insights with the next generation.",
    venue: "Online (Google Meet)",
  },
  {
    id: "fe4",
    day: "18",
    month: "JUN",
    category: "WORKSHOP",
    title: "Tech Skills Bootcamp",
    description:
      "Hands-on workshop covering the latest in AI, cloud and full-stack development.",
    venue: "VEC Auditorium, Chennai",
  },
  {
    id: "fe5",
    day: "05",
    month: "JUL",
    category: "REUNION",
    title: "Department Batch Meetup",
    description:
      "Celebrate your department's legacy and reconnect with batch mates.",
    venue: "Velammal Engineering College",
  },
  {
    id: "fe6",
    day: "20",
    month: "AUG",
    category: "NETWORKING",
    title: "Startup & Innovation Summit",
    description:
      "Alumni entrepreneurs pitch ideas and connect with investors and mentors.",
    venue: "Taj Coromandel, Bengaluru",
  },
];

/* =========================================================
   MAIN LANDING PAGE
========================================================= */

function LandingPage() {
  const navigate = useNavigate();
  const isLoggedIn = Boolean(getToken());
  const sessionUser = getUser();
  const userRole = String(getRole() || sessionUser?.role || "STUDENT").toUpperCase();
  const dashboardPath =
    userRole === "ADMIN"
      ? "/admin"
      : userRole === "ALUMNI"
        ? "/alumni"
        : "/student";

  const cachedLanding = useMemo(() => getCachedLandingData(), []);
  const [isLoading, setIsLoading] = useState(true);
  const [landingLoading, setLandingLoading] = useState(!cachedLanding);

  // Dynamic Landing Page State from Backend (hydrated from cache immediately if available)
  const [stats, setStats] = useState(
    cachedLanding?.stats || {
      yearsOfExcellence: Math.max(1, new Date().getFullYear() - 1995),
      alumniCount: 0,
      alumniSuffix: "+",
      departmentsCount: 15,
      eventsCount: 0,
    },
  );
  const [heroAlumni, setHeroAlumni] = useState(
    Array.isArray(cachedLanding?.heroAlumni) ? cachedLanding.heroAlumni : [],
  );
  const [showcaseAlumni, setShowcaseAlumni] = useState(
    Array.isArray(cachedLanding?.showcaseAlumni) ? cachedLanding.showcaseAlumni : [],
  );
  const [events, setEvents] = useState(
    Array.isArray(cachedLanding?.events) ? cachedLanding.events : [],
  );

  useEffect(() => {
    let isMounted = true;

    // Fetch dynamic landing page data from backend
    getLandingData()
      .then((res) => {
        if (!isMounted) return;
        const data = res?.data || res;
        if (data?.stats) {
          setStats(data.stats);
        }
        if (Array.isArray(data?.heroAlumni) && data.heroAlumni.length > 0) {
          setHeroAlumni(data.heroAlumni);
        }
        if (Array.isArray(data?.showcaseAlumni) && data.showcaseAlumni.length > 0) {
          setShowcaseAlumni(data.showcaseAlumni);
        }
        if (Array.isArray(data?.events) && data.events.length > 0) {
          setEvents(data.events);
        }
      })
      .catch((err) => {
        console.warn("Could not fetch landing page data from backend:", err);
      })
      .finally(() => {
        if (isMounted) setLandingLoading(false);
      });

    const timer = setTimeout(() => {
      if (isMounted) setIsLoading(false);
    }, 800);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, []);

  // Split showcase alumni evenly across 3 marquee rows
  const displayAlumni = showcaseAlumni || [];
  const row1 = [];
  const row2 = [];
  const row3 = [];
  displayAlumni.forEach((item, index) => {
    if (index % 3 === 0) row1.push(item);
    else if (index % 3 === 1) row2.push(item);
    else row3.push(item);
  });

  const fillRow = (row) => {
    if (!row || row.length === 0) return [];
    let filled = [...row];
    while (filled.length < 6 && filled.length > 0) {
      filled = filled.concat(row);
    }
    return filled;
  };
  const filledRow1 = fillRow(row1);
  const filledRow2 = fillRow(row2);
  const filledRow3 = fillRow(row3);

  // Prepare events for infinite marquee
  const fillEvents = (evList) => {
    if (!evList || evList.length === 0) return [];
    let filled = [...evList];
    while (filled.length < 6 && filled.length > 0) {
      filled = filled.concat(evList);
    }
    return filled;
  };
  const displayEvents = fillEvents(events);

  const scrollToSection = (id) => {
    const section = document.getElementById(id);

    if (section) {
      section.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  const heroRef = useRef(null);
  const navRef = useRef(null);

  useLayoutEffect(() => {
    const node = navRef.current;
    if (!node) return;

    const setNavHeight = () => {
      document.documentElement.style.setProperty(
        "--nav-h",
        `${node.offsetHeight}px`,
      );
    };

    setNavHeight();

    const ro = new ResizeObserver(setNavHeight);
    ro.observe(node);
    window.addEventListener("resize", setNavHeight);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", setNavHeight);
    };
  }, []);

  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    let ticking = false;

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrollY(window.scrollY);

          ticking = false;
        });

        ticking = true;
      }
    };

    window.addEventListener("scroll", onScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const getScrollProgress = () => {
    if (typeof document === "undefined" || typeof window === "undefined") {
      return 0;
    }

    const total = document.documentElement.scrollHeight - window.innerHeight;

    if (total <= 0) {
      return 0;
    }

    return Math.min(scrollY / total, 1);
  };

  return (
    <main className={s("landing-page")}>
      {/* =================================================
        NAVBAR
    ================================================= */}

      <header
        ref={navRef}
        className={s(`lp-navbar ${scrollY > 8 ? "lp-navbar--scrolled" : ""}`)}
      >
        {/* ---------- BRAND ---------- */}

        <div className={s("lp-navbar__brand")}>
          <img
            src={vecLogo}
            alt="Velammal Engineering College emblem"
            className={s("lp-navbar__logo")}
          />

          <div className={s("lp-navbar__college-domain")}>
            <span className={s("lp-navbar__college-name")}>VELAMMAL</span>
            <span className={s("lp-navbar__college-sub")}>ENGINEERING COLLEGE</span>
            <span className={s("lp-navbar__college-tagline")}>
              The Wheel of Knowledge rolls on!
            </span>
            <span className={s("lp-navbar__college-autonomous")}>
              (An Autonomous Institution)
            </span>
          </div>
        </div>

        {/* ---------- APP NAME (CENTERED) ---------- */}

        <span className={s("lp-navbar__app-name")}>
          VEC<span className={s("lp-navbar__app-name-accent")}>Connect</span>
        </span>

        {/* ---------- ACTION BUTTONS ---------- */}

        <div className={s("lp-navbar__actions")}>
          {isLoggedIn ? (
            <>
              <button
                type="button"
                className={s("lp-navbar__login-btn")}
                onClick={() => navigate(dashboardPath)}
                aria-label="Go to Dashboard"
              >
                <span className={s("lp-navbar__icon-solid")} aria-hidden="true">
                  <ArrowRight size={16} />
                </span>
                <span className={s("lp-navbar__btn-label")}>Dashboard</span>
              </button>

              <button
                type="button"
                className={s("lp-navbar__register-btn")}
                onClick={() => navigate(`${dashboardPath}/profile`)}
                aria-label="My Profile"
              >
                <span className={s("lp-navbar__icon-glass")} aria-hidden="true">
                  <Users size={16} />
                </span>
                <span className={s("lp-navbar__btn-label")}>Profile</span>
              </button>
            </>
          ) : (
            <>
              {/* LOGIN */}

              <button
                type="button"
                className={s("lp-navbar__login-btn")}
                onClick={() => navigate("/login")}
                aria-label="Log in"
              >
                <span className={s("lp-navbar__icon-solid")} aria-hidden="true">
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M8 4H5.5C4.67 4 4 4.67 4 5.5V14.5C4 15.33 4.67 16 5.5 16H8"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    <path
                      d="M12 13L16 10L12 7"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    <path
                      d="M16 10H8"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>

                <span className={s("lp-navbar__btn-label")}>Log in</span>
              </button>

              {/* REGISTER */}

              <button
                type="button"
                className={s("lp-navbar__register-btn")}
                onClick={() => navigate("/register")}
                aria-label="Register"
              >
                <span className={s("lp-navbar__icon-glass")} aria-hidden="true">
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <circle
                      cx="8"
                      cy="7"
                      r="2.8"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />

                    <path
                      d="M3.5 16C3.5 13 5.6 11.3 8 11.3C10.4 11.3 12.5 13 12.5 16"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />

                    <path
                      d="M15.5 6.5V11"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />

                    <path
                      d="M13.3 8.75H17.7"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>

                <span className={s("lp-navbar__btn-label")}>Register</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* =================================================
        HERO
    ================================================= */}
      <section className={s("hero-section")} ref={heroRef}>
        <div
          className={s("hero-overlay")}
          style={{
            transform: `translateY(${scrollY * 0.25}px)`,
          }}
        />

        <div className={s("hero-particles")} aria-hidden="true">
          {[
            { left: "6%", top: "18%", size: 5, delay: "-1.2s", dur: "7.5s" },
            { left: "14%", top: "74%", size: 4, delay: "-3.4s", dur: "8.8s" },
            { left: "21%", top: "36%", size: 6, delay: "-0.7s", dur: "9.2s" },
            { left: "28%", top: "82%", size: 3, delay: "-4.8s", dur: "7.8s" },
            { left: "34%", top: "22%", size: 5, delay: "-2.1s", dur: "8.4s" },
            { left: "41%", top: "64%", size: 4, delay: "-5.5s", dur: "9.6s" },
            { left: "47%", top: "14%", size: 6, delay: "-1.9s", dur: "8.0s" },
            { left: "53%", top: "78%", size: 4, delay: "-3.9s", dur: "7.4s" },
            { left: "59%", top: "31%", size: 5, delay: "-0.4s", dur: "9.0s" },
            { left: "66%", top: "86%", size: 6, delay: "-4.2s", dur: "8.2s" },
            { left: "72%", top: "19%", size: 4, delay: "-2.7s", dur: "7.6s" },
            { left: "79%", top: "58%", size: 5, delay: "-5.1s", dur: "8.9s" },
            { left: "85%", top: "27%", size: 3, delay: "-1.5s", dur: "7.2s" },
            { left: "91%", top: "71%", size: 6, delay: "-3.1s", dur: "9.4s" },
            { left: "95%", top: "42%", size: 4, delay: "-4.6s", dur: "8.1s" },
            { left: "11%", top: "52%", size: 3, delay: "-2.3s", dur: "7.9s" },
            { left: "63%", top: "47%", size: 4, delay: "-0.9s", dur: "8.6s" },
            { left: "76%", top: "81%", size: 5, delay: "-3.6s", dur: "7.7s" },
          ].map((p, i) => (
            <span
              key={i}
              className={s("particle")}
              style={{
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size}px`,
                animationDelay: p.delay,
                animationDuration: p.dur,
              }}
            />
          ))}
        </div>

        <div
          className={s("landing-container hero-content")}
          style={{
            transform: `translateY(${scrollY * 0.12}px)`,
          }}
        >
          <div className={s("hero-label")}>
            <span></span>
            VEC ALUMNI NETWORK
          </div>

          <RevealHeading as="h1" direction="up">
            {(visible) => (
              <>
                <Words text="Connected by" visible={visible} startIndex={0} />
                <strong>
                  <Words text="Velammal." visible={visible} startIndex={2} />
                </strong>
              </>
            )}
          </RevealHeading>

          <p>
            A dedicated alumni community connecting graduates, students and the
            institution — building relationships that continue beyond college.
          </p>

          <div className={s("hero-buttons")}>
            <button
              className={s("hero-primary")}
              type="button"
              onClick={() => navigate(isLoggedIn ? dashboardPath : "/register")}
            >
              {isLoggedIn ? "GO TO DASHBOARD" : "JOIN THE ALUMNI NETWORK"}
              <span className={s("btn-arrow")}>
                <ArrowRight size={18} />
              </span>
            </button>
          </div>
        </div>

        <div className={s("hero-visual")} aria-hidden="true">
          <HeroCardStack items={heroAlumni} loading={landingLoading} />
        </div>
      </section>

      {/* =================================================
          ABOUT
      ================================================= */}

      <section className={s("intro-section")} id="about">
        <div className={s("landing-container intro-grid")}>
          <Reveal className={s("section-heading")} as="div">
            <span className={s("section-tag")}>ABOUT THE NETWORK</span>

            <RevealHeading as="h2" direction="right">
              {(visible) => (
                <>
                  <Words text="One College." visible={visible} startIndex={0} />
                  <br />
                  <span>
                    <Words
                      text="Thousands of Stories."
                      visible={visible}
                      startIndex={2}
                    />
                  </span>
                </>
              )}
            </RevealHeading>

            <div className={s("heading-line")}></div>
          </Reveal>

          <Reveal className={s("intro-content")} delay={150}>
            <p className={s("intro-large")}>
              The VEC Alumni Network brings together graduates from different
              batches, departments and generations under one connected
              community.
            </p>

            <p>
              Stay connected with your classmates, discover professional
              opportunities, participate in alumni events and continue
              contributing to the institution that shaped your journey.
            </p>

            <button
              className={s("text-button")}
              type="button"
              onClick={() => navigate("/register")}
            >
              BECOME A MEMBER
              <span className={s("btn-arrow")}>
                <ArrowRight size={18} />
              </span>
            </button>
          </Reveal>
        </div>
      </section>
      {/* =================================================
          AWARDS / NOMINATIONS
      ================================================= */}

      <section className={s("awards-section")} id="awards">
        <div className={s("landing-container")}>
          <Reveal className={s("center-heading")}>
            <span className={s("section-tag")}>NOMINATIONS OPEN — 2025</span>

            <RevealHeading as="h2" direction="up">
              {(visible) => (
                <>
                  <Words
                    text="Nominations are invited"
                    visible={visible}
                    startIndex={0}
                  />
                  <span>
                    {" "}
                    <Words
                      text="from alumni."
                      visible={visible}
                      startIndex={3}
                    />
                  </span>
                </>
              )}
            </RevealHeading>

            <p>
              We recognize our great minds cultivated by Velammal who leap above
              and beyond in their domain and inspire the young hearts to grow
              agile, by awarding them in the following categories.
            </p>
          </Reveal>

          <div className={s("awards-grid")}>
            <Reveal as={TiltCard} className={s("award-card")}>
              <div className={s("award-icon")}>
                <Trophy size={28} />
              </div>
              <h3>Placement Icon Award</h3>
              <p>Honoring outstanding placement achievements.</p>
              <a
                href="https://docs.google.com/forms/d/e/1FAIpQLSeE7HuWIO8IKZCds9yWoczTmnEDj-BOCcwECAK0V163DY1CAw/viewform?vc=0&c=0&w=1&flr=0"
                target="_blank"
                rel="noopener noreferrer"
              >
                NOMINATE <ArrowRight size={13} />
              </a>
            </Reveal>

            <Reveal as={TiltCard} className={s("award-card")} delay={80}>
              <div className={s("award-icon")}>
                <Rocket size={28} />
              </div>
              <h3>Emerging Entrepreneur Award</h3>
              <p>Celebrating alumni building bold new ventures.</p>
              <a
                href="https://docs.google.com/forms/d/e/1FAIpQLScHI8hXutr0Z-gAWd-PEEvk2cMDtpbhDwrfBXQ0oFNSYvCx5w/viewform?vc=0&c=0&w=1&flr=0"
                target="_blank"
                rel="noopener noreferrer"
              >
                NOMINATE <ArrowRight size={13} />
              </a>
            </Reveal>

            <Reveal as={TiltCard} className={s("award-card")} delay={160}>
              <div className={s("award-icon")}>
                <Star size={28} />
              </div>
              <h3>Path Breaker Award</h3>
              <p>Recognizing those who forged new paths in their field.</p>
              <a
                href="https://docs.google.com/forms/d/e/1FAIpQLScjLiVQJ-mf5nR4epofh7A4BoVvAUalt8zKivSM3bU66_i-VQ/viewform?vc=0&c=0&w=1&flr=0"
                target="_blank"
                rel="noopener noreferrer"
              >
                NOMINATE <ArrowRight size={13} />
              </a>
            </Reveal>

            <Reveal as={TiltCard} className={s("award-card")} delay={240}>
              <div className={s("award-icon")}>
                <Target size={28} />
              </div>
              <h3>Optimal Pursuer Award</h3>
              <p>For alumni pursuing excellence with focus and discipline.</p>
              <a
                href="https://docs.google.com/forms/d/e/1FAIpQLSesrerOBVQa50iyDH19RTeNBkYud3MZJgWJscQvr0Oa-3ihUg/viewform?vc=0&c=0&w=1&flr=0"
                target="_blank"
                rel="noopener noreferrer"
              >
                NOMINATE <ArrowRight size={13} />
              </a>
            </Reveal>

            <Reveal as={TiltCard} className={s("award-card")} delay={320}>
              <div className={s("award-icon")}>
                <Heart size={28} />
              </div>
              <h3>Humanitarian Award</h3>
              <p>Honoring alumni giving back to society and community.</p>
              <a
                href="https://docs.google.com/forms/d/e/1FAIpQLSes17JYKJifNfQGsHxSyoIi7d5YrKm4NGZpN6rT_A_Pvxim7w/viewform?vc=0&c=0&w=1&flr=0"
                target="_blank"
                rel="noopener noreferrer"
              >
                NOMINATE <ArrowRight size={13} />
              </a>
            </Reveal>
          </div>
        </div>
      </section>

      {/* =================================================
          ALUMNI CELL OVERVIEW + VISION
      ================================================= */}

      <section className={s("overview-section")} id="overview">
        <div className={s("landing-container overview-grid")}>
          <Reveal className={s("overview-block")}>
            <span className={s("section-tag")}>ALUMNI CELL OVERVIEW</span>

            <RevealHeading as="h2" direction="right">
              {(visible) => (
                <>
                  <Words
                    text="Building lifelong"
                    visible={visible}
                    startIndex={0}
                  />
                  <br />
                  <span>
                    <Words
                      text="connections."
                      visible={visible}
                      startIndex={2}
                    />
                  </span>
                </>
              )}
            </RevealHeading>

            <div className={s("heading-line")}></div>

            <p>
              The VEC Alumni Cell fosters relationships between alumni, students
              and the institution, nurturing lifelong connections and mutual
              growth. It plays a crucial role in engaging alumni, leveraging
              their expertise and strengthening institutional ties for the
              benefit of current students and the alma mater.
            </p>
          </Reveal>

          <Reveal className={s("vision-card")} delay={150}>
            <span className={s("vision-card-tag")}>OUR VISION</span>
            <p>
              To establish a strong, lifelong bond between the institution and
              its alumni, fostering a mutually beneficial relationship that
              enhances professional growth, knowledge sharing and institutional
              development.
            </p>
          </Reveal>
        </div>
      </section>

      {/* =================================================
          MISSION & OBJECTIVES
      ================================================= */}

      <section className={s("mission-section")}>
        <div className={s("landing-container")}>
          <Reveal className={s("center-heading")}>
            <span className={s("section-tag")}>WHAT DRIVES US</span>

            <RevealHeading as="h2" direction="up">
              {(visible) => (
                <>
                  <Words text="Mission &" visible={visible} startIndex={0} />
                  <span>
                    {" "}
                    <Words
                      text="Objectives."
                      visible={visible}
                      startIndex={2}
                    />
                  </span>
                </>
              )}
            </RevealHeading>
          </Reveal>

          <div className={s("mission-grid")}>
            <Reveal className={s("mission-panel")}>
              <h3>Mission</h3>
              <ul className={s("mission-list")}>
                <li>
                  To build a dynamic and engaged alumni network that contributes
                  to the academic and career growth of current students.
                </li>
                <li>
                  To facilitate mentorship programs, networking opportunities
                  and industry collaborations through alumni involvement.
                </li>
                <li>
                  To organize events and initiatives that strengthen
                  alumni-institution relationships.
                </li>
                <li>
                  To create a platform for alumni to contribute to institutional
                  growth through knowledge sharing, placements and corporate
                  connections.
                </li>
              </ul>
            </Reveal>

            <Reveal className={s("mission-panel")} delay={150}>
              <h3>Objectives of the Alumni Cell</h3>
              <ul className={s("mission-list")}>
                <li>
                  <strong>Strengthening Alumni Network</strong> — To create and
                  maintain a strong bond among alumni, faculty and current
                  students.
                </li>
                <li>
                  <strong>Mentorship &amp; Career Support</strong> — To provide
                  guidance, career counseling and professional mentorship to
                  students and recent graduates.
                </li>
                <li>
                  <strong>Industry Collaboration</strong> — To leverage alumni
                  expertise for guest lectures, workshops, internships and job
                  opportunities.
                </li>
                <li>
                  <strong>Institutional Growth &amp; Development</strong> — To
                  contribute to the institution's progress through feedback,
                  donations and infrastructure support.
                </li>
                <li>
                  <strong>Reunions &amp; Networking Events</strong> — To
                  organize meetups, reunions and networking sessions for alumni
                  to reconnect and collaborate.
                </li>
                <li>
                  <strong>Academic &amp; Research Contributions</strong> — To
                  support research, knowledge sharing and industry-academic
                  collaborations.
                </li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* =================================================
          STATISTICS
      ================================================= */}

      <section className={s("stats-section")}>
        <div className={s("stats-glow")} aria-hidden="true" />

        <div className={s("landing-container stats-grid")}>
          <Stat
            target={stats.yearsOfExcellence ?? Math.max(1, new Date().getFullYear() - 1995)}
            suffix="+"
            label="YEARS OF EXCELLENCE"
            icon={AnimatedTrophyIcon}
          />

          <Stat
            target={stats.alumniCount ?? 0}
            suffix={stats.alumniSuffix || "+"}
            label="ALUMNI COMMUNITY"
            icon={AnimatedCommunityIcon}
          />

          <Stat
            target={stats.departmentsCount ?? 15}
            suffix="+"
            label="DEPARTMENTS & PROGRAMMES"
            icon={AnimatedGradCapIcon}
          />

          <Stat
            target={stats.eventsCount ?? 0}
            suffix="+"
            label="ALUMNI EVENTS"
            icon={AnimatedCalendarIcon}
          />
        </div>
      </section>

      {/* =================================================
          ALUMNI SERVICES
      ================================================= */}

      <section className={s("features-section")}>
        <div className={s("landing-container")}>
          <Reveal className={s("center-heading")}>
            <span className={s("section-tag")}>ALUMNI SERVICES</span>
            <RevealHeading as="h2" direction="left">
              {(visible) => (
                <>
                  <Words
                    text="Everything you need,"
                    visible={visible}
                    startIndex={0}
                  />
                  <span>
                    {" "}
                    <Words
                      text="in one place."
                      visible={visible}
                      startIndex={3}
                    />
                  </span>
                </>
              )}
            </RevealHeading>
            <p>
              Stay informed, connected and involved with the VEC alumni
              community.
            </p>
          </Reveal>

          <div className={s("features-grid")}>
            <Reveal as={TiltCard} className={s("feature-card")}>
              <div className={s("feature-number")}>01</div>
              <div className={s("feature-icon-box")}>
                <span>
                  <Users size={24} />
                </span>
              </div>
              <h3>Alumni Directory</h3>
              <p>
                Discover and connect with alumni across different batches,
                departments and industries.
              </p>
              <button type="button" onClick={() => navigate("/register")}>
                EXPLORE DIRECTORY <ArrowRight size={14} />
              </button>
              <div className={s("feature-card-bar")} />
            </Reveal>

            <Reveal as={TiltCard} className={s("feature-card")} delay={100}>
              <div className={s("feature-number")}>02</div>
              <div className={s("feature-icon-box")}>
                <span>
                  <GraduationCap size={24} />
                </span>
              </div>
              <h3>Career & Mentorship</h3>
              <p>
                Connect students and alumni through mentorship, career guidance
                and opportunities.
              </p>
              <button
                type="button"
                onClick={() => scrollToSection("mentorship")}
              >
                FIND OPPORTUNITIES <ArrowRight size={14} />
              </button>
              <div className={s("feature-card-bar")} />
            </Reveal>

            <Reveal as={TiltCard} className={s("feature-card")} delay={200}>
              <div className={s("feature-number")}>03</div>
              <div className={s("feature-icon-box")}>
                <span>
                  <Calendar size={24} />
                </span>
              </div>
              <h3>Alumni Events</h3>
              <p>
                Participate in reunions, networking events, workshops and
                institutional activities.
              </p>
              <button type="button" onClick={() => scrollToSection("events")}>
                VIEW EVENTS <ArrowRight size={14} />
              </button>
              <div className={s("feature-card-bar")} />
            </Reveal>

            <Reveal as={TiltCard} className={s("feature-card")} delay={300}>
              <div className={s("feature-number")}>04</div>
              <div className={s("feature-icon-box")}>
                <span>
                  <Landmark size={24} />
                </span>
              </div>
              <h3>Give Back to VEC</h3>
              <p>
                Support students and contribute to the continued growth of the
                institution.
              </p>
              <button type="button" onClick={() => navigate("/register")}>
                GET INVOLVED <ArrowRight size={14} />
              </button>
              <div className={s("feature-card-bar")} />
            </Reveal>
          </div>
        </div>
      </section>

      {/* =================================================
          ALUMNI ROLLING SHOWCASE
      ================================================= */}

      <section className={s("directory-section alumni-showcase")} id="directory">
        <div className={s("landing-container")}>
          <Reveal className={s("alumni-showcase-heading")}>
            <span className={s("section-tag")}>OUR ALUMNI</span>

            <RevealHeading as="h2" direction="down">
              {(visible) => (
                <Words
                  text="From VEC to the world."
                  visible={visible}
                  startIndex={0}
                />
              )}
            </RevealHeading>

            <p>
              Meet the alumni building careers, companies and ideas across
              industries around the world.
            </p>
          </Reveal>

          <div className={s("alumni-rolling-wrapper")}>
            {/* ROW 1 */}
            <div className={s("alumni-marquee")}>
              <div className={s("alumni-marquee-track")}>
                {filledRow1.map((al, idx) => (
                  <AlumniRollingCard
                    key={`r1-${idx}-${al.id || idx}`}
                    image={al.image}
                    name={al.name}
                    role={al.role}
                  />
                ))}

                {/* DUPLICATE FOR INFINITE LOOP */}
                {filledRow1.map((al, idx) => (
                  <AlumniRollingCard
                    key={`r1-dup-${idx}-${al.id || idx}`}
                    image={al.image}
                    name={al.name}
                    role={al.role}
                  />
                ))}
              </div>
            </div>

            {/* ROW 2 */}
            <div className={s("alumni-marquee alumni-marquee-reverse")}>
              <div className={s("alumni-marquee-track")}>
                {filledRow2.map((al, idx) => (
                  <AlumniRollingCard
                    key={`r2-${idx}-${al.id || idx}`}
                    image={al.image}
                    name={al.name}
                    role={al.role}
                  />
                ))}

                {/* DUPLICATE FOR INFINITE LOOP */}
                {filledRow2.map((al, idx) => (
                  <AlumniRollingCard
                    key={`r2-dup-${idx}-${al.id || idx}`}
                    image={al.image}
                    name={al.name}
                    role={al.role}
                  />
                ))}
              </div>
            </div>

            {/* ROW 3 */}
            <div className={s("alumni-marquee")}>
              <div className={s("alumni-marquee-track alumni-marquee-slow")}>
                {filledRow3.map((al, idx) => (
                  <AlumniRollingCard
                    key={`r3-${idx}-${al.id || idx}`}
                    image={al.image}
                    name={al.name}
                    role={al.role}
                  />
                ))}

                {/* DUPLICATE FOR INFINITE LOOP */}
                {filledRow3.map((al, idx) => (
                  <AlumniRollingCard
                    key={`r3-dup-${idx}-${al.id || idx}`}
                    image={al.image}
                    name={al.name}
                    role={al.role}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className={s("alumni-showcase-footer")}>
            <span></span>

            <button type="button" onClick={() => navigate("/register")}>
              EXPLORE ALUMNI NETWORK
              <span className={s("btn-arrow")}>
                <ArrowRight size={18} />
              </span>
            </button>

            <span></span>
          </div>
        </div>
      </section>

      {/* =================================================
          EVENTS
      ================================================= */}

      <section className={s("events-section")} id="events">
        <div className={s("landing-container")}>
          <Reveal className={s("events-header")}>
            <div>
              <span className={s("section-tag")}>WHAT'S HAPPENING</span>
              <RevealHeading as="h2" direction="right">
                {(visible) => (
                  <>
                    <Words text="Alumni" visible={visible} startIndex={0} />{" "}
                    <span>
                      <Words text="Events" visible={visible} startIndex={1} />
                    </span>
                  </>
                )}
              </RevealHeading>
            </div>
            <button
              type="button"
              className={s("text-button")}
              onClick={() => navigate("/register")}
            >
              VIEW ALL EVENTS
              <span className={s("btn-arrow")}>
                <ArrowRight size={18} />
              </span>
            </button>
          </Reveal>
        </div>

        {/* Full-width scrolling track */}
        <div className={s("events-marquee-outer")}>
          <div
            className={s("events-marquee-track")}
            style={{
              animationDuration: `${Math.max(45, displayEvents.length * 7)}s`,
            }}
          >
            {displayEvents.map((ev, i) => (
              <EventCard key={`ev-${i}-${ev.id || i}`} ev={ev} />
            ))}

            {/* duplicates for seamless infinite loop */}
            {displayEvents.map((ev, i) => (
              <EventCard key={`ev-dup-${i}-${ev.id || i}`} ev={ev} />
            ))}
          </div>

          {/* Right fade shadow */}
          <div className={s("events-marquee-shadow")} />
        </div>
      </section>

      {/* =================================================
          ACHIEVEMENTS
      ================================================= */}

      <section className={s("achievement-section")}>
        <div className={s("landing-container")}>
          <Reveal className={s("center-heading")}>
            <span className={s("section-tag")}>ALUMNI ACHIEVEMENTS</span>

            <RevealHeading as="h2" direction="up">
              {(visible) => (
                <>
                  <Words
                    text="Different journeys."
                    visible={visible}
                    startIndex={0}
                  />{" "}
                  <span>
                    <Words
                      text="One legacy."
                      visible={visible}
                      startIndex={2}
                    />
                  </span>
                </>
              )}
            </RevealHeading>
          </Reveal>

          <div className={s("achievement-grid")}>
            <Reveal className={s("achievement-card")}>
              <span>
                <AnimatedTrophyIcon size={34} />
              </span>
              <strong>Entrepreneurs</strong>
              <small>Building businesses</small>
            </Reveal>

            <Reveal className={s("achievement-card")} delay={80}>
              <span>
                <AnimatedSparkBulbIcon size={34} />
              </span>
              <strong>Startup Founders</strong>
              <small>Creating new ideas</small>
            </Reveal>

            <Reveal className={s("achievement-card")} delay={160}>
              <span>
                <AnimatedLaptopIcon size={34} />
              </span>
              <strong>Technology Leaders</strong>
              <small>Driving innovation</small>
            </Reveal>

            <Reveal className={s("achievement-card")} delay={240}>
              <span>
                <AnimatedMicroscopeIcon size={34} />
              </span>
              <strong>Researchers</strong>
              <small>Expanding knowledge</small>
            </Reveal>

            <Reveal className={s("achievement-card")} delay={320}>
              <span>
                <AnimatedGradCapIcon size={34} />
              </span>
              <strong>Higher Studies</strong>
              <small>Learning globally</small>
            </Reveal>

            <Reveal className={s("achievement-card")} delay={400}>
              <span>
                <AnimatedMedalIcon size={34} />
              </span>
              <strong>Public Service</strong>
              <small>Serving society</small>
            </Reveal>
          </div>
        </div>
      </section>

      {/* =================================================
          MOBILE APP PROMOTION
      ================================================= */}

      <section className={s("app-section")}>
        <div className={s("landing-container app-grid")}>
          <Reveal className={s("app-content")}>
            <span className={s("section-tag")}>ALUMNI ON MOBILE</span>

            <RevealHeading as="h2" direction="left">
              {(visible) => (
                <>
                  <Words
                    text="Your alumni network,"
                    visible={visible}
                    startIndex={0}
                  />
                  <span>
                    {" "}
                    <Words text="anywhere." visible={visible} startIndex={3} />
                  </span>
                </>
              )}
            </RevealHeading>

            <p>
              Connect with classmates, discover opportunities, join events and
              stay connected directly from your phone.
            </p>

            <div className={s("app-buttons")}>
              <button type="button" onClick={openApkDownload}>
                <span>
                  <img
                    src={googlePlayIcon}
                    alt="Android APK"
                    style={{
                      width: "24px",
                      height: "24px",
                      objectFit: "contain",
                      display: "block",
                    }}
                  />
                </span>
                <div>
                  <small>DOWNLOAD FOR</small>
                  <strong>Android APK</strong>
                </div>
              </button>
            </div>
          </Reveal>

          <Reveal className={s("phone-mockup")} delay={150}>
            <PhoneMockupPreview stats={stats} alumniItems={heroAlumni} />
          </Reveal>
        </div>
      </section>

      {/* =================================================
          FOOTER
      ================================================= */}

      <footer id="footer" className={s("lp-footer")}>
        {/* ---------- CONTACT DETAILS ---------- */}
        <div className={s("lp-footer-contact")}>
          <div className={s("lp-footer-contact-inner")}>
            <div className={s("lp-footer-address-block")}>
              <h3>Contact Address</h3>
              <p className={s("lp-footer-address")}>
                Velammal Engineering College (Autonomous)
                <br />
                (Unit of Velammal Educational Trust),
                <br />
                Ambattur Red-hills Road, Surapet,
                <br />
                Chennai – 600 066. Tamil Nadu, India.
              </p>
            </div>

            <div className={s("lp-footer-contact-info")}>
              <p>
                Contact: <a href="tel:04426590758">044 26590758</a>
              </p>
              <p>
                Student Affairs: <a href="tel:04426591771">044 26591771</a>
              </p>
              <p>
                For Admissions: <a href="tel:9123547550">9123547550</a>,{" "}
                <a href="tel:8939221120">8939221120</a>
              </p>

              <div>
                <a
                  href="/Term_and_Conditions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={s("lp-footer-privacy")}
                >
                  Privacy, Terms and Conditions
                </a>
              </div>

              <div className={s("lp-footer-socials")}>
                <a
                  href="https://www.instagram.com/vec_chennai/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                >
                  <img
                    src={socialInstagram}
                    alt="Instagram"
                    style={{ transform: "scale(1.24)" }}
                  />
                </a>
                <a
                  href="https://www.linkedin.com/school/velammal-engineering-college/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                >
                  <img
                    src={socialLinkedin}
                    alt="LinkedIn"
                    style={{ transform: "scale(1.04)" }}
                  />
                </a>
                <a
                  href="https://x.com/VelammalEnggC"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Twitter"
                >
                  <img
                    src={socialX}
                    alt="X"
                    style={{ transform: "scale(1.22)" }}
                  />
                </a>
                <a
                  href="https://www.facebook.com/velammalengineeringcollege"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                >
                  <img
                    src={socialFacebook}
                    alt="Facebook"
                    style={{ transform: "scale(1.26)" }}
                  />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* ---------- MAP ---------- */}
        <div className={s("lp-footer-map")}>
          <div className={s("lp-footer-map-header")}>
            <h3>Campus Location</h3>
            <a
              href="https://maps.google.com/?cid=12408375836417538687"
              target="_blank"
              rel="noopener noreferrer"
              className={s("lp-footer-map-link")}
            >
              View Full Map ↗
            </a>
          </div>
          <iframe
            title="Google Maps"
            src="https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d1757.9530530830932!2d80.19081618175407!3d13.149609328912868!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3a5264a10c856599%3A0xac3348f41097ba7f!2sVelammal%20Engineering%20College!5e1!3m2!1sen!2sin!4v1723700873764!5m2!1sen!2sin"
            width="100%"
            height="290"
            style={{ border: 0, width: "100%" }}
            allowFullScreen
            loading="lazy"
          />
        </div>

        {/* ---------- COPYRIGHT ---------- */}
        <div className={s("lp-footer-bottom")}>
          <p>
            <a href="https://velammal.edu.in/webteam" rel="noopener noreferrer">
              © WebOps VEC
            </a>
            , Velammal Engineering College, Chennai
          </p>
        </div>
      </footer>
    </main>
  );
}

export default LandingPage;
