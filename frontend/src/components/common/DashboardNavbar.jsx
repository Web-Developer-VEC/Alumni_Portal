import React, { useState, useRef, useEffect } from "react";

import { useNavigate, useLocation } from "react-router-dom";



import {

  Search,

  ChevronDown,

  User,

  Users,

  Mail,

  Images,

  Bell,

  Calendar,

  ShieldCheck,
  
  LogOut,

  X,

  Home,

  MessageCircle,

  Plus,

  Image as ImageIcon,

  FileText,

  UploadCloud,

  FileCheck2,

  UserCheck,

} from "lucide-react";



import VECLOGO from "../../assets/VEC_Logo.png";

import { io } from "socket.io-client";
import api from "../../api/api";
import { clearSession, getToken, getUser } from "../../api/session";
import { fetchNotifications } from "../../api/notifications";
import { fetchConversations } from "../../api/messages";

import styles from "./DashboardNavbar.module.css";



const Navbar = () => {

  /* =========================================================

     STATES

  ========================================================= */



  const [profileOpen, setProfileOpen] = useState(false);

  const [searchFocused, setSearchFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [navProfile, setNavProfile] = useState(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);



  const profileRef = useRef(null);

  const uploadRef = useRef(null);



  const navigate = useNavigate();
  const location = useLocation();



  /* =========================================================

     GET LOGGED-IN USER



     Priority:

     1. sessionStorage

     2. localStorage



     This makes the navbar work with your existing login

     even if your current login is using localStorage.

  ========================================================= */



  const getUser = () => {

    try {

      // 1. SESSION STORAGE

      const sessionUser = sessionStorage.getItem("user");



      if (sessionUser) {

        return JSON.parse(sessionUser);

      }



      // 2. LOCAL STORAGE

      const localUser = localStorage.getItem("user");



      if (localUser) {

        return JSON.parse(localUser);

      }



      return null;

    } catch (error) {

      console.error("Unable to read logged-in user:", error);

      return null;

    }

  };



  const user = getUser();

  const navAvatarSrc = navProfile?.profilePic || user?.profilePic || user?.photo || "";
  const navDisplayName =
    navProfile?.fullName || user?.displayName || user?.name || user?.email || "User";
  const navInitials = String(navDisplayName)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase() || "U";

  useEffect(() => {
    setAvatarFailed(false);
  }, [navAvatarSrc]);



  /* =========================================================

     GET ROLE FROM SESSION / STORAGE

  ========================================================= */



  const role = String(

    user?.role ||

      user?.userRole ||

      user?.user_role ||

      ""

  )

    .trim()

    .toUpperCase();



  /* =========================================================

     USER DETAILS

  ========================================================= */



  const userName =

    navProfile?.fullName ||

    user?.name ||

    user?.fullName ||

    user?.full_name ||

    user?.username ||

    user?.userName ||

    "User";



  const userEmail =

    user?.email ||

    user?.emailAddress ||

    user?.email_address ||

    "No email";



  const userDepartment =

    navProfile?.department ||

    user?.department ||

    user?.departmentName ||

    user?.department_name ||

    user?.dept ||

    "Department";



  const userTeam =

    user?.team ||

    user?.teamName ||

    user?.team_name ||

    user?.batch ||

    user?.batchName ||

    "No team";



  /* =========================================================

     ROLE LABEL

  ========================================================= */



  const roleLabelMap = {

    ADMIN: "Admin",

    ALUMNI: "Alumni",

    STUDENT: "Student",

  };



  const roleLabel =

    roleLabelMap[role] || "User";



  /* =========================================================

     BASE PATH

  ========================================================= */



  const getBasePath = () => {

    switch (role) {

      case "ADMIN":

        return "/admin";



      case "ALUMNI":

        return "/alumni";



      case "STUDENT":

        return "/student";



      default:

        return "/";

    }

  };



  const basePath = getBasePath();



  /* =========================================================

     ROLE BASED NAVIGATION



     IMPORTANT:

     Only ONE navigation is rendered.

  ========================================================= */



  const roleNavigation = {

    /* =======================================================

       STUDENT

    ======================================================= */



    STUDENT: [

      {

        id: "home",

        label: "Home",

        icon: Home,

        path: "/student",

        type: "route",

      },



      {

        id: "alumni",

        label: "Alumni",

        icon: Users,

        path: "/student/members",

        type: "route",

      },



      {

        id: "events",

        label: "Events",

        icon: Calendar,

        path: "/student/events",

        type: "route",

      },



      {

        id: "gallery",

        label: "Gallery",

        icon: Images,

        path: "/student/gallery",

        type: "route",

      },



      {

        id: "messages",

        label: "Message",

        icon: MessageCircle,

        path: "/student/messages",

        type: "route",

      },



      {

        id: "notifications",

        label: "Notification",

        icon: Bell,

        path: "/student/notifications",

        type: "route",

      },

    ],



    /* =======================================================

       ADMIN

    ======================================================= */



    ADMIN: [

      {

        id: "home",

        label: "Home",

        icon: Home,

        path: "/admin",

        type: "route",

      },



      {

        id: "members",

        label: "Members",

        icon: Users,

        path: "/admin/members",

        type: "route",

      },



      {

        id: "events",

        label: "Events",

        icon: Calendar,

        path: "/admin/events",

        type: "route",

      },



      {

        id: "gallery",

        label: "Gallery",

        icon: Images,

        path: "/admin/gallery",

        type: "route",

      },



      {

        id: "notifications",

        label: "Notification",

        icon: Bell,

        path: "/admin/notifications",

        type: "route",

      },

    ],



    /* =======================================================

       ALUMNI

    ======================================================= */



    ALUMNI: [

      {

        id: "home",

        label: "Home",

        icon: Home,

        path: "/alumni",

        type: "route",

      },



      {

        id: "members",

        label: "Members",

        icon: Users,

        path: "/alumni/members",

        type: "route",

      },



      {

        id: "events",

        label: "Events",

        icon: Calendar,

        path: "/alumni/events",

        type: "route",

      },



      {

        id: "add-post",

        label: "Add Post",

        icon: Plus,

        path: "/alumni/createpost",

        type: "addPost",

      },



      {

        id: "gallery",

        label: "Gallery",

        icon: Images,

        path: "/alumni/gallery",

        type: "route",

      },



      {

        id: "messages",

        label: "Message",

        icon: MessageCircle,

        path: "/alumni/messages",

        type: "route",

      },



      {

        id: "notifications",

        label: "Notification",

        icon: Bell,

        path: "/alumni/notifications",

        type: "route",

      },

    ],

  };



  /* =========================================================

     GET CURRENT ROLE NAVIGATION

  ========================================================= */



  const visibleNavigationItems =

    roleNavigation[role] || [];

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let mounted = true;
    api
      .get("/general/profile")
      .then((res) => {
        if (!mounted) return;
        const data = res.data?.data || res.data?.profile || res.data;
        if (data && typeof data === "object") {
          setNavProfile(data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let mounted = true;

    const refreshCounts = async () => {
      try {
        const notifRes = await fetchNotifications("all", 1, 1);
        if (mounted) {
          setUnreadNotifications(Number(notifRes?.unreadCount || 0));
        }
      } catch {
        // ignore
      }

      if (role !== "ADMIN") {
        try {
          const convRes = await fetchConversations("all");
          if (mounted) {
            const totalUnread = (convRes?.conversations || [])
              .filter((c) => c.status !== "REJECTED")
              .reduce((sum, c) => sum + Number(c.unreadCount || 0), 0);
            setUnreadMessages(totalUnread);
          }
        } catch {
          // ignore
        }
      }
    };

    refreshCounts();
    window.addEventListener("notifications:updated", refreshCounts);

    return () => {
      mounted = false;
      window.removeEventListener("notifications:updated", refreshCounts);
    };
  }, [location.pathname, role]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let mounted = true;
    api
      .get("/general/profile")
      .then((res) => {
        if (!mounted) return;
        const data = res.data?.data || res.data?.profile || res.data;
        if (data && typeof data === "object") {
          setNavProfile(data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const currentUser = getUser();
    console.log("😊😊😊",import.meta.env.VITE_URL);
    
    const myId = currentUser?.id || currentUser?._id;
    const socket = io(import.meta.env.VITE_URL, {
      auth: { token },
    });

    socket.on("notification:new", () => {
      setUnreadNotifications((prev) => prev + 1);
    });

    socket.on("message:new", ({ message }) => {
      const senderId =
        typeof message?.sender === "object"
          ? message?.sender?._id || message?.sender?.id
          : message?.sender;
      if (senderId && senderId !== myId) {
        setUnreadMessages((prev) => prev + 1);
      }
    });

    socket.on("message:read", () => {
      if (role === "ADMIN") return;
      fetchConversations("all")
        .then((convRes) => {
          const totalUnread = (convRes?.conversations || [])
            .filter((c) => c.status !== "REJECTED")
            .reduce((sum, c) => sum + Number(c.unreadCount || 0), 0);
          setUnreadMessages(totalUnread);
        })
        .catch(() => {});
    });

    return () => {
      socket.disconnect();
    };
  }, [role]);



  /* =========================================================

     CLOSE DROPDOWNS WHEN CLICKING OUTSIDE

  ========================================================= */



  useEffect(() => {

    const handleClickOutside = (event) => {

      if (

        profileRef.current &&

        !profileRef.current.contains(event.target)

      ) {

        setProfileOpen(false);

      }



      if (

        uploadRef.current &&

        !uploadRef.current.contains(event.target)

      ) {

        setUploadOpen(false);

      }

    };



    document.addEventListener(

      "mousedown",

      handleClickOutside

    );



    return () => {

      document.removeEventListener(

        "mousedown",

        handleClickOutside

      );

    };

  }, []);



  /* =========================================================

     NAVIGATION

  ========================================================= */



  const handleNavigation = (item) => {
    if (!item?.path) {
      return;
    }

    setProfileOpen(false);
    setSearchFocused(false);
    setSearchQuery("");

    navigate(item.path);
  };

  const isNavigationActive = (item) => {
    if (!item?.path) return false;
    if (item.path === basePath) return location.pathname === item.path;
    return location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);
  };

  const searchResults = visibleNavigationItems.filter((item) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return false;
    return item.label.toLowerCase().includes(query) || item.id.toLowerCase().includes(query) || item.path.toLowerCase().includes(query);
  });

  const handleSearchResult = (item) => handleNavigation(item);



  /* =========================================================

     PROFILE

  ========================================================= */



  const handleProfile = () => {

    setProfileOpen(false);



    if (basePath !== "/") {

      navigate(`${basePath}/profile`);

    }

  };



  /* =========================================================

     SETTINGS

  ========================================================= */



  const handleSettings = () => {

    setProfileOpen(false);



    if (basePath !== "/") {

      navigate(`${basePath}/settings`);

    }

  };



  /* =========================================================

     ADMIN APPROVAL NAVIGATION

     These buttons are rendered only for ADMIN users.

  ========================================================= */



  const handlePostApproval = () => {

    setProfileOpen(false);

    navigate("/admin/post-approval");

  };



  const handleAlumniApproval = () => {

    setProfileOpen(false);

    navigate("/admin/alumni-approval");

  };



  /* =========================================================

     LOGOUT

  ========================================================= */



  const handleLogout = async () => {
    try {
      clearSession();
      localStorage.removeItem("accessToken");
      sessionStorage.removeItem("accessToken");
      await api.post("/auth/logout").catch(() => {});
      setProfileOpen(false);
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Logout error:", error);
      navigate("/", { replace: true });
    }
  };



  /* =========================================================

     UI

  ========================================================= */



  return (

    <>

      {/* =====================================================

          NAVBAR

      ===================================================== */}



      <div className={styles.navbarSpacer} aria-hidden="true" />

      <header className={styles.navbar}>



        {/* ===================================================

            BRAND

        =================================================== */}



        <div className={styles.brandSection}>



          <div className={styles.logoBox}>

            <img

              src={VECLOGO}

              alt="Velammal Engineering College"

              className={styles.logo}

            />

          </div>



          <div className={styles.brandText}>

            <h2>VEC CONNECT</h2>



            <span>

              Campus Community

            </span>

          </div>



        </div>



        {/* ===================================================

            SEARCH

        =================================================== */}



        <div

          className={`${styles.searchWrapper} ${

            searchFocused

              ? styles.searchFocused

              : ""

          }`}

        >



          <Search

            size={19}

            strokeWidth={2}

            className={styles.searchIcon}

          />



          <input
            type="text"
            value={searchQuery}
            placeholder="Search people, teams, posts..."
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setSearchFocused(true);
            }}
            onFocus={() => setSearchFocused(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && searchResults.length > 0) handleSearchResult(searchResults[0]);
              if (event.key === "Escape") {
                setSearchFocused(false);
                setSearchQuery("");
              }
            }}
          />

          {searchFocused && searchQuery.trim() && (
            <div className={styles.searchResults}>
              <div className={styles.searchResultsTitle}>Related Navigation</div>
              {searchResults.length > 0 ? (
                searchResults.map((item) => {
                  const ResultIcon = item.icon;
                  return (
                    <button
                      key={`search-${item.id}`}
                      type="button"
                      className={styles.searchResultItem}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => handleSearchResult(item)}
                    >
                      <span className={styles.searchResultIcon}>
                        {item.id === "add-post" ? <Plus size={17} strokeWidth={2.2} /> : <ResultIcon size={17} strokeWidth={2} />}
                      </span>
                      <span className={styles.searchResultText}>
                        <strong>{item.label}</strong>
                        <small>{item.path}</small>
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className={styles.noSearchResults}>No related navigation found</div>
              )}
            </div>
          )}

        </div>



        {/* ===================================================

            DESKTOP NAVIGATION



            ROLE COMES FROM SESSION

        =================================================== */}



        <nav className={styles.desktopNavigation}>





          {visibleNavigationItems.map(

            (item) => {



              const Icon = item.icon;



              return (

                <button

                  key={item.id}

                  type="button"

                  className={`${styles.navItem} ${
                    isNavigationActive(item) ? styles.navItemActive : ""
                  } ${
                    item.id === "add-post" ? styles.addPostItem : ""
                  }`}

                  onClick={() =>

                    handleNavigation(item)

                  }

                >



                  {item.id === "add-post" ? (



                    <div

                      className={styles.addIcon}

                    >

                      <Plus

                        size={21}

                        strokeWidth={2.3}

                      />

                    </div>



                  ) : (

                    <span style={{ position: "relative", display: "inline-flex" }}>
                      <Icon
                        size={20}
                        strokeWidth={1.9}
                      />
                      {((item.id === "notifications" && unreadNotifications > 0) ||
                        (item.id === "messages" && unreadMessages > 0)) && (
                        <span
                          style={{
                            position: "absolute",
                            top: "-6px",
                            right: "-8px",
                            minWidth: "16px",
                            height: "16px",
                            padding: "0 4px",
                            borderRadius: "999px",
                            background: "#dc2626",
                            color: "#ffffff",
                            fontSize: "10px",
                            fontWeight: 700,
                            lineHeight: "16px",
                            textAlign: "center",
                            boxShadow: "0 0 0 2px #ffffff",
                          }}
                        >
                          {(() => {
                            const count =
                              item.id === "notifications"
                                ? unreadNotifications
                                : unreadMessages;
                            return count > 99 ? "99+" : count;
                          })()}
                        </span>
                      )}
                    </span>

                  )}



                  <span>

                    {item.label}

                  </span>



                </button>

              );

            }

          )}



        </nav>



        {/* ===================================================

            PROFILE

        =================================================== */}



        <div

          className={styles.profileWrapper}

          ref={profileRef}

        >



          <button

            type="button"

            className={`${styles.profileButton} ${

              profileOpen

                ? styles.profileActive

                : ""

            }`}

            onClick={() => {

              setProfileOpen(

                !profileOpen

              );



              setUploadOpen(false);

            }}

          >



            <div className={styles.avatar}>
              {navAvatarSrc && !avatarFailed ? (
                <img
                  src={navAvatarSrc}
                  alt={navDisplayName}
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <span
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: "50%",
                    background: "#800000",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "13px",
                    fontWeight: 700,
                  }}
                >
                  {navInitials}
                </span>
              )}



              <span

                className={

                  styles.onlineDot

                }

              />



            </div>



            <div

              className={

                styles.profileMiniInfo

              }

            >



              <strong>

                {userName}

              </strong>



              <span>

                {roleLabel}

              </span>



            </div>



            <ChevronDown

              size={16}

              className={`${styles.chevron} ${

                profileOpen

                  ? styles.chevronRotate

                  : ""

              }`}

            />



          </button>



          {/* =================================================

              PROFILE DROPDOWN

          ================================================= */}



          {profileOpen && (



            <div

              className={

                styles.profileDropdown

              }

            >



              {/* HEADER */}



              <div

                className={

                  styles.dropdownHeader

                }

              >



                <div

                  className={

                    styles.largeAvatar

                  }

                >



                  {navAvatarSrc && !avatarFailed ? (
                    <img
                      src={navAvatarSrc}
                      alt={navDisplayName}
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    <span
                      style={{
                        width: "100%",
                        height: "100%",
                        borderRadius: "50%",
                        background: "#800000",
                        color: "#ffffff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "18px",
                        fontWeight: 700,
                      }}
                    >
                      {navInitials}
                    </span>
                  )}



                  <span

                    className={

                      styles.largeOnlineDot

                    }

                  />



                </div>



                <div

                  className={

                    styles.dropdownUserInfo

                  }

                >



                  <h3>

                    {userName}

                  </h3>



                  <p>

                    {roleLabel} •{" "}

                    {userDepartment}

                  </p>



                </div>



                <button

                  type="button"

                  className={

                    styles.closeButton

                  }

                  onClick={() =>

                    setProfileOpen(false)

                  }

                >

                  <X size={17} />

                </button>



              </div>



              {/* PROFILE DETAILS */}



              <div

                className={

                  styles.profileDetails

                }

              >



                {/* EMAIL */}



                <div

                  className={

                    styles.detailItem

                  }

                >



                  <div

                    className={

                      styles.detailIcon

                    }

                  >

                    <Mail size={16} />

                  </div>



                  <div>



                    <span>

                      Email

                    </span>



                    <strong>

                      {userEmail}

                    </strong>



                  </div>



                </div>



                {/* TEAM */}



                <div

                  className={

                    styles.detailItem

                  }

                >



                  <div

                    className={

                      styles.detailIcon

                    }

                  >

                    <Users size={16} />

                  </div>



                  <div>



                    <span>

                      Team

                    </span>



                    <strong>

                      {userTeam}

                    </strong>



                  </div>



                </div>



                {/* ROLE */}



                <div

                  className={

                    styles.detailItem

                  }

                >



                  <div

                    className={

                      styles.detailIcon

                    }

                  >

                    <ShieldCheck

                      size={16}

                    />

                  </div>



                  <div>



                    <span>

                      Role

                    </span>



                    <strong>

                      {roleLabel} Member

                    </strong>



                  </div>



                </div>



              </div>



              {/* TEAM CARD */}



              <div

                className={

                  styles.teamCard

                }

              >



                <div

                  className={

                    styles.teamIcon

                  }

                >

                  <Users size={18} />

                </div>



                <div>



                  <strong>

                    {userTeam}

                  </strong>



                  <span>

                    12 team members

                  </span>



                </div>



                <span

                  className={

                    styles.teamArrow

                  }

                >

                  →

                </span>



              </div>



              {/* ACTIONS */}



              <div

                className={

                  styles.dropdownActions

                }

              >



                {/* VIEW PROFILE */}



                <button

                  type="button"

                  onClick={

                    handleProfile

                  }

                >



                  <User size={17} />



                  <span>

                    View Profile

                  </span>



                </button>



                {/* =================================================

                    ADMIN ONLY APPROVAL ACTIONS

                    Hidden completely for Alumni / Student.

                ================================================= */}



                {role === "ADMIN" && (

                  <div className={styles.adminApprovalActions}>



                    <button

                      type="button"

                      className={styles.adminApprovalButton}

                      onClick={handlePostApproval}

                    >

                      <FileCheck2 size={16} />

                      <span>Post Approval</span>

                    </button>



                    <button

                      type="button"

                      className={styles.adminApprovalButton}

                      onClick={handleAlumniApproval}

                    >

                      <UserCheck size={16} />

                      <span>Alumni Approval</span>

                    </button>



                  </div>

                )}



                {/* LOGOUT */}



                <button

                  type="button"

                  className={

                    styles.logout

                  }

                  onClick={

                    handleLogout

                  }

                >



                  <LogOut size={17} />



                  <span>

                    Logout

                  </span>



                </button>



              </div>



              {/* FOOTER */}



              <div

                className={

                  styles.dropdownFooter

                }

              >



                <span>

                  VEC CONNECT

                </span>



                <span>

                  v1.0

                </span>



              </div>



            </div>

          )}



        </div>



      </header>



      {/* =====================================================

          UPLOAD MODAL

          ORIGINAL UI KEPT

      ===================================================== */}



      {uploadOpen && (



        <div

          className={

            styles.uploadOverlay

          }

        >



          <div

            className={

              styles.uploadCard

            }

            ref={uploadRef}

          >



            {/* HEADER */}



            <div

              className={

                styles.uploadHeader

              }

            >



              <div>



                <span

                  className={

                    styles.uploadSmallTitle

                  }

                >

                  VEC CONNECT

                </span>



                <h2>

                  Create New Post

                </h2>



                <p>

                  Share an image or document

                  with your campus community.

                </p>



              </div>



              <button

                type="button"

                className={

                  styles.uploadClose

                }

                onClick={() =>

                  setUploadOpen(false)

                }

              >

                <X size={19} />

              </button>



            </div>



            {/* UPLOAD OPTIONS */}



            <div

              className={

                styles.uploadOptions

              }

            >



              {/* IMAGE */}



              <label

                className={

                  styles.uploadOption

                }

              >



                <input

                  type="file"

                  accept="image/*"

                  hidden

                />



                <div

                  className={

                    styles.uploadOptionIcon

                  }

                >

                  <ImageIcon

                    size={25}

                  />

                </div>



                <div>



                  <strong>

                    Upload Image

                  </strong>



                  <span>

                    JPG, PNG, WEBP

                  </span>



                </div>



                <UploadCloud

                  size={18}

                  className={

                    styles.uploadArrow

                  }

                />



              </label>



              {/* PDF */}



              <label

                className={

                  styles.uploadOption

                }

              >



                <input

                  type="file"

                  accept=".pdf,application/pdf"

                  hidden

                />



                <div

                  className={

                    styles.uploadOptionIcon

                  }

                >

                  <FileText

                    size={25}

                  />

                </div>



                <div>



                  <strong>

                    Upload PDF

                  </strong>



                  <span>

                    PDF documents

                  </span>



                </div>



                <UploadCloud

                  size={18}

                  className={

                    styles.uploadArrow

                  }

                />



              </label>



            </div>



            {/* FOOTER */}



            <div

              className={

                styles.uploadFooter

              }

            >



              <span>

                Maximum file size: 10 MB

              </span>



              <button

                type="button"

                className={

                  styles.cancelButton

                }

                onClick={() =>

                  setUploadOpen(false)

                }

              >

                Cancel

              </button>



            </div>



          </div>



        </div>

      )}



    </>

  );

};



export default Navbar;