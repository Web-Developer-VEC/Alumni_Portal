import React, { useState } from "react";
import {
    Bell,
    CheckCheck,
    FileText,
    MessageSquare,
    MessageCircle,
    UserPlus,
    Calendar,
    Clock,
} from "lucide-react";
import styles from "./Notifications.module.css";

const INITIAL_NOTIFICATIONS = [
    {
        id: 1,
        category: "posts",
        typeLabel: "Post",
        senderName: "Arun Kumar",
        senderAvatar: "https://randomuser.me/api/portraits/men/32.jpg",
        description: "shared a post about his recent achievement at Infosys.",
        preview:
            "Honored to be recognized with the Spot Award for delivering our cloud migration module ahead of schedule with zero downtime.",
        context: "Batch of 2019 • Software Engineer, Infosys",
        timestamp: "5 minutes ago",
        unread: true,
    },
    {
        id: 2,
        category: "comments",
        typeLabel: "Comment",
        senderName: "Priya Sharma",
        senderAvatar: "https://randomuser.me/api/portraits/women/44.jpg",
        description: "commented on your post:",
        preview: "“Great achievement! Keep growing.”",
        context: "On your post about campus mentorship milestone",
        timestamp: "15 minutes ago",
        unread: true,
    },
    {
        id: 3,
        category: "messages",
        typeLabel: "Message",
        senderName: "Karthik Raj",
        senderAvatar: "https://randomuser.me/api/portraits/men/46.jpg",
        description: "sent you a message:",
        preview: "“Hi! Are you available to discuss a project?”",
        context: "Direct message",
        timestamp: "30 minutes ago",
        unread: true,
    },
    {
        id: 4,
        category: "posts",
        typeLabel: "Post",
        senderName: "Divya S",
        senderAvatar: "https://randomuser.me/api/portraits/women/68.jpg",
        description: "shared her experience attending a technology conference.",
        preview:
            "Key takeaways from CloudNative Summit 2026: scaling microservices reliably, developer ergonomics, and AI-assisted observability.",
        context: "Batch of 2020 • Senior Developer",
        timestamp: "1 hour ago",
        unread: true,
    },
    {
        id: 5,
        category: "comments",
        typeLabel: "Comment",
        senderName: "Rahul Kumar",
        senderAvatar: "https://randomuser.me/api/portraits/men/52.jpg",
        description: "commented:",
        preview: "“This is really inspiring!”",
        context: "On your recent career update post",
        timestamp: "2 hours ago",
        unread: false,
    },
    {
        id: 6,
        category: "messages",
        typeLabel: "Message",
        senderName: "Meena Raj",
        senderAvatar: "https://randomuser.me/api/portraits/women/36.jpg",
        description: "sent you a message regarding internship opportunities.",
        preview:
            "We have two summer internship openings on our analytics team. Would love to share details for eligible final-year students.",
        context: "Direct message • Careers",
        timestamp: "3 hours ago",
        unread: true,
    },
    {
        id: 7,
        category: "connections",
        typeLabel: "Connection",
        senderName: "Vignesh R",
        senderAvatar: "https://randomuser.me/api/portraits/men/61.jpg",
        description: "wants to connect with you.",
        preview:
            "Alumni Network • Computer Science Engineering, Velammal Engineering College",
        context: "Connection request",
        timestamp: "5 hours ago",
        unread: true,
    },
    {
        id: 8,
        category: "posts",
        typeLabel: "Post",
        senderName: "Sneha M",
        senderAvatar: "https://randomuser.me/api/portraits/women/24.jpg",
        description: "shared a post about her career journey after graduation.",
        preview:
            "Three years after walking out of VEC, here are five lessons that helped me transition from graduate trainee to product lead.",
        context: "Batch of 2021 • Product Lead",
        timestamp: "Yesterday",
        unread: false,
    },
    {
        id: 9,
        category: "comments",
        typeLabel: "Comment",
        senderName: "Santhosh Kumar",
        senderAvatar: "https://randomuser.me/api/portraits/men/75.jpg",
        description: "commented on your post:",
        preview: "“Congratulations!”",
        context: "On your recent achievement update",
        timestamp: "Yesterday",
        unread: false,
    },
    {
        id: 10,
        category: "other",
        typeLabel: "Event",
        senderName: "Nithya S",
        senderAvatar: "https://randomuser.me/api/portraits/women/55.jpg",
        description: "shared an update about the upcoming Alumni Meet.",
        preview:
            "Registration closes this Friday for the Annual VEC Alumni Meet. Join us at the Main Auditorium for networking and keynote sessions.",
        context: "Event announcement • Alumni Relations",
        timestamp: "2 days ago",
        unread: false,
    },
];

const FILTER_TABS = [
    { id: "all", label: "All" },
    { id: "posts", label: "Posts" },
    { id: "comments", label: "Comments" },
    { id: "messages", label: "Messages" },
    { id: "connections", label: "Connections" },
    { id: "other", label: "Other" },
];

const getInitials = (name = "") =>
    name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");

const getTypeIcon = (category) => {
    switch (category) {
        case "posts":
            return FileText;
        case "comments":
            return MessageSquare;
        case "messages":
            return MessageCircle;
        case "connections":
            return UserPlus;
        default:
            return Calendar;
    }
};

const SenderAvatar = ({ name, avatar, category }) => {
    const [imgFailed, setImgFailed] = useState(false);
    const TypeIcon = getTypeIcon(category);

    return (
        <div className={styles.avatarColumn}>
            <div className={styles.avatarWrap}>
                {avatar && !imgFailed ? (
                    <img
                        src={avatar}
                        alt={name}
                        className={styles.avatarImg}
                        onError={() => setImgFailed(true)}
                    />
                ) : (
                    <div className={styles.avatarFallback} aria-label={name}>
                        {getInitials(name)}
                    </div>
                )}
                <span
                    className={`${styles.typeBadge} ${styles[`type_${category}`]}`}
                    aria-hidden="true"
                >
                    <TypeIcon size={12} strokeWidth={2.2} />
                </span>
            </div>
        </div>
    );
};

const Notifications = () => {
    const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
    const [activeFilter, setActiveFilter] = useState("all");

    const totalCount = notifications.length;
    const unreadCount = notifications.filter((item) => item.unread).length;

    const filteredNotifications =
        activeFilter === "all"
            ? notifications
            : notifications.filter((item) => item.category === activeFilter);

    const getCategoryCount = (tabId) => {
        if (tabId === "all") return notifications.length;
        return notifications.filter((item) => item.category === tabId).length;
    };

    const handleMarkAsRead = (id) => {
        setNotifications((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, unread: false } : item
            )
        );
    };

    const handleMarkAllAsRead = () => {
        setNotifications((prev) =>
            prev.map((item) => ({ ...item, unread: false }))
        );
    };

    return (
        <div className={styles.page}>
            <div className={styles.container}>
                {/* Header */}
                <header className={styles.header}>
                    <div className={styles.headerLeft}>
                        <div className={styles.titleRow}>
                            <Bell size={24} className={styles.titleIcon} />
                            <h1>Notifications</h1>
                        </div>
                        <p className={styles.subtitle}>
                            Stay updated with your alumni community.
                        </p>
                    </div>

                    <div className={styles.headerRight}>
                        <div className={styles.statsGroup}>
                            <div className={styles.statPill}>
                                <strong>{totalCount}</strong>
                                <span>Total</span>
                            </div>
                            <div
                                className={`${styles.statPill} ${
                                    unreadCount > 0 ? styles.statUnread : ""
                                }`}
                            >
                                <strong>{unreadCount}</strong>
                                <span>Unread</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            className={styles.markAllBtn}
                            onClick={handleMarkAllAsRead}
                            disabled={unreadCount === 0}
                        >
                            <CheckCheck size={16} />
                            <span>Mark all as read</span>
                        </button>
                    </div>
                </header>

                {/* Filter Tabs */}
                <nav
                    className={styles.filterBar}
                    aria-label="Notification categories"
                >
                    {FILTER_TABS.map((tab) => {
                        const isActive = activeFilter === tab.id;
                        const count = getCategoryCount(tab.id);
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                className={`${styles.filterTab} ${
                                    isActive ? styles.filterTabActive : ""
                                }`}
                                onClick={() => setActiveFilter(tab.id)}
                            >
                                <span>{tab.label}</span>
                                <span className={styles.filterCount}>
                                    {count}
                                </span>
                            </button>
                        );
                    })}
                </nav>

                {/* Notification Feed */}
                <section
                    className={styles.feedCard}
                    aria-label="Notification list"
                >
                    {filteredNotifications.length === 0 ? (
                        <div className={styles.emptyState}>
                            <div className={styles.emptyIcon}>
                                <Bell size={28} />
                            </div>
                            <h2>No notifications in this category</h2>
                            <p>
                                You are all caught up. Try another filter to
                                view more community updates.
                            </p>
                            <button
                                type="button"
                                className={styles.resetBtn}
                                onClick={() => setActiveFilter("all")}
                            >
                                View all notifications
                            </button>
                        </div>
                    ) : (
                        <ul className={styles.list}>
                            {filteredNotifications.map((item) => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        className={`${styles.item} ${
                                            item.unread
                                                ? styles.itemUnread
                                                : styles.itemRead
                                        }`}
                                        onClick={() =>
                                            handleMarkAsRead(item.id)
                                        }
                                    >
                                        <SenderAvatar
                                            name={item.senderName}
                                            avatar={item.senderAvatar}
                                            category={item.category}
                                        />

                                        <div className={styles.contentColumn}>
                                            <div className={styles.topRow}>
                                                <p className={styles.messageText}>
                                                    <strong
                                                        className={
                                                            styles.senderName
                                                        }
                                                    >
                                                        {item.senderName}
                                                    </strong>{" "}
                                                    <span>
                                                        {item.description}
                                                    </span>
                                                </p>

                                                <div
                                                    className={
                                                        styles.statusColumn
                                                    }
                                                >
                                                    <span
                                                        className={
                                                            styles.timestamp
                                                        }
                                                    >
                                                        <Clock size={12} />
                                                        {item.timestamp}
                                                    </span>
                                                    {item.unread && (
                                                        <span
                                                            className={
                                                                styles.unreadDot
                                                            }
                                                            aria-label="Unread"
                                                            title="Unread"
                                                        />
                                                    )}
                                                </div>
                                            </div>

                                            {item.preview && (
                                                <p className={styles.preview}>
                                                    {item.preview}
                                                </p>
                                            )}

                                            <div className={styles.metaRow}>
                                                <span
                                                    className={
                                                        styles.categoryTag
                                                    }
                                                >
                                                    {item.typeLabel}
                                                </span>
                                                {item.context && (
                                                    <span
                                                        className={
                                                            styles.contextText
                                                        }
                                                    >
                                                        {item.context}
                                                    </span>
                                                )}
                                                <span
                                                    className={
                                                        item.unread
                                                            ? styles.stateUnreadLabel
                                                            : styles.stateReadLabel
                                                    }
                                                >
                                                    {item.unread
                                                        ? "Unread"
                                                        : "Read"}
                                                </span>
                                            </div>
                                        </div>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </div>
    );
};

export default Notifications;
