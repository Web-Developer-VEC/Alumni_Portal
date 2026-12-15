import React, { useMemo, useState } from "react";
import {
  UserRound,
  GraduationCap,
  MapPin,
  BriefcaseBusiness,
  FileText,
  Pencil,
  Save,
  X,
  Mail,
  Phone,
  CalendarDays,
  VenusAndMars,
  Hash,
  Building2,
  Link as LinkIcon,
  CheckCircle2,
} from "lucide-react";
import styles from "./Profile.module.css";

/* =========================================================
   DUMMY DATA
   Replace this later with backend API data
========================================================= */

const dummyProfiles = {
  STUDENT: {
    role: "STUDENT",

    personal: {
      fullName: "Priyadharsan T",
      dateOfBirth: "12 June 2004",
      gender: "Male",
      mobile: "+91 98765 43210",
      email: "priyadharsan@example.com",
    },

    education: {
      registerNumber: "22AD123",
      programme: "B.Tech",
      department: "AI & Data Science",
      batch: "2022 - 2026",
    },

    address: {
      address: "12, Anna Nagar",
      city: "Chennai",
      state: "Tamil Nadu",
      country: "India",
      pincode: "600040",
    },

    status: {
      currentStatus: "Currently Studying",
      organization: "",
      designation: "",
      industry: "",
      workLocation: "",
      officialEmail: "",
      linkedin: "",
    },

    posts: [
      {
        id: 1,
        title: "AI Internship Opportunity",
        description:
          "Sharing an internship opportunity for students interested in Artificial Intelligence and Machine Learning.",
        date: "05 October 2026",
      },
      {
        id: 2,
        title: "Campus Placement Preparation",
        description:
          "A few useful resources for students preparing for upcoming placement interviews.",
        date: "28 September 2026",
      },
    ],
  },

  ALUMNI: {
    role: "ALUMNI",

    personal: {
      fullName: "Priyadharsan T",
      dateOfBirth: "12 June 2004",
      gender: "Male",
      mobile: "+91 98765 43210",
      email: "priyadharsan@example.com",
    },

    education: {
      registerNumber: "22AD123",
      programme: "B.Tech",
      department: "AI & Data Science",
      batch: "2022 - 2026",
    },

    address: {
      address: "12, Anna Nagar",
      city: "Chennai",
      state: "Tamil Nadu",
      country: "India",
      pincode: "600040",
    },

    status: {
      currentStatus: "Working",
      organization: "ABC Technologies",
      designation: "Software Engineer",
      industry: "Information Technology",
      workLocation: "Chennai, Tamil Nadu",
      officialEmail: "priyadharsan@abctech.com",
      linkedin: "https://linkedin.com/in/priyadharsan",
    },

    posts: [
      {
        id: 1,
        title: "Software Engineer Opening",
        description:
          "Our organization is looking for talented graduates interested in software development.",
        date: "03 October 2026",
      },
      {
        id: 2,
        title: "Placement Preparation Tips",
        description:
          "Sharing practical interview preparation tips for final-year students.",
        date: "20 September 2026",
      },
    ],
  },

  ADMIN: {
    role: "ADMIN",

    personal: {
      fullName: "VEC Administrator",
      email: "admin@vec.edu.in",
      mobile: "+91 98765 11111",
      department: "Administration",
    },
  },
};

/* =========================================================
   ROLE BASED NAVIGATION
========================================================= */

const STUDENT_NAVIGATION = [
  {
    id: "personal",
    label: "Personal Details",
    icon: UserRound,
  },
  {
    id: "education",
    label: "Education Details",
    icon: GraduationCap,
  },
  {
    id: "address",
    label: "Address Details",
    icon: MapPin,
  },
  {
    id: "status",
    label: "Current Status",
    icon: BriefcaseBusiness,
  },
  {
    id: "posts",
    label: "Your Posts",
    icon: FileText,
  },
];

const ALUMNI_NAVIGATION = [
  {
    id: "personal",
    label: "Personal Details",
    icon: UserRound,
  },
  {
    id: "education",
    label: "Education Details",
    icon: GraduationCap,
  },
  {
    id: "address",
    label: "Address Details",
    icon: MapPin,
  },
  {
    id: "status",
    label: "Current Status",
    icon: BriefcaseBusiness,
  },
  {
    id: "posts",
    label: "Your Posts",
    icon: FileText,
  },
];

const ADMIN_NAVIGATION = [
  {
    id: "personal",
    label: "Profile Details",
    icon: UserRound,
  },
];

/* =========================================================
   GET SESSION USER
========================================================= */

const getSessionUser = () => {
  try {
    const user =
      sessionStorage.getItem("user") ||
      sessionStorage.getItem("sessionUser") ||
      localStorage.getItem("user");

    if (!user) {
      return {
        role: "STUDENT",
      };
    }

    return JSON.parse(user);
  } catch (error) {
    console.error("Session user error:", error);

    return {
      role: "STUDENT",
    };
  }
};

/* =========================================================
   PROFILE COMPONENT
========================================================= */

const Profile = () => {
  const sessionUser = useMemo(() => getSessionUser(), []);

  /*
   * ROLE COMES FROM SESSION
   */
  const role = String(
    sessionUser?.role || "STUDENT"
  ).toUpperCase();

  /*
   * Only these three roles are allowed
   */
  const userRole =
    role === "ADMIN"
      ? "ADMIN"
      : role === "ALUMNI"
      ? "ALUMNI"
      : "STUDENT";

  /*
   * Get dummy data according to role
   */
  const initialProfile =
    dummyProfiles[userRole];

  const [profile, setProfile] =
    useState(initialProfile);

  const [formData, setFormData] =
    useState(initialProfile);

  const [activePage, setActivePage] =
    useState("personal");

  const [editing, setEditing] =
    useState(false);

  /*
   * IMPORTANT:
   *
   * ADMIN:
   * only personal/profile details
   *
   * STUDENT:
   * all sections
   *
   * ALUMNI:
   * all sections
   */
  const navigation =
    userRole === "ADMIN"
      ? ADMIN_NAVIGATION
      : userRole === "ALUMNI"
      ? ALUMNI_NAVIGATION
      : STUDENT_NAVIGATION;

  /*
   * Extra safety:
   * Admin can NEVER open another section.
   */
  const safeActivePage =
    userRole === "ADMIN"
      ? "personal"
      : activePage;

  const roleName =
    userRole === "ADMIN"
      ? "Administrator"
      : userRole === "ALUMNI"
      ? "Alumni"
      : "Student";

  const displayName =
    profile?.personal?.fullName ||
    sessionUser?.name ||
    "User";

  /* =========================================================
     EDIT
  ========================================================= */

  const handleEdit = () => {
    setFormData(profile);
    setEditing(true);
  };

  const handleCancel = () => {
    setFormData(profile);
    setEditing(false);
  };

  const handleSave = () => {
    setProfile(formData);
    setEditing(false);

    /*
     * FUTURE BACKEND:
     *
     * await fetch("/api/profile", {
     *   method: "PUT",
     *   headers: {
     *     "Content-Type": "application/json"
     *   },
     *   body: JSON.stringify(formData)
     * });
     */
  };

  /* =========================================================
     CHANGE FIELD
  ========================================================= */

  const handleChange = (
    section,
    field,
    value
  ) => {
    setFormData((previous) => ({
      ...previous,

      [section]: {
        ...previous[section],

        [field]: value,
      },
    }));
  };

  /* =========================================================
     INITIALS
  ========================================================= */

  const getInitials = () => {
    return displayName
      .split(" ")
      .filter(Boolean)
      .map((name) =>
        name.charAt(0)
      )
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <div className={styles.profilePage}>

      <div className={styles.profileLayout}>

        {/* =====================================================
            LEFT SIDEBAR
        ===================================================== */}

        <aside className={styles.sidebar}>

          <div className={styles.profileIdentity}>

            <div className={styles.profileImageWrapper}>

              {/* ONLY ONE PROFILE IMAGE / ICON */}
              <div className={styles.profileImage}>
                {getInitials()}
              </div>

              <span
                className={styles.onlineDot}
              />
            </div>

            <h2>{displayName}</h2>

            <span
              className={styles.roleBadge}
            >
              {roleName}
            </span>

            {userRole !== "ADMIN" && (
              <p
                className={
                  styles.departmentText
                }
              >
                {
                  profile.education
                    ?.department
                }
              </p>
            )}
          </div>

          <div
            className={styles.sidebarDivider}
          />

          {/* =================================================
              ROLE BASED NAVIGATION
          ================================================= */}

          <nav
            className={
              styles.profileNavigation
            }
          >
            {navigation.map((item) => {

              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  className={`
                    ${styles.navItem}
                    ${
                      safeActivePage ===
                      item.id
                        ? styles.navItemActive
                        : ""
                    }
                  `}
                  onClick={() => {

                    /*
                     * ADMIN ONLY HAS PERSONAL
                     */
                    if (
                      userRole === "ADMIN" &&
                      item.id !== "personal"
                    ) {
                      return;
                    }

                    setActivePage(item.id);

                    setEditing(false);
                  }}
                >
                  <Icon
                    size={19}
                    strokeWidth={1.8}
                  />

                  <span>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          <div
            className={
              styles.sidebarBottom
            }
          >
            <div
              className={
                styles.memberSince
              }
            >
              <span>
                Profile Portal
              </span>

              <strong>
                VEC CONNECT
              </strong>
            </div>
          </div>

        </aside>

        {/* =====================================================
            RIGHT CONTENT
        ===================================================== */}

        <main
          className={styles.mainContent}
        >

          <header
            className={styles.pageHeader}
          >

            <div>

              <span
                className={
                  styles.pageEyebrow
                }
              >
                {roleName} Profile
              </span>

              <h1>
                {
                  navigation.find(
                    (item) =>
                      item.id ===
                      safeActivePage
                  )?.label
                }
              </h1>

              <p>
                Manage and update your
                profile information.
              </p>

            </div>

            {/* POSTS SHOULD NOT HAVE EDIT PROFILE */}
            {safeActivePage !==
              "posts" && (

              <div
                className={
                  styles.headerActions
                }
              >

                {!editing ? (

                  <button
                    type="button"
                    className={
                      styles.editButton
                    }
                    onClick={
                      handleEdit
                    }
                  >
                    <Pencil
                      size={17}
                    />

                    Edit Profile
                  </button>

                ) : (

                  <>
                    <button
                      type="button"
                      className={
                        styles.cancelButton
                      }
                      onClick={
                        handleCancel
                      }
                    >
                      <X size={17} />

                      Cancel
                    </button>

                    <button
                      type="button"
                      className={
                        styles.saveButton
                      }
                      onClick={
                        handleSave
                      }
                    >
                      <Save
                        size={17}
                      />

                      Save Changes
                    </button>
                  </>

                )}

              </div>
            )}

          </header>

          <div
            className={
              styles.contentDivider
            }
          />

          {/* =====================================================
              ADMIN / STUDENT / ALUMNI PERSONAL DETAILS
          ===================================================== */}

          {safeActivePage ===
            "personal" && (

            <section
              className={
                styles.sectionContent
              }
            >

              <SectionHeading
                title={
                  userRole ===
                  "ADMIN"
                    ? "Profile Details"
                    : "Personal Details"
                }
                description={
                  userRole ===
                  "ADMIN"
                    ? "Your administrator account information."
                    : "Your basic personal information."
                }
              />

              <div
                className={
                  styles.fieldGrid
                }
              >

                <EditableField
                  label="Full Name"
                  required
                  value={
                    formData.personal
                      ?.fullName
                  }
                  editing={editing}
                  icon={
                    <UserRound
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "personal",
                      "fullName",
                      value
                    )
                  }
                />

                {/* ADMIN DOES NOT GET DOB */}
                {userRole !==
                  "ADMIN" && (
                  <>
                    <EditableField
                      label="Date of Birth"
                      value={
                        formData
                          .personal
                          ?.dateOfBirth
                      }
                      editing={
                        editing
                      }
                      icon={
                        <CalendarDays
                          size={17}
                        />
                      }
                      onChange={(
                        value
                      ) =>
                        handleChange(
                          "personal",
                          "dateOfBirth",
                          value
                        )
                      }
                    />

                    <EditableField
                      label="Gender"
                      value={
                        formData
                          .personal
                          ?.gender
                      }
                      editing={
                        editing
                      }
                      icon={
                        <VenusAndMars
                          size={17}
                        />
                      }
                      onChange={(
                        value
                      ) =>
                        handleChange(
                          "personal",
                          "gender",
                          value
                        )
                      }
                    />
                  </>
                )}

                <EditableField
                  label="Mobile Number"
                  required
                  value={
                    formData.personal
                      ?.mobile
                  }
                  editing={editing}
                  icon={
                    <Phone
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "personal",
                      "mobile",
                      value
                    )
                  }
                />

                <EditableField
                  label="Email Address"
                  value={
                    formData.personal
                      ?.email
                  }
                  editing={editing}
                  icon={
                    <Mail
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "personal",
                      "email",
                      value
                    )
                  }
                />

                {/* ADMIN DEPARTMENT */}
                {userRole ===
                  "ADMIN" && (
                  <EditableField
                    label="Department"
                    value={
                      formData
                        .personal
                        ?.department
                    }
                    editing={
                      editing
                    }
                    icon={
                      <Building2
                        size={17}
                      />
                    }
                    onChange={(
                      value
                    ) =>
                      handleChange(
                        "personal",
                        "department",
                        value
                      )
                    }
                  />
                )}

              </div>

              {userRole !==
                "ADMIN" && (
                <div
                  className={
                    styles.profileNote
                  }
                >
                  <CheckCircle2
                    size={18}
                  />

                  <div>
                    <strong>
                      Keep your profile
                      updated
                    </strong>

                    <p>
                      Updated profile
                      information helps
                      members of the VEC
                      community identify
                      and connect with you.
                    </p>
                  </div>
                </div>
              )}

            </section>
          )}

          {/* =====================================================
              EDUCATION
              ONLY STUDENT + ALUMNI
          ===================================================== */}

          {safeActivePage ===
            "education" &&
            userRole !== "ADMIN" && (

            <section
              className={
                styles.sectionContent
              }
            >

              <SectionHeading
                title="Education Details"
                description="Your academic and college information."
              />

              <div
                className={
                  styles.fieldGrid
                }
              >

                <EditableField
                  label="Register Number"
                  required
                  value={
                    formData.education
                      ?.registerNumber
                  }
                  editing={editing}
                  icon={
                    <Hash
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "education",
                      "registerNumber",
                      value
                    )
                  }
                />

                <EditableField
                  label="Programme"
                  required
                  value={
                    formData.education
                      ?.programme
                  }
                  editing={editing}
                  icon={
                    <GraduationCap
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "education",
                      "programme",
                      value
                    )
                  }
                />

                <EditableField
                  label="Department"
                  required
                  value={
                    formData.education
                      ?.department
                  }
                  editing={editing}
                  icon={
                    <Building2
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "education",
                      "department",
                      value
                    )
                  }
                />

                <EditableField
                  label="Batch"
                  required
                  value={
                    formData.education
                      ?.batch
                  }
                  editing={editing}
                  icon={
                    <CalendarDays
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "education",
                      "batch",
                      value
                    )
                  }
                />

              </div>

            </section>
          )}

          {/* =====================================================
              ADDRESS
              ONLY STUDENT + ALUMNI
          ===================================================== */}

          {safeActivePage ===
            "address" &&
            userRole !== "ADMIN" && (

            <section
              className={
                styles.sectionContent
              }
            >

              <SectionHeading
                title="Address Details"
                description="Your residential address information."
              />

              <div
                className={
                  styles.fieldGrid
                }
              >

                <EditableField
                  label="Address"
                  value={
                    formData.address
                      ?.address
                  }
                  editing={editing}
                  fullWidth
                  icon={
                    <MapPin
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "address",
                      "address",
                      value
                    )
                  }
                />

                <EditableField
                  label="City"
                  value={
                    formData.address
                      ?.city
                  }
                  editing={editing}
                  icon={
                    <MapPin
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "address",
                      "city",
                      value
                    )
                  }
                />

                <EditableField
                  label="State"
                  value={
                    formData.address
                      ?.state
                  }
                  editing={editing}
                  icon={
                    <MapPin
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "address",
                      "state",
                      value
                    )
                  }
                />

                <EditableField
                  label="Country"
                  value={
                    formData.address
                      ?.country
                  }
                  editing={editing}
                  icon={
                    <MapPin
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "address",
                      "country",
                      value
                    )
                  }
                />

                <EditableField
                  label="Pincode"
                  value={
                    formData.address
                      ?.pincode
                  }
                  editing={editing}
                  icon={
                    <Hash
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "address",
                      "pincode",
                      value
                    )
                  }
                />

              </div>

            </section>
          )}

          {/* =====================================================
              CURRENT STATUS
              ONLY STUDENT + ALUMNI
          ===================================================== */}

          {safeActivePage ===
            "status" &&
            userRole !== "ADMIN" && (

            <section
              className={
                styles.sectionContent
              }
            >

              <SectionHeading
                title="Current Status"
                description="Your current academic or professional status."
              />

              <div
                className={
                  styles.fieldGrid
                }
              >

                <EditableField
                  label="Current Status"
                  required
                  value={
                    formData.status
                      ?.currentStatus
                  }
                  editing={editing}
                  icon={
                    <BriefcaseBusiness
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "status",
                      "currentStatus",
                      value
                    )
                  }
                />

                <EditableField
                  label="Company / Organization"
                  value={
                    formData.status
                      ?.organization
                  }
                  editing={editing}
                  icon={
                    <Building2
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "status",
                      "organization",
                      value
                    )
                  }
                />

                <EditableField
                  label="Job Title / Designation"
                  value={
                    formData.status
                      ?.designation
                  }
                  editing={editing}
                  icon={
                    <BriefcaseBusiness
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "status",
                      "designation",
                      value
                    )
                  }
                />

                <EditableField
                  label="Industry"
                  value={
                    formData.status
                      ?.industry
                  }
                  editing={editing}
                  icon={
                    <Building2
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "status",
                      "industry",
                      value
                    )
                  }
                />

                <EditableField
                  label="Work Location"
                  value={
                    formData.status
                      ?.workLocation
                  }
                  editing={editing}
                  icon={
                    <MapPin
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "status",
                      "workLocation",
                      value
                    )
                  }
                />

                <EditableField
                  label="Official Email"
                  value={
                    formData.status
                      ?.officialEmail
                  }
                  editing={editing}
                  icon={
                    <Mail
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "status",
                      "officialEmail",
                      value
                    )
                  }
                />

                <EditableField
                  label="LinkedIn URL"
                  value={
                    formData.status
                      ?.linkedin
                  }
                  editing={editing}
                  fullWidth
                  icon={
                    <LinkIcon
                      size={17}
                    />
                  }
                  onChange={(value) =>
                    handleChange(
                      "status",
                      "linkedin",
                      value
                    )
                  }
                />

              </div>

            </section>
          )}

          {/* =====================================================
              YOUR POSTS
              ONLY STUDENT + ALUMNI
          ===================================================== */}

          {safeActivePage ===
            "posts" &&
            userRole !== "ADMIN" && (

            <section
              className={
                styles.sectionContent
              }
            >

              <SectionHeading
                title="Your Posts"
                description="Posts and opportunities shared by you."
              />

              <div
                className={
                  styles.postsList
                }
              >

                {profile.posts?.length >
                0 ? (
                  profile.posts.map(
                    (post) => (
                      <article
                        className={
                          styles.postItem
                        }
                        key={post.id}
                      >

                        <div
                          className={
                            styles.postTop
                          }
                        >

                          <div>

                            <span
                              className={
                                styles.postLabel
                              }
                            >
                              POST
                            </span>

                            <h3>
                              {
                                post.title
                              }
                            </h3>

                          </div>

                          <span
                            className={
                              styles.postDate
                            }
                          >
                            {
                              post.date
                            }
                          </span>

                        </div>

                        <p>
                          {
                            post.description
                          }
                        </p>

                        <button
                          type="button"
                          className={
                            styles.viewPostButton
                          }
                        >
                          View Post
                        </button>

                      </article>
                    )
                  )
                ) : (

                  <div
                    className={
                      styles.emptyPosts
                    }
                  >
                    <FileText
                      size={28}
                    />

                    <h3>
                      No posts yet
                    </h3>

                    <p>
                      Posts shared by you
                      will appear here.
                    </p>
                  </div>

                )}

              </div>

            </section>
          )}

        </main>
      </div>
    </div>
  );
};

/* =========================================================
   SECTION HEADING
========================================================= */

const SectionHeading = ({
  title,
  description,
}) => {
  return (
    <div
      className={
        styles.sectionHeading
      }
    >
      <h2>{title}</h2>

      <p>{description}</p>
    </div>
  );
};

/* =========================================================
   EDITABLE FIELD
========================================================= */

const EditableField = ({
  label,
  value,
  editing,
  required,
  icon,
  onChange,
  fullWidth = false,
}) => {
  return (
    <div
      className={`
        ${styles.field}
        ${
          fullWidth
            ? styles.fullWidth
            : ""
        }
      `}
    >

      <label>
        {label}

        {required && (
          <span
            className={
              styles.required
            }
          >
            *
          </span>
        )}
      </label>

      {editing ? (

        <div
          className={
            styles.inputWrapper
          }
        >

          <span
            className={
              styles.inputIcon
            }
          >
            {icon}
          </span>

          <input
            type="text"
            value={value || ""}
            onChange={(event) =>
              onChange(
                event.target.value
              )
            }
            placeholder={`Enter ${label.toLowerCase()}`}
          />

        </div>

      ) : (

        <div
          className={
            styles.valueWrapper
          }
        >

          <span
            className={
              styles.valueIcon
            }
          >
            {icon}
          </span>

          <span
            className={
              value
                ? styles.value
                : styles.emptyValue
            }
          >
            {value ||
              "Not provided"}
          </span>

        </div>

      )}

    </div>
  );
};

export default Profile;