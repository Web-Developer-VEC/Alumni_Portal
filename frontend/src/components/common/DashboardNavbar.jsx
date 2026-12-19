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
import { getAlumniMembers } from "../../api/alumni";
import { getAllEvents } from "../../api/event";
import { getGalleries } from "../../api/gallery";

import styles from "./DashboardNavbar.module.css";



const Navbar = () => {

  /* =========================================================

     STATES

  ========================================================= */



  const [profileOpen, setProfileOpen] = useState(false);

  const [searchFocused, setSearchFocused] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeSearchIndex, setActiveSearchIndex] = useState(-1);
  const [liveMembers, setLiveMembers] = useState([]);
  const [membersSearching, setMembersSearching] = useState(false);
  const [globalSearchData, setGlobalSearchData] = useState({
    members: [],
    events: [],
    galleries: [],
    posts: [],
    notifications: [],
    loaded: false,
    loading: false,
  });
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [navProfile, setNavProfile] = useState(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);



  const profileRef = useRef(null);

  const uploadRef = useRef(null);
  const searchRef = useRef(null);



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
    navProfile?.email ||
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

  const userBatch =
    navProfile?.batch ||
    navProfile?.alumniProfile?.batch ||
    user?.batch ||
    user?.batchName ||
    "Not specified";

  const userDesignation =
    navProfile?.designation ||
    navProfile?.alumniProfile?.designation ||
    user?.designation ||
    navProfile?.currentStatus ||
    user?.currentStatus ||
    "Not specified";

  const userJobPosition =
    navProfile?.designation ||
    navProfile?.alumniProfile?.designation ||
    user?.jobPosition ||
    user?.job_position ||
    user?.designation ||
    "Not specified";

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

      if (
        searchRef.current &&
        !searchRef.current.contains(event.target)
      ) {
        setSearchFocused(false);
        setActiveSearchIndex(-1);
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

  // Debounce search query to avoid unnecessary API calls
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setDebouncedQuery("");
      setActiveSearchIndex(-1);
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
      setActiveSearchIndex(-1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Lazy-load global searchable datasets once when search is focused
  useEffect(() => {
    if (!searchFocused || globalSearchData.loaded || globalSearchData.loading) return;
    const token = getToken();
    if (!token) return;

    let active = true;
    setGlobalSearchData((prev) => ({ ...prev, loading: true }));

    Promise.allSettled([
      getAlumniMembers({ page: 1, limit: 100 }),
      getAllEvents(),
      getGalleries(),
      api.get("/posts/feed", { params: { page: 1, limit: 30 } }),
      fetchNotifications("all", 1, 20),
    ]).then(([membersRes, eventsRes, galleriesRes, postsRes, notifRes]) => {
      if (!active) return;

      const membersRaw =
        membersRes.status === "fulfilled"
          ? membersRes.value?.data || membersRes.value || []
          : [];
      const eventsRaw =
        eventsRes.status === "fulfilled"
          ? eventsRes.value?.events || eventsRes.value?.data || eventsRes.value || []
          : [];
      const galleriesRaw =
        galleriesRes.status === "fulfilled"
          ? galleriesRes.value?.galleries || galleriesRes.value?.data || galleriesRes.value || []
          : [];
      const postsRaw =
        postsRes.status === "fulfilled"
          ? postsRes.value?.data?.posts || postsRes.value?.data?.data || []
          : [];
      const notifRaw =
        notifRes.status === "fulfilled"
          ? notifRes.value?.notifications || notifRes.value?.data || []
          : [];

      setGlobalSearchData({
        members: Array.isArray(membersRaw) ? membersRaw : [],
        events: Array.isArray(eventsRaw) ? eventsRaw : [],
        galleries: Array.isArray(galleriesRaw) ? galleriesRaw : [],
        posts: Array.isArray(postsRaw) ? postsRaw : [],
        notifications: Array.isArray(notifRaw) ? notifRaw : [],
        loaded: true,
        loading: false,
      });
    });

    return () => {
      active = false;
    };
  }, [searchFocused, globalSearchData.loaded, globalSearchData.loading]);

  // Debounced backend member search for large directories
  useEffect(() => {
    const token = getToken();
    if (!token || !searchFocused || debouncedQuery.length < 2) {
      setLiveMembers([]);
      setMembersSearching(false);
      return;
    }

    let active = true;
    setMembersSearching(true);
    getAlumniMembers({ search: debouncedQuery, page: 1, limit: 8 })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setLiveMembers(list);
      })
      .catch(() => {
        if (active) setLiveMembers([]);
      })
      .finally(() => {
        if (active) setMembersSearching(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, searchFocused]);

  const normalizedQuery = debouncedQuery.trim().toLowerCase();

  const scoreMatch = (fields, q) => {
    const tokens = q.split(/\s+/).filter(Boolean);
    if (!tokens.length) return 0;
    const lowerFields = fields.filter(Boolean).map((f) => String(f).toLowerCase());
    if (!lowerFields.length) return 0;
    const joined = lowerFields.join(" ");
    if (!tokens.every((t) => joined.includes(t))) return 0;
    let best = 1;
    for (const val of lowerFields) {
      if (val === q) return 4;
      if (val.startsWith(q)) best = Math.max(best, 3);
      else if (val.includes(q)) best = Math.max(best, 2);
    }
    return best;
  };

  const navigateFromSearch = (targetPath, state = undefined) => {
    setProfileOpen(false);
    setSearchFocused(false);
    setSearchQuery("");
    setDebouncedQuery("");
    setActiveSearchIndex(-1);
    navigate(targetPath, state ? { state } : undefined);
  };

  const mergedMembers = (() => {
    const map = new Map();
    [...liveMembers, ...globalSearchData.members].forEach((m) => {
      const key = m?._id || m?.id || m?.email || m?.name;
      if (key && !map.has(String(key))) {
        map.set(String(key), m);
      }
    });
    return Array.from(map.values());
  })();

  const memberSearchResults = normalizedQuery
    ? mergedMembers
        .map((m) => {
          const name = m.fullName || m.name || m.email || "";
          const fields = [
            name,
            m.email,
            m.department,
            m.batch,
            m.company,
            m.designation,
            m.role,
          ];
          return { item: m, score: scoreMatch(fields, normalizedQuery) };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((x) => x.item)
    : [];

  const eventSearchResults = normalizedQuery
    ? globalSearchData.events
        .map((ev) => {
          const fields = [
            ev.title,
            ev.description,
            ev.venue,
            ev.location,
            ev.category,
            ev.organizer,
            ev.date,
          ];
          return { item: ev, score: scoreMatch(fields, normalizedQuery) };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((x) => x.item)
    : [];

  const postSearchResults = normalizedQuery
    ? globalSearchData.posts
        .map((p) => {
          const fields = [
            p.role,
            p.title,
            p.jobTitle,
            p.company,
            p.content,
            p.description,
            p.location,
            p.author?.name,
            p.author?.fullName,
            p.postedBy?.name,
            ...(Array.isArray(p.skills) ? p.skills : []),
          ];
          return { item: p, score: scoreMatch(fields, normalizedQuery) };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((x) => x.item)
    : [];

  const announcementSearchResults = normalizedQuery
    ? globalSearchData.notifications
        .map((n) => ({
          item: n,
          score: scoreMatch([n.title, n.message, n.type], normalizedQuery),
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 2)
        .map((x) => x.item)
    : [];

  const gallerySearchResults = normalizedQuery
    ? globalSearchData.galleries
        .map((g) => {
          const imageFields = Array.isArray(g.images)
            ? g.images.flatMap((img) => [img.caption, img.title, img.imageUrl])
            : [];
          const fields = [g.caption, g.title, g.description, ...imageFields];
          return { item: g, score: scoreMatch(fields, normalizedQuery) };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((x) => x.item)
    : [];

  const navSearchResults = normalizedQuery
    ? visibleNavigationItems
        .filter((item) =>
          scoreMatch([item.label, item.id, item.path], normalizedQuery) > 0
        )
        .slice(0, 2)
    : [];

  const flatSearchResults = [
    ...memberSearchResults.map((m, idx) => {
      const mRole = String(m.role || "").toUpperCase();
      const memberName = m.fullName || m.name || m.email || "Member";
      const memberId = m._id || m.id || m.userId;
      const thumb = m.profilePic || m.profilePhoto || m.avatar || "";
      const subtitle =
        mRole === "STUDENT"
          ? [m.department, m.batch].filter(Boolean).join(" • ") || "Student"
          : [m.company, m.designation, m.batch].filter(Boolean).join(" • ") || "Alumni";
      return {
        key: `member-${memberId || idx}`,
        category: mRole === "STUDENT" ? "Student" : "Alumni",
        title: memberName,
        subtitle,
        thumb,
        icon: Users,
        onSelect: () =>
          memberId
            ? navigateFromSearch(`${basePath}/profile/${encodeURIComponent(memberId)}`, {
                member: m,
              })
            : navigateFromSearch(
                `${basePath}/members?name=${encodeURIComponent(m.fullName || m.name || "")}&email=${encodeURIComponent(m.email || "")}`,
                { openProfile: m }
              ),
      };
    }),
    ...eventSearchResults.map((ev, idx) => {
      const evId = ev._id || ev.id;
      const evDate = ev.date
        ? new Date(ev.date).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "";
      const thumb = ev.image || ev.coverImage || ev.banner || "";
      return {
        key: `event-${evId || idx}`,
        category: "Event",
        title: ev.title || "Event",
        subtitle: [evDate, ev.venue || ev.location || ev.category].filter(Boolean).join(" • ") || "Event",
        thumb,
        icon: Calendar,
        onSelect: () =>
          navigateFromSearch(
            evId
              ? `${basePath}/events/${encodeURIComponent(evId)}`
              : `${basePath}/events?search=${encodeURIComponent(ev.title || debouncedQuery)}`,
            evId ? { event: ev } : undefined
          ),
      };
    }),
    ...gallerySearchResults.map((g, idx) => {
      const gId = g._id || g.id;
      const firstImg = Array.isArray(g.images) ? g.images[0] : null;
      const thumb = firstImg?.imageUrl || g.cover || "";
      return {
        key: `gallery-${gId || idx}`,
        category: "Gallery",
        title: g.caption || g.title || "Gallery Album",
        subtitle: Array.isArray(g.images) ? `${g.images.length} photos` : "Gallery",
        thumb,
        icon: Images,
        onSelect: () =>
          navigateFromSearch(
            gId
              ? `${basePath}/gallery?albumId=${encodeURIComponent(gId)}`
              : `${basePath}/gallery?search=${encodeURIComponent(g.caption || g.title || debouncedQuery)}`
          ),
      };
    }),
    ...postSearchResults.map((p, idx) => {
      const postLabel = p.role || p.jobTitle || p.title || p.company || "Post";
      const postId = p._id || p.id || "";
      const thumb = p.author?.profilePic || p.author?.avatar || "";
      return {
        key: `post-${postId || idx}`,
        category: "Post",
        title: postLabel,
        subtitle:
          [p.company, p.author?.fullName || p.author?.name || p.postedBy?.name]
            .filter(Boolean)
            .join(" • ") || "Post",
        thumb,
        icon: FileText,
        onSelect: () =>
          navigateFromSearch(
            `${basePath}?search=${encodeURIComponent(postLabel)}${postId ? `&postId=${encodeURIComponent(postId)}` : ""}`
          ),
      };
    }),
    ...announcementSearchResults.map((n, idx) => ({
      key: `notif-${n._id || n.id || idx}`,
      category: "Announcement",
      title: n.title || n.message || "Announcement",
      subtitle: n.message && n.title ? n.message : "Notification",
      thumb: "",
      icon: Bell,
      onSelect: () => navigateFromSearch(`${basePath}/notifications`),
    })),
    ...navSearchResults.map((item) => ({
      key: `nav-${item.id}`,
      category: "Page",
      title: item.label,
      subtitle: item.path,
      thumb: "",
      icon: item.icon,
      onSelect: () => handleSearchResult(item),
    })),
  ].slice(0, 20);

  const isSearchLoading =
    Boolean(searchQuery.trim()) &&
    (searchQuery.trim() !== debouncedQuery || globalSearchData.loading || membersSearching);

  const handleSearchKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      if (flatSearchResults.length > 0) {
        event.preventDefault();
        setSearchFocused(true);
        setActiveSearchIndex((prev) =>
          prev < flatSearchResults.length - 1 ? prev + 1 : 0
        );
      }
      return;
    }
    if (event.key === "ArrowUp") {
      if (flatSearchResults.length > 0) {
        event.preventDefault();
        setSearchFocused(true);
        setActiveSearchIndex((prev) =>
          prev > 0 ? prev - 1 : flatSearchResults.length - 1
        );
      }
      return;
    }
    if (event.key === "Enter") {
      if (flatSearchResults.length > 0) {
        event.preventDefault();
        const target =
          activeSearchIndex >= 0 && activeSearchIndex < flatSearchResults.length
            ? flatSearchResults[activeSearchIndex]
            : flatSearchResults[0];
        target.onSelect();
      }
      return;
    }
    if (event.key === "Escape") {
      setSearchFocused(false);
      setSearchQuery("");
      setDebouncedQuery("");
      setActiveSearchIndex(-1);
    }
  };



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
          ref={searchRef}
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
            placeholder="Search members, events, gallery, posts..."
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setSearchFocused(true);
            }}
            onFocus={() => setSearchFocused(true)}
            onKeyDown={handleSearchKeyDown}
          />

          {searchQuery && (
            <button
              type="button"
              className={styles.searchClearBtn}
              aria-label="Clear search"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setSearchQuery("");
                setDebouncedQuery("");
                setActiveSearchIndex(-1);
              }}
            >
              <X size={14} />
            </button>
          )}

          {searchFocused && (
            <div className={styles.searchResults}>
              {!searchQuery.trim() ? (
                <div className={styles.noSearchResults}>
                  Type a name, event, post, announcement, or page to search
                </div>
              ) : isSearchLoading && flatSearchResults.length === 0 ? (
                <div className={styles.noSearchResults}>Searching...</div>
              ) : flatSearchResults.length > 0 ? (
                <>
                  <div className={styles.searchResultsTitle}>
                    {isSearchLoading ? "Searching..." : "Search Results"}
                  </div>
                  {flatSearchResults.map((result, idx) => {
                    const ResultIcon = result.icon;
                    const isActive = idx === activeSearchIndex;
                    return (
                      <button
                        key={result.key}
                        type="button"
                        className={`${styles.searchResultItem} ${
                          isActive ? styles.searchResultItemActive : ""
                        }`}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveSearchIndex(idx)}
                        onClick={result.onSelect}
                      >
                        <span className={styles.searchResultIcon}>
                          {result.thumb ? (
                            <img
                              src={result.thumb}
                              alt=""
                              className={styles.searchResultThumb}
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          ) : (
                            <ResultIcon size={17} strokeWidth={2} />
                          )}
                        </span>
                        <span className={styles.searchResultText}>
                          <strong>{result.title}</strong>
                          <small>{result.subtitle}</small>
                        </span>
                        <span className={styles.searchResultBadge}>
                          {result.category}
                        </span>
                      </button>
                    );
                  })}
                </>
              ) : (
                <div className={styles.noSearchResults}>
                  No results found for "{searchQuery.trim()}"
                </div>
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



              <div className={styles.profileDetails}>
                {/* EMAIL */}
                <div className={styles.detailItem}>
                  <div className={styles.detailIcon}>
                    <Mail size={16} />
                  </div>
                  <div>
                    <span>Email</span>
                    <strong>{userEmail}</strong>
                  </div>
                </div>

                {/* BATCH (Student & Alumni only) */}
                {(role === "STUDENT" || role === "ALUMNI") && (
                  <div className={styles.detailItem}>
                    <div className={styles.detailIcon}>
                      <Calendar size={16} />
                    </div>
                    <div>
                      <span>Batch</span>
                      <strong>{userBatch}</strong>
                    </div>
                  </div>
                )}

                {/* DESIGNATION (Student) / JOB POSITION (Alumni) */}
                {role === "STUDENT" && (
                  <div className={styles.detailItem}>
                    <div className={styles.detailIcon}>
                      <UserCheck size={16} />
                    </div>
                    <div>
                      <span>Designation</span>
                      <strong>{userDesignation}</strong>
                    </div>
                  </div>
                )}

                {role === "ALUMNI" && (
                  <div className={styles.detailItem}>
                    <div className={styles.detailIcon}>
                      <UserCheck size={16} />
                    </div>
                    <div>
                      <span>Job Position</span>
                      <strong>{userJobPosition}</strong>
                    </div>
                  </div>
                )}

                {/* ROLE */}
                <div className={styles.detailItem}>
                  <div className={styles.detailIcon}>
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <span>Role</span>
                    <strong>{roleLabel}</strong>
                  </div>
                </div>
              </div>



              {/* TEAM CARD */}



              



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