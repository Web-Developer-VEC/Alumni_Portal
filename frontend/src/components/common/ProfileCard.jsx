import React, { useEffect, useState } from "react";
import "./ProfileCard.css";

const toTitleCase = (value = "") =>
  String(value)
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const formatBatchPill = (batch = "") => {
  const clean = String(batch)
    .trim()
    .replace(/^Batch\s+/i, "")
    .replace(/\s*-\s*/g, "–");
  return clean ? `Batch ${clean}` : "";
};

const formatDeptChip = (programme = "", department = "") => {
  const deptShort = String(department)
    .trim()
    .replace(/AI\s*&\s*Data\s*Science/i, "AI & DS");
  return [String(programme).trim(), deptShort].filter(Boolean).join(" · ");
};

const ProfileCard = ({ user = {}, postsCount = 0, onMessage }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const rawPhoto = user?.profilePic || user?.profilePhoto || user?.avatar || "";

  useEffect(() => {
    setImgFailed(false);
  }, [rawPhoto]);

  const displayName = toTitleCase(user?.fullName || user?.name || "Alumni Member");
  const initials = getInitials(user?.fullName || user?.name || "");
  const designation = String(user?.designation || "").trim();
  const company = String(user?.company || "").trim();
  const programme = String(user?.programme || "").trim();
  const department = String(user?.department || "").trim();
  const batchPill = formatBatchPill(user?.batch || "");
  const eduPill = formatDeptChip(programme, department);
  const programmeFull = [programme, department].filter(Boolean).join(", ");
  const industry = String(user?.industry || "").trim();
  const workLocation = String(user?.workLocation || "").trim();
  const email = String(user?.email || "").trim();
  const linkedInUrl = String(user?.linkedInUrl || user?.linkedIn || "").trim();
  const skills = Array.isArray(user?.skills)
    ? user.skills.map((s) => String(s).trim()).filter(Boolean)
    : [];
  const isVerified =
    user?.verified === true ||
    user?.status === "APPROVED" ||
    user?.verified === undefined;

  const detailRows = [
    company && {
      key: "company",
      label: "Company",
      value: company,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
          <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
          <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
          <path d="M10 6h4" />
          <path d="M10 10h4" />
          <path d="M10 14h4" />
          <path d="M10 18h4" />
        </svg>
      ),
    },
    programmeFull && {
      key: "programme",
      label: "Programme",
      value: programmeFull,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      ),
    },
    industry && {
      key: "industry",
      label: "Industry",
      value: industry,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </svg>
      ),
    },
    workLocation && {
      key: "workLocation",
      label: "Work location",
      value: workLocation,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      ),
    },
    email && {
      key: "email",
      label: "Email",
      email,
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect width="20" height="16" x="2" y="4" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      ),
    },
  ].filter(Boolean);

  return (
    <aside className="pc-card" aria-label={`Profile card for ${displayName}`}>
      <div className="pc-banner" aria-hidden="true" />

      <div className="pc-body">
        <div className="pc-identity">
          <div className="pc-avatar-wrap">
            <div className="pc-avatar-inner">
              {rawPhoto && !imgFailed ? (
                <img
                  src={rawPhoto}
                  alt={displayName}
                  className="pc-avatar-img"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <span className="pc-avatar-initials" aria-hidden="true">
                  {initials}
                </span>
              )}
            </div>
            {isVerified && (
              <span
                className="pc-verified-badge"
                title="Verified alumni"
                aria-label="Verified alumni"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
            )}
          </div>

          <h1 className="pc-name">{displayName}</h1>
          {designation && <p className="pc-role">{designation}</p>}
          {company && <p className="pc-company-sub">{company}</p>}

          {(batchPill || eduPill) && (
            <div className="pc-pills">
              {batchPill && <span className="pc-pill">{batchPill}</span>}
              {eduPill && <span className="pc-pill">{eduPill}</span>}
            </div>
          )}
        </div>

        <div className="pc-posts-row">
          <span className="pc-posts-label">Posts</span>
          <span className="pc-posts-count">{postsCount ?? 0}</span>
        </div>

        {detailRows.length > 0 && (
          <div className="pc-details">
            {detailRows.map((row) => (
              <div className="pc-detail-row" key={row.key}>
                <div className="pc-icon-box">{row.icon}</div>
                <div className="pc-detail-text">
                  <span className="pc-detail-label">{row.label}</span>
                  {row.email ? (
                    <a
                      href={`mailto:${row.email}`}
                      className="pc-email-link"
                      aria-label={`Send email to ${row.email}`}
                    >
                      {row.email}
                    </a>
                  ) : (
                    <span className="pc-detail-value">{row.value}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {skills.length > 0 && (
          <div className="pc-skills">
            <span className="pc-skills-label">Skills</span>
            <div className="pc-skills-list">
              {skills.map((skill) => (
                <span className="pc-skill-chip" key={skill}>
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {(linkedInUrl || onMessage || email) && (
          <div className="pc-actions">
            {linkedInUrl && (
              <a
                href={linkedInUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pc-btn pc-btn-gold"
                aria-label={`Open LinkedIn profile of ${displayName}`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
                </svg>
                <span>LinkedIn</span>
              </a>
            )}
            {onMessage ? (
              <button
                type="button"
                onClick={onMessage}
                className="pc-btn pc-btn-maroon-outline"
                aria-label={`Message ${displayName}`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                <span>Message</span>
              </button>
            ) : (
              email && (
                <a
                  href={`mailto:${email}`}
                  className="pc-btn pc-btn-maroon-outline"
                  aria-label={`Message ${displayName} via email`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  <span>Message</span>
                </a>
              )
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

export default ProfileCard;
