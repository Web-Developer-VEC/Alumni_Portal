import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Search,
    Plus,
    Send,
    Paperclip,
    Smile,
    Image as ImageIcon,
    FileText,
    Share2,
    User,
    MoreVertical,
    Info,
    X,
    ArrowLeft,
    Check,
    CheckCheck,
    Reply,
    Copy,
    Pencil,
    Trash2,
    Archive,
    Download,
    ExternalLink,
    MessageSquare,
} from "lucide-react";
import { toast } from "react-toastify";
import { io } from "socket.io-client";
import api from "../../api/api";
import { getUser, getRole, getToken, getRefreshToken, setSession } from "../../api/session";
import { BACKEND_URL } from "../../utils/apiBase";
import { Capacitor } from "@capacitor/core";
import { openOrDownloadUrl } from "../../utils/openExternal";
import {
    fetchConversations,
    fetchMessages,
    fetchEligibleUsers,
    sendMessageApi,
    acceptMessageRequestApi,
    rejectMessageRequestApi,
    blockConversationApi,
    unblockConversationApi,
    toggleArchiveApi,
    toggleReactionApi,
    editMessageApi,
    deleteMessageApi,
} from "../../api/messages";
import styles from "./Messages.module.css";
import { MessagesListSkeleton } from "../../components/common/Skeleton";
import { resolveMediaUrl } from "../../utils/mediaUrl";

const QUICK_EMOJIS = [
    "👍", "❤️", "😂", "🎉", "👏", "🔥",
    "🙏", "😍", "💯", "✨", "🤝", "🚀",
];

const ANIMATED_EMOJIS = {
    "👍": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44d/lottie.json",
    "❤️": "https://fonts.gstatic.com/s/e/notoemoji/latest/2764_fe0f/lottie.json",
    "😂": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/lottie.json",
    "🎉": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f389/lottie.json",
    "👏": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44f/lottie.json",
    "🔥": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f525/lottie.json",
    "🙏": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f64f/lottie.json",
    "😍": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f60d/lottie.json",
    "💯": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f4af/lottie.json",
    "✨": "https://fonts.gstatic.com/s/e/notoemoji/latest/2728/lottie.json",
    "🤝": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f91d/lottie.json",
    "🚀": "https://fonts.gstatic.com/s/e/notoemoji/latest/1f680/lottie.json",
};

const notoLottieCache = new Map(Object.entries(ANIMATED_EMOJIS));
const notoInflight = new Map();

const getNotoEmojiCandidates = (emoji) => {
    const trimmed = String(emoji || "").trim();
    const full = Array.from(trimmed)
        .map((c) => c.codePointAt(0)?.toString(16))
        .filter(Boolean)
        .join("_");
    const noFe0f = Array.from(trimmed)
        .map((c) => c.codePointAt(0)?.toString(16))
        .filter((h) => h && h !== "fe0f")
        .join("_");
    return Array.from(new Set([full, noFe0f].filter(Boolean))).map(
        (hex) => `https://fonts.gstatic.com/s/e/notoemoji/latest/${hex}/lottie.json`
    );
};

const resolveNotoLottieUrl = async (emoji) => {
    const key = String(emoji || "").trim();
    if (notoLottieCache.has(key)) return notoLottieCache.get(key);
    if (notoInflight.has(key)) return notoInflight.get(key);

    const task = (async () => {
        for (const url of getNotoEmojiCandidates(key)) {
            try {
                const res = await fetch(url, { method: "HEAD" });
                if (res.ok) {
                    notoLottieCache.set(key, url);
                    return url;
                }
            } catch {
                // ignore network failure
            }
        }
        notoLottieCache.set(key, null);
        return null;
    })();

    notoInflight.set(key, task);
    try {
        return await task;
    } finally {
        notoInflight.delete(key);
    }
};

function AnimatedOrLargeEmoji({ emoji }) {
    const key = String(emoji || "").trim();
    const [lottieUrl, setLottieUrl] = useState(() =>
        notoLottieCache.has(key) ? notoLottieCache.get(key) : undefined
    );

    useEffect(() => {
        if (notoLottieCache.has(key)) {
            setLottieUrl(notoLottieCache.get(key));
            return;
        }
        let active = true;
        resolveNotoLottieUrl(key).then((url) => {
            if (active) setLottieUrl(url);
        });
        return () => {
            active = false;
        };
    }, [key]);

    if (lottieUrl) {
        return (
            <dotlottie-wc
                src={lottieUrl}
                autoplay
                loop
                style={{
                    width: "64px",
                    height: "64px",
                    display: "block",
                }}
            />
        );
    }

    return <span className={styles.singleEmojiPop}>{key}</span>;
}

const isSingleEmojiOnly = (value) => {
    const trimmed = String(value || "").trim();
    if (!trimmed || trimmed.length > 24) return false;
    return /^(?:\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)$/u.test(
        trimmed
    );
};

const mergeFetchedConversations = (prev, fetched) => {
    const drafts = (prev || []).filter(
        (c) =>
            String(c.id).startsWith("draft_") &&
            !fetched.some(
                (fc) => String(fc.participant?.id) === String(c.participant?.id)
            )
    );
    return [...drafts, ...fetched];
};

const DoubleForwardIcon = ({ size = 14 }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        <polyline points="11 17 16 12 11 7" />
        <polyline points="16 17 21 12 16 7" />
        <path d="M3 18v-2a4 4 0 0 1 4-4h9" />
    </svg>
);

const ME_ID = "me";
const INITIAL_LIMIT = 3;

const canMessageRole = (senderRole, receiverRole) => {
    const s = String(senderRole || "").toUpperCase();
    const r = String(receiverRole || "").toUpperCase();
    if (s === "ADMIN" || r === "ADMIN") return false;
    if (s === "STUDENT" && r === "STUDENT") return false;
    if (
        (s === "STUDENT" && r === "ALUMNI") ||
        (s === "ALUMNI" && r === "STUDENT") ||
        (s === "ALUMNI" && r === "ALUMNI")
    ) {
        return true;
    }
    return false;
};

const DUMMY_USERS = [
    {
        id: "u1",
        name: "Arun Kumar",
        role: "ALUMNI",
        department: "Computer Science Engineering",
        batch: "2019",
        profilePic: "https://randomuser.me/api/portraits/men/32.jpg",
        online: true,
        lastSeen: null,
    },
    {
        id: "u2",
        name: "Priya Sharma",
        role: "STUDENT",
        department: "Information Technology",
        batch: "2027",
        profilePic: "https://randomuser.me/api/portraits/women/44.jpg",
        online: true,
        lastSeen: null,
    },
    {
        id: "u3",
        name: "Dr. Karthik Raj",
        role: "ADMIN",
        department: "Computer Science Engineering",
        batch: "",
        profilePic: "https://randomuser.me/api/portraits/men/46.jpg",
        online: false,
        lastSeen: new Date(Date.now() - 25 * 60000).toISOString(),
    },
    {
        id: "u4",
        name: "Divya S",
        role: "ALUMNI",
        department: "Electronics & Communication",
        batch: "2020",
        profilePic: "https://randomuser.me/api/portraits/women/68.jpg",
        online: false,
        lastSeen: new Date(Date.now() - 2 * 3600000).toISOString(),
    },
    {
        id: "u5",
        name: "Rahul Kumar",
        role: "STUDENT",
        department: "Mechanical Engineering",
        batch: "2026",
        profilePic: "https://randomuser.me/api/portraits/men/52.jpg",
        online: true,
        lastSeen: null,
    },
    {
        id: "u6",
        name: "Meena Raj",
        role: "ALUMNI",
        department: "Data Science",
        batch: "2021",
        profilePic: "https://randomuser.me/api/portraits/women/36.jpg",
        online: false,
        lastSeen: new Date(Date.now() - 86400000).toISOString(),
    },
];

const DUMMY_POSTS = [
    {
        id: "p1",
        title: "Software Engineer — Referral Available",
        company: "Infosys",
        content:
            "Hiring 2025/2026 graduates for Cloud & Full-Stack roles in Chennai and Bengaluru. Direct alumni referral open.",
        fileUrls: [
            "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80",
        ],
        createdAt: new Date(Date.now() - 3 * 3600000).toISOString(),
        author: DUMMY_USERS[0],
    },
    {
        id: "p2",
        title: "Summer Data Analytics Internship",
        company: "Zoho",
        content:
            "Two internship openings for final-year IT & CSE students interested in SQL, Python, and BI dashboards.",
        fileUrls: [],
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        author: DUMMY_USERS[5],
    },
    {
        id: "p3",
        title: "Annual VEC Alumni Meet 2026",
        company: "Velammal Engineering College",
        content:
            "Join us at the Main Auditorium for keynote talks, networking sessions, and batch reunions. Registrations close Friday.",
        fileUrls: [
            "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=800&q=80",
        ],
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        author: DUMMY_USERS[2],
    },
];

const hrsAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();
const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

const INITIAL_CONVERSATIONS = [
    {
        id: "c1",
        participant: DUMMY_USERS[0],
        lastMessageText: "Sure! I can refer you for the Chennai opening.",
        lastMessageType: "text",
        lastMessageAt: minsAgo(5),
        unreadCount: 2,
        isArchived: false,
        messagingStatus: "unrestricted",
        initialLimit: INITIAL_LIMIT,
        participantMessageCounts: { [ME_ID]: 3, u1: 4 },
    },
    {
        id: "c2",
        participant: DUMMY_USERS[1],
        lastMessageText: "Thank you for sharing the internship details!",
        lastMessageType: "text",
        lastMessageAt: minsAgo(28),
        unreadCount: 1,
        isArchived: false,
        messagingStatus: "unrestricted",
        initialLimit: INITIAL_LIMIT,
        participantMessageCounts: { [ME_ID]: 3, u2: 3 },
    },
    {
        id: "c4",
        participant: DUMMY_USERS[3],
        lastMessageText: "Placement_Prep_Guide.pdf",
        lastMessageType: "file",
        lastMessageAt: hrsAgo(26),
        unreadCount: 0,
        isArchived: false,
        messagingStatus: "unrestricted",
        initialLimit: INITIAL_LIMIT,
        participantMessageCounts: { [ME_ID]: 3, u4: 3 },
    },
    {
        id: "c5",
        participant: DUMMY_USERS[5],
        lastMessageText: "Let's catch up after the keynote session.",
        lastMessageType: "text",
        lastMessageAt: hrsAgo(96),
        unreadCount: 0,
        isArchived: true,
        messagingStatus: "unrestricted",
        initialLimit: INITIAL_LIMIT,
        participantMessageCounts: { [ME_ID]: 3, u6: 3 },
    },
];

const INITIAL_MESSAGES = {
    c1: [
        {
            id: "m101",
            conversationId: "c1",
            senderId: "u1",
            messageType: "text",
            content: "Hi! Saw your profile on the VEC Alumni Portal. Great work on your projects!",
            attachments: [],
            reactions: [{ emoji: "👍", userId: ME_ID }],
            readBy: ["u1", ME_ID],
            deliveredTo: ["u1", ME_ID],
            createdAt: hrsAgo(24),
        },
        {
            id: "m102",
            conversationId: "c1",
            senderId: ME_ID,
            messageType: "text",
            content: "Thank you Arun! I noticed Infosys has openings for full-stack roles.",
            attachments: [],
            reactions: [],
            readBy: [ME_ID, "u1"],
            deliveredTo: [ME_ID, "u1"],
            createdAt: minsAgo(40),
        },
        {
            id: "m103",
            conversationId: "c1",
            senderId: "u1",
            messageType: "sharedPost",
            content: "",
            sharedPost: DUMMY_POSTS[0],
            attachments: [],
            reactions: [{ emoji: "🔥", userId: ME_ID }],
            readBy: ["u1", ME_ID],
            deliveredTo: ["u1", ME_ID],
            createdAt: minsAgo(20),
        },
        {
            id: "m104",
            conversationId: "c1",
            senderId: "u1",
            messageType: "link",
            content: "You can check the full role details here: https://www.infosys.com/careers/",
            linkPreview: {
                url: "https://www.infosys.com/careers/",
                title: "Careers at Infosys",
                description: "Explore technology, consulting, and cloud engineering roles across India.",
                image: "",
                domain: "infosys.com",
            },
            attachments: [],
            reactions: [],
            readBy: ["u1"],
            deliveredTo: ["u1", ME_ID],
            createdAt: minsAgo(10),
        },
        {
            id: "m105",
            conversationId: "c1",
            senderId: "u1",
            messageType: "text",
            content: "Sure! I can refer you for the Chennai opening.",
            replyTo: {
                id: "m102",
                senderName: "You",
                content: "I noticed Infosys has openings for full-stack roles.",
                messageType: "text",
            },
            attachments: [],
            reactions: [],
            readBy: ["u1"],
            deliveredTo: ["u1", ME_ID],
            createdAt: minsAgo(5),
        },
    ],
    c2: [
        {
            id: "m201",
            conversationId: "c2",
            senderId: ME_ID,
            messageType: "sharedPost",
            content: "Hey Priya, this internship might be a great fit for you!",
            sharedPost: DUMMY_POSTS[1],
            attachments: [],
            reactions: [{ emoji: "❤️", userId: "u2" }],
            readBy: [ME_ID, "u2"],
            deliveredTo: [ME_ID, "u2"],
            createdAt: minsAgo(45),
        },
        {
            id: "m202",
            conversationId: "c2",
            senderId: "u2",
            messageType: "text",
            content: "Thank you for sharing the internship details!",
            attachments: [],
            reactions: [],
            readBy: ["u2"],
            deliveredTo: ["u2", ME_ID],
            createdAt: minsAgo(28),
        },
    ],
    c3: [
        {
            id: "m301",
            conversationId: "c3",
            senderId: "u3",
            messageType: "sharedPost",
            content: "Please share this update with your batchmates.",
            sharedPost: DUMMY_POSTS[2],
            attachments: [],
            reactions: [{ emoji: "🎉", userId: ME_ID }],
            readBy: ["u3", ME_ID],
            deliveredTo: ["u3", ME_ID],
            createdAt: hrsAgo(3),
        },
        {
            id: "m302",
            conversationId: "c3",
            senderId: "u3",
            messageType: "sharedProfile",
            content: "You can also coordinate with Meena for volunteer slots.",
            sharedProfile: DUMMY_USERS[5],
            attachments: [],
            reactions: [],
            readBy: ["u3", ME_ID],
            deliveredTo: ["u3", ME_ID],
            createdAt: hrsAgo(2.5),
        },
    ],
    c4: [
        {
            id: "m401",
            conversationId: "c4",
            senderId: "u4",
            messageType: "image",
            content: "Snapshot from last year's campus panel!",
            attachments: [
                {
                    url: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=800&q=80",
                    fileName: "Alumni_Panel.jpg",
                    fileType: "image/jpeg",
                    fileSize: 245000,
                    kind: "image",
                },
            ],
            reactions: [],
            readBy: ["u4", ME_ID],
            deliveredTo: ["u4", ME_ID],
            createdAt: hrsAgo(28),
        },
        {
            id: "m402",
            conversationId: "c4",
            senderId: "u4",
            messageType: "file",
            content: "Here is the interview preparation PDF I promised.",
            attachments: [
                {
                    url: "#",
                    fileName: "Placement_Prep_Guide.pdf",
                    fileType: "application/pdf",
                    fileSize: 1480000,
                    kind: "file",
                },
            ],
            reactions: [{ emoji: "🙏", userId: ME_ID }],
            readBy: ["u4", ME_ID],
            deliveredTo: ["u4", ME_ID],
            createdAt: hrsAgo(26),
        },
    ],
    c5: [
        {
            id: "m501",
            conversationId: "c5",
            senderId: "u6",
            messageType: "text",
            content: "Let's catch up after the keynote session.",
            attachments: [],
            reactions: [],
            readBy: ["u6", ME_ID],
            deliveredTo: ["u6", ME_ID],
            createdAt: hrsAgo(96),
        },
    ],
};

const getInitials = (name = "") =>
    name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join("") || "U";

const formatTime = (ts) => {
    if (!ts) return "";
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const formatDateLabel = (ts) => {
    if (!ts) return "";
    const d = new Date(ts);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatFileSize = (bytes = 0) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const extractUrls = (text = "") => {
    const matches = String(text).match(/(?:https?:\/\/|www\.)[^\s<>"']+/gi) || [];
    return matches.map((raw) => {
        const cleaned = raw.replace(/[.,;!?)]+$/, "");
        return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    });
};

const extractUrl = (text = "") => {
    const match = String(text).match(/https?:\/\/[^\s<>"']+/i);
    return match ? match[0].replace(/[.,;!?)]+$/, "") : null;
};

const Avatar = ({ user, size = 44, showOnline = false }) => {
    const [err, setErr] = useState(false);
    return (
        <div
            className={styles.convAvatarWrap}
            style={{ width: size, height: size }}
        >
            {user?.profilePic && !err ? (
                <img
                    src={user.profilePic}
                    alt={user.name || "User"}
                    className={styles.avatarImg}
                    onError={() => setErr(true)}
                />
            ) : (
                <div className={styles.avatarFallback}>
                    {getInitials(user?.name)}
                </div>
            )}
            {showOnline && user?.online && <span className={styles.onlineDot} />}
        </div>
    );
};

const renderTextWithLinks = (text) => {
    if (!text) return null;
    const parts = String(text).split(/(https?:\/\/[^\s<>"']+)/gi);
    return parts.map((part, i) => {
        if (/^https?:\/\//i.test(part)) {
            return (
                <a
                    key={i}
                    href={part}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.msgLink}
                >
                    {part}
                </a>
            );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
    });
};

const mapApiMessage = (msg, myId) => {
    const attachments = (msg.attachments || []).map((a) => ({
        url: resolveMediaUrl(a.url),
        fileName: a.fileName,
        fileType: a.mimeType || a.fileType,
        fileSize: a.size || a.fileSize,
        kind: a.fileType === "image" || String(a.mimeType || "").startsWith("image/") ? "image" : "file",
    }));
    const senderId =
        typeof msg.sender === "object" && msg.sender !== null
            ? msg.sender._id || msg.sender.id
            : msg.sender;
    const messageType =
        msg.messageType && msg.messageType !== "text"
            ? msg.messageType
            : msg.sharedProfile
              ? "sharedProfile"
              : msg.sharedPost
                ? "sharedPost"
                : attachments.length > 0
                  ? attachments.every((a) => a.kind === "image")
                      ? "image"
                      : "file"
                  : extractUrl(msg.text || "")
                    ? "link"
                    : "text";

    return {
        id: msg._id || msg.id,
        conversationId:
            typeof msg.conversationId === "object"
                ? msg.conversationId?._id
                : msg.conversationId,
        senderId,
        messageType,
        content: msg.text || "",
        attachments,
        sharedProfile: msg.sharedProfile || null,
        sharedPost: msg.sharedPost || null,
        replyTo: msg.replyTo || null,
        reactions: (msg.reactions || []).map((r) => ({
            emoji: r.emoji,
            userId:
                typeof r.userId === "object" && r.userId !== null
                    ? r.userId._id || r.userId.id
                    : r.userId,
        })),
        readBy: msg.readBy || [],
        deliveredTo: [senderId, myId].filter(Boolean),
        editedAt: msg.editedAt || null,
        deletedAt: msg.deletedAt || null,
        createdAt: msg.createdAt || new Date().toISOString(),
    };
};

const mapApiConversation = (conv, myId) => {
    const participants = conv.participants || [];
    const other =
        participants.find((p) => (p._id || p.id) !== myId) ||
        participants[0] ||
        {};
    const initiatorId =
        typeof conv.initiator === "object" && conv.initiator !== null
            ? conv.initiator._id || conv.initiator.id
            : conv.initiator;
    const recipientId =
        typeof conv.recipient === "object" && conv.recipient !== null
            ? conv.recipient._id || conv.recipient.id
            : conv.recipient;
    const otherId = other._id || other.id;

    return {
        id: conv._id || conv.id,
        participant: {
            id: otherId,
            name: other.displayName || other.name || other.email || "User",
            email: other.email || "",
            role: other.role || "ALUMNI",
            profilePic: resolveMediaUrl(other.profilePic || ""),
            department: other.department || "",
            batch: other.batch || "",
            programme: other.programme || "",
            company: other.company || "",
            designation: other.designation || "",
            industry: other.industry || "",
            workLocation: other.workLocation || "",
            online: Boolean(other.online),
        },
        initiatorId,
        recipientId,
        status: conv.status || "PENDING",
        blockedBy:
            typeof conv.blockedBy === "object" && conv.blockedBy !== null
                ? conv.blockedBy._id || conv.blockedBy.id
                : conv.blockedBy || null,
        requestMessageCount: conv.requestMessageCount || 0,
        lastMessageText: conv.lastMessageText || "",
        lastMessageType: "text",
        lastMessageAt:
            conv.lastMessageAt || conv.updatedAt || new Date().toISOString(),
        unreadCount: conv.unreadCount || 0,
        isArchived: Boolean(conv.isArchived),
        messagingStatus:
            conv.status === "ACCEPTED"
                ? "unrestricted"
                : conv.status === "REJECTED"
                  ? "rejected"
                  : "initial",
        initialLimit: INITIAL_LIMIT,
        participantMessageCounts: {
            [initiatorId]: conv.requestMessageCount || 0,
            [recipientId]: conv.status === "ACCEPTED" ? INITIAL_LIMIT : 0,
        },
    };
};

const Messages = () => {
    const navigate = useNavigate();
    const currentUser = getUser();
    const myId = currentUser?.id || currentUser?._id || ME_ID;
    const currentRole = String(
        getRole() || currentUser?.role || "STUDENT"
    ).toUpperCase();
    const basePath =
        currentRole === "ADMIN"
            ? "/admin"
            : currentRole === "ALUMNI"
              ? "/alumni"
              : "/student";

    const [conversations, setConversations] = useState([]);
    const [messagesByConv, setMessagesByConv] = useState({});
    const [eligibleUsers, setEligibleUsers] = useState([]);
    const [portalPosts, setPortalPosts] = useState([]);
    const [convFilter, setConvFilter] = useState("all");
    const [convSearch, setConvSearch] = useState("");

    const [activeConvId, setActiveConvId] = useState(null);
    const activeConvIdRef = useRef(null);
    const [socketConnected, setSocketConnected] = useState(false);

    useEffect(() => {
        activeConvIdRef.current = activeConvId;
    }, [activeConvId]);
    useEffect(() => {
        const isOpen = Boolean(activeConvId);
        if (isOpen && typeof window !== "undefined" && window.innerWidth <= 900) {
            setShowInfo(false);
        }
        window.dispatchEvent(new CustomEvent("mobile-chat-toggle", { detail: isOpen }));
        return () => {
            window.dispatchEvent(new CustomEvent("mobile-chat-toggle", { detail: false }));
        };
    }, [activeConvId]);
    const [showInfo, setShowInfo] = useState(() =>
        typeof window !== "undefined" ? window.innerWidth > 900 : true
    );
    const [infoTab, setInfoTab] = useState("media");
    const [showChatSearch, setShowChatSearch] = useState(false);
    const [chatSearchQuery, setChatSearchQuery] = useState("");
    const [showMoreMenu, setShowMoreMenu] = useState(false);

    // Composer state
    const [initialLoading, setInitialLoading] = useState(true);
    const [draft, setDraft] = useState("");
    const [replyingTo, setReplyingTo] = useState(null);
    const [editingMsg, setEditingMsg] = useState(null);
    const [pendingFiles, setPendingFiles] = useState([]);
    const [showAttachMenu, setShowAttachMenu] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [reactTargetId, setReactTargetId] = useState(null);

    // Modals
    const [modalType, setModalType] = useState(null); // "new" | "post" | "profile" | "forward"
    const [pickerQuery, setPickerQuery] = useState("");
    const [forwardMsg, setForwardMsg] = useState(null);
    const [lightboxUrl, setLightboxUrl] = useState(null);
    const [msgContextMenu, setMsgContextMenu] = useState(null);
    const [deleteConfirmMsg, setDeleteConfirmMsg] = useState(null);

    const [deletedForMeIds, setDeletedForMeIds] = useState(() => {
        try {
            const raw = localStorage.getItem(`deleted_for_me_${myId}`);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });

    const handleDeleteForMe = (msg) => {
        setDeletedForMeIds((prev) => {
            if (prev.includes(msg.id)) return prev;
            const next = [...prev, msg.id];
            try {
                localStorage.setItem(`deleted_for_me_${myId}`, JSON.stringify(next));
            } catch {}
            return next;
        });
        toast.success("Message deleted for you");
    };

    useEffect(() => {
        if (!msgContextMenu) return;
        const close = () => setMsgContextMenu(null);
        const onKey = (e) => {
            if (e.key === "Escape") close();
        };
        window.addEventListener("click", close);
        window.addEventListener("scroll", close, true);
        window.addEventListener("keydown", onKey);
        return () => {
            window.removeEventListener("click", close);
            window.removeEventListener("scroll", close, true);
            window.removeEventListener("keydown", onKey);
        };
    }, [msgContextMenu]);

    const endRef = useRef(null);
    const imgInputRef = useRef(null);
    const docInputRef = useRef(null);
    const sendingRef = useRef(false);

    const activeConv = useMemo(
        () => conversations.find((c) => c.id === activeConvId) || null,
        [conversations, activeConvId]
    );

    const filteredConversations = useMemo(() => {
        const q = convSearch.trim().toLowerCase();
        return conversations
            .filter((c) => canMessageRole(currentRole, c.participant?.role))
            .filter((c) => {
                if (convFilter === "archived") return c.isArchived;
                if (c.isArchived) return false;
                if (convFilter === "unread") return c.unreadCount > 0;
                if (convFilter === "recent") {
                    const weekAgo = Date.now() - 7 * 24 * 3600000;
                    return new Date(c.lastMessageAt).getTime() >= weekAgo;
                }
                return true;
            })
            .filter((c) => {
                if (!q) return true;
                const p = c.participant;
                return (
                    String(p?.name || "").toLowerCase().includes(q) ||
                    String(p?.role || "").toLowerCase().includes(q) ||
                    String(p?.department || "").toLowerCase().includes(q) ||
                    String(c.lastMessageText || "").toLowerCase().includes(q)
                );
            })
            .sort(
                (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)
            );
    }, [conversations, convFilter, convSearch, currentRole]);

    const activeMessages = useMemo(() => {
        const list = (messagesByConv[activeConvId] || []).filter(
            (m) => !deletedForMeIds.includes(m.id)
        );
        const q = chatSearchQuery.trim().toLowerCase();
        if (!showChatSearch || !q) return list;
        return list.filter(
            (m) =>
                !m.deletedAt &&
                String(m.content || "").toLowerCase().includes(q)
        );
    }, [messagesByConv, activeConvId, showChatSearch, chatSearchQuery, deletedForMeIds]);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [activeMessages.length, activeConvId]);

    useEffect(() => {
        if (currentRole !== "STUDENT" && currentRole !== "ALUMNI") return;
        let mounted = true;
        const loadInitial = async () => {
            try {
                const [convRes, usersRes, postsRes] = await Promise.all([
                    fetchConversations("all"),
                    fetchEligibleUsers(),
                    api.get("/posts/feed", { params: { mode: "latest", page: 1, limit: 20 } }).catch(() => ({ data: { posts: [] } })),
                ]);
                if (!mounted) return;
                const mappedPosts = (postsRes?.data?.posts || []).map((p) => ({
                    id: p._id,
                    title: p.role || p.title || "Opportunity",
                    company: p.company || "",
                    location: p.location || "",
                    type: p.type || "",
                    package: p.package || "",
                    eligibility: p.eligibility || "",
                    content: p.content || "",
                    fileUrls: p.fileUrls || [],
                    author: {
                        name: p.author?.displayName || p.author?.name || "Alumni",
                    },
                }));
                setPortalPosts(mappedPosts);
                const mappedConvs = (convRes.conversations || []).map((c) =>
                    mapApiConversation(c, myId)
                );
                const mappedUsers = (usersRes.users || []).map((u) => ({
                    id: u._id || u.id,
                    name: u.displayName || u.name || u.email,
                    email: u.email,
                    role: u.role,
                    profilePic: u.profilePic || "",
                    department: u.department || "",
                    batch: u.batch || "",
                    programme: u.programme || "",
                    company: u.company || "",
                    designation: u.designation || "",
                    industry: u.industry || "",
                    workLocation: u.workLocation || "",
                }));
                setEligibleUsers(mappedUsers);

                const params = new URLSearchParams(window.location.search);
                const requestedConvId = params.get("conversationId");
                const requestedUserId = params.get("userId");

                const requestedConv = requestedConvId
                    ? mappedConvs.find((c) => c.id === requestedConvId)
                    : null;

                if (
                    requestedConv &&
                    canMessageRole(currentRole, requestedConv.participant?.role)
                ) {
                    setConversations(mappedConvs);
                    setActiveConvId(requestedConvId);
                } else if (requestedUserId && requestedUserId !== myId) {
                    const existingWithUser = mappedConvs.find(
                        (c) =>
                            c.participant?.id === requestedUserId &&
                            canMessageRole(currentRole, c.participant?.role)
                    );
                    if (existingWithUser) {
                        setConversations(mappedConvs);
                        setActiveConvId(existingWithUser.id);
                    } else {
                        const targetUser = mappedUsers.find(
                            (u) => u.id === requestedUserId
                        );
                        if (targetUser && canMessageRole(currentRole, targetUser.role)) {
                            const draftConv = {
                                id: `draft_${targetUser.id}`,
                                participant: targetUser,
                                initiatorId: myId,
                                recipientId: targetUser.id,
                                status: "PENDING",
                                lastMessageText: "",
                                lastMessageType: "text",
                                lastMessageAt: new Date().toISOString(),
                                unreadCount: 0,
                                isArchived: false,
                                messagingStatus: "initial",
                                initialLimit: INITIAL_LIMIT,
                                participantMessageCounts: { [myId]: 0, [targetUser.id]: 0 },
                            };
                            setConversations([draftConv, ...mappedConvs]);
                            setMessagesByConv((prev) => ({ ...prev, [draftConv.id]: [] }));
                            setActiveConvId(draftConv.id);
                        } else {
                            setConversations(mappedConvs);
                        }
                    }
                } else {
                    setConversations(mappedConvs);
                    if (
                        mappedConvs.length > 0 &&
                        (typeof window === "undefined" || window.innerWidth > 900)
                    ) {
                        setActiveConvId((prev) => prev || mappedConvs[0].id);
                    }
                }
            } catch (err) {
                console.error("Failed to load messaging data:", err);
            } finally {
                if (mounted) setInitialLoading(false);
            }
        };
        loadInitial();
        return () => {
            mounted = false;
        };
    }, [myId, currentRole]);

    useEffect(() => {
        if (currentRole !== "STUDENT" && currentRole !== "ALUMNI") return;
        if (!activeConvId || String(activeConvId).startsWith("draft_")) return;
        let mounted = true;
        fetchMessages(activeConvId)
            .then((res) => {
                if (!mounted) return;
                const mapped = (res.messages || []).map((m) =>
                    mapApiMessage(m, myId)
                );
                setMessagesByConv((prev) => ({
                    ...prev,
                    [activeConvId]: mapped,
                }));
            })
            .catch((err) => {
                console.error("Failed to load messages:", err);
            });
        return () => {
            mounted = false;
        };
    }, [activeConvId, myId]);

    useEffect(() => {
        if (currentRole !== "STUDENT" && currentRole !== "ALUMNI") return;
        const token = getToken();
        if (!token) return;
        let isDisposed = false;
        let isRefreshingSocketToken = false;

        const socket = io(BACKEND_URL, {
            auth: (cb) => cb({ token: getToken() }),
            reconnection: true,
            reconnectionAttempts: Infinity,
            reconnectionDelay: 1000,
        });

        socket.on("connect", () => {
            if (isDisposed) return;
            setSocketConnected(true);
            fetchConversations("all")
                .then((res) => {
                    if (!isDisposed) {
                        const mapped = (res.conversations || []).map((c) =>
                            mapApiConversation(c, myId)
                        );
                        setConversations((prev) =>
                            mergeFetchedConversations(prev, mapped)
                        );
                    }
                })
                .catch(() => {});
            const currentConv = activeConvIdRef.current;
            if (currentConv && !String(currentConv).startsWith("draft_")) {
                fetchMessages(currentConv, { page: 1, limit: 50 })
                    .then((res) => {
                        if (!isDisposed) {
                            setMessagesByConv((prev) => ({
                                ...prev,
                                [currentConv]: (res.messages || []).map((m) =>
                                    mapApiMessage(m, myId)
                                ),
                            }));
                        }
                    })
                    .catch(() => {});
            }
        });

        socket.on("disconnect", () => {
            if (!isDisposed) setSocketConnected(false);
        });

        socket.on("presence:sync", ({ onlineUserIds }) => {
            if (isDisposed || !Array.isArray(onlineUserIds)) return;
            const onlineSet = new Set(onlineUserIds.map(String));
            setConversations((prev) =>
                prev.map((c) => ({
                    ...c,
                    participant: {
                        ...c.participant,
                        online: onlineSet.has(String(c.participant?.id)),
                    },
                }))
            );
            setEligibleUsers((prev) =>
                prev.map((u) => ({
                    ...u,
                    online: onlineSet.has(String(u._id || u.id)),
                }))
            );
        });

        socket.on("presence:update", ({ userId, online }) => {
            if (isDisposed || !userId) return;
            const targetId = String(userId);
            const isNowOnline = Boolean(online);
            setConversations((prev) =>
                prev.map((c) =>
                    String(c.participant?.id) === targetId
                        ? {
                              ...c,
                              participant: {
                                  ...c.participant,
                                  online: isNowOnline,
                              },
                          }
                        : c
                )
            );
            setEligibleUsers((prev) =>
                prev.map((u) =>
                    String(u._id || u.id) === targetId
                        ? { ...u, online: isNowOnline }
                        : u
                )
            );
        });

        socket.on("connect_error", async (err) => {
            if (!isDisposed) setSocketConnected(false);
            const msg = String(err?.message || "").toLowerCase();
            if (isDisposed || isRefreshingSocketToken) return;
            if (msg.includes("token") || msg.includes("authentication")) {
                const refreshToken = getRefreshToken();
                if (!refreshToken) return;
                isRefreshingSocketToken = true;
                try {
                    const res = await api.post("/auth/refresh", { refreshToken });
                    const newToken = res?.data?.token;
                    const newRefresh = res?.data?.refreshToken;
                    if (newToken && !isDisposed) {
                        setSession({ token: newToken, refreshToken: newRefresh });
                        socket.connect();
                    }
                } catch {
                    // ignore refresh failure
                } finally {
                    isRefreshingSocketToken = false;
                }
            }
        });

        socket.on("message:new", ({ conversationId, conversationStatus, message }) => {
            if (!conversationId || !message) return;
            const convIdStr = String(conversationId);
            const mapped = mapApiMessage(message, myId);
            setMessagesByConv((prev) => {
                const existing = prev[convIdStr] || [];
                if (existing.some((m) => String(m.id) === String(mapped.id))) return prev;
                // Replace matching optimistic temp message in-place so socket + HTTP response never duplicate
                if (String(mapped.senderId) === String(myId)) {
                    const tempIdx = existing.findIndex(
                        (m) =>
                            String(m.id).startsWith("temp_") &&
                            String(m.senderId) === String(myId) &&
                            String(m.content || "") === String(mapped.content || "")
                    );
                    if (tempIdx !== -1) {
                        const replaced = [...existing];
                        replaced[tempIdx] = mapped;
                        return { ...prev, [convIdStr]: replaced };
                    }
                }
                return { ...prev, [convIdStr]: [...existing, mapped] };
            });
            setConversations((prev) => {
                const exists = prev.some((c) => String(c.id) === convIdStr);
                if (!exists) {
                    fetchConversations("all")
                        .then((res) => {
                            const mapped = (res.conversations || []).map((c) =>
                                mapApiConversation(c, myId)
                            );
                            setConversations((prevConvs) =>
                                mergeFetchedConversations(prevConvs, mapped)
                            );
                        })
                        .catch(() => {});
                    return prev;
                }
                return prev.map((c) =>
                    String(c.id) === convIdStr
                        ? {
                              ...c,
                              lastMessageText: mapped.content || "Attachment",
                              lastMessageAt: mapped.createdAt,
                              status: conversationStatus || c.status,
                              messagingStatus:
                                  conversationStatus === "ACCEPTED"
                                      ? "unrestricted"
                                      : c.messagingStatus,
                          }
                        : c
                );
            });
        });

        socket.on("message:accepted", ({ conversationId }) => {
            if (!conversationId) return;
            setConversations((prev) =>
                prev.map((c) =>
                    c.id === conversationId
                        ? {
                              ...c,
                              status: "ACCEPTED",
                              messagingStatus: "unrestricted",
                              justUnlocked: true,
                          }
                        : c
                )
            );
        });

        socket.on("message:rejected", ({ conversationId }) => {
            if (!conversationId) return;
            setConversations((prev) =>
                prev.map((c) =>
                    c.id === conversationId
                        ? { ...c, status: "REJECTED", messagingStatus: "rejected" }
                        : c
                )
            );
        });

        socket.on("message:blocked", ({ conversationId, blockedBy }) => {
            if (!conversationId) return;
            setConversations((prev) =>
                prev.map((c) =>
                    c.id === conversationId
                        ? { ...c, status: "BLOCKED", blockedBy }
                        : c
                )
            );
        });

        socket.on("message:unblocked", ({ conversationId }) => {
            if (!conversationId) return;
            setConversations((prev) =>
                prev.map((c) =>
                    c.id === conversationId
                        ? { ...c, status: "ACCEPTED", blockedBy: null, messagingStatus: "unrestricted" }
                        : c
                )
            );
        });

        socket.on("message:read", ({ conversationId, readBy }) => {
            if (!conversationId || !readBy) return;
            setMessagesByConv((prev) => ({
                ...prev,
                [conversationId]: (prev[conversationId] || []).map((m) =>
                    m.readBy?.includes(readBy)
                        ? m
                        : { ...m, readBy: [...(m.readBy || []), readBy] }
                ),
            }));
        });

        socket.on("message:reaction", ({ conversationId, messageId, reactions }) => {
            if (!conversationId || !messageId) return;
            setMessagesByConv((prev) => ({
                ...prev,
                [conversationId]: (prev[conversationId] || []).map((m) =>
                    m.id === messageId ? { ...m, reactions: reactions || [] } : m
                ),
            }));
        });

        socket.on("message:edited", ({ conversationId, messageId, text, editedAt }) => {
            if (!conversationId || !messageId) return;
            setMessagesByConv((prev) => ({
                ...prev,
                [conversationId]: (prev[conversationId] || []).map((m) =>
                    m.id === messageId ? { ...m, content: text, editedAt } : m
                ),
            }));
        });

        socket.on("message:deleted", ({ conversationId, messageId, deletedAt }) => {
            if (!conversationId || !messageId) return;
            setMessagesByConv((prev) => ({
                ...prev,
                [conversationId]: (prev[conversationId] || []).map((m) =>
                    m.id === messageId
                        ? {
                              ...m,
                              deletedAt,
                              content: "",
                              attachments: [],
                              linkPreview: null,
                          }
                        : m
                ),
            }));
        });

        return () => {
            isDisposed = true;
            setSocketConnected(false);
            socket.disconnect();
        };
    }, [myId, currentRole]);

    useEffect(() => {
        if (currentRole !== "STUDENT" && currentRole !== "ALUMNI") return;
        if (socketConnected) return;

        let active = true;
        const syncNow = () => {
            if (!active || document.visibilityState === "hidden") return;
            fetchConversations("all")
                .then((res) => {
                    if (!active) return;
                    const mapped = (res.conversations || []).map((c) =>
                        mapApiConversation(c, myId)
                    );
                    setConversations((prev) =>
                        mergeFetchedConversations(prev, mapped)
                    );
                })
                .catch(() => {});
            if (activeConvId && !String(activeConvId).startsWith("draft_")) {
                fetchMessages(activeConvId, { page: 1, limit: 50 })
                    .then((res) => {
                        if (!active) return;
                        setMessagesByConv((prev) => ({
                            ...prev,
                            [activeConvId]: (res.messages || []).map((m) =>
                                mapApiMessage(m, myId)
                            ),
                        }));
                    })
                    .catch(() => {});
            }
        };

        const timer = setInterval(syncNow, 3000);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, [socketConnected, activeConvId, myId, currentRole]);

    const openConversation = (conv) => {
        setActiveConvId(conv.id);
        setShowChatSearch(false);
        setChatSearchQuery("");
        setReplyingTo(null);
        setEditingMsg(null);
        setShowMoreMenu(false);

        if (conv.unreadCount > 0) {
            setConversations((prev) =>
                prev.map((c) =>
                    c.id === conv.id ? { ...c, unreadCount: 0 } : c
                )
            );
        }
    };

    const handleAcceptRequest = async (convId) => {
        try {
            await acceptMessageRequestApi(convId);
            setConversations((prev) =>
                prev.map((c) =>
                    c.id === convId
                        ? {
                              ...c,
                              status: "ACCEPTED",
                              messagingStatus: "unrestricted",
                              justUnlocked: true,
                          }
                        : c
                )
            );
            toast.success("Message request accepted!");
        } catch (err) {
            toast.error(
                err.response?.data?.message || "Failed to accept message request."
            );
        }
    };

    const handleRejectRequest = async (convId) => {
        try {
            await rejectMessageRequestApi(convId);
            setConversations((prev) =>
                prev.map((c) =>
                    c.id === convId
                        ? { ...c, status: "REJECTED", messagingStatus: "rejected", unreadCount: 0 }
                        : c
                )
            );
            toast.info("Message request declined.");
        } catch (err) {
            toast.error(
                err.response?.data?.message || "Failed to decline message request."
            );
        }
    };

    const handleBlockToggle = async (conv) => {
        if (!conv || String(conv.id).startsWith("draft_")) return;
        setShowMoreMenu(false);
        try {
            if (conv.status === "BLOCKED") {
                await unblockConversationApi(conv.id);
                setConversations((prev) =>
                    prev.map((c) =>
                        c.id === conv.id
                            ? { ...c, status: "ACCEPTED", blockedBy: null, messagingStatus: "unrestricted" }
                            : c
                    )
                );
                toast.success("User unblocked.");
            } else {
                await blockConversationApi(conv.id);
                setConversations((prev) =>
                    prev.map((c) =>
                        c.id === conv.id
                            ? { ...c, status: "BLOCKED", blockedBy: myId }
                            : c
                    )
                );
                toast.info("User blocked.");
            }
        } catch (err) {
            toast.error(
                err.response?.data?.message || "Failed to update block status."
            );
        }
    };

    const handleFileSelect = (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        const valid = files.filter((f) => f.size <= 10 * 1024 * 1024);
        if (valid.length < files.length) {
            toast.warn("Files larger than 10 MB were skipped.");
        }
        setPendingFiles((prev) => [...prev, ...valid].slice(0, 5));
        setShowAttachMenu(false);
        e.target.value = "";
    };

    const appendMessage = (convId, msg) => {
        setMessagesByConv((prev) => ({
            ...prev,
            [convId]: [...(prev[convId] || []), msg],
        }));

        const summary =
            msg.content ||
            (msg.messageType === "image"
                ? "Shared a photo"
                : msg.messageType === "file"
                  ? msg.attachments?.[0]?.fileName || "Shared a document"
                  : msg.messageType === "sharedPost"
                    ? msg.sharedPost?.title || "Shared a post"
                    : msg.messageType === "sharedProfile"
                      ? msg.sharedProfile?.name || "Shared a profile"
                      : "New message");

        setConversations((prev) =>
            prev.map((c) => {
                if (c.id !== convId) return c;
                const prevCounts = c.participantMessageCounts || {
                    [ME_ID]: 0,
                    [c.participant?.id]: 0,
                };
                const nextMyCount = Number(prevCounts[ME_ID] || 0) + 1;
                const otherId = c.participant?.id;
                const otherCount = Number(prevCounts[otherId] || 0);
                const limit = c.initialLimit || INITIAL_LIMIT;
                const shouldUnlock =
                    c.messagingStatus === "unrestricted" ||
                    (nextMyCount >= limit && otherCount >= limit);

                return {
                    ...c,
                    lastMessageText: summary,
                    lastMessageType: msg.messageType,
                    lastMessageAt: msg.createdAt,
                    isArchived: false,
                    participantMessageCounts: {
                        ...prevCounts,
                        [ME_ID]: nextMyCount,
                    },
                    messagingStatus: shouldUnlock ? "unrestricted" : "initial",
                    justUnlocked:
                        c.messagingStatus === "initial" && shouldUnlock,
                };
            })
        );
    };

    const handleSend = async (extraPayload = null) => {
        if (!activeConvId || !activeConv) return;

        if (!canMessageRole(currentRole, activeConv.participant?.role)) {
            toast.error("You are not allowed to message this user.");
            return;
        }

        if (editingMsg && !extraPayload) {
            if (!draft.trim()) return;
            try {
                const res = await editMessageApi(editingMsg.id, draft.trim());
                setMessagesByConv((prev) => ({
                    ...prev,
                    [activeConvId]: (prev[activeConvId] || []).map((m) =>
                        m.id === editingMsg.id
                            ? {
                                  ...m,
                                  content: res.text,
                                  editedAt: res.editedAt,
                              }
                            : m
                    ),
                }));
                setEditingMsg(null);
                setDraft("");
            } catch (err) {
                toast.error(err.response?.data?.message || "Failed to edit message.");
            }
            return;
        }

        const text = draft.trim();
        if (!extraPayload && !text && pendingFiles.length === 0) return;
        if (sendingRef.current) return;
        sendingRef.current = true;

        const targetConvId = activeConvId;
        const targetParticipantId = activeConv.participant.id;
        const filesToSend = extraPayload ? [] : [...pendingFiles];
        const msgText = extraPayload ? extraPayload.content || "" : text;
        const replySnapshot = replyingTo;
        const replyPayload = replySnapshot
            ? {
                  id: replySnapshot.id,
                  senderName:
                      replySnapshot.senderId === myId
                          ? "You"
                          : activeConv?.participant?.name || "User",
                  content: replySnapshot.content || replySnapshot.messageType,
                  messageType: replySnapshot.messageType,
              }
            : null;

        const tempId =
            filesToSend.length === 0
                ? `temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
                : null;

        // Instant optimistic UI update & input clear
        if (!extraPayload) {
            setDraft("");
            setPendingFiles([]);
        }
        setReplyingTo(null);

        if (tempId) {
            const optimisticMsg = {
                id: tempId,
                senderId: myId,
                messageType: extraPayload?.messageType || "text",
                content: msgText,
                attachments: [],
                sharedPost: extraPayload?.sharedPost || null,
                sharedProfile: extraPayload?.sharedProfile || null,
                replyTo: replyPayload,
                reactions: [],
                readBy: [myId],
                deliveredTo: [myId],
                createdAt: new Date().toISOString(),
                sending: true,
            };
            setMessagesByConv((prev) => ({
                ...prev,
                [targetConvId]: [...(prev[targetConvId] || []), optimisticMsg],
            }));
            setConversations((prev) =>
                prev.map((c) =>
                    c.id === targetConvId
                        ? {
                              ...c,
                              lastMessageText: msgText || "Attachment",
                              lastMessageAt: optimisticMsg.createdAt,
                          }
                        : c
                )
            );
        }

        try {
            const res = await sendMessageApi({
                receiverId: targetParticipantId,
                text: msgText,
                files: filesToSend,
                replyTo: replyPayload,
                messageType: extraPayload?.messageType,
                sharedProfile: extraPayload?.sharedProfile || null,
                sharedPost: extraPayload?.sharedPost || null,
            });
            const realConvId = res.conversation?.id || targetConvId;
            const mappedMsg = mapApiMessage(res.message, myId);

            setConversations((prev) =>
                prev.map((c) => {
                    if (c.id !== targetConvId && c.id !== realConvId) return c;
                    return {
                        ...c,
                        id: realConvId,
                        status: res.conversation?.status || c.status,
                        requestMessageCount:
                            res.conversation?.requestMessageCount ??
                            c.requestMessageCount,
                        messagingStatus:
                            res.conversation?.status === "ACCEPTED"
                                ? "unrestricted"
                                : "initial",
                        lastMessageText: mappedMsg.content || "Attachment",
                        lastMessageAt: mappedMsg.createdAt,
                        participantMessageCounts: {
                            ...c.participantMessageCounts,
                            [myId]:
                                res.conversation?.requestMessageCount ??
                                (c.participantMessageCounts?.[myId] || 0) + 1,
                        },
                    };
                })
            );

            setMessagesByConv((prev) => {
                const currentList = prev[realConvId] || prev[targetConvId] || [];
                const alreadyExists = currentList.some((m) => m.id === mappedMsg.id);
                let updated;
                if (alreadyExists) {
                    updated = tempId
                        ? currentList.filter((m) => m.id !== tempId)
                        : currentList;
                } else if (tempId && currentList.some((m) => m.id === tempId)) {
                    updated = currentList.map((m) =>
                        m.id === tempId ? mappedMsg : m
                    );
                } else {
                    updated = [...currentList, mappedMsg];
                }
                const next = { ...prev, [realConvId]: updated };
                if (targetConvId !== realConvId) {
                    delete next[targetConvId];
                }
                return next;
            });

            if (targetConvId !== realConvId) {
                setActiveConvId(realConvId);
            }
        } catch (err) {
            if (tempId) {
                setMessagesByConv((prev) => ({
                    ...prev,
                    [targetConvId]: (prev[targetConvId] || []).filter(
                        (m) => m.id !== tempId
                    ),
                }));
            }
            if (!extraPayload && msgText) {
                setDraft((prevDraft) => prevDraft || msgText);
            }
            toast.warn(
                err.response?.data?.message || "Failed to send message."
            );
        } finally {
            sendingRef.current = false;
        }
    };

    const handleStartNewChat = (user) => {
        if (!canMessageRole(currentRole, user?.role)) {
            toast.error("You are not allowed to message this user.");
            return;
        }
        const existing = conversations.find(
            (c) => c.participant?.id === user.id
        );
        if (existing) {
            setModalType(null);
            setConvFilter("all");
            openConversation(existing);
            return;
        }
        const newConv = {
            id: `draft_${user.id}`,
            participant: user,
            initiatorId: myId,
            recipientId: user.id,
            status: "PENDING",
            lastMessageText: "",
            lastMessageType: "text",
            lastMessageAt: new Date().toISOString(),
            unreadCount: 0,
            isArchived: false,
            messagingStatus: "initial",
            initialLimit: INITIAL_LIMIT,
            participantMessageCounts: { [myId]: 0, [user.id]: 0 },
        };
        setConversations((prev) => [newConv, ...prev]);
        setMessagesByConv((prev) => ({ ...prev, [newConv.id]: [] }));
        setModalType(null);
        setConvFilter("all");
        setActiveConvId(newConv.id);
    };

    const handleForwardToUser = async (user) => {
        if (!forwardMsg) return;
        if (user?.id === myId) {
            toast.error("You cannot forward a message to yourself.");
            return;
        }
        if (!canMessageRole(currentRole, user?.role)) {
            toast.error("You are not allowed to message this user.");
            return;
        }

        const forwardedAttachments = Array.isArray(forwardMsg.attachments)
            ? forwardMsg.attachments
            : [];
        const forwardedText =
            forwardMsg.content ||
            (!forwardedAttachments.length &&
            !forwardMsg.sharedProfile &&
            !forwardMsg.sharedPost
                ? "Forwarded message"
                : "");

        try {
            const res = await sendMessageApi({
                receiverId: user.id,
                text: forwardedText,
                messageType: forwardMsg.messageType,
                attachments: forwardedAttachments,
                sharedProfile: forwardMsg.sharedProfile || null,
                sharedPost: forwardMsg.sharedPost || null,
            });
            const realConvId = res.conversation?.id;
            const mappedMsg = mapApiMessage(res.message, myId);

            if (realConvId) {
                setConversations((prev) => {
                    const existing = prev.find(
                        (c) => c.id === realConvId || c.participant?.id === user.id
                    );
                    if (existing) {
                        return prev.map((c) =>
                            c.id === existing.id
                                ? {
                                      ...c,
                                      id: realConvId,
                                      status: res.conversation?.status || c.status,
                                      requestMessageCount:
                                          res.conversation?.requestMessageCount ??
                                          c.requestMessageCount,
                                      messagingStatus:
                                          res.conversation?.status === "ACCEPTED"
                                              ? "unrestricted"
                                              : "initial",
                                      lastMessageText: mappedMsg.content || "Attachment",
                                      lastMessageAt: mappedMsg.createdAt,
                                  }
                                : c
                        );
                    }
                    return [
                        {
                            id: realConvId,
                            participant: user,
                            initiatorId: myId,
                            recipientId: user.id,
                            status: res.conversation?.status || "PENDING",
                            requestMessageCount:
                                res.conversation?.requestMessageCount || 1,
                            lastMessageText: mappedMsg.content || "Attachment",
                            lastMessageType: "text",
                            lastMessageAt: mappedMsg.createdAt,
                            unreadCount: 0,
                            isArchived: false,
                            messagingStatus:
                                res.conversation?.status === "ACCEPTED"
                                    ? "unrestricted"
                                    : "initial",
                            initialLimit: INITIAL_LIMIT,
                            participantMessageCounts: {
                                [myId]:
                                    res.conversation?.requestMessageCount || 1,
                                [user.id]: 0,
                            },
                        },
                        ...prev,
                    ];
                });

                setMessagesByConv((prev) => {
                    const existing = prev[realConvId] || [];
                    if (existing.some((m) => m.id === mappedMsg.id)) return prev;
                    return { ...prev, [realConvId]: [...existing, mappedMsg] };
                });
            }

            toast.success(`Forwarded to ${user.name}`);
            setModalType(null);
            setForwardMsg(null);
        } catch (err) {
            toast.warn(
                err.response?.data?.message || "Failed to forward message."
            );
        }
    };

    const handleToggleArchive = async () => {
        if (!activeConv || String(activeConv.id).startsWith("draft_")) return;
        setShowMoreMenu(false);
        try {
            const res = await toggleArchiveApi(activeConv.id);
            const nextArchived = Boolean(res.isArchived);
            setConversations((prev) =>
                prev.map((c) =>
                    c.id === activeConv.id ? { ...c, isArchived: nextArchived } : c
                )
            );
            toast.success(
                nextArchived ? "Conversation archived." : "Conversation restored."
            );
            setActiveConvId(null);
        } catch (err) {
            toast.error(
                err.response?.data?.message || "Failed to update archive status."
            );
        }
    };

    const handleReact = async (messageId, emoji) => {
        setReactTargetId(null);
        try {
            const res = await toggleReactionApi(messageId, emoji);
            setMessagesByConv((prev) => ({
                ...prev,
                [activeConvId]: (prev[activeConvId] || []).map((m) =>
                    m.id === messageId
                        ? { ...m, reactions: res.reactions || [] }
                        : m
                ),
            }));
        } catch (err) {
            toast.error(err.response?.data?.message || "Failed to update reaction.");
        }
    };

    const handleDeleteMsg = async (msg) => {
        try {
            const res = await deleteMessageApi(msg.id);
            setMessagesByConv((prev) => ({
                ...prev,
                [activeConvId]: (prev[activeConvId] || []).map((m) =>
                    m.id === msg.id
                        ? {
                              ...m,
                              deletedAt: res.deletedAt || new Date().toISOString(),
                              content: "",
                              attachments: [],
                              linkPreview: null,
                          }
                        : m
                ),
            }));
        } catch (err) {
            toast.error(err.response?.data?.message || "Failed to delete message.");
        }
    };

    const pickerItems = useMemo(() => {
        const q = pickerQuery.trim().toLowerCase();
        if (modalType === "post") {
            const sourcePosts = portalPosts;
            if (!q) return sourcePosts;
            return sourcePosts.filter(
                (p) =>
                    (p.title || "").toLowerCase().includes(q) ||
                    (p.company || "").toLowerCase().includes(q) ||
                    (p.content || "").toLowerCase().includes(q)
            );
        }
        const sourceUsers = eligibleUsers.filter(
            (u) => u.id !== myId
        );
        const eligible =
            modalType === "profile"
                ? sourceUsers.filter((u) => u.role !== "ADMIN")
                : sourceUsers.filter((u) =>
                      canMessageRole(currentRole, u.role)
                  );
        if (!q) return eligible;
        return eligible.filter(
            (u) =>
                u.name.toLowerCase().includes(q) ||
                u.role.toLowerCase().includes(q) ||
                (u.department || "").toLowerCase().includes(q) ||
                (u.batch || "").toLowerCase().includes(q)
        );
    }, [modalType, pickerQuery, currentRole, eligibleUsers]);

    const sharedMedia = useMemo(
        () =>
            (messagesByConv[activeConvId] || [])
                .flatMap((m) => m.attachments || [])
                .filter((a) => a.kind === "image"),
        [messagesByConv, activeConvId]
    );
    const sharedDocs = useMemo(
        () =>
            (messagesByConv[activeConvId] || [])
                .flatMap((m) => m.attachments || [])
                .filter((a) => a.kind === "file"),
        [messagesByConv, activeConvId]
    );
    const sharedLinks = useMemo(() => {
        const list = [];
        const seen = new Set();
        (messagesByConv[activeConvId] || []).forEach((m) => {
            if (m.deletedAt) return;
            if (m.linkPreview?.url && !seen.has(m.linkPreview.url)) {
                seen.add(m.linkPreview.url);
                list.push(m.linkPreview);
            }
            extractUrls(m.content || "").forEach((url) => {
                if (seen.has(url)) return;
                seen.add(url);
                let domain = url;
                try {
                    domain = new URL(url).hostname.replace(/^www\./i, "");
                } catch {}
                list.push({
                    url,
                    title: url,
                    domain,
                });
            });
        });
        return list;
    }, [messagesByConv, activeConvId]);

    const activeRecipient = activeConv?.participant;
    const isInitialMode = activeConv?.messagingStatus === "initial";
    const initialLimit = activeConv?.initialLimit || INITIAL_LIMIT;
    const myInitialCount = Number(
        activeConv?.requestMessageCount ??
            activeConv?.participantMessageCounts?.[myId] ??
            0
    );
    const otherInitialCount = Number(
        activeConv?.participantMessageCounts?.[activeRecipient?.id] || 0
    );
    const isLimitReached =
        isInitialMode &&
        activeConv?.initiatorId === myId &&
        myInitialCount >= initialLimit;

    // Block Admin and non-Student/Alumni access if manually navigated to /messages
    if (currentRole !== "STUDENT" && currentRole !== "ALUMNI") {
        return (
            <div className={styles.page}>
                <div className={styles.shell} style={{ gridTemplateColumns: "1fr" }}>
                    <div className={styles.emptyCenter}>
                        <div className={styles.emptyIcon}>
                            <MessageSquare size={28} />
                        </div>
                        <h2>Messaging Unavailable</h2>
                        <p>
                            Messaging is not available for Admin accounts.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.page}>
            <div
                className={`${styles.shell} ${
                    !showInfo || !activeConv ? styles.shellNoInfo : ""
                }`}
            >
                {/* ================= LEFT PANEL ================= */}
                <aside
                    className={`${styles.sidebar} ${
                        activeConv ? styles.sidebarHiddenMobile : ""
                    }`}
                >
                    <div className={styles.sidebarHeader}>
                        <h1>Messages</h1>
                        <button
                            type="button"
                            className={styles.newMsgBtn}
                            onClick={() => {
                                setPickerQuery("");
                                setModalType("new");
                            }}
                        >
                            <Plus size={14} />
                            New
                        </button>
                    </div>

                    <div className={styles.searchWrap}>
                        <div className={styles.searchBox}>
                            <Search size={15} />
                            <input
                                type="text"
                                placeholder="Search conversations..."
                                value={convSearch}
                                onChange={(e) => setConvSearch(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className={styles.filterTabs}>
                        {[
                            { id: "all", label: "All" },
                            { id: "unread", label: "Unread" },
                            { id: "recent", label: "Recent" },
                            { id: "archived", label: "Archived" },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                className={`${styles.filterTab} ${
                                    convFilter === tab.id
                                        ? styles.filterTabActive
                                        : ""
                                }`}
                                onClick={() => setConvFilter(tab.id)}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {initialLoading ? (
                        <MessagesListSkeleton count={6} />
                    ) : filteredConversations.length === 0 ? (
                        <div className={styles.emptyCenter}>
                            <div className={styles.emptyIcon}>
                                <MessageSquare size={24} />
                            </div>
                            <p>No conversations found.</p>
                        </div>
                    ) : (
                        <ul className={styles.convList}>
                            {filteredConversations.map((conv) => {
                                const p = conv.participant;
                                return (
                                    <li key={conv.id}>
                                        <button
                                            type="button"
                                            className={`${styles.convItem} ${
                                                activeConv?.id === conv.id
                                                    ? styles.convItemActive
                                                    : ""
                                            }`}
                                            onClick={() =>
                                                openConversation(conv)
                                            }
                                        >
                                            <Avatar user={p} showOnline />
                                            <div className={styles.convInfo}>
                                                <div
                                                    className={
                                                        styles.convTopRow
                                                    }
                                                >
                                                    <span
                                                        className={
                                                            styles.convName
                                                        }
                                                    >
                                                        {p?.name || "User"}
                                                    </span>
                                                    <span
                                                        className={
                                                            styles.convTime
                                                        }
                                                    >
                                                        {formatTime(
                                                            conv.lastMessageAt
                                                        )}
                                                    </span>
                                                </div>
                                                <span
                                                    className={styles.roleMini}
                                                >
                                                    {[
                                                        p?.role,
                                                        p?.department,
                                                        p?.batch,
                                                        p?.company,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(" • ")}
                                                </span>
                                                <div
                                                    className={
                                                        styles.convBottomRow
                                                    }
                                                >
                                                    <span
                                                        className={
                                                            styles.convPreview
                                                        }
                                                    >
                                                        {conv.lastMessageText ||
                                                            "No messages yet"}
                                                    </span>
                                                    {conv.unreadCount > 0 && (
                                                        <span
                                                            className={
                                                                styles.unreadBadge
                                                            }
                                                        >
                                                            {conv.unreadCount}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </aside>

                {/* ================= MIDDLE PANEL ================= */}
                <section
                    className={`${styles.chatPanel} ${
                        !activeConv ? styles.chatHiddenMobile : ""
                    }`}
                >
                    {!activeConv ? (
                        <div className={styles.emptyCenter}>
                            <div className={styles.emptyIcon}>
                                <MessageSquare size={28} />
                            </div>
                            <h2>Alumni Portal Messaging</h2>
                            <p>
                                Select a conversation or start a new message
                                with Admin, Alumni, or Students.
                            </p>
                        </div>
                    ) : (
                        <>
                            <header className={styles.chatHeader}>
                                <div className={styles.chatHeaderLeft}>
                                    <button
                                        type="button"
                                        className={styles.backBtn}
                                        onClick={() => setActiveConvId(null)}
                                        aria-label="Back to conversations"
                                    >
                                        <ArrowLeft size={18} />
                                    </button>
                                    <Avatar
                                        user={activeRecipient}
                                        size={40}
                                        showOnline
                                    />
                                    <div className={styles.chatHeaderMeta}>
                                        <div
                                            className={
                                                styles.chatHeaderNameRow
                                            }
                                        >
                                            <strong>
                                                {activeRecipient?.name ||
                                                    "User"}
                                            </strong>
                                            <span className={styles.roleBadge}>
                                                {activeRecipient?.role ||
                                                    "USER"}
                                            </span>
                                        </div>
                                        <span
                                            className={`${styles.presenceText} ${
                                                activeRecipient?.online
                                                    ? styles.presenceOnline
                                                    : ""
                                            }`}
                                        >
                                            {activeRecipient?.online
                                                ? "Online"
                                                : activeRecipient?.lastSeen
                                                  ? `Last seen ${formatTime(activeRecipient.lastSeen)}`
                                                  : "Offline"}
                                        </span>
                                    </div>
                                </div>

                                <div className={styles.chatHeaderActions}>
                                    <button
                                        type="button"
                                        className={styles.iconBtn}
                                        title="Search in conversation"
                                        onClick={() =>
                                            setShowChatSearch((p) => !p)
                                        }
                                    >
                                        <Search size={17} />
                                    </button>
                                    <button
                                        type="button"
                                        className={styles.iconBtn}
                                        title="Contact info"
                                        onClick={() => setShowInfo((p) => !p)}
                                    >
                                        <Info size={17} />
                                    </button>
                                    <div className={styles.moreMenuWrap}>
                                        <button
                                            type="button"
                                            className={styles.iconBtn}
                                            onClick={() =>
                                                setShowMoreMenu((p) => !p)
                                            }
                                        >
                                            <MoreVertical size={17} />
                                        </button>
                                        {showMoreMenu && (
                                            <div
                                                className={styles.dropdownMenu}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={
                                                        handleToggleArchive
                                                    }
                                                >
                                                    <Archive size={15} />
                                                    {activeConv.isArchived
                                                        ? "Unarchive"
                                                        : "Archive chat"}
                                                </button>
                                                {!String(activeConv.id).startsWith("draft_") &&
                                                    (activeConv.status !== "BLOCKED" ||
                                                        activeConv.blockedBy === myId) && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleBlockToggle(activeConv)
                                                            }
                                                        >
                                                            <X size={15} />
                                                            {activeConv.status === "BLOCKED"
                                                                ? "Unblock user"
                                                                : "Block user"}
                                                        </button>
                                                    )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </header>

                            {showChatSearch && (
                                <div className={styles.chatSearchBar}>
                                    <Search size={15} />
                                    <input
                                        type="text"
                                        placeholder="Search messages in this chat..."
                                        value={chatSearchQuery}
                                        onChange={(e) =>
                                            setChatSearchQuery(e.target.value)
                                        }
                                        autoFocus
                                    />
                                    <button
                                        type="button"
                                        className={styles.iconBtn}
                                        onClick={() => {
                                            setShowChatSearch(false);
                                            setChatSearchQuery("");
                                        }}
                                    >
                                        <X size={15} />
                                    </button>
                                </div>
                            )}

                            {isInitialMode && (
                                <div className={styles.limitBanner}>
                                    <span>
                                        {activeConv?.recipientId === myId
                                            ? `${activeRecipient?.name || "Member"} sent a message request (${activeConv?.requestMessageCount || 0}/${initialLimit} messages)`
                                            : `Message request pending: ${activeConv?.requestMessageCount ?? myInitialCount}/${initialLimit} initial messages used`}
                                    </span>
                                    {activeConv?.recipientId === myId &&
                                        !String(activeConv.id).startsWith("draft_") && (
                                            <div style={{ display: "flex", gap: "8px" }}>
                                                <button
                                                    type="button"
                                                    className={styles.newMsgBtn}
                                                    onClick={() =>
                                                        handleAcceptRequest(activeConv.id)
                                                    }
                                                >
                                                    Accept Request
                                                </button>
                                                <button
                                                    type="button"
                                                    className={styles.newMsgBtn}
                                                    style={{
                                                        background: "#ffffff",
                                                        color: "#374151",
                                                        border: "1px solid #d1d5db",
                                                    }}
                                                    onClick={() =>
                                                        handleRejectRequest(activeConv.id)
                                                    }
                                                >
                                                    Decline
                                                </button>
                                            </div>
                                        )}
                                </div>
                            )}

                            {activeConv?.status === "REJECTED" && (
                                <div className={styles.limitBanner}>
                                    <span>
                                        {activeConv.recipientId === myId
                                            ? "You declined this message request."
                                            : "Your message request was declined. No further messages can be sent."}
                                    </span>
                                    {activeConv.recipientId === myId && (
                                        <button
                                            type="button"
                                            className={styles.newMsgBtn}
                                            onClick={() =>
                                                handleAcceptRequest(activeConv.id)
                                            }
                                        >
                                            Accept Request
                                        </button>
                                    )}
                                </div>
                            )}

                            {activeConv?.status === "BLOCKED" && (
                                <div className={styles.limitBanner}>
                                    <span>
                                        {activeConv.blockedBy === myId
                                            ? "You blocked this user. Unblock to resume messaging."
                                            : "You cannot reply to this conversation."}
                                    </span>
                                    {activeConv.blockedBy === myId && (
                                        <button
                                            type="button"
                                            className={styles.newMsgBtn}
                                            onClick={() =>
                                                handleBlockToggle(activeConv)
                                            }
                                        >
                                            Unblock
                                        </button>
                                    )}
                                </div>
                            )}

                            {activeConv?.justUnlocked && (
                                <div
                                    className={`${styles.limitBanner} ${styles.limitBannerUnlocked}`}
                                >
                                    <span>
                                        Request accepted. Full messaging is now enabled for this conversation.
                                    </span>
                                </div>
                            )}

                            <div className={styles.messagesArea}>
                                {activeMessages.length === 0 ? (
                                    <div className={styles.emptyCenter}>
                                        <p>
                                            No messages yet. Say hello to{" "}
                                            <strong>
                                                {activeRecipient?.name}
                                            </strong>
                                            !
                                        </p>
                                    </div>
                                ) : (
                                    activeMessages.map((msg, idx) => {
                                        const isOwn = msg.senderId === myId;
                                        const prev = activeMessages[idx - 1];
                                        const dateLabel = formatDateLabel(
                                            msg.createdAt
                                        );
                                        const showDate =
                                            !prev ||
                                            formatDateLabel(prev.createdAt) !==
                                                dateLabel;
                                        const isReadByOther =
                                            (msg.readBy || []).length > 1;
                                        const isDelivered =
                                            (msg.deliveredTo || []).length > 1;
                                        const hasOnlyText =
                                            !msg.deletedAt &&
                                            (!msg.attachments ||
                                                msg.attachments.length === 0) &&
                                            !msg.sharedPost &&
                                            !msg.sharedProfile &&
                                            !msg.replyTo;
                                        const isAnimatedEmoji =
                                            hasOnlyText &&
                                            Boolean(
                                                ANIMATED_EMOJIS[
                                                    String(msg.content || "").trim()
                                                ]
                                            );
                                        const isSingleEmoji =
                                            hasOnlyText &&
                                            (isAnimatedEmoji ||
                                                isSingleEmojiOnly(msg.content));

                                        return (
                                            <React.Fragment key={msg.id}>
                                                {showDate && (
                                                    <div
                                                        className={
                                                            styles.dateSeparator
                                                        }
                                                    >
                                                        <span>{dateLabel}</span>
                                                    </div>
                                                )}

                                                <div
                                                    className={`${styles.msgRow} ${
                                                        isOwn
                                                            ? styles.msgRowOwn
                                                            : styles.msgRowOther
                                                    }`}
                                                >
                                                    <div
                                                        className={`${styles.bubble} ${
                                                            isOwn
                                                                ? styles.bubbleOwn
                                                                : styles.bubbleOther
                                                        } ${
                                                            msg.deletedAt
                                                                ? styles.bubbleDeleted
                                                                : ""
                                                        }`}
                                                        style={
                                                            isSingleEmoji
                                                                ? {
                                                                      background: "transparent",
                                                                      border: "none",
                                                                      boxShadow: "none",
                                                                      padding: "2px 4px",
                                                                  }
                                                                : undefined
                                                        }
                                                        onContextMenu={(e) => {
                                                            if (msg.deletedAt) return;
                                                            e.preventDefault();
                                                            const menuW = 200;
                                                            const menuH = isOwn ? 280 : 200;
                                                            const x = Math.max(
                                                                8,
                                                                Math.min(e.clientX, window.innerWidth - menuW - 12)
                                                            );
                                                            const y = Math.max(
                                                                8,
                                                                Math.min(e.clientY, window.innerHeight - menuH - 12)
                                                            );
                                                            setMsgContextMenu({ msg, isOwn, x, y });
                                                        }}
                                                    >
                                                        {msg.replyTo && (
                                                            <div
                                                                className={
                                                                    styles.replyQuote
                                                                }
                                                            >
                                                                <strong>
                                                                    {
                                                                        msg
                                                                            .replyTo
                                                                            .senderName
                                                                    }
                                                                </strong>
                                                                <span>
                                                                    {msg.replyTo
                                                                        .content ||
                                                                        msg
                                                                            .replyTo
                                                                            .messageType}
                                                                </span>
                                                            </div>
                                                        )}

                                                        {msg.deletedAt ? (
                                                            <p
                                                                className={
                                                                    styles.msgText
                                                                }
                                                            >
                                                                This message was
                                                                deleted
                                                            </p>
                                                        ) : (
                                                            <>
                                                                {msg.attachments?.some(
                                                                    (a) =>
                                                                        a.kind ===
                                                                        "image"
                                                                ) && (
                                                                    <div
                                                                        className={
                                                                            styles.imageGrid
                                                                        }
                                                                    >
                                                                        {msg.attachments
                                                                            .filter(
                                                                                (
                                                                                    a
                                                                                ) =>
                                                                                    a.kind ===
                                                                                    "image"
                                                                            )
                                                                            .map(
                                                                                (
                                                                                    img,
                                                                                    i
                                                                                ) => (
                                                                                    <img
                                                                                        key={
                                                                                            i
                                                                                        }
                                                                                        src={
                                                                                            img.url
                                                                                        }
                                                                                        alt={
                                                                                            img.fileName
                                                                                        }
                                                                                        className={
                                                                                            styles.msgImage
                                                                                        }
                                                                                        onClick={() =>
                                                                                            setLightboxUrl(
                                                                                                img.url
                                                                                            )
                                                                                        }
                                                                                    />
                                                                                )
                                                                            )}
                                                                    </div>
                                                                )}

                                                                {msg.attachments
                                                                    ?.filter(
                                                                        (a) =>
                                                                            a.kind ===
                                                                            "file"
                                                                    )
                                                                    .map(
                                                                        (
                                                                            doc,
                                                                            i
                                                                        ) => (
                                                                            <a
                                                                                key={
                                                                                    i
                                                                                }
                                                                                href={
                                                                                    doc.url
                                                                                }
                                                                                download={
                                                                                    doc.fileName
                                                                                }
                                                                                onClick={(
                                                                                    e
                                                                                ) => {
                                                                                    if (
                                                                                        doc.url ===
                                                                                        "#"
                                                                                    ) {
                                                                                        e.preventDefault();
                                                                                    } else if (Capacitor.isNativePlatform()) {
                                                                                        e.preventDefault();
                                                                                        openOrDownloadUrl(doc.url);
                                                                                    }
                                                                                }}
                                                                                className={
                                                                                    styles.fileCard
                                                                                }
                                                                            >
                                                                                <FileText
                                                                                    size={
                                                                                        20
                                                                                    }
                                                                                />
                                                                                <div
                                                                                    className={
                                                                                        styles.fileMeta
                                                                                    }
                                                                                >
                                                                                    <strong>
                                                                                        {
                                                                                            doc.fileName
                                                                                        }
                                                                                    </strong>
                                                                                    <span>
                                                                                        {formatFileSize(
                                                                                            doc.fileSize
                                                                                        )}
                                                                                    </span>
                                                                                </div>
                                                                                <Download
                                                                                    size={
                                                                                        16
                                                                                    }
                                                                                />
                                                                            </a>
                                                                        )
                                                                    )}

                                                                {msg.content &&
                                                                    (isSingleEmoji ? (
                                                                        <AnimatedOrLargeEmoji
                                                                            emoji={msg.content}
                                                                        />
                                                                    ) : (
                                                                        <p
                                                                            className={
                                                                                styles.msgText
                                                                            }
                                                                        >
                                                                            {renderTextWithLinks(
                                                                                msg.content
                                                                            )}
                                                                        </p>
                                                                    ))}

                                                                {msg.linkPreview && (
                                                                    <a
                                                                        href={
                                                                            msg
                                                                                .linkPreview
                                                                                .url
                                                                        }
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className={
                                                                            styles.linkPreviewCard
                                                                        }
                                                                    >
                                                                        <div
                                                                            className={
                                                                                styles.linkPreviewBody
                                                                            }
                                                                        >
                                                                            <strong>
                                                                                {msg
                                                                                    .linkPreview
                                                                                    .title ||
                                                                                    msg
                                                                                        .linkPreview
                                                                                        .domain}
                                                                            </strong>
                                                                            {msg
                                                                                .linkPreview
                                                                                .description && (
                                                                                <p>
                                                                                    {
                                                                                        msg
                                                                                            .linkPreview
                                                                                            .description
                                                                                    }
                                                                                </p>
                                                                            )}
                                                                            <span
                                                                                className={
                                                                                    styles.linkPreviewDomain
                                                                                }
                                                                            >
                                                                                {
                                                                                    msg
                                                                                        .linkPreview
                                                                                        .domain
                                                                                }
                                                                            </span>
                                                                        </div>
                                                                    </a>
                                                                )}

                                                                {msg.sharedPost && (
                                                                    <div
                                                                        className={
                                                                            styles.sharedCard
                                                                        }
                                                                    >
                                                                        <div
                                                                            className={
                                                                                styles.sharedCardHeader
                                                                            }
                                                                        >
                                                                            <Avatar
                                                                                user={
                                                                                    msg
                                                                                        .sharedPost
                                                                                        .author
                                                                                }
                                                                                size={
                                                                                    30
                                                                                }
                                                                            />
                                                                            <div>
                                                                                <strong>
                                                                                    {msg
                                                                                        .sharedPost
                                                                                        .author
                                                                                        ?.name ||
                                                                                        "Alumni"}
                                                                                </strong>
                                                                                <span>
                                                                                    {formatDateLabel(
                                                                                        msg
                                                                                            .sharedPost
                                                                                            .createdAt
                                                                                    )}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                        <p
                                                                            className={
                                                                                styles.sharedCardTitle
                                                                            }
                                                                        >
                                                                            {
                                                                                msg
                                                                                    .sharedPost
                                                                                    .title
                                                                            }
                                                                        </p>
                                                                        {(msg.sharedPost.company ||
                                                                            msg.sharedPost.location ||
                                                                            msg.sharedPost.type ||
                                                                            msg.sharedPost.package) && (
                                                                            <p
                                                                                style={{
                                                                                    margin: "2px 0 6px",
                                                                                    fontSize: "12px",
                                                                                    fontWeight: 600,
                                                                                    color: "#4b5563",
                                                                                }}
                                                                            >
                                                                                {[
                                                                                    msg.sharedPost.company,
                                                                                    msg.sharedPost.location,
                                                                                    msg.sharedPost.type,
                                                                                    msg.sharedPost.package,
                                                                                ]
                                                                                    .filter(Boolean)
                                                                                    .join(" • ")}
                                                                            </p>
                                                                        )}
                                                                        {msg.sharedPost.content && (
                                                                            <p
                                                                                className={
                                                                                    styles.sharedCardExcerpt
                                                                                }
                                                                            >
                                                                                {
                                                                                    msg
                                                                                        .sharedPost
                                                                                        .content
                                                                                }
                                                                            </p>
                                                                        )}
                                                                        {msg
                                                                            .sharedPost
                                                                            .fileUrls?.[0] && (
                                                                            <img
                                                                                src={
                                                                                    msg
                                                                                        .sharedPost
                                                                                        .fileUrls[0]
                                                                                }
                                                                                alt=""
                                                                                className={
                                                                                    styles.sharedCardThumb
                                                                                }
                                                                            />
                                                                        )}
                                                                        <button
                                                                            type="button"
                                                                            className={
                                                                                styles.sharedCardBtn
                                                                            }
                                                                            onClick={() =>
                                                                                navigate(
                                                                                    `${basePath}${
                                                                                        msg.sharedPost?.id
                                                                                            ? `#job-${msg.sharedPost.id}`
                                                                                            : ""
                                                                                    }`
                                                                                )
                                                                            }
                                                                        >
                                                                            Open
                                                                            Post
                                                                        </button>
                                                                    </div>
                                                                )}

                                                                {msg.sharedProfile && (
                                                                    <div
                                                                        className={
                                                                            styles.sharedCard
                                                                        }
                                                                    >
                                                                        <div
                                                                            className={
                                                                                styles.sharedCardHeader
                                                                            }
                                                                        >
                                                                            <Avatar
                                                                                user={
                                                                                    msg.sharedProfile
                                                                                }
                                                                                size={
                                                                                    36
                                                                                }
                                                                            />
                                                                            <div>
                                                                                <strong>
                                                                                    {
                                                                                        msg
                                                                                            .sharedProfile
                                                                                            .name
                                                                                    }
                                                                                </strong>
                                                                                <span>
                                                                                    {[
                                                                                        msg.sharedProfile.role,
                                                                                        msg.sharedProfile.department,
                                                                                        msg.sharedProfile.batch,
                                                                                        msg.sharedProfile.designation && msg.sharedProfile.company
                                                                                            ? `${msg.sharedProfile.designation} @ ${msg.sharedProfile.company}`
                                                                                            : msg.sharedProfile.company || msg.sharedProfile.designation,
                                                                                    ]
                                                                                        .filter(Boolean)
                                                                                        .join(" • ")}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                        <button
                                                                            type="button"
                                                                            className={
                                                                                styles.sharedCardBtn
                                                                            }
                                                                            onClick={() =>
                                                                                navigate(
                                                                                    `${basePath}/members?email=${encodeURIComponent(
                                                                                        msg.sharedProfile.email || ""
                                                                                    )}&name=${encodeURIComponent(
                                                                                        msg.sharedProfile.name || ""
                                                                                    )}`,
                                                                                    {
                                                                                        state: {
                                                                                            openProfile:
                                                                                                msg.sharedProfile,
                                                                                        },
                                                                                    }
                                                                                )
                                                                            }
                                                                        >
                                                                            View
                                                                            Profile
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </>
                                                        )}

                                                        <div
                                                            className={
                                                                styles.msgMeta
                                                            }
                                                            style={
                                                                isSingleEmoji
                                                                    ? { color: "#6b7280" }
                                                                    : undefined
                                                            }
                                                        >
                                                            {msg.editedAt && (
                                                                <span
                                                                    className={
                                                                        styles.editedLabel
                                                                    }
                                                                >
                                                                    edited
                                                                </span>
                                                            )}
                                                            <span>
                                                                {formatTime(
                                                                    msg.createdAt
                                                                )}
                                                            </span>
                                                            {isOwn &&
                                                                (isReadByOther ? (
                                                                    <CheckCheck
                                                                        size={13}
                                                                        color="#f5b301"
                                                                    />
                                                                ) : isDelivered ? (
                                                                    <CheckCheck
                                                                        size={13}
                                                                    />
                                                                ) : (
                                                                    <Check
                                                                        size={13}
                                                                    />
                                                                ))}
                                                        </div>

                                                        {msg.reactions?.length >
                                                            0 && (
                                                            <div
                                                                className={
                                                                    styles.reactionsRow
                                                                }
                                                            >
                                                                {Array.from(
                                                                    new Set(
                                                                        msg.reactions.map(
                                                                            (
                                                                                r
                                                                            ) =>
                                                                                r.emoji
                                                                        )
                                                                    )
                                                                ).map(
                                                                    (emoji) => (
                                                                        <button
                                                                            key={
                                                                                emoji
                                                                            }
                                                                            type="button"
                                                                            className={
                                                                                styles.reactionChip
                                                                            }
                                                                            onClick={() =>
                                                                                handleReact(
                                                                                    msg.id,
                                                                                    emoji
                                                                                )
                                                                            }
                                                                        >
                                                                            {
                                                                                emoji
                                                                            }{" "}
                                                                            {
                                                                                msg.reactions.filter(
                                                                                    (
                                                                                        r
                                                                                    ) =>
                                                                                        r.emoji ===
                                                                                        emoji
                                                                                )
                                                                                    .length
                                                                            }
                                                                        </button>
                                                                    )
                                                                )}
                                                            </div>
                                                        )}

                                                        {reactTargetId ===
                                                            msg.id && (
                                                            <div
                                                                className={
                                                                    styles.reactionPopover
                                                                }
                                                            >
                                                                {QUICK_EMOJIS.slice(
                                                                    0,
                                                                    6
                                                                ).map((em) => (
                                                                    <button
                                                                        key={em}
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleReact(
                                                                                msg.id,
                                                                                em
                                                                            )
                                                                        }
                                                                    >
                                                                        {em}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {!msg.deletedAt && (
                                                        <div
                                                            className={
                                                                styles.msgActions
                                                            }
                                                        >
                                                            <button
                                                                type="button"
                                                                className={
                                                                    styles.msgActionBtn
                                                                }
                                                                title="React"
                                                                onClick={() =>
                                                                    setReactTargetId(
                                                                        (id) =>
                                                                            id ===
                                                                            msg.id
                                                                                ? null
                                                                                : msg.id
                                                                    )
                                                                }
                                                            >
                                                                <Smile size={13} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className={
                                                                    styles.msgActionBtn
                                                                }
                                                                title="Reply"
                                                                onClick={() => {
                                                                    setReplyingTo(
                                                                        msg
                                                                    );
                                                                    setEditingMsg(
                                                                        null
                                                                    );
                                                                }}
                                                            >
                                                                <Reply size={13} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className={
                                                                    styles.msgActionBtn
                                                                }
                                                                title="More actions (or right-click)"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                                    const menuW = 200;
                                                                    const menuH = isOwn ? 280 : 200;
                                                                    const x = Math.max(8, Math.min(rect.left, window.innerWidth - menuW - 8));
                                                                    const y = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - menuH - 8));
                                                                    setMsgContextMenu({ msg, isOwn, x, y });
                                                                }}
                                                            >
                                                                <MoreVertical size={13} />
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </React.Fragment>
                                        );
                                    })
                                )}
                                <div ref={endRef} />
                            </div>

                            {/* Composer */}
                            <div className={styles.composerWrapper}>
                                {isLimitReached && !editingMsg && (
                                    <div className={styles.limitReachedNotice}>
                                        You have reached your initial 3-message
                                        limit. You can continue messaging once
                                        the other member completes their initial
                                        replies.
                                    </div>
                                )}

                                {(replyingTo || editingMsg) && (
                                    <div className={styles.stripBar}>
                                        <p>
                                            <strong>
                                                {editingMsg
                                                    ? "Editing message: "
                                                    : `Replying to ${replyingTo?.senderId === myId ? "You" : activeRecipient?.name || "User"}: `}
                                            </strong>
                                            {(editingMsg || replyingTo)
                                                ?.content || "Attachment"}
                                        </p>
                                        <button
                                            type="button"
                                            className={styles.iconBtn}
                                            onClick={() => {
                                                setReplyingTo(null);
                                                setEditingMsg(null);
                                                if (editingMsg) setDraft("");
                                            }}
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                )}

                                {pendingFiles.length > 0 && (
                                    <div className={styles.pendingFilesRow}>
                                        {pendingFiles.map((file, idx) => (
                                            <span
                                                key={idx}
                                                className={
                                                    styles.pendingFileChip
                                                }
                                            >
                                                {file.type.startsWith(
                                                    "image/"
                                                ) ? (
                                                    <img
                                                        src={URL.createObjectURL(
                                                            file
                                                        )}
                                                        alt=""
                                                    />
                                                ) : (
                                                    <FileText size={14} />
                                                )}
                                                <span>{file.name}</span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setPendingFiles((p) =>
                                                            p.filter(
                                                                (_, i) =>
                                                                    i !== idx
                                                            )
                                                        )
                                                    }
                                                >
                                                    <X size={12} />
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                )}

                                <div className={styles.composerRow}>
                                    <button
                                        type="button"
                                        className={styles.iconBtn}
                                        title="Attach"
                                        onClick={() => {
                                            setShowAttachMenu((p) => !p);
                                            setShowEmojiPicker(false);
                                        }}
                                    >
                                        <Paperclip size={18} />
                                    </button>

                                    <button
                                        type="button"
                                        className={styles.iconBtn}
                                        title="Emoji"
                                        onClick={() => {
                                            setShowEmojiPicker((p) => !p);
                                            setShowAttachMenu(false);
                                        }}
                                    >
                                        <Smile size={18} />
                                    </button>

                                    {showAttachMenu && (
                                        <div className={styles.attachMenu}>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    imgInputRef.current?.click()
                                                }
                                            >
                                                <ImageIcon size={16} />
                                                Images
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    docInputRef.current?.click()
                                                }
                                            >
                                                <FileText size={16} />
                                                Documents
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowAttachMenu(false);
                                                    setPickerQuery("");
                                                    setModalType("post");
                                                }}
                                            >
                                                <Share2 size={16} />
                                                Share Portal Post
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowAttachMenu(false);
                                                    setPickerQuery("");
                                                    setModalType("profile");
                                                }}
                                            >
                                                <User size={16} />
                                                Share User Profile
                                            </button>
                                        </div>
                                    )}

                                    {showEmojiPicker && (
                                        <div className={styles.emojiPicker}>
                                            {QUICK_EMOJIS.map((em) => {
                                                const animUrl = ANIMATED_EMOJIS[em];
                                                return (
                                                    <button
                                                        key={em}
                                                        type="button"
                                                        title={
                                                            animUrl
                                                                ? `Send animated ${em}`
                                                                : `Insert ${em}`
                                                        }
                                                        onClick={() => {
                                                            if (animUrl && !draft.trim()) {
                                                                handleSend({
                                                                    messageType: "text",
                                                                    content: em,
                                                                });
                                                            } else {
                                                                setDraft((d) => d + em);
                                                            }
                                                            setShowEmojiPicker(false);
                                                        }}
                                                    >
                                                        {em}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}

                                    <input
                                        ref={imgInputRef}
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                        multiple
                                        className={styles.hiddenInput}
                                        onChange={handleFileSelect}
                                    />
                                    <input
                                        ref={docInputRef}
                                        type="file"
                                        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                                        multiple
                                        className={styles.hiddenInput}
                                        onChange={handleFileSelect}
                                    />

                                    <textarea
                                        rows={1}
                                        className={styles.composerInput}
                                        placeholder={
                                            isLimitReached && !editingMsg
                                                ? "Initial 3-message limit reached"
                                                : "Type a message, paste a link..."
                                        }
                                        disabled={isLimitReached && !editingMsg}
                                        value={draft}
                                        onChange={(e) =>
                                            setDraft(e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                            if (
                                                e.key === "Enter" &&
                                                !e.shiftKey &&
                                                !e.repeat
                                            ) {
                                                e.preventDefault();
                                                handleSend();
                                            }
                                        }}
                                    />

                                    <button
                                        type="button"
                                        className={styles.sendBtn}
                                        onClick={() => handleSend()}
                                        disabled={
                                            (isLimitReached && !editingMsg) ||
                                            (!draft.trim() &&
                                                pendingFiles.length === 0)
                                        }
                                    >
                                        <Send size={17} />
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </section>

                {/* ================= RIGHT PANEL ================= */}
                {showInfo && activeConv && (
                    <aside className={styles.infoPanel}>
                        <div className={styles.infoHeader}>
                            <h3>Contact Info</h3>
                            <button
                                type="button"
                                className={styles.iconBtn}
                                onClick={() => setShowInfo(false)}
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className={styles.infoProfile}>
                            <div className={styles.infoAvatarWrap}>
                                <Avatar
                                    user={activeRecipient}
                                    size={78}
                                    showOnline
                                />
                            </div>
                            <h4>{activeRecipient?.name || "User"}</h4>
                            <span className={styles.roleBadge}>
                                {activeRecipient?.role || "USER"}
                            </span>
                            {activeRecipient?.email && (
                                <p>{activeRecipient.email}</p>
                            )}
                            {activeRecipient?.department && (
                                <p>
                                    {activeRecipient.programme
                                        ? `${activeRecipient.programme} • `
                                        : ""}
                                    {activeRecipient.department}
                                </p>
                            )}
                            {activeRecipient?.batch && (
                                <p>Batch {activeRecipient.batch}</p>
                            )}
                            {(activeRecipient?.company ||
                                activeRecipient?.designation) && (
                                <p>
                                    {[
                                        activeRecipient.designation,
                                        activeRecipient.company,
                                    ]
                                        .filter(Boolean)
                                        .join(" at ")}
                                    {activeRecipient.workLocation
                                        ? ` • ${activeRecipient.workLocation}`
                                        : ""}
                                </p>
                            )}
                            {activeRecipient?.industry && (
                                <p>{activeRecipient.industry}</p>
                            )}
                            {activeRecipient?.role === "ALUMNI" && (
                                <button
                                    type="button"
                                    className={styles.sharedCardBtn}
                                    style={{ marginTop: "8px" }}
                                    onClick={() =>
                                        navigate(
                                            `${basePath}/members?email=${encodeURIComponent(
                                                activeRecipient.email || ""
                                            )}&name=${encodeURIComponent(
                                                activeRecipient.name || ""
                                            )}`,
                                            {
                                                state: {
                                                    openProfile: activeRecipient,
                                                },
                                            }
                                        )
                                    }
                                >
                                    View Profile
                                </button>
                            )}
                        </div>

                        <div className={styles.infoTabs}>
                            {[
                                {
                                    id: "media",
                                    label: `Media (${sharedMedia.length})`,
                                },
                                {
                                    id: "docs",
                                    label: `Docs (${sharedDocs.length})`,
                                },
                                {
                                    id: "links",
                                    label: `Links (${sharedLinks.length})`,
                                },
                            ].map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    className={`${styles.infoTab} ${
                                        infoTab === t.id
                                            ? styles.infoTabActive
                                            : ""
                                    }`}
                                    onClick={() => setInfoTab(t.id)}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>

                        {infoTab === "media" && (
                            <div className={styles.mediaGrid}>
                                {sharedMedia.map((m, i) => (
                                    <img
                                        key={i}
                                        src={m.url}
                                        alt=""
                                        className={styles.mediaThumb}
                                        onClick={() => setLightboxUrl(m.url)}
                                    />
                                ))}
                            </div>
                        )}

                        {infoTab === "docs" && (
                            <div className={styles.infoList}>
                                {sharedDocs.map((d, i) => (
                                    <a
                                        key={i}
                                        href={d.url}
                                        onClick={(e) => {
                                            if (d.url === "#") {
                                                e.preventDefault();
                                                toast.info(
                                                    `Preview file: ${d.fileName}`
                                                );
                                            }
                                        }}
                                        className={styles.infoListItem}
                                    >
                                        <FileText size={15} />
                                        <span>{d.fileName}</span>
                                    </a>
                                ))}
                            </div>
                        )}

                        {infoTab === "links" && (
                            <div className={styles.infoList}>
                                {sharedLinks.map((l, i) => (
                                    <a
                                        key={i}
                                        href={l.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={styles.infoListItem}
                                    >
                                        <ExternalLink size={15} />
                                        <span>{l.title || l.domain}</span>
                                    </a>
                                ))}
                            </div>
                        )}
                    </aside>
                )}
            </div>

            {/* ================= PICKER MODALS ================= */}
            {modalType && (
                <div
                    className={styles.modalOverlay}
                    onClick={() => setModalType(null)}
                >
                    <div
                        className={styles.modalCard}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className={styles.modalHeader}>
                            <h3>
                                {modalType === "new"
                                    ? "New Message"
                                    : modalType === "post"
                                      ? "Share Portal Post"
                                      : modalType === "profile"
                                        ? "Share User Profile"
                                        : "Forward Message"}
                            </h3>
                            <button
                                type="button"
                                className={styles.iconBtn}
                                onClick={() => setModalType(null)}
                            >
                                <X size={17} />
                            </button>
                        </div>

                        <div className={styles.searchWrap}>
                            <div className={styles.searchBox}>
                                <Search size={15} />
                                <input
                                    type="text"
                                    placeholder={
                                        modalType === "post"
                                            ? "Search posts..."
                                            : "Search by name, department, role, batch..."
                                    }
                                    value={pickerQuery}
                                    onChange={(e) =>
                                        setPickerQuery(e.target.value)
                                    }
                                    autoFocus
                                />
                            </div>
                        </div>

                        <div className={styles.modalBody}>
                            {pickerItems.length === 0 ? (
                                <div className={styles.emptyCenter}>
                                    <p>No results found.</p>
                                </div>
                            ) : (
                                pickerItems.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className={styles.pickerItem}
                                        onClick={() => {
                                            if (modalType === "new") {
                                                handleStartNewChat(item);
                                            } else if (
                                                modalType === "forward"
                                            ) {
                                                handleForwardToUser(item);
                                            } else if (modalType === "post") {
                                                handleSend({
                                                    messageType: "sharedPost",
                                                    sharedPost: item,
                                                });
                                                setModalType(null);
                                            } else if (
                                                modalType === "profile"
                                            ) {
                                                handleSend({
                                                    messageType:
                                                        "sharedProfile",
                                                    sharedProfile: item,
                                                });
                                                setModalType(null);
                                            }
                                        }}
                                    >
                                        {modalType === "post" ? (
                                            <div className={styles.pickerMeta}>
                                                <strong>{item.title}</strong>
                                                <span>
                                                    {item.author?.name ||
                                                        "Alumni"}
                                                    {item.company
                                                        ? ` • ${item.company}`
                                                        : ""}
                                                </span>
                                            </div>
                                        ) : (
                                            <>
                                                <Avatar
                                                    user={item}
                                                    size={38}
                                                    showOnline
                                                />
                                                <div
                                                    className={
                                                        styles.pickerMeta
                                                    }
                                                >
                                                    <strong>{item.name}</strong>
                                                    <span>
                                                        {[
                                                            item.role,
                                                            item.department,
                                                            item.batch,
                                                            item.designation && item.company
                                                                ? `${item.designation} @ ${item.company}`
                                                                : item.company || item.designation,
                                                        ]
                                                            .filter(Boolean)
                                                            .join(" • ")}
                                                    </span>
                                                </div>
                                            </>
                                        )}
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ================= MESSAGE RIGHT-CLICK CONTEXT MENU ================= */}
            {msgContextMenu && (
                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        position: "fixed",
                        top: msgContextMenu.y,
                        left: msgContextMenu.x,
                        zIndex: 9999,
                        minWidth: "196px",
                        background: "#ffffff",
                        border: "1px solid #e5e7eb",
                        borderRadius: "12px",
                        boxShadow: "0 12px 32px rgba(15, 23, 42, 0.16)",
                        padding: "6px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "2px",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            padding: "4px 6px 6px",
                            borderBottom: "1px solid #f1f5f9",
                            marginBottom: "4px",
                        }}
                    >
                        {["👍", "❤️", "😂", "🎉", "👏", "🙏"].map((emoji) => (
                            <button
                                key={emoji}
                                type="button"
                                onClick={() => {
                                    handleReact(msgContextMenu.msg.id, emoji);
                                    setMsgContextMenu(null);
                                }}
                                style={{
                                    border: "none",
                                    background: "transparent",
                                    fontSize: "16px",
                                    cursor: "pointer",
                                    padding: "2px 4px",
                                    borderRadius: "6px",
                                }}
                            >
                                {emoji}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        className={styles.dropdownMenuBtn || ""}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "8px 10px",
                            border: "none",
                            background: "transparent",
                            borderRadius: "8px",
                            cursor: "pointer",
                            fontSize: "13px",
                            color: "#1f2937",
                            textAlign: "left",
                        }}
                        onClick={() => {
                            setReplyingTo(msgContextMenu.msg);
                            setEditingMsg(null);
                            setMsgContextMenu(null);
                        }}
                    >
                        <Reply size={14} />
                        <span>Reply</span>
                    </button>

                    {msgContextMenu.msg.content && (
                        <button
                            type="button"
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                padding: "8px 10px",
                                border: "none",
                                background: "transparent",
                                borderRadius: "8px",
                                cursor: "pointer",
                                fontSize: "13px",
                                color: "#1f2937",
                                textAlign: "left",
                            }}
                            onClick={() => {
                                navigator.clipboard?.writeText(
                                    msgContextMenu.msg.content
                                );
                                toast.success("Copied to clipboard");
                                setMsgContextMenu(null);
                            }}
                        >
                            <Copy size={14} />
                            <span>Copy</span>
                        </button>
                    )}

                    <button
                        type="button"
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "8px 10px",
                            border: "none",
                            background: "transparent",
                            borderRadius: "8px",
                            cursor: "pointer",
                            fontSize: "13px",
                            color: "#1f2937",
                            textAlign: "left",
                        }}
                        onClick={() => {
                            setForwardMsg(msgContextMenu.msg);
                            setModalType("forward");
                            setPickerQuery("");
                            setMsgContextMenu(null);
                        }}
                    >
                        <DoubleForwardIcon size={14} />
                        <span>Forward</span>
                    </button>

                    {msgContextMenu.isOwn && msgContextMenu.msg.content && (
                        <button
                            type="button"
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                                padding: "8px 10px",
                                border: "none",
                                background: "transparent",
                                borderRadius: "8px",
                                cursor: "pointer",
                                fontSize: "13px",
                                color: "#1f2937",
                                textAlign: "left",
                            }}
                            onClick={() => {
                                setEditingMsg(msgContextMenu.msg);
                                setDraft(msgContextMenu.msg.content);
                                setReplyingTo(null);
                                setMsgContextMenu(null);
                            }}
                        >
                            <Pencil size={14} />
                            <span>Edit</span>
                        </button>
                    )}

                    <button
                        type="button"
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            padding: "8px 10px",
                            border: "none",
                            background: "transparent",
                            borderRadius: "8px",
                            cursor: "pointer",
                            fontSize: "13px",
                            color: "#dc2626",
                            textAlign: "left",
                        }}
                        onClick={() => {
                            setDeleteConfirmMsg({
                                msg: msgContextMenu.msg,
                                isOwn: msgContextMenu.isOwn,
                            });
                            setMsgContextMenu(null);
                        }}
                    >
                        <Trash2 size={14} />
                        <span>Delete</span>
                    </button>
                </div>
            )}

            {/* ================= DELETE MESSAGE MODAL ================= */}
            {deleteConfirmMsg && (
                <div
                    className={styles.modalOverlay}
                    onClick={() => setDeleteConfirmMsg(null)}
                >
                    <div
                        className={styles.modalCard}
                        style={{ maxWidth: "360px", padding: "20px" }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 style={{ margin: "0 0 8px", fontSize: "16px", color: "#1f2937" }}>
                            Delete message?
                        </h3>
                        <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#6b7280" }}>
                            Choose how you want to delete this message.
                        </p>
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {deleteConfirmMsg.isOwn && (
                                <button
                                    type="button"
                                    style={{
                                        padding: "10px 14px",
                                        borderRadius: "8px",
                                        border: "none",
                                        background: "#dc2626",
                                        color: "#ffffff",
                                        fontWeight: 600,
                                        fontSize: "13px",
                                        cursor: "pointer",
                                    }}
                                    onClick={() => {
                                        handleDeleteMsg(deleteConfirmMsg.msg);
                                        setDeleteConfirmMsg(null);
                                    }}
                                >
                                    Delete for everyone
                                </button>
                            )}
                            <button
                                type="button"
                                style={{
                                    padding: "10px 14px",
                                    borderRadius: "8px",
                                    border: "1px solid #d1d5db",
                                    background: "#ffffff",
                                    color: "#1f2937",
                                    fontWeight: 600,
                                    fontSize: "13px",
                                    cursor: "pointer",
                                }}
                                onClick={() => {
                                    handleDeleteForMe(deleteConfirmMsg.msg);
                                    setDeleteConfirmMsg(null);
                                }}
                            >
                                Delete for me
                            </button>
                            <button
                                type="button"
                                style={{
                                    padding: "9px 14px",
                                    borderRadius: "8px",
                                    border: "none",
                                    background: "#f3f4f6",
                                    color: "#4b5563",
                                    fontWeight: 500,
                                    fontSize: "13px",
                                    cursor: "pointer",
                                }}
                                onClick={() => setDeleteConfirmMsg(null)}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ================= IMAGE LIGHTBOX ================= */}
            {lightboxUrl && (
                <div
                    className={styles.lightboxOverlay}
                    onClick={() => setLightboxUrl(null)}
                >
                    <img
                        src={lightboxUrl}
                        alt="Preview"
                        onClick={(e) => e.stopPropagation()}
                    />
                    <div className={styles.lightboxActions}>
                        <a
                            href={lightboxUrl}
                            download
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.newMsgBtn}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (Capacitor.isNativePlatform()) {
                                    e.preventDefault();
                                    openOrDownloadUrl(lightboxUrl);
                                }
                            }}
                        >
                            <Download size={15} />
                            Download
                        </a>
                        <button
                            type="button"
                            className={styles.newMsgBtn}
                            onClick={() => setLightboxUrl(null)}
                        >
                            <X size={15} />
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Messages;
