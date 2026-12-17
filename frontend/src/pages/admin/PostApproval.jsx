import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
    ArrowRight,
    CalendarCheck,
    Check,
    ChevronLeft,
    ChevronRight,
    FileText,
    Flag,
    Loader2,
    MapPin,
    School,
    UserRoundCheck,
    WalletCards,
    X,
} from "lucide-react";
import { toast } from "react-toastify";
import styles from "./PostApproval.module.css";
import postStyles from "../posts/post.module.css";
import api from "../../api/api";

const FILE_BASE = (api.defaults.baseURL || "").replace(/\/api\/?$/, "");

const absUrl = (u) => {
    if (!u) return null;
    const clean = String(u).replace(/\\/g, "/");
    if (/^https?:\/\//i.test(clean)) return clean;
    return encodeURI(`${FILE_BASE}/${clean.replace(/^\/+/, "")}`);
};

const isPdfUrl = (u) => /\.pdf(\?.*)?$/i.test(u || "");

const formatDate = (d) => {
    if (!d) return null;
    const date = new Date(d);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const timeAgo = (ts) => {
    if (!ts) return "";
    const mins = Math.round((Date.now() - new Date(ts).getTime()) / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.round(hrs / 24);
    if (days < 30) return `${days}d ago`;
    return formatDate(ts) || "";
};

const initials = (name = "") =>
    name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase();

const detectStandardRatioClass = (width, height) => {
    if (!width || !height) return "heroRatio16x9";
    const r = width / height;
    if (r >= 1.63) return "heroRatio16x9";
    if (r >= 1.25) return "heroRatio3x2";
    if (r >= 0.9) return "heroRatio1x1";
    return "heroRatio4x5";
};

const mapPendingPost = (post) => {
    const files = (post.fileUrls || []).map(absUrl).filter(Boolean);
    const pdf = files.find(isPdfUrl);
    const images = files.filter((f) => !isPdfUrl(f));
    const singleFallback = absUrl(post.image);
    if (images.length === 0 && singleFallback) {
        images.push(singleFallback);
    }

    const author = post.author && typeof post.author === "object" ? post.author : {};
    const alumniObj = post.alumni && typeof post.alumni === "object" ? post.alumni : {};

    return {
        ...post,
        id: post._id || post.id,
        role: post.role || post.title || "Opportunity",
        company: post.company || post.title || "",
        description: post.content || post.description || "",
        deadline: formatDate(post.deadline) || post.deadline || "",
        postedAgo: post.postedAgo || timeAgo(post.createdAt),
        images,
        pdf: pdf ? { url: pdf, title: `${post.role || post.title || "Document"}` } : null,
        alumni: {
            ...alumniObj,
            ...author,
            name:
                author.name ||
                author.fullName ||
                author.displayName ||
                author.username ||
                alumniObj.name ||
                "Unknown Alumni",
            avatar: absUrl(
                author.photo ||
                    author.avatar ||
                    author.profilePic ||
                    author.profileImage ||
                    alumniObj.avatar
            ),
            batch:
                author.batch ||
                alumniObj.batch ||
                post.batch ||
                (author.graduationYear
                    ? `Batch '${String(author.graduationYear).slice(-2)}`
                    : ""),
            designation:
                author.designation ||
                author.role ||
                alumniObj.designation ||
                post.designation ||
                "Alumni",
            verified:
                author.verified ?? alumniObj.verified ?? post.verified ?? true,
        },
    };
};

const PostApproval = () => {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [popup, setPopup] = useState({
        type: null,
        post: null,
    });
    const [rejectionReason, setRejectionReason] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    // ============================================================
    // FETCH PENDING POSTS (reusing existing /hod/posts/pending API)
    // ============================================================
    const fetchPendingPosts = async () => {
        try {
            setLoading(true);
            const response = await api.get("/hod/posts/pending");

            if (!response.data?.success) {
                throw new Error(
                    response.data?.message || "Failed to fetch pending posts"
                );
            }

            const formattedPosts = (response.data.posts || []).map(mapPendingPost);
            setPosts(formattedPosts);
        } catch (error) {
            console.error("Failed to fetch pending posts:", error);
            toast.error(
                error?.response?.data?.message ||
                    "Failed to fetch pending posts."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPendingPosts();
    }, []);

    const openApprove = (post) => {
        setPopup({ type: "approve", post });
    };

    const openReject = (post) => {
        setRejectionReason("");
        setPopup({ type: "reject", post });
    };

    const closePopup = () => {
        if (actionLoading) return;
        setPopup({ type: null, post: null });
        setRejectionReason("");
    };

    // ============================================================
    // APPROVE POST (reusing existing /hod/posts/approve/:id API)
    // ============================================================
    const approvePost = async () => {
        if (!popup.post || actionLoading) return;

        try {
            setActionLoading(true);
            const postId = popup.post._id || popup.post.id;
            const response = await api.patch(`/hod/posts/approve/${postId}`);

            if (!response.data?.success) {
                throw new Error(
                    response.data?.message || "Failed to approve post"
                );
            }

            setPosts((current) =>
                current.filter((post) => (post._id || post.id) !== postId)
            );
            toast.success(
                response.data?.message || "Post approved and published!"
            );
            setPopup({ type: null, post: null });
        } catch (error) {
            console.error("Approve post error:", error);
            toast.error(
                error?.response?.data?.message || "Failed to approve post."
            );
        } finally {
            setActionLoading(false);
        }
    };

    // ============================================================
    // REJECT POST (reusing existing /hod/posts/reject/:id API)
    // ============================================================
    const rejectPost = async () => {
        if (!popup.post || !rejectionReason.trim() || actionLoading) return;

        try {
            setActionLoading(true);
            const postId = popup.post._id || popup.post.id;
            const response = await api.patch(`/hod/posts/reject/${postId}`, {
                reason: rejectionReason.trim(),
            });

            if (!response.data?.success) {
                throw new Error(
                    response.data?.message || "Failed to reject post"
                );
            }

            setPosts((current) =>
                current.filter((post) => (post._id || post.id) !== postId)
            );
            toast.success(response.data?.message || "Post rejected.");
            setPopup({ type: null, post: null });
            setRejectionReason("");
        } catch (error) {
            console.error("Reject post error:", error);
            toast.error(
                error?.response?.data?.message || "Failed to reject post."
            );
        } finally {
            setActionLoading(false);
        }
    };

    return (
        <div className={styles["post-approval-page"]}>
            <div className={styles["approval-header"]}>
                <div>
                    <div className={styles["header-kicker"]}>
                        <Flag size={15} />
                        Admin Moderation
                    </div>
                    <h1>Post Approval</h1>
                    <p>
                        Review each pending post exactly as it will appear on
                        the Alumni Portal home feed.
                    </p>
                </div>

                <div className={styles["pending-count"]}>
                    <span>{loading ? "..." : posts.length}</span>
                    <small>Pending Posts</small>
                </div>
            </div>

            {loading ? (
                <div className={styles["empty-state"]}>
                    <Loader2 size={32} className={styles["spinner"]} />
                    <h2>Loading pending posts...</h2>
                </div>
            ) : posts.length === 0 ? (
                <div className={styles["empty-state"]}>
                    <div className={styles["empty-icon"]}>
                        <Check size={30} />
                    </div>
                    <h2>No pending posts</h2>
                    <p>All submitted posts have been reviewed.</p>
                </div>
            ) : (
                <div className={styles["approval-list"]}>
                    {posts.map((post) => (
                        <AdminHomeStylePostCard
                            key={post.id}
                            post={post}
                            onApprove={openApprove}
                            onReject={openReject}
                            disabled={actionLoading}
                        />
                    ))}
                </div>
            )}

            {popup.type && popup.post && (
                <div
                    className={styles["popup-overlay"]}
                    onMouseDown={closePopup}
                >
                    <div
                        className={styles["popup"]}
                        onMouseDown={(event) => event.stopPropagation()}
                    >
                        <div
                            className={`${styles["popup-icon"]} ${
                                popup.type === "approve"
                                    ? styles["popup-icon-success"]
                                    : styles["popup-icon-danger"]
                            }`}
                        >
                            {popup.type === "approve" ? (
                                <Check size={27} />
                            ) : (
                                <X size={27} />
                            )}
                        </div>

                        <h2>
                            {popup.type === "approve"
                                ? "Approve & Publish this post?"
                                : "Reject this post?"}
                        </h2>

                        <p>
                            {popup.type === "approve"
                                ? "This post will be published immediately and become visible on the Alumni Portal home feed."
                                : "This post will not be published. Please enter a reason for rejecting it."}
                        </p>

                        <strong className={styles["popup-title"]}>
                            {popup.post.role}
                        </strong>

                        {popup.type === "reject" && (
                            <textarea
                                value={rejectionReason}
                                onChange={(event) =>
                                    setRejectionReason(event.target.value)
                                }
                                placeholder="Enter rejection reason..."
                                rows={4}
                                className={styles["rejection-textarea"]}
                                disabled={actionLoading}
                            />
                        )}

                        <div className={styles["popup-actions"]}>
                            <button
                                type="button"
                                className={styles["popup-cancel"]}
                                onClick={closePopup}
                                disabled={actionLoading}
                            >
                                Cancel
                            </button>

                            {popup.type === "approve" ? (
                                <button
                                    type="button"
                                    className={styles["popup-approve"]}
                                    onClick={approvePost}
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? (
                                        <Loader2
                                            size={16}
                                            className={styles["spinner-inline"]}
                                        />
                                    ) : (
                                        <Check size={16} />
                                    )}
                                    {actionLoading
                                        ? "Publishing..."
                                        : "Approve & Publish"}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className={styles["popup-reject"]}
                                    disabled={
                                        !rejectionReason.trim() || actionLoading
                                    }
                                    onClick={rejectPost}
                                >
                                    {actionLoading ? (
                                        <Loader2
                                            size={16}
                                            className={styles["spinner-inline"]}
                                        />
                                    ) : (
                                        <X size={16} />
                                    )}
                                    {actionLoading
                                        ? "Rejecting..."
                                        : "Confirm Reject"}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

/* ==========================================================================
   Home-Page-Identical Post Card with Admin Approval Action Footer
   (Reuses post.module.css classes from the Home Page)
   ========================================================================== */
const AdminHomeStylePostCard = ({ post, onApprove, onReject, disabled }) => {
    const [imgIndex, setImgIndex] = useState(0);
    const [ratioClass, setRatioClass] = useState("heroRatio16x9");
    const [lightboxOpen, setLightboxOpen] = useState(false);

    useEffect(() => {
        setRatioClass("heroRatio16x9");
    }, [imgIndex]);

    const images = post.images || [];
    const hasMultiple = images.length > 1;
    const currentImage = images[imgIndex] || null;
    const goImage = (delta) =>
        setImgIndex((i) => (i + delta + images.length) % images.length);

    return (
        <article className={postStyles.jobCard}>
            {/* Header (matches Home Page JobCard) */}
            <div className={postStyles.cardHeader}>
                <div className={postStyles.cardHeaderLeft}>
                    <div className={postStyles.avatarWrap}>
                        {post.alumni.avatar ? (
                            <img
                                src={post.alumni.avatar}
                                alt={post.alumni.name}
                                className={postStyles.avatarImg}
                            />
                        ) : (
                            <div className={postStyles.avatarFallback}>
                                {initials(post.alumni.name)}
                            </div>
                        )}
                        {post.alumni.verified && (
                            <span
                                title="Verified Alumni"
                                className={postStyles.verifiedBadge}
                            >
                                <UserRoundCheck size={11} />
                            </span>
                        )}
                    </div>

                    <div className={postStyles.alumniInfo}>
                        <div className={postStyles.alumniNameRow}>
                            <h3 className={postStyles.alumniName}>
                                {post.alumni.name}
                            </h3>
                            {post.alumni.batch && (
                                <span className={postStyles.batchTag}>
                                    {post.alumni.batch}
                                </span>
                            )}
                            {post.postedAgo && (
                                <span className={postStyles.postedAgo}>
                                    · {post.postedAgo}
                                </span>
                            )}
                        </div>
                        <p className={postStyles.designationText}>
                            {post.alumni.designation}
                            {post.company ? ` at ${post.company}` : ""}
                        </p>
                    </div>
                </div>

                <div className={styles["review-badge"]}>
                    <span />
                    Pending Review
                </div>
            </div>

            {/* Media / Hero Banner (matches Home Page image container) */}
            {post.pdf ? (
                <div className={postStyles.pdfWrap}>
                    <div className={postStyles.pdfBar}>
                        <FileText size={16} />
                        <span className={postStyles.pdfTitle}>
                            {post.pdf.title}
                        </span>
                        <a
                            href={post.pdf.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={postStyles.pdfOpenLink}
                        >
                            Open PDF
                        </a>
                    </div>
                </div>
            ) : (
                <div
                    className={`${postStyles.heroBanner} ${
                        currentImage ? postStyles[ratioClass] : ""
                    }`}
                >
                    {currentImage ? (
                        <img
                            src={currentImage}
                            alt={`${post.company || post.role} attachment`}
                            className={postStyles.heroImg}
                            onLoad={(e) =>
                                setRatioClass(
                                    detectStandardRatioClass(
                                        e.currentTarget.naturalWidth,
                                        e.currentTarget.naturalHeight
                                    )
                                )
                            }
                            onClick={() => setLightboxOpen(true)}
                        />
                    ) : (
                        <div className={postStyles.heroGradientBg}>
                            <div className={postStyles.heroGradientTextWrap}>
                                <span className={postStyles.heroTypeLabel}>
                                    {post.type
                                        ? `${post.type} Program`
                                        : "Opportunity"}
                                </span>
                                <h2 className={postStyles.heroRoleTitle}>
                                    {post.role}
                                </h2>
                            </div>
                            <div className={postStyles.heroMonogram}>
                                {initials(post.company || post.role)}
                            </div>
                        </div>
                    )}

                    {hasMultiple && (
                        <>
                            <span className={postStyles.imgCount}>
                                {imgIndex + 1} / {images.length}
                            </span>
                            <button
                                type="button"
                                onClick={() => goImage(-1)}
                                aria-label="Previous image"
                                className={`${postStyles.imgNavBtn} ${postStyles.imgNavPrev}`}
                            >
                                <ChevronLeft size={18} />
                            </button>
                            <button
                                type="button"
                                onClick={() => goImage(1)}
                                aria-label="Next image"
                                className={`${postStyles.imgNavBtn} ${postStyles.imgNavNext}`}
                            >
                                <ChevronRight size={18} />
                            </button>
                            <div className={postStyles.imgDots}>
                                {images.map((_, i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        aria-label={`Image ${i + 1}`}
                                        onClick={() => setImgIndex(i)}
                                        className={`${postStyles.imgDot} ${
                                            i === imgIndex
                                                ? postStyles.imgDotActive
                                                : ""
                                        }`}
                                    />
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Company Name & Job Role boxes below image (matches Home Page) */}
            {!post.pdf && currentImage && (
                <div className={postStyles.heroBottomBar}>
                    {post.company && (
                        <div className={postStyles.heroInfoBox}>
                            <span className={postStyles.heroCompanyLabel}>
                                Company Name
                            </span>
                            <strong className={postStyles.heroRoleHeading}>
                                {post.company}
                            </strong>
                        </div>
                    )}
                    {post.role && (
                        <div className={postStyles.heroInfoBox}>
                            <span className={postStyles.heroCompanyLabel}>
                                Job Role
                            </span>
                            <strong className={postStyles.heroRoleHeading}>
                                {post.role}
                            </strong>
                        </div>
                    )}
                    {(post.directReferral || post.highVolumeReferrals) && (
                        <div className={postStyles.heroReferralPill}>
                            <UserRoundCheck
                                size={14}
                                className={postStyles.heroReferralIcon}
                            />
                            <span>
                                {post.directReferral ||
                                    "Velammal Exclusive Priority"}
                            </span>
                        </div>
                    )}
                </div>
            )}

            {/* Body (matches Home Page JobCard) */}
            <div className={postStyles.cardBody}>
                {(post.type ||
                    post.freshers ||
                    post.referralAvailable) && (
                    <div className={postStyles.heroBadges}>
                        {post.type && (
                            <span className={postStyles.badge}>
                                {post.type}
                            </span>
                        )}
                        {post.freshers && (
                            <span
                                className={`${postStyles.badge} ${postStyles.badgeFreshers}`}
                            >
                                Freshers Welcome
                            </span>
                        )}
                        {post.referralAvailable && (
                            <span
                                className={`${postStyles.badge} ${postStyles.badgeReferral}`}
                            >
                                Referral Available
                            </span>
                        )}
                    </div>
                )}
                {post.pledge && (
                    <div className={postStyles.pledgeBox}>
                        <UserRoundCheck
                            size={16}
                            className={postStyles.pledgeIcon}
                        />
                        <span>{post.pledge}</span>
                    </div>
                )}

                {post.description && (
                    <ExpandableDescription text={post.description} />
                )}

                {post.tags?.length > 0 && (
                    <div className={postStyles.tagsRow}>
                        {post.tags.map((tag) => (
                            <span key={tag} className={postStyles.tagItem}>
                                #{tag}
                            </span>
                        ))}
                    </div>
                )}

                {(post.package ||
                    post.location ||
                    post.deadline ||
                    post.eligibility) && (
                    <div className={postStyles.metaGrid}>
                        {post.package && (
                            <MetaPill
                                icon={<WalletCards size={18} />}
                                label={
                                    post.type === "Internship"
                                        ? "Stipend"
                                        : "Package"
                                }
                                value={post.package}
                            />
                        )}
                        {post.location && (
                            <MetaPill
                                icon={<MapPin size={18} />}
                                label="Location"
                                value={post.location}
                            />
                        )}
                        {post.deadline && (
                            <MetaPill
                                icon={<CalendarCheck size={18} />}
                                label="Deadline"
                                value={post.deadline}
                            />
                        )}
                        {post.eligibility && (
                            <MetaPill
                                icon={<School size={18} />}
                                label="Eligibility"
                                value={post.eligibility}
                            />
                        )}
                    </div>
                )}

                {post.skills?.length > 0 && (
                    <div className={postStyles.skillsRow}>
                        <span className={postStyles.skillsLabel}>Skills:</span>
                        {post.skills.map((skill) => (
                            <span key={skill} className={postStyles.skillChip}>
                                {skill}
                            </span>
                        ))}
                    </div>
                )}

                {post.applyLink && (
                    <div className={postStyles.ctaWrap}>
                        <a
                            href={post.applyLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={postStyles.ctaBtn}
                        >
                            <span>
                                {post.applyLabel ||
                                    "View Original Application Link"}
                            </span>
                            <ArrowRight
                                size={18}
                                className={postStyles.ctaIcon}
                            />
                        </a>
                    </div>
                )}
            </div>

            {/* Admin Action Footer (Replaces Like / Comment / Share) */}
            <div className={styles["admin-action-footer"]}>
                <button
                    type="button"
                    className={styles["reject-button"]}
                    onClick={() => onReject(post)}
                    disabled={disabled}
                >
                    <X size={17} />
                    <span>Reject</span>
                </button>

                <button
                    type="button"
                    className={styles["approve-button"]}
                    onClick={() => onApprove(post)}
                    disabled={disabled}
                >
                    <Check size={17} />
                    <span>Approve &amp; Publish</span>
                </button>
            </div>

            {lightboxOpen &&
                currentImage &&
                createPortal(
                    <div
                        className={postStyles.imgLightbox}
                        onClick={() => setLightboxOpen(false)}
                        role="dialog"
                        aria-modal="true"
                    >
                        <div className={postStyles.imgLightboxBar}>
                            <span className={postStyles.imgLightboxCount}>
                                {hasMultiple
                                    ? `${imgIndex + 1} / ${images.length}`
                                    : post.company || post.role}
                            </span>
                            <button
                                type="button"
                                className={postStyles.imgLightboxClose}
                                onClick={() => setLightboxOpen(false)}
                                aria-label="Close"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <div className={postStyles.imgLightboxStage}>
                            <img
                                src={currentImage}
                                alt={post.role}
                                className={postStyles.imgLightboxImg}
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                    </div>,
                    document.body
                )}
        </article>
    );
};

const ExpandableDescription = ({ text }) => {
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
                className={`${postStyles.descriptionText} ${
                    !expanded ? postStyles.descriptionClamped : ""
                }`}
            >
                {text}
            </p>
            {(canExpand || expanded) && (
                <button
                    type="button"
                    className={postStyles.readMoreBtn}
                    onClick={() => setExpanded((v) => !v)}
                >
                    {expanded ? "Show less" : "Read more"}
                </button>
            )}
        </>
    );
};

const MetaPill = ({ icon, label, value }) => (
    <div className={postStyles.metaPill}>
        <span className={postStyles.metaPillIcon}>{icon}</span>
        <div className={postStyles.metaPillTextWrap}>
            <span className={postStyles.metaPillLabel}>{label}</span>
            <span className={postStyles.metaPillValue}>{value}</span>
        </div>
    </div>
);

export default PostApproval;
