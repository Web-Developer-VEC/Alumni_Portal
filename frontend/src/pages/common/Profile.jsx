
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import {
  UserRound,
  GraduationCap,
  MapPin,
  BriefcaseBusiness,
  FileText,
  Bookmark,
  Pencil,
  Save,
  X,
  Mail,
  Phone,
  CalendarDays,
  VenusAndMars,
  IdCard,
  Building2,
  Link as LinkIcon,
  Clock,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

import styles from "./Profile.module.css";
import postStyles from "../posts/post.module.css";
import api from "../../api/api";
import ThemeDropdown from "../../components/common/ThemeDropDown";
import { getAlumniMemberById, getAlumniMembers } from "../../api/alumni";
import {
  FontStyles,
  JobCard,
  usePosts,
  useToast,
  absUrl,
  initials as getMemberInitials,
} from "../posts/PostDetails";

const PROFILE_API = "/general/profile";

/* =========================================================
   SESSION
========================================================= */

const getSessionUser = () => {
  try {
    const stored =
      sessionStorage.getItem("user") ||
      sessionStorage.getItem("sessionUser") ||
      localStorage.getItem("user");

    return stored ? JSON.parse(stored) : { role: "STUDENT" };
  } catch (error) {
    console.error("Session parsing error:", error);
    return { role: "STUDENT" };
  }
};

/* =========================================================
   EMPTY PROFILE
========================================================= */

const createEmptyProfile = (role) => ({
  role,
  personal: {
    fullName: "",
    dateOfBirth: "",
    gender: "",
    mobile: "",
    email: "",
    department: "",
    profileImage: "",
  },
  education: {
    registerNumber: "",
    programme: "",
    department: "",
    batch: "",
  },
  address: {
    address: "",
    city: "",
    state: "",
    country: "",
    pincode: "",
  },
  status: {
    currentStatus: role === "STUDENT" ? "Currently Studying" : "",
    organization: "",
    designation: "",
    industry: "",
    workLocation: "",
    officialEmail: "",
    linkedin: "",
  },
  posts: [],
});

/* =========================================================
   RESPONSE EXTRACTION

   Handles:
   response.data
   response.data.response
   response.data.body
   response.data.body.data
========================================================= */

const extractProfile = (input) => {
  let current = input;

  for (let i = 0; i < 10; i++) {
    if (!current || typeof current !== "object") return {};

    if (current.response && typeof current.response === "object") {
      current = current.response;
      continue;
    }

    if (typeof current.body === "string") {
      try {
        current = JSON.parse(current.body);
        continue;
      } catch {
        return {};
      }
    }

    if (current.body && typeof current.body === "object") {
      current = current.body;
      continue;
    }

    if (current.data && typeof current.data === "object") {
      current = current.data;
      continue;
    }

    if (current.profile && typeof current.profile === "object") {
      current = current.profile;
      continue;
    }

    return current;
  }

  return {};
};

const getBackendMessage = (data) => {
  const extracted = extractProfile(data);

  return (
    extracted?.message ||
    data?.message ||
    data?.body?.message ||
    data?.response?.body?.message ||
    ""
  );
};

/* =========================================================
   MAP BACKEND DATA TO FRONTEND STATE
========================================================= */

const mapBackendToProfile = (responseData, role, sessionUser, previous) => {
  const data = extractProfile(responseData);
  const old = previous || createEmptyProfile(role);

  // Main profile fields take priority over alumniProfile fields.
  const source = {
    ...(data.alumniProfile || {}),
    ...data,
  };

  const pick = (...values) => {
    for (const value of values) {
      if (value !== undefined && value !== null) return value;
    }
    return "";
  };

  return {
    ...old,

    role: pick(source.role, role),

    personal: {
      ...old.personal,
      fullName: pick(source.fullName, source.name, old.personal.fullName, sessionUser?.name),
      dateOfBirth: pick(source.dateOfBirth, old.personal.dateOfBirth),
      gender: pick(source.gender, old.personal.gender),
      mobile: pick(source.mobileNumber, source.mobile, old.personal.mobile),
      email: pick(source.email, sessionUser?.email, old.personal.email),
      department: pick(source.department, old.personal.department),
      profileImage: pick(
        source.profilePic,
        source.profilePhoto,
        source.user?.profilePic,
        old.personal.profileImage
      ),
    },

    education: {
      ...old.education,
      registerNumber: pick(source.registerNumber, old.education.registerNumber),
      programme: pick(source.programme, old.education.programme),
      department: pick(source.department, old.education.department),
      batch: pick(source.batch, old.education.batch),
    },

    address: {
      ...old.address,
      address: pick(source.address, old.address.address),
      city: pick(source.city, old.address.city),
      state: pick(source.state, old.address.state),
      country: pick(source.country, old.address.country),
      pincode: pick(source.pincode, old.address.pincode),
    },

    status: {
      ...old.status,
      currentStatus: pick(source.currentStatus, old.status.currentStatus),
      organization: pick(source.company, source.organization, old.status.organization),
      designation: pick(source.designation, old.status.designation),
      industry: pick(source.industry, old.status.industry),
      workLocation: pick(source.workLocation, old.status.workLocation),
      officialEmail: pick(source.officialEmail, old.status.officialEmail),
      linkedin: pick(source.linkedInUrl, source.linkedin, old.status.linkedin),
    },

    posts: Array.isArray(source.posts) ? source.posts : old.posts || [],
    savedPosts: Array.isArray(source.savedPosts)
      ? source.savedPosts
      : old.savedPosts || [],
  };
};

/* =========================================================
   BUILD PUT PAYLOAD

   Send a complete editable section, not just changed fields.
   This is useful when the backend uses PUT to update a section.

   Do not send immutable/read-only fields.
========================================================= */

const buildPayload = (formData, activePage) => {
  if (activePage === "personal") {
    return {
      personal: {
        fullName: formData.personal.fullName,
        dateOfBirth: formData.personal.dateOfBirth,
        gender: formData.personal.gender,
        mobile: formData.personal.mobile,
      },
    };
  }

  if (activePage === "address") {
    return {
      address: {
        address: formData.address.address,
        city: formData.address.city,
        state: formData.address.state,
        country: formData.address.country,
        pincode: formData.address.pincode,
      },
    };
  }

  if (activePage === "status") {
    return {
      status: {
        organization: formData.status.organization,
        designation: formData.status.designation,
        industry: formData.status.industry,
        workLocation: formData.status.workLocation,
        officialEmail: formData.status.officialEmail,
        linkedin: formData.status.linkedin,
      },
    };
  }

  return {};
};

/* =========================================================
   NAVIGATION
========================================================= */

const STUDENT_NAVIGATION = [
  { id: "personal", label: "Personal Details", icon: UserRound },
  { id: "education", label: "Education Details", icon: GraduationCap },
  { id: "address", label: "Address Details", icon: MapPin },
  { id: "status", label: "Current Status", icon: BriefcaseBusiness },
  { id: "saved", label: "Saved Posts", icon: Bookmark },
];

const ALUMNI_NAVIGATION = [
  ...STUDENT_NAVIGATION,
  { id: "posts", label: "Your Posts", icon: FileText },
];

const ADMIN_NAVIGATION = [
  { id: "personal", label: "Profile Details", icon: UserRound },
];

/* =========================================================
   PROFILE COMPONENT
========================================================= */

const OwnProfileView = () => {
  const sessionUser = useMemo(() => getSessionUser(), []);

  const role = String(sessionUser?.role || "STUDENT").toUpperCase();

  const userRole = ["STUDENT", "ALUMNI", "ADMIN"].includes(role)
    ? role
    : "STUDENT";

  const initialProfile = useMemo(
    () => createEmptyProfile(userRole),
    [userRole]
  );

  const [profile, setProfile] = useState(initialProfile);
  const [formData, setFormData] = useState(initialProfile);

  const [activePage, setActivePage] = useState("personal");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const isAdmin = userRole === "ADMIN";

  const navigation =
    userRole === "ADMIN"
      ? ADMIN_NAVIGATION
      : userRole === "ALUMNI"
        ? ALUMNI_NAVIGATION
        : STUDENT_NAVIGATION;

  const roleName =
    userRole === "ADMIN"
      ? "Administrator"
      : userRole === "ALUMNI"
        ? "Alumni"
        : "Student";

  const displayName =
    profile.personal.fullName || sessionUser?.name || "User";

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const activeNavigation = navigation.find(
    (item) => item.id === activePage
  );

  const canEdit = ["personal", "address", "status"].includes(activePage);

  /* =========================================================
     GET PROFILE
  ========================================================= */

  const fetchProfile = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);

      setErrorMessage("");

      console.log("--------------------------------");
      console.log("PROFILE GET REQUEST");
      console.log("URL:", PROFILE_API);
      console.log("--------------------------------");

      const response = await api.get(PROFILE_API);

      console.log("PROFILE GET HTTP STATUS:", response.status);
      console.log("PROFILE GET RAW DATA:", response.data);

      const extracted = extractProfile(response.data);

      if (extracted.success === false) {
        throw new Error(extracted.message || "Profile fetch failed.");
      }

      if (!extracted || Object.keys(extracted).length === 0) {
        throw new Error("The profile API returned empty data.");
      }

      setProfile((previous) => {
        const mapped = mapBackendToProfile(
          response.data,
          userRole,
          sessionUser,
          previous
        );

        setFormData(mapped);
        return mapped;
      });

      return response.data;
    } catch (error) {
      console.error("PROFILE GET ERROR:", error);
      console.error("GET ERROR STATUS:", error.response?.status);
      console.error("GET ERROR DATA:", error.response?.data);

      setErrorMessage(
        getBackendMessage(error.response?.data) ||
        error.message ||
        "Unable to load profile."
      );

      throw error;
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [sessionUser, userRole]);

  useEffect(() => {
    fetchProfile(true).catch(() => {});
  }, [fetchProfile]);

  /* =========================================================
     EDIT HANDLERS
  ========================================================= */

  const handleEdit = () => {
    if (!canEdit || saving) return;

    setFormData(profile);
    setEditing(true);
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleCancel = () => {
    setFormData(profile);
    setEditing(false);
    setErrorMessage("");
  };

  const handleChange = (section, field, value) => {
    setFormData((previous) => ({
      ...previous,
      [section]: {
        ...previous[section],
        [field]: value,
      },
    }));
  };

  /* =========================================================
     SAVE PROFILE TO BACKEND
  ========================================================= */

  const handleSave = async () => {
    if (saving) return;

    try {
      setSaving(true);
      setErrorMessage("");
      setSuccessMessage("");

      const payload = buildPayload(formData, activePage);

      if (Object.keys(payload).length === 0) {
        setErrorMessage("This section cannot be edited.");
        return;
      }

      console.log("================================");
      console.log("PROFILE PUT REQUEST");
      console.log("URL:", PROFILE_API);
      console.log("METHOD: PUT");
      console.log("PAYLOAD:", payload);
      console.log("JSON PAYLOAD:", JSON.stringify(payload, null, 2));
      console.log("================================");

      const response = await api.put(PROFILE_API, payload);

      console.log("PROFILE PUT HTTP STATUS:", response.status);
      console.log("PROFILE PUT RESPONSE:", response.data);

      const result = extractProfile(response.data);

      if (result.success === false) {
        throw new Error(result.message || "Backend rejected the update.");
      }

      /*
       * Optimistically update the visible values after the PUT succeeds.
       * The GET request below then replaces these with saved backend data.
       */

      setProfile((previous) => ({
        ...previous,
        [activePage]: {
          ...previous[activePage],
          ...formData[activePage],
        },
      }));

      setFormData((previous) => ({
        ...previous,
        [activePage]: {
          ...previous[activePage],
          ...formData[activePage],
        },
      }));

      setEditing(false);

      /*
       * Verify that the backend returns the updated MongoDB values.
       */

      try {
        await fetchProfile(false);
        setSuccessMessage(
          getBackendMessage(response.data) ||
          "Profile updated and refreshed successfully."
        );
      } catch (refreshError) {
        console.error("Profile saved, but refresh failed:", refreshError);

        setSuccessMessage(
          "Update request succeeded, but the latest profile could not be refreshed. Please reload to verify."
        );
      }
    } catch (error) {
      console.error("================================");
      console.error("PROFILE PUT ERROR:", error);
      console.error("HTTP STATUS:", error.response?.status);
      console.error("BACKEND ERROR RESPONSE:", error.response?.data);
      console.error("REQUEST PAYLOAD:", buildPayload(formData, activePage));
      console.error("ERROR MESSAGE:", error.message);
      console.error("================================");

      setErrorMessage(
        getBackendMessage(error.response?.data) ||
        error.response?.data?.error ||
        error.message ||
        "Failed to update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  /* =========================================================
     NAVIGATION
  ========================================================= */

  const handleNavigation = (page) => {
    setActivePage(page);
    setEditing(false);
    setFormData(profile);
    setErrorMessage("");
    setSuccessMessage("");
  };

  /* =========================================================
     FIELD RENDERER
  ========================================================= */

  const renderField = (
    section,
    field,
    label,
    icon,
    options = {}
  ) => {
    const {
      required = false,
      fullWidth = false,
      type = "text",
      multiline = false,
      readOnly = false,
      selectOptions = null,
      dropdownIcon = null,
    } = options;

    const value = formData?.[section]?.[field] ?? "";
    const editable = editing && !readOnly;
    const normalizedDropdownValue =
      Array.isArray(selectOptions) && value
        ? selectOptions.find(
            (opt) => opt.toLowerCase() === String(value).trim().toLowerCase()
          ) || value
        : value;

    return (
      <div
        className={`${styles.field} ${fullWidth ? styles.fullWidth : ""}`}
        key={`${section}-${field}`}
      >
        <label className={styles.fieldLabel}>
          {label}
          {required && <span className={styles.required}>*</span>}
        </label>

        {editable && Array.isArray(selectOptions) ? (
          <ThemeDropdown
            icon={dropdownIcon}
            value={normalizedDropdownValue}
            options={selectOptions}
            placeholder={`Select ${label.toLowerCase()}`}
            onChange={(selected) => handleChange(section, field, selected)}
          />
        ) : (
          <div className={styles.fieldBox}>
            <span className={styles.fieldIcon}>{icon}</span>

            {editable ? (
              multiline ? (
                <textarea
                  className={styles.fieldInput}
                  value={value}
                  placeholder={`Enter ${label.toLowerCase()}`}
                  onChange={(event) =>
                    handleChange(section, field, event.target.value)
                  }
                />
              ) : (
                <input
                  className={styles.fieldInput}
                  type={type}
                  value={value}
                  placeholder={`Enter ${label.toLowerCase()}`}
                  onChange={(event) =>
                    handleChange(section, field, event.target.value)
                  }
                />
              )
            ) : (
              <span
                className={`${styles.fieldValue} ${
                  !value ? styles.emptyValue : ""
                }`}
              >
                {value || "Not provided"}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  /* =========================================================
     SECTION HEADING
  ========================================================= */

  const SectionHeading = ({ title, description }) => (
    <div className={styles.sectionHeading}>
      <div>
        <span className={styles.sectionEyebrow}>
          {userRole} PROFILE
        </span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );

  /* =========================================================
     PERSONAL DETAILS
  ========================================================= */

  const renderPersonalDetails = () => (
    <section className={styles.sectionContent}>
      <SectionHeading
        title={isAdmin ? "Profile Details" : "Personal Details"}
        description="View and update your personal information."
      />

      <div className={styles.fieldGrid}>
        {renderField("personal", "fullName", "Full Name", <UserRound />, {
          required: true,
        })}

        {!isAdmin && (
          <>
            {renderField(
              "personal",
              "dateOfBirth",
              "Date of Birth",
              <CalendarDays />,
              { type: "date" }
            )}

            {renderField(
              "personal",
              "gender",
              "Gender",
              <VenusAndMars />,
              {
                selectOptions: ["Male", "Female"],
                dropdownIcon: VenusAndMars,
              }
            )}
          </>
        )}

        {renderField("personal", "mobile", "Mobile Number", <Phone />, {
          required: true,
          type: "tel",
        })}

        {renderField("personal", "email", "Email Address", <Mail />, {
          type: "email",
          readOnly: true,
        })}

        {isAdmin &&
          renderField(
            "personal",
            "department",
            "Department",
            <Building2 />,
            { readOnly: true }
          )}
      </div>
    </section>
  );

  /* =========================================================
     EDUCATION DETAILS - READ ONLY
  ========================================================= */

  const renderEducationDetails = () => (
    <section className={styles.sectionContent}>
      <SectionHeading
        title="Education Details"
        description="Your academic and college information."
      />

      <div className={styles.readOnlyNotice}>
        <GraduationCap size={18} />
        <span>
          Education details are read-only and cannot be edited here.
        </span>
      </div>

      <div className={styles.fieldGrid}>
        {renderField("education", "registerNumber", "Register Number", <IdCard />, {
          readOnly: true,
        })}

        {renderField("education", "programme", "Programme", <GraduationCap />, {
          readOnly: true,
        })}

        {renderField("education", "department", "Department", <Building2 />, {
          readOnly: true,
        })}

        {renderField("education", "batch", "Batch", <CalendarDays />, {
          readOnly: true,
        })}
      </div>
    </section>
  );

  /* =========================================================
     ADDRESS DETAILS
  ========================================================= */

  const renderAddressDetails = () => (
    <section className={styles.sectionContent}>
      <SectionHeading
        title="Address Details"
        description="Manage your residential address information."
      />

      <div className={styles.fieldGrid}>
        {renderField("address", "address", "Address", <MapPin />, {
          fullWidth: true,
        })}

        {renderField("address", "city", "City", <MapPin />)}
        {renderField("address", "state", "State", <MapPin />)}
        {renderField("address", "country", "Country", <MapPin />)}
        {renderField("address", "pincode", "Pincode", <MapPin />)}
      </div>
    </section>
  );

  /* =========================================================
     CURRENT STATUS
  ========================================================= */

  const renderCurrentStatus = () => (
    <section className={styles.sectionContent}>
      <SectionHeading
        title="Current Status"
        description="Manage your professional information."
      />

      <div className={styles.fieldGrid}>
        {renderField("status", "currentStatus", "Current Status", <BriefcaseBusiness />, {
          readOnly: true,
        })}

        {renderField("status", "organization", "Company / Organization", <Building2 />)}

        {renderField("status", "designation", "Job Title / Designation", <BriefcaseBusiness />)}

        {renderField("status", "industry", "Industry", <Building2 />)}

        {renderField("status", "workLocation", "Work Location", <MapPin />)}

        {renderField("status", "officialEmail", "Official Email", <Mail />, {
          type: "email",
        })}

        {renderField("status", "linkedin", "LinkedIn URL", <LinkIcon />, {
          fullWidth: true,
          type: "url",
        })}
      </div>
    </section>
  );

  /* =========================================================
     POSTS
  ========================================================= */

  const renderPosts = () => (
    <section className={styles.sectionContent}>
      <SectionHeading
        title="Your Posts"
        description="View posts and opportunities shared by you."
      />

      <div className={styles.postsHeader}>
        <div>
          <FileText size={19} />
          <span>Published Posts</span>
        </div>

        <span className={styles.postCount}>
          {profile.posts?.length || 0} Posts
        </span>
      </div>

      {profile.posts?.length ? (
        <div className={styles.postsList}>
          {profile.posts.map((post, index) => (
            <article
              className={styles.postCard}
              key={post.id || post._id || index}
            >
              <div className={styles.postTop}>
                <div className={styles.postCategory}>
                  <FileText size={13} />
                  ALUMNI POST
                </div>

                <span className={styles.postDate}>
                  <Clock size={14} />
                  {post.date || post.createdAt || ""}
                </span>
              </div>

              <h3>{post.title}</h3>
              <p>{post.description}</p>

              <div className={styles.postFooter}>
                <span>Shared by {displayName}</span>
                <button type="button" className={styles.viewPostButton}>
                  View Post
                  <ChevronRight size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className={styles.emptyPosts}>
          <FileText size={32} />
          <h3>No posts yet</h3>
          <p>Your published posts will appear here.</p>
        </div>
      )}
    </section>
  );

  const renderSavedPosts = () => {
    const feedBase =
      userRole === "ADMIN"
        ? "/admin"
        : userRole === "ALUMNI"
          ? "/alumni"
          : "/student";
    const savedList = profile.savedPosts || [];

    return (
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2>Saved Posts</h2>
            <p>Opportunities and posts you bookmarked from the feed.</p>
          </div>
        </div>

        {savedList.length > 0 ? (
          <div className={styles.postsGrid}>
            {savedList.map((post, index) => (
              <article key={post.id || index} className={styles.postCard}>
                <div className={styles.postTop}>
                  <div className={styles.postBadge}>
                    <Bookmark size={13} />
                    {post.type || "SAVED POST"}
                  </div>

                  <span className={styles.postDate}>
                    <Clock size={14} />
                    {post.createdAt
                      ? new Date(post.createdAt).toLocaleDateString()
                      : ""}
                  </span>
                </div>

                <h3>{post.title || post.role || "Saved Opportunity"}</h3>
                <p>{post.content || ""}</p>

                <div className={styles.postFooter}>
                  <span>
                    {post.company ? `${post.company} • ` : ""}
                    {post.authorName || "Alumni"}
                  </span>
                  <button
                    type="button"
                    className={styles.viewPostButton}
                    onClick={() => navigate(`${feedBase}#job-${post.id}`)}
                  >
                    View Post
                    <ChevronRight size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className={styles.emptyPosts}>
            <Bookmark size={32} />
            <h3>No saved posts yet</h3>
            <p>Bookmark posts from the feed to find them here anytime.</p>
          </div>
        )}
      </section>
    );
  };

  /* =========================================================
     LOADING
  ========================================================= */

  if (loading) {
    return (
      <div className={styles.profilePage}>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            minHeight: "60vh",
          }}
        >
          Loading profile...
        </div>
      </div>
    );
  }

  /* =========================================================
     MAIN UI
  ========================================================= */

  return (
    <div className={styles.profilePage}>
      <div className={styles.profileLayout}>
        <aside className={styles.sidebar}>
          <div className={styles.profileIdentity}>
            <div className={styles.profileImageWrapper}>
              {profile.personal.profileImage ? (
                <img
                  src={profile.personal.profileImage}
                  alt={displayName}
                  className={styles.profileImage}
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <div className={styles.profileInitials}>{initials}</div>
              )}

              <span className={styles.onlineDot} />
            </div>

            <h2>{displayName}</h2>
            <span className={styles.roleBadge}>{roleName}</span>

            <p className={styles.departmentText}>
              {profile.education.department || "Department not provided"}
            </p>
          </div>

          <div className={styles.sidebarDivider} />

          <nav className={styles.profileNavigation}>
            <span className={styles.navHeading}>PROFILE MENU</span>

            {navigation.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;

              return (
                <button
                  type="button"
                  key={item.id}
                  className={`${styles.navItem} ${
                    active ? styles.navItemActive : ""
                  }`}
                  onClick={() => handleNavigation(item.id)}
                >
                  <Icon size={18} strokeWidth={1.9} />
                  <span>{item.label}</span>

                  {active && (
                    <ChevronRight size={16} className={styles.navArrow} />
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className={styles.mainContent}>
          <header className={styles.pageHeader}>
            <div className={styles.headerInfo}>
              <span className={styles.pageEyebrow}>
                {roleName} Profile
              </span>

              <h1>{activeNavigation?.label}</h1>
              <p>View and manage your profile information.</p>
            </div>

            {canEdit && (
              <div className={styles.headerActions}>
                {!editing ? (
                  <button
                    type="button"
                    className={styles.editButton}
                    onClick={handleEdit}
                  >
                    <Pencil size={16} />
                    Edit Details
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className={styles.cancelButton}
                      onClick={handleCancel}
                      disabled={saving}
                    >
                      <X size={16} />
                      Cancel
                    </button>

                    <button
                      type="button"
                      className={styles.saveButton}
                      onClick={handleSave}
                      disabled={saving}
                    >
                      <Save size={16} />
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                  </>
                )}
              </div>
            )}
          </header>

          <div className={styles.contentDivider} />

          {errorMessage && (
            <div
              role="alert"
              style={{
                padding: "12px 16px",
                margin: "16px 24px 0",
                borderRadius: "8px",
                background: "#fee2e2",
                color: "#991b1b",
                fontSize: "14px",
              }}
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              style={{
                padding: "12px 16px",
                margin: "16px 24px 0",
                borderRadius: "8px",
                background: "#dcfce7",
                color: "#166534",
                fontSize: "14px",
              }}
            >
              {successMessage}
            </div>
          )}

          <div className={styles.contentArea}>
            {activePage === "personal" && renderPersonalDetails()}
            {activePage === "education" && !isAdmin && renderEducationDetails()}
            {activePage === "address" && !isAdmin && renderAddressDetails()}
            {activePage === "status" && !isAdmin && renderCurrentStatus()}
            {activePage === "saved" && !isAdmin && renderSavedPosts()}
            {activePage === "posts" && userRole === "ALUMNI" && renderPosts()}
          </div>
        </main>
      </div>
    </div>
  );
};

/* =========================================================
   MEMBER PROFILE VIEW (TWO-COLUMN LAYOUT)
========================================================= */

const MemberProfileView = ({ memberId }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const initialMember = location.state?.member || null;

  const [member, setMember] = useState(initialMember);
  const [memberLoading, setMemberLoading] = useState(!initialMember);
  const [memberError, setMemberError] = useState("");
  const [avatarFailed, setAvatarFailed] = useState(false);

  const {
    jobs,
    loading: postsLoading,
    error: postsError,
    reload: reloadPosts,
  } = usePosts();
  const { showToast, Toast } = useToast();

  useEffect(() => {
    let active = true;
    setAvatarFailed(false);

    (async () => {
      try {
        if (!initialMember) setMemberLoading(true);
        setMemberError("");

        const [byIdRes, allRes] = await Promise.allSettled([
          getAlumniMemberById(memberId),
          getAlumniMembers(),
        ]);

        if (!active) return;

        const rawById =
          byIdRes.status === "fulfilled"
            ? byIdRes.value?.data || byIdRes.value
            : null;

        const allList =
          allRes.status === "fulfilled"
            ? Array.isArray(allRes.value?.data)
              ? allRes.value.data
              : Array.isArray(allRes.value)
                ? allRes.value
                : []
            : [];

        const enrichedMatch = allList.find(
          (item) => String(item.id || item._id) === String(memberId)
        );

        const merged =
          rawById || enrichedMatch
            ? { ...(rawById || {}), ...(enrichedMatch || {}) }
            : initialMember;

        if (merged) {
          setMember(merged);
        } else {
          setMemberError("Member profile not found.");
        }
      } catch (err) {
        if (!active) return;
        if (!initialMember) {
          setMemberError(
            err?.response?.data?.message || "Failed to load member profile."
          );
        }
      } finally {
        if (active) setMemberLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [memberId]);

  const memberPosts = useMemo(() => {
    if (!member) return [];
    const memberEmail = (member.email || "").trim().toLowerCase();
    const possibleIds = new Set(
      [member.userId, member.id, member._id].filter(Boolean).map(String)
    );

    return jobs.filter((job) => {
      const authorEmail = (job.alumni?.email || "").trim().toLowerCase();
      const authorId = job.alumni?.id ? String(job.alumni.id) : "";
      return (
        (memberEmail && authorEmail && memberEmail === authorEmail) ||
        (authorId && possibleIds.has(authorId))
      );
    });
  }, [jobs, member]);

  if (memberLoading) {
    return (
      <div className={postStyles.page}>
        <FontStyles />
        <main className={postStyles.main}>
          <div className={postStyles.container}>
            <div className={styles.memberStateBox}>Loading member profile...</div>
          </div>
        </main>
      </div>
    );
  }

  if (memberError || !member) {
    return (
      <div className={postStyles.page}>
        <FontStyles />
        <main className={postStyles.main}>
          <div className={postStyles.container}>
            <button
              type="button"
              className={styles.memberBackBtn}
              onClick={() => navigate(-1)}
            >
              <ArrowLeft size={16} />
              Back to Members
            </button>
            <div className={styles.memberStateBox}>
              {memberError || "Member profile not found."}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const fullName = member.fullName || member.name || "Alumni Member";
  const avatarUrl = absUrl(
    member.profilePhoto || member.profilePic || member.avatar
  );
  const designation = member.designation || member.jobTitle || "";
  const company = member.company || member.organization || "";
  const headline =
    designation && company
      ? `${designation} at ${company}`
      : designation || company || (member.role === "STUDENT" ? "Student" : "Alumni Member");
  const department = member.department || "";
  const programme = member.programme || "";
  const batch = member.batch || member.graduationYear || "";
  const locationText =
    member.location ||
    member.workLocation ||
    [member.city, member.state, member.country].filter(Boolean).join(", ");
  const aboutText = member.about || member.bio || "";
  const skillsList = Array.isArray(member.skills) ? member.skills : [];
  const linkedInUrl = member.linkedIn || member.linkedInUrl || "";
  const emailText = member.email || "";
  const phoneText = member.phone || member.mobileNumber || "";
  const workExp = member.workExperience || "";
  const industry = member.industry || "";
  const isVerified = Boolean(member.verified) || member.status === "APPROVED";

  return (
    <div className={postStyles.page}>
      <FontStyles />
      <main className={postStyles.main}>
        <div className={postStyles.container}>
          <div className={styles.memberTopBar}>
            <button
              type="button"
              className={styles.memberBackBtn}
              onClick={() => navigate(-1)}
            >
              <ArrowLeft size={16} />
              Back to Members
            </button>
          </div>

          <div className={postStyles.homeTwoCol}>
            {/* LEFT SIDE – Member Profile */}
            <aside className={postStyles.leftProfileCol}>
              <div className={postStyles.profileOverviewCard}>
                <div className={`${postStyles.profileOverviewBody} ${styles.memberCardBody}`}>
                  <div className={`${postStyles.profileTopRow} ${styles.memberTopRow}`} style={{ cursor: "default" }}>
                    <div className={`${postStyles.profileAvatarWrap} ${styles.memberAvatarWrap}`}>
                      {avatarUrl && !avatarFailed ? (
                        <img
                          src={avatarUrl}
                          alt={fullName}
                          className={postStyles.profileOverviewAvatar}
                          onError={() => setAvatarFailed(true)}
                        />
                      ) : (
                        <div className={postStyles.profileOverviewFallback}>
                          {getMemberInitials(fullName)}
                        </div>
                      )}
                      {isVerified && (
                        <span
                          className={postStyles.profileVerifiedDot}
                          title="Verified Member"
                        >
                          <CheckCircle2 size={12} color="#ffffff" />
                        </span>
                      )}
                    </div>

                    <div className={postStyles.profileIdentity}>
                      <h2 className={`${postStyles.profileOverviewName} ${styles.memberName}`}>{fullName}</h2>
                      {(programme || batch) && (
                        <p className={postStyles.profileBatchText}>
                          {[programme, batch ? `Batch ${batch}` : ""].filter(Boolean).join(" • ")}
                        </p>
                      )}
                    </div>
                  </div>

                  {headline && (
                    <p className={styles.memberHeadline}>{headline}</p>
                  )}

                  <div className={styles.memberDetailsGrid}>
                    {department && (
                      <div className={styles.memberDetailBox}>
                        <span>Department</span>
                        <strong>{department}</strong>
                      </div>
                    )}
                    {batch && (
                      <div className={styles.memberDetailBox}>
                        <span>Graduation</span>
                        <strong>{batch}</strong>
                      </div>
                    )}
                    {company && (
                      <div className={styles.memberDetailBox}>
                        <span>Company</span>
                        <strong>{company}</strong>
                      </div>
                    )}
                    {designation && (
                      <div className={styles.memberDetailBox}>
                        <span>Position</span>
                        <strong>{designation}</strong>
                      </div>
                    )}
                    {industry && (
                      <div className={styles.memberDetailBox}>
                        <span>Industry</span>
                        <strong>{industry}</strong>
                      </div>
                    )}
                    {workExp && (
                      <div className={styles.memberDetailBox}>
                        <span>Experience</span>
                        <strong>{workExp}</strong>
                      </div>
                    )}
                    {locationText && (
                      <div className={styles.memberDetailBox}>
                        <span>Location</span>
                        <strong>{locationText}</strong>
                      </div>
                    )}
                    {phoneText && (
                      <div className={styles.memberDetailBox}>
                        <span>Phone</span>
                        <strong>{phoneText}</strong>
                      </div>
                    )}
                    {emailText && (
                      <div className={`${styles.memberDetailBox} ${styles.memberDetailBoxFull}`}>
                        <span>Email</span>
                        <strong>{emailText}</strong>
                      </div>
                    )}
                  </div>

                  {aboutText && (
                    <div className={styles.memberAboutSection}>
                      <h3>About</h3>
                      <p>{aboutText}</p>
                    </div>
                  )}

                  {skillsList.length > 0 && (
                    <div className={styles.memberSkillsSection}>
                      <h3>Skills</h3>
                      <div className={styles.memberSkillList}>
                        {skillsList.map((skill) => (
                          <span key={skill}>{skill}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {linkedInUrl && (
                    <a
                      href={linkedInUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.memberLinkedinBtn}
                    >
                      <span>View LinkedIn Profile</span>
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </div>
            </aside>

            {/* RIGHT SIDE – Member Posts */}
            <div className={postStyles.rightFeedCol}>
              <div className={styles.memberPostsHeaderCard}>
                <div className={styles.memberPostsHeaderLeft}>
                  <FileText size={18} />
                  <div>
                    <h2>Posts by {fullName}</h2>
                    <p>Opportunities, updates, and discussions shared by this member</p>
                  </div>
                </div>
                <span className={styles.memberPostsBadge}>
                  {memberPosts.length} {memberPosts.length === 1 ? "Post" : "Posts"}
                </span>
              </div>

              {postsLoading ? (
                <div className={styles.memberStateBox}>Loading posts...</div>
              ) : postsError ? (
                <div className={styles.memberStateBox}>
                  <p>{postsError}</p>
                  <button
                    type="button"
                    className={styles.memberRetryBtn}
                    onClick={reloadPosts}
                  >
                    Retry
                  </button>
                </div>
              ) : memberPosts.length === 0 ? (
                <div className={styles.memberEmptyPosts}>
                  <FileText size={32} />
                  <h3>No posts yet</h3>
                  <p>{fullName} has not shared any posts yet.</p>
                </div>
              ) : (
                <div className={postStyles.jobList}>
                  {memberPosts.map((job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      conversations={[]}
                      showToast={showToast}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
      <Toast />
    </div>
  );
};

const Profile = () => {
  const { id: memberId } = useParams();
  if (memberId) {
    return <MemberProfileView memberId={memberId} />;
  }
  return <OwnProfileView />;
};

export default Profile;
