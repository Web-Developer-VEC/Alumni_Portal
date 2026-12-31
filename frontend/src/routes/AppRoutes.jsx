import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { getToken, getRole, getUser } from "../api/session";

import LandingPage from "../pages/Landing/LandingPage";
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";

import AdminLayout from "../layouts/AdminLayout";
import AlumniLayout from "../layouts/AlumniLayout";
import StudentLayout from "../layouts/StudentLayout";
import NotFound from "../components/common/NotFound";

const AlumniJobFeed = lazy(() => import("../pages/posts/PostDetails"));
const UploadPost = lazy(() => import("../pages/posts/uploadpost"));
const FeedbackForm = lazy(() => import("../pages/feedback/FeedbackForm"));
const Profile = lazy(() => import("../pages/common/Profile"));
const AlumniApproval = lazy(() => import("../pages/admin/AlumniApproval"));
const PostApproval = lazy(() => import("../pages/admin/PostApproval"));
const AdminDashboard = lazy(() => import("../pages/admin/AdminDashboard"));
const Members = lazy(() => import("../pages/common/Members"));
const Gallery = lazy(() => import("../pages/common/Gallery"));
const Notifications = lazy(() => import("../pages/common/Notifications"));
const Messages = lazy(() => import("../pages/common/Messages"));
const Events = lazy(() => import("../pages/events/event"));
const EventDetails = lazy(() => import("../pages/events/eventdetails"));
const Mentorship = lazy(() => import("../pages/alumni/Mentorship"));

// import FeedbackForm from "../pages/feedback/FeedbackForm"; 
const ProtectedRoute = ({ allowedRole, children }) => {
    const navigate = useNavigate();
    const token = getToken();

    useEffect(() => {
        const onStorage = (e) => {
            if (e.key === "token" && !e.newValue) {
                navigate("/", { replace: true });
            }
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, [navigate]);

    if (!token) {
        return <Navigate to="/" replace />;
    }

    const user = getUser();
    const role = String(getRole() || user?.role || "").toUpperCase();
    if (allowedRole && role && role !== allowedRole) {
        const home =
            role === "ADMIN"
                ? "/admin"
                : role === "ALUMNI"
                  ? "/alumni"
                  : "/student";
        return <Navigate to={home} replace />;
    }

    return children;
};

const ROUTE_TITLES = {
    "/": "VEC Connect | VEC Alumni Portal",
    "/login": "Login | VEC Connect",
    "/register": "Register | VEC Connect",
    "/feedback": "Feedback | VEC Connect",
};

function RouteTitleUpdater() {
    const { pathname, hash } = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        if (!Capacitor.isNativePlatform()) return;
        const listenerPromise = CapApp.addListener("appUrlOpen", async ({ url }) => {
            if (!url || !url.startsWith("org.vec.alumniconnect://auth")) return;
            await Browser.close().catch(() => {});
            const query = url.split("?")[1] || "";
            navigate(`/login${query ? `?${query}` : ""}`, { replace: true });
        });
        return () => {
            listenerPromise.then((h) => h.remove()).catch(() => {});
        };
    }, [navigate]);

    useEffect(() => {
        if (!Capacitor.isNativePlatform()) return;
        const backHandle = CapApp.addListener("backButton", ({ canGoBack }) => {
            const rootPaths = ["/student", "/alumni", "/admin/dashboard", "/admin", "/login", "/"];
            if (canGoBack && !rootPaths.includes(pathname)) {
                navigate(-1);
            } else {
                CapApp.minimizeApp().catch(() => {});
            }
        });
        return () => {
            backHandle.then((h) => h.remove()).catch(() => {});
        };
    }, [navigate, pathname]);

    useEffect(() => {
        if (hash) return;
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
    }, [pathname, hash]);

    useEffect(() => {
        const ROUTE_DESCRIPTIONS = {
            "/": "VEC Connect is the official Velammal Engineering College Alumni Portal connecting alumni, students, mentorship, careers, and campus events.",
            "/login": "Sign in to VEC Connect — Velammal Engineering College Alumni Portal.",
            "/register": "Join the Velammal Engineering College Alumni Network on VEC Connect.",
            "/feedback": "Share your feedback with the VEC Connect Alumni Portal team.",
        };

        const canonicalUrl = `https://vecconnect.duckdns.org${pathname === "/" ? "/" : pathname}`;
        const canonicalEl = document.querySelector('link[rel="canonical"]');
        if (canonicalEl) canonicalEl.setAttribute("href", canonicalUrl);

        const descEl = document.querySelector('meta[name="description"]');
        if (descEl && ROUTE_DESCRIPTIONS[pathname]) {
            descEl.setAttribute("content", ROUTE_DESCRIPTIONS[pathname]);
        }

        if (ROUTE_TITLES[pathname]) {
            document.title = ROUTE_TITLES[pathname];
            return;
        }
        const segments = pathname.split("/").filter(Boolean);
        const section = segments[1] || "";
        const map = {
            "": "Home Feed | VEC Connect",
            members: "Alumni Directory | VEC Connect",
            gallery: "Gallery | VEC Connect",
            events: "Events | VEC Connect",
            profile: "Profile | VEC Connect",
            notifications: "Notifications | VEC Connect",
            messages: "Messages | VEC Connect",
            createpost: "Create Post | VEC Connect",
            mentor: "Mentorship | VEC Connect",
            "alumni-approval": "Alumni Approvals | VEC Connect",
            "post-approval": "Post Approvals | VEC Connect",
            dashboard: "Admin Dashboard | VEC Connect",
        };
        if (section === "events" && segments[2]) {
            return; // EventDetails sets the specific event title
        }
        document.title = map[section] || "VEC Connect | Alumni Portal";
    }, [pathname]);

    return null;
}

const getRoleHomePath = (role) => {
    const r = String(role || "").toUpperCase();
    if (r === "ADMIN") return "/admin/dashboard";
    if (r === "ALUMNI") return "/alumni";
    return "/student";
};

const RootRoute = () => {
    const token = getToken();
    const role = getRole() || getUser()?.role;

    if (token && role) {
        return <Navigate to={getRoleHomePath(role)} replace />;
    }

    if (Capacitor.isNativePlatform()) {
        return <Navigate to="/login" replace />;
    }

    return <LandingPage />;
};

function AppRoute() {
    return (
        <>
        <RouteTitleUpdater />
        <Suspense
            fallback={
                <div
                    style={{
                        minHeight: "50vh",
                        display: "grid",
                        placeItems: "center",
                        color: "#7d6f6b",
                        fontSize: "14px",
                    }}
                >
                    Loading...
                </div>
            }
        >
        <Routes>
            <Route path="/" element={<RootRoute />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/feedback" element={<FeedbackForm />} /> 
            
      

            <Route
                path="/student"
                element={
                    <ProtectedRoute allowedRole="STUDENT">
                        <StudentLayout />
                    </ProtectedRoute>
                }
            >
                <Route index element={<AlumniJobFeed />} />
                <Route path="members" element={<Members />} />
                <Route path="gallery" element={<Gallery />}/>
                <Route path="events" element={<Events />} />
                <Route path="events/:id" element={<EventDetails />} />
                <Route path="profile" element={<Profile/>}/>
                <Route path="profile/:id" element={<Profile/>}/>
                <Route path="notifications" element={<Notifications />} />
                <Route path="messages" element={<Messages />} />
            </Route >

            <Route
                path="/admin"
                element={
                    <ProtectedRoute allowedRole="ADMIN">
                        <AdminLayout />
                    </ProtectedRoute>
                }
            >
                <Route index element={<AlumniJobFeed />} />
                <Route path="gallery" element={<Gallery />}/>
                <Route path="members" element={<Members />} />
                <Route path="alumni-approval" element={<AlumniApproval />} />
                <Route path="post-approval" element={<PostApproval />} />
                <Route path="dashboard" element={<AdminDashboard />} />
                <Route path="events" element={<Events />} />
                <Route path="events/:id" element={<EventDetails />} />
                <Route path="profile" element={<Profile/>}/>
                <Route path="profile/:id" element={<Profile/>}/>
                <Route path="notifications" element={<Notifications />} />
            </Route>

            <Route
                path="/alumni"
                element={
                    <ProtectedRoute allowedRole="ALUMNI">
                        <AlumniLayout />
                    </ProtectedRoute>
                }
            >
                <Route index element={<AlumniJobFeed />} />
                <Route path="createpost" element={<UploadPost />} />
                <Route path="gallery" element={<Gallery />}/>
                <Route path="members" element={<Members />} />
                <Route path="events" element={<Events />} />
                <Route path="events/:id" element={<EventDetails />} />
                <Route path="mentor" element={<Mentorship />} />
                <Route path="profile" element={<Profile/>}/>
                <Route path="profile/:id" element={<Profile/>}/>
                <Route path="notifications" element={<Notifications />} />
                <Route path="messages" element={<Messages />} />
                
            </Route>
            
            <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
        </>
    );
}

export default AppRoute;