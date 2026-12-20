import React, { useEffect, useState } from "react";
import VecLogo from "../../assets/VEC_Logo.png";
import {
    loginUser,
    googleSignup,
} from "../../api/auth";
import { setSession } from "../../api/session";
import { getLandingData, getCachedLandingData } from "../../api/landing";
import {
    User,
    Lock,
    Eye,
    EyeOff,
    LogIn,
    ChevronLeft,
    ChevronRight,
    Globe2,
    BriefcaseBusiness,
    BarChart3,
    Users,
} from "lucide-react";

import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";

import styles from "./Login.module.css";
import { SkeletonBox, SkeletonCircle } from "../../components/common/Skeleton";


function Login() {
    const navigate = useNavigate();
    const location = useLocation();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [searchParams, setSearchParams] = useSearchParams();
    const [loginError, setLoginError] = useState("");
    const [googleError, setGoogleError] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    // This represents the ACTIVE / CENTER card.
    const [activeIndex, setActiveIndex] = useState(2);

    const [isHovered, setIsHovered] = useState(false);
    const cachedLanding = React.useMemo(() => getCachedLandingData(), []);
    const cachedAlumni = React.useMemo(
        () => (Array.isArray(cachedLanding?.showcaseAlumni) ? cachedLanding.showcaseAlumni.slice(0, 8) : []),
        [cachedLanding]
    );
    const [alumniList, setAlumniList] = useState(cachedAlumni);
    const [landingStats, setLandingStats] = useState(cachedLanding?.stats || null);
    const [alumniLoading, setAlumniLoading] = useState(cachedAlumni.length === 0);

    useEffect(() => {
        let mounted = true;
        getLandingData()
            .then((data) => {
                if (!mounted) return;
                const payload = data?.data || data;
                if (payload?.stats) {
                    setLandingStats(payload.stats);
                }
                const list =
                    Array.isArray(payload?.showcaseAlumni) && payload.showcaseAlumni.length > 0
                        ? payload.showcaseAlumni.slice(0, 8)
                        : [];
                if (list.length > 0) {
                    setAlumniList(list);
                    setActiveIndex((idx) => idx % list.length);
                }
            })
            .catch(() => {})
            .finally(() => {
                if (mounted) setAlumniLoading(false);
            });
        return () => {
            mounted = false;
        };
    }, []);


    /*
     * Move carousel forward.
     */
    const nextSlide = () => {
        if (alumniList.length === 0) return;
        setActiveIndex((current) => {
            const safe = Number.isFinite(current) ? current : 0;
            return (safe + 1) % alumniList.length;
        });
    };


    /*
     * Move carousel backward.
     */
    const previousSlide = () => {
        if (alumniList.length === 0) return;
        setActiveIndex((current) => {
            const safe = Number.isFinite(current) ? current : 0;
            return (safe - 1 + alumniList.length) % alumniList.length;
        });
    };


    /*
     * Automatically move every 3 seconds when visible and not hovered.
     */
    useEffect(() => {
        if (isHovered || alumniList.length === 0) return;

        const timer = setInterval(() => {
            if (typeof document !== "undefined" && document.hidden) return;
            setActiveIndex((current) => {
                const safe = Number.isFinite(current) ? current : 0;
                return (safe + 1) % alumniList.length;
            });
        }, 3000);

        return () => clearInterval(timer);
    }, [isHovered, alumniList.length]);

    useEffect(() => {
        const error = searchParams.get("error");
        const statusParam = searchParams.get("status");
        const token = searchParams.get("token");
        const refreshToken = searchParams.get("refreshToken");

        if (statusParam === "PENDING" || statusParam === "REJECTED") {
            navigate("/register", {
                replace: true,
                state: {
                    registrationStatus: {
                        status: statusParam === "REJECTED" ? "rejected" : "pending",
                        email: searchParams.get("email") || "",
                        reason: searchParams.get("reason") || "",
                        referenceId: searchParams.get("ref") || "—",
                        firstName: searchParams.get("name") || "",
                    },
                },
            });
            return;
        }

        // Google login failed
        if (error) {
            setGoogleError(error);

            const params = new URLSearchParams(searchParams);
            params.delete("error");

            setSearchParams(params, { replace: true });
            return;
        }

        // Google login successful
        if (token) {
            try {
                // Decode JWT payload (base64url -> base64)
                const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
                const payload = JSON.parse(atob(base64));

                const role = (payload.role || "").toUpperCase();

                if (!role) {
                    console.error("Role missing from Google token");
                    setGoogleError("Unable to determine your account role.");
                    return;
                }

                // Store Google login session
                setSession({
                    token,
                    refreshToken,
                    role,
                    user: {
                        id: payload.id,
                        displayName: payload.displayName,
                        email: payload.email,
                        photo: payload.photo,
                        role: payload.role,
                    },
                });

                // Remove token from URL
                const params = new URLSearchParams(searchParams);
                params.delete("token");
                params.delete("refreshToken");

                setSearchParams(params, { replace: true });

                // Redirect based on role
                switch (role) {
                    case "STUDENT":
                        navigate("/student");
                        break;

                    case "ADMIN":
                        navigate("/admin");
                        break;

                    case "ALUMNI":
                        navigate("/alumni");
                        break;

                    default:
                        setGoogleError("Invalid user role.");
                        break;
                }
            } catch (error) {
                console.error("Google token processing failed:", error);
                setGoogleError("Unable to complete Google login.");
            }
        }
    }, [searchParams, setSearchParams, navigate]);



    /*
     * Keyboard navigation.
     */
    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === "ArrowRight") {
                nextSlide();
            }

            if (event.key === "ArrowLeft") {
                previousSlide();
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, []);


    /*
     * Get circular distance from active card.
     *
     * Example:
     *
     *              -2   -1   0   +1   +2
     *              far  left C  right far
     */
    const getRelativePosition = (index) => {
        let difference = index - activeIndex;

        if (difference > alumniList.length / 2) {
            difference -= alumniList.length;
        }

        if (difference < -alumniList.length / 2) {
            difference += alumniList.length;
        }

        return difference;
    };


    /*
     * Only render the cards that should actually be visible.
     */
    const visibleCards = alumniList.filter((_, index) => {
        const position = getRelativePosition(index);

        return position >= -2 && position <= 2;
    });


    /*
     * Login handler.
     */
    const handleLogin = async (event) => {
        event.preventDefault();

        if (!username.trim()) {
            setLoginError("Please enter your username");
            return;
        }

        if (!password.trim()) {
            setLoginError("Please enter your password");
            return;
        }

        try {
            const data = await loginUser({
                username,
                password,
            });

            console.log("Login response:", data);

            const token = data.token;
            const user = data.user;
            // Get role from backend response
            const role = (
                data.role ||
                data.user?.role ||
                ""
            ).toUpperCase();

            if (!token) {
                toast.error("Login successful, but authentication token is missing.");
                return;
            }

            if (!role) {
                toast.error("Login successful, but user role is missing.");
                console.error("Role missing from login response:", data);
                return;
            }

            // Store login session
            setSession({
                token,
                refreshToken: data.refreshToken,
                role,
                user,
            });

            toast.success("Login successful");

            // Redirect according to role
            switch (role) {
                case "STUDENT":
                    navigate("/student");
                    break;

                case "ADMIN":
                    navigate("/admin");
                    break;

                case "ALUMNI":
                    navigate("/alumni");
                    break;

                default:
                    toast.error("Invalid user role.");
                    console.error("Unknown role:", role);
                    break;
            }

        } catch (error) {
            console.error(
                "Login failed:",
                error.response?.data || error
            );
            // User is pending / rejected or not registered
            if (error.response?.status === 403) {
                const errData = error.response?.data || {};
                if (errData.status === "PENDING" || errData.status === "REJECTED") {
                    navigate("/register", {
                        state: {
                            registrationStatus: {
                                status: errData.status === "REJECTED" ? "rejected" : "pending",
                                email: errData.email || username,
                                reason: errData.reason || "",
                                referenceId: errData.referenceId || "—",
                                firstName: errData.firstName || "",
                            },
                        },
                    });
                    return;
                }
                navigate("/register", {
                    state: {
                        username: username,
                    },
                });

                return;
            }
            const message =
                error.response?.data?.message ||
                error.response?.data?.detail ||
                "Invalid username or password.";

            setLoginError(message);
        }
    };
    const handleGoogleSignup = async () => {
        try {
            const data = await googleSignup();

            console.log("Google signup:", data);
        } catch (error) {
            console.error("Google signup failed:", error);

            setGoogleError(
                error.response?.data?.message ||
                error.response?.data?.detail ||
                "Google signup failed"
            );
        }
    };


    return (
        <div className={styles["login-page"]}>

            {/* =========================================
                BACKGROUND DECORATION
            ========================================== */}

            <div className={`${styles["background-circle"]} ${styles["circle-one"]}`}></div>
            <div className={`${styles["background-circle"]} ${styles["circle-two"]}`}></div>


            <div className={styles["login-container"]}>

                {/* =========================================
                    LEFT SIDE
                ========================================== */}

                <section className={styles["alumni-section"]}>

                    {/* BRAND */}
                    <div className={styles["college-brand"]}>

                        <div className={styles["brand-symbol"]}>
                            <img src={VecLogo} alt="VEC" />
                        </div>

                        <div className={styles["brand-text"]}>
                            <h2>VEC <span>CONNECT</span></h2>
                        </div>

                    </div>


                    {/* HEADING */}
                    <div className={styles["alumni-heading"]}>

                        <h1>
                            Our <span>Alumni</span>
                        </h1>

                        <p className={styles["heading-subtitle"]}>
                            Different Paths. A Stronger Tomorrow.
                        </p>

                        <div className={styles["heading-line"]}>
                            <span></span>
                            <span></span>
                        </div>

                        <p className={styles["heading-description"]}>
                            From classrooms to global opportunities, our alumni
                            continue to make a difference.
                            <br />
                            You are a part of a legacy that inspires many.
                        </p>

                    </div>


                    {/* =========================================
                        ALUMNI CAROUSEL
                    ========================================== */}

                    <div
                        className={styles["alumni-carousel-wrapper"]}
                        onMouseEnter={() => setIsHovered(true)}
                        onMouseLeave={() => setIsHovered(false)}
                    >

                        <button
                            type="button"
                            className={`${styles["carousel-arrow"]} ${styles["carousel-arrow-left"]}`}
                            onClick={previousSlide}
                            aria-label="Previous alumni"
                        >
                            <ChevronLeft size={25} strokeWidth={2.2} />
                        </button>


                        <div className={styles["alumni-carousel"]}>
                            {alumniList.length === 0 && alumniLoading ? (
                                <div
                                    className={`${styles["alumni-card"]} ${styles["card-active"]}`}
                                    style={{
                                        display: "flex",
                                        flexDirection: "column",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 12,
                                        padding: 16,
                                        background: "#fff",
                                    }}
                                >
                                    <SkeletonCircle size={74} />
                                    <SkeletonBox width="70%" height={14} />
                                    <SkeletonBox width="52%" height={11} />
                                </div>
                            ) : (
                                visibleCards.map((person) => {
                                const position = getRelativePosition(alumniList.indexOf(person));
                                let cardClass = styles["alumni-card"];

                                if (position === -2) {
                                    cardClass = `${styles["alumni-card"]} ${styles["card-left-far"]}`;
                                } else if (position === -1) {
                                    cardClass = `${styles["alumni-card"]} ${styles["card-left"]}`;
                                } else if (position === 0) {
                                    cardClass = `${styles["alumni-card"]} ${styles["card-active"]}`;
                                } else if (position === 1) {
                                    cardClass = `${styles["alumni-card"]} ${styles["card-right"]}`;
                                } else if (position === 2) {
                                    cardClass = `${styles["alumni-card"]} ${styles["card-right-far"]}`;
                                }


                                return (

                                    <article
                                        key={person.id}
                                        className={cardClass}
                                        onClick={() => {
                                            const idx = alumniList.indexOf(person);
                                            if (idx >= 0) setActiveIndex(idx);
                                        }}
                                    >

                                        {/* IMAGE */}
                                        <div className={styles["alumni-card-image"]}>

                                            <img
                                                src={person.image}
                                                alt={person.name}
                                            />

                                            <div className={styles["image-overlay"]}></div>
                                        </div>


                                        {/* INFORMATION */}
                                        <div className={styles["alumni-card-content"]}>

                                            <h3>{person.name}</h3>

                                            <p className={styles["alumni-role"]}>
                                                {person.role}
                                            </p>

                                            <p className={styles["alumni-company"]}>
                                                {person.company}
                                            </p>

                                            <div className={styles["card-accent"]}></div>

                                        </div>

                                    </article>
                                );
                            })
                            )}

                        </div>


                        <button
                            type="button"
                            className={`${styles["carousel-arrow"]} ${styles["carousel-arrow-right"]}`}
                            onClick={nextSlide}
                            aria-label="Next alumni"
                        >
                            <ChevronRight size={25} strokeWidth={2.2} />
                        </button>

                    </div>


                    {/* CAROUSEL INDICATORS */}

                    <div className={styles["carousel-indicators"]}>

                        {alumniList.map((person, index) => (
                            <button
                                type="button"
                                key={person.id}
                                className={
                                    index === activeIndex
                                        ? `${styles["indicator"]} ${styles["active"]}`
                                        : styles["indicator"]
                                }
                                onClick={() => setActiveIndex(index)}
                                aria-label={`Show ${person.name}`}
                            />
                        ))}

                    </div>


                    {/* =========================================
                        STATS
                    ========================================== */}

                    <div className={styles["alumni-stats"]}>

                        <div className={styles["stat-item"]}>

                            <span className={styles["stat-icon-box"]} aria-hidden="true">
                                <Users size={19} />
                            </span>

                            <div>
                                <strong>
                                    {landingStats
                                        ? `${landingStats.alumniCount ?? 0}${landingStats.alumniSuffix || "+"}`
                                        : "—"}
                                </strong>
                                <span>Alumni Network</span>
                            </div>

                        </div>

                        <div className={styles["stat-divider"]}></div>

                        <div className={styles["stat-item"]}>

                            <span className={styles["stat-icon-box"]} aria-hidden="true">
                                <BriefcaseBusiness size={19} />
                            </span>

                            <div>
                                <strong>
                                    {landingStats?.companiesCount != null
                                        ? `${landingStats.companiesCount}+`
                                        : "—"}
                                </strong>
                                <span>Leading Companies</span>
                            </div>

                        </div>


                        <div className={styles["stat-divider"]}></div>


                        <div className={styles["stat-item"]}>

                            <span className={styles["stat-icon-box"]} aria-hidden="true">
                                <BarChart3 size={19} />
                            </span>

                            <div>
                                <strong>
                                    {landingStats?.opportunitiesCount != null
                                        ? `${landingStats.opportunitiesCount}+`
                                        : "—"}
                                </strong>
                                <span>Active Opportunities</span>
                            </div>

                        </div>

                    </div>

                </section>


                {/* =========================================
                    LOGIN SIDE
                ========================================== */}

                <section className={styles["login-section"]}>

                    <div className={styles["login-card"]}>

                        {/* LOGIN ICON */}

                        <div className={styles["login-icon"]}>
                            <User size={27} strokeWidth={1.8} />
                        </div>


                        <h2>ALUMNI PORTAL</h2>

                        <p className={styles["login-college"]}>
                            Velammal Engineering College
                        </p>


                        <div className={styles["login-divider"]}>
                            <span></span>
                            <b>◆</b>
                            <span></span>
                        </div>


                        {/* FORM */}

                        <form onSubmit={handleLogin}>

                            {/* GOOGLE SIGNUP */}
                            <button
                                type="button"
                                className={styles["google-button"]}
                                onClick={handleGoogleSignup}
                            >
                                <span className={styles["google-icon"]}>
                                    <svg
                                        width="19"
                                        height="19"
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
                                    >
                                        <path
                                            fill="#4285F4"
                                            d="M21.35 12.27c0-.68-.06-1.34-.18-1.97H12v3.73h5.23a4.47 4.47 0 0 1-1.94 2.94v2.45h3.14c1.84-1.69 2.92-4.18 2.92-7.15z"
                                        />

                                        <path
                                            fill="#34A853"
                                            d="M12 21.75c2.63 0 4.84-.87 6.45-2.33l-3.14-2.45c-.87.58-1.98.93-3.31.93-2.54 0-4.69-1.72-5.46-4.03H3.3v2.53A9.74 9.74 0 0 0 12 21.75z"
                                        />

                                        <path
                                            fill="#FBBC05"
                                            d="M6.54 13.87A5.86 5.86 0 0 1 6.23 12c0-.65.11-1.28.31-1.87V7.6H3.3A9.74 9.74 0 0 0 2.25 12c0 1.57.38 3.05 1.05 4.4l3.24-2.53z"
                                        />

                                        <path
                                            fill="#EA4335"
                                            d="M12 6.1c1.43 0 2.72.49 3.73 1.45l2.8-2.8C16.83 3.1 14.62 2.25 12 2.25A9.74 9.74 0 0 0 3.3 7.6l3.24 2.53C7.31 7.82 9.46 6.1 12 6.1z"
                                        />
                                    </svg>
                                </span>

                                <span>Continue with Google</span>
                            </button>
                            {googleError && (
                                <p className={styles["google-error"]}>
                                    {googleError}
                                </p>
                            )}
                            <br />
                            <button
                                type="button"
                                className={styles["google-button"]}
                            >
                                <span className={styles["google-icon"]}>
                                    <svg
                                        width="19"
                                        height="19"
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
                                    >
                                        <path
                                            fill="#0A66C2"
                                            d="M20.45 20.45h-3.56v-5.58c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.68H9.35V8.99h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.46v6.29zM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14zM7.12 20.45H3.56V8.99h3.56v11.46zM22.22 0H1.78C.8 0 0 .77 0 1.72v20.56C0 23.23.8 24 1.78 24h20.44c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0z"
                                        />
                                    </svg>
                                </span>
                                <span>Continue with LinkedIn</span>
                            </button>


                            {/* OR DIVIDER */}
                            <div className={styles["or-divider"]}>
                                <span></span>
                                <p>OR</p>
                                <span></span>
                            </div>


                            {/* USERNAME */}
                            <div className={styles["input-group"]}>
                                <label htmlFor="username">
                                    USERNAME
                                </label>

                                <div className={styles["input-wrapper"]}>
                                    <User
                                        className={styles["input-icon"]}
                                        size={19}
                                    />

                                    <input
                                        id="username"
                                        type="text"
                                        placeholder="Enter your username"
                                        value={username}
                                        onChange={(event) => {
                                            setUsername(event.target.value),
                                                setLoginError("")
                                        }}
                                    />
                                </div>
                            </div>


                            {/* PASSWORD */}
                            <div className={styles["input-group"]}>
                                <label htmlFor="password">
                                    PASSWORD
                                </label>

                                <div className={styles["input-wrapper"]}>
                                    <Lock
                                        className={styles["input-icon"]}
                                        size={19}
                                    />

                                    <input
                                        id="password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Enter your password"
                                        value={password}
                                        onChange={(event) => {
                                            setPassword(event.target.value),
                                                setLoginError("")
                                        }}
                                    />

                                    <button
                                        type="button"
                                        className={styles["password-toggle"]}
                                        onClick={() =>
                                            setShowPassword((current) => !current)
                                        }
                                        aria-label={
                                            showPassword
                                                ? "Hide password"
                                                : "Show password"
                                        }
                                    >
                                        {showPassword ? (
                                            <EyeOff size={18} />
                                        ) : (
                                            <Eye size={18} />
                                        )}
                                    </button>
                                </div>
                            </div>
                            {loginError && (
                                <p className={styles["login-error"]}>
                                    {loginError}
                                </p>
                            )}

                            {/* LOGIN BUTTON */}
                            <button
                                type="submit"
                                className={styles["login-button"]}
                            >
                                <LogIn size={18} />

                                <span>LOGIN</span>
                            </button>

                            <div
                                className={styles["signup-reference"]}
                                style={{ marginTop: "14px", marginBottom: 0 }}
                            >
                                <span>New user?</span>
                                <button
                                    type="button"
                                    onClick={() => navigate("/register")}
                                >
                                    Sign up
                                </button>
                            </div>

                        </form>
                        {/* FOOTER */}

                        <div className={styles["login-footer"]}>

                            <span></span>

                            <p>Alumni Portal</p>

                            <span></span>

                        </div>
                    </div>

                </section>

            </div>

        </div>
    );
}

export default Login;