
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { useAccessibility } from "../context/AccessibilityContext";
import "../styles/Landing.css";

const features = [
    {
        number: "01",
        icon: "",
        title: "Dataset Profiling",
        description:
            "Understand your dataset with a clear overview of columns, data types, distributions and key statistics.",
        tag: "Understand your data",
    },
    {
        number: "02",
        icon: "",
        title: "Data Quality Detection",
        description:
            "Identify missing values, duplicate records and other data quality issues before they affect your workflow.",
        tag: "Find data issues",
    },
    {
        number: "03",
        icon: "",
        title: "Guided Data Cleaning",
        description:
            "Review intelligent cleaning suggestions, preview changes and apply the improvements you approve.",
        tag: "Clean with confidence",
    },
    {
        number: "04",
        icon: "",
        title: "ML-Ready Preparation",
        description:
            "Prepare a cleaner, more consistent dataset as a stronger starting point for machine learning workflows.",
        tag: "Prepare your data",
    },
];

const steps = [
    {
        number: "01",
        title: "Upload your dataset",
        description:
            "Start by uploading your CSV or Excel file to the workspace.",
    },
    {
        number: "02",
        title: "Explore your data",
        description:
            "Review your dataset profile, columns, statistics and data quality.",
    },
    {
        number: "03",
        title: "Clean with guidance",
        description:
            "Inspect suggested improvements, preview the results and apply changes.",
    },
    {
        number: "04",
        title: "Get your clean dataset",
        description:
            "Download your prepared dataset and continue with your data workflow.",
    },
];

function ArrowIcon({ diagonal = false }) {
    return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            {diagonal ? (
                <path
                    d="M7 17L17 7M7 7h10v10"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            ) : (
                <path
                    d="M5 12h14m-6-6 6 6-6 6"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            )}
        </svg>
    );
}

function UploadIcon() {
    return (
        <svg width="27" height="27" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
                d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 15v4a1 1 0 001 1h12a1 1 0 001-1v-4"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

function Logo() {
    return (
        <a href="#home" className="landing-logo" aria-label="AI Dataset Advisor home">
            <span className="landing-logo-mark">
                <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
                    <path
                        d="M20 4L34 12V28L20 36L6 28V12L20 4Z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                    />
                    <path
                        d="M13 25V15L20 11L27 15V25L20 29L13 25Z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                    />
                    <path
                        d="M13 15L20 19L27 15M20 19V29"
                        stroke="currentColor"
                        strokeWidth="1.7"
                    />
                </svg>
            </span>
            <span className="landing-logo-text">
                <strong>DATASET</strong>
                <span>ADVISOR</span>
            </span>
        </a>
    );
}

// function DataVisual() {
//     const bars = [36, 56, 43, 76, 53, 88, 66, 96, 71, 82];

//     return (
//         <div className="data-visual">
//             <motion.div
//                 className="visual-orbit visual-orbit-one"
//                 animate={{ rotate: 360 }}
//                 transition={{ duration: 38, repeat: Infinity, ease: "linear" }}
//             />
//             <motion.div
//                 className="visual-orbit visual-orbit-two"
//                 animate={{ rotate: -360 }}
//                 transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
//             />

//             <motion.div
//                 className="visual-glow"
//                 animate={{
//                     scale: [0.94, 1.08, 0.94],
//                     opacity: [0.45, 0.75, 0.45],
//                 }}
//                 transition={{
//                     duration: 5,
//                     repeat: Infinity,
//                     ease: "easeInOut",
//                 }}
//             />

//             <motion.div
//                 className="visual-cube"
//                 animate={{
//                     rotateY: [0, 360],
//                     rotateX: [12, 22, 12],
//                     y: [0, -12, 0],
//                 }}
//                 transition={{
//                     rotateY: { duration: 24, repeat: Infinity, ease: "linear" },
//                     rotateX: { duration: 7, repeat: Infinity, ease: "easeInOut" },
//                     y: { duration: 5, repeat: Infinity, ease: "easeInOut" },
//                 }}
//             >
//                 <div className="cube-face cube-front">
//                     <span className="cube-dot" />
//                     <span className="cube-line cube-line-one" />
//                     <span className="cube-line cube-line-two" />
//                     <span className="cube-line cube-line-three" />
//                 </div>
//                 <div className="cube-face cube-back" />
//                 <div className="cube-face cube-right" />
//                 <div className="cube-face cube-left" />
//                 <div className="cube-face cube-top" />
//                 <div className="cube-face cube-bottom" />
//             </motion.div>

//             <motion.div
//                 className="visual-data-card"
//                 initial={{ opacity: 0, y: 20 }}
//                 animate={{ opacity: 1, y: 0 }}
//                 transition={{ duration: 0.9, delay: 0.25 }}
//             >
//                 <div className="visual-card-top">
//                     <div>
//                         <span className="visual-card-label">DATA OVERVIEW</span>
//                         <strong>Dataset insights</strong>
//                     </div>
//                     <span className="visual-card-status">
//                         <i /> ANALYSIS
//                     </span>
//                 </div>

//                 <div className="visual-chart">
//                     {bars.map((height, index) => (
//                         <motion.span
//                             key={index}
//                             style={{ height: `${height}%` }}
//                             animate={{ scaleY: [0.82, 1, 0.88] }}
//                             transition={{
//                                 duration: 2.5 + index * 0.12,
//                                 repeat: Infinity,
//                                 repeatType: "reverse",
//                                 ease: "easeInOut",
//                             }}
//                         />
//                     ))}
//                 </div>

//                 <div className="visual-card-bottom">
//                     <span>Data quality insights</span>
//                     <span className="visual-card-percent">READY TO REVIEW</span>
//                 </div>
//             </motion.div>

//             <motion.div
//                 className="visual-float-tag visual-tag-quality"
//                 animate={{ y: [0, -9, 0] }}
//                 transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
//             >
//                 <span className="visual-tag-icon">&#10003;</span>
//                 <span>
//                     <strong>Quality insights</strong>
//                     <small>Issues identified</small>
//                 </span>
//             </motion.div>

//             <motion.div
//                 className="visual-float-tag visual-tag-clean"
//                 animate={{ y: [0, 9, 0] }}
//                 transition={{
//                     duration: 4.5,
//                     repeat: Infinity,
//                     ease: "easeInOut",
//                 }}
//             >
//                 <span className="visual-tag-icon">&#10022;</span>
//                 <span>
//                     <strong>Guided cleaning</strong>
//                     <small>Review and improve</small>
//                 </span>
//             </motion.div>
//         </div>
//     );
// }

function DataVisual() {
    const bars = [36, 56, 43, 76, 53, 88, 66, 96, 71, 82];

    const { settings } = useAccessibility();
    const reduceMotion = settings.reduceMotion;

    return (
        <div className="data-visual">

            <motion.div
                className="visual-orbit visual-orbit-one"
                animate={{ rotate: reduceMotion ? 0 : 360 }}
                transition={{
                    duration: 38,
                    repeat: reduceMotion ? 0 : Infinity,
                    ease: "linear",
                }}
            />

            <motion.div
                className="visual-orbit visual-orbit-two"
                animate={{ rotate: reduceMotion ? 0 : -360 }}
                transition={{
                    duration: 48,
                    repeat: reduceMotion ? 0 : Infinity,
                    ease: "linear",
                }}
            />

            <motion.div
                className="visual-glow"
                animate={
                    reduceMotion
                        ? { scale: 1, opacity: 0.45 }
                        : {
                            scale: [0.94, 1.08, 0.94],
                            opacity: [0.45, 0.75, 0.45],
                        }
                }
                transition={{
                    duration: 5,
                    repeat: reduceMotion ? 0 : Infinity,
                    ease: "easeInOut",
                }}
            />

            {/* <motion.div
                className="visual-cube"
                animate={
                    reduceMotion
                        ? { rotateY: 0, rotateX: 12, y: 0 }
                        : {
                            rotateY: [0, 360],
                            rotateX: [12, 22, 12],
                            y: [0, -12, 0],
                        }
                }
                transition={{
                    rotateY: {
                        duration: 24,
                        repeat: reduceMotion ? 0 : Infinity,
                        ease: "linear",
                    },
                    rotateX: {
                        duration: 7,
                        repeat: reduceMotion ? 0 : Infinity,
                        ease: "easeInOut",
                    },
                    y: {
                        duration: 5,
                        repeat: reduceMotion ? 0 : Infinity,
                        ease: "easeInOut",
                    },
                }}
            >
                <div className="cube-face cube-front">
                    <span className="cube-dot" />
                    <span className="cube-line cube-line-one" />
                    <span className="cube-line cube-line-two" />
                    <span className="cube-line cube-line-three" />
                </div>

                <div className="cube-face cube-back" />
                <div className="cube-face cube-right" />
                <div className="cube-face cube-left" />
                <div className="cube-face cube-top" />
                <div className="cube-face cube-bottom" />
            </motion.div> */}

            <motion.div
                className="visual-cube"
                animate={
                    reduceMotion
                        ? { rotateY: 0, rotateX: 12, y: 0 }
                        : {
                            rotateY: [0, 360],
                            rotateX: [12, 22, 12],
                            y: [0, -12, 0],
                        }
                }
                transition={
                    reduceMotion
                        ? { duration: 0 }
                        : {
                            rotateY: {
                                duration: 24,
                                repeat: Infinity,
                                ease: "linear",
                            },
                            rotateX: {
                                duration: 7,
                                repeat: Infinity,
                                ease: "easeInOut",
                            },
                            y: {
                                duration: 5,
                                repeat: Infinity,
                                ease: "easeInOut",
                            },
                        }
                }
            >
                <div className="cube-face cube-front">
                    <span className="cube-dot" />
                    <span className="cube-line cube-line-one" />
                    <span className="cube-line cube-line-two" />
                    <span className="cube-line cube-line-three" />
                </div>

                <div className="cube-face cube-back" />
                <div className="cube-face cube-right" />
                <div className="cube-face cube-left" />
                <div className="cube-face cube-top" />
                <div className="cube-face cube-bottom" />
            </motion.div>

            <motion.div
                className="visual-data-card"
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.9, delay: 0.25 }}
            >
                <div className="visual-card-top">
                    <div>
                        <span className="visual-card-label">DATA OVERVIEW</span>
                        <strong>Dataset insights</strong>
                    </div>

                    <span className="visual-card-status">
                        <i /> ANALYSIS
                    </span>
                </div>

                <div className="visual-chart">
                    {bars.map((height, index) => (
                        <motion.span
                            key={index}
                            style={{ height: `${height}%` }}
                            animate={
                                reduceMotion
                                    ? { scaleY: 1 }
                                    : { scaleY: [0.82, 1, 0.88] }
                            }
                            transition={{
                                duration: 2.5 + index * 0.12,
                                repeat: reduceMotion ? 0 : Infinity,
                                repeatType: "reverse",
                                ease: "easeInOut",
                            }}
                        />
                    ))}
                </div>

                <div className="visual-card-bottom">
                    <span>Data quality insights</span>
                    <span className="visual-card-percent">
                        READY TO REVIEW
                    </span>
                </div>
            </motion.div>

            <motion.div
                className="visual-float-tag visual-tag-quality"
                animate={{ y: reduceMotion ? 0 : [0, -9, 0] }}
                transition={{
                    duration: 4,
                    repeat: reduceMotion ? 0 : Infinity,
                    ease: "easeInOut",
                }}
            >
                <span className="visual-tag-icon">&#10003;</span>

                <span>
                    <strong>Quality insights</strong>
                    <small>Issues identified</small>
                </span>
            </motion.div>

            <motion.div
                className="visual-float-tag visual-tag-clean"
                animate={{ y: reduceMotion ? 0 : [0, 9, 0] }}
                transition={{
                    duration: 4.5,
                    repeat: reduceMotion ? 0 : Infinity,
                    ease: "easeInOut",
                }}
            >
                <span className="visual-tag-icon">&#10022;</span>

                <span>
                    <strong>Guided cleaning</strong>
                    <small>Review and improve</small>
                </span>
            </motion.div>

        </div>
    );
}

function NoticeModal({ type, onClose, onWorkspace }) {
    if (!type) return null;

    const isExpert = type === "expert";

    return (
        <AnimatePresence>
            <motion.div
                className="landing-modal-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
            >
                <motion.div
                    className="landing-modal"
                    initial={{ opacity: 0, y: 24, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 16, scale: 0.97 }}
                    transition={{ duration: 0.25 }}
                    onClick={(event) => event.stopPropagation()}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="landing-modal-title"
                >
                    <button
                        className="landing-modal-close"
                        onClick={onClose}
                        aria-label="Close dialog"
                    >
                        &times;
                    </button>

                    <div className="landing-modal-icon">
                        {isExpert ? "\u2726" : "\u2197"}
                    </div>

                    <span className="landing-modal-eyebrow">
                        DATA EXPERT ACCESS
                    </span>

                    <h3 id="landing-modal-title">Talk to a Data Expert</h3>

                    <p>
                        The expert consultation channel is not connected yet.
                        You can explore the workspace and review your dataset
                        with the available tools.
                    </p>

                    <button
                        className="landing-primary-btn landing-modal-action"
                        onClick={onWorkspace}
                    >
                        Upload your dataset <ArrowIcon />
                    </button>

                    <button
                        className="landing-modal-secondary"
                        onClick={onClose}
                    >
                        Maybe later
                    </button>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}

export default function Landing() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const [accountOpen, setAccountOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);
    const [logoutError, setLogoutError] = useState("");

    const displayName =
        user?.name ||
        user?.full_name ||
        user?.email?.split("@")[0] ||
        "Account";

    const initials = displayName
        .split(/[\s._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");

    const handleLogout = async () => {
        setLoggingOut(true);
        setLogoutError("");

        try {
            await logout();
            navigate("/", { replace: true });
        } catch {
            setLogoutError("Logout failed. Please try again.");
        } finally {
            setLoggingOut(false);
        }
    };
    const [menuOpen, setMenuOpen] = useState(false);
    const [notice, setNotice] = useState(null);

    const openWorkspace = () => {
        setNotice(null);
        navigate("/app/upload");
    };

    const handleExpertClick = () => {
        if (user) {
            setNotice("expert");
        } else {
            openWorkspace();
        }
    };

    const goToSection = (section) => {
        setMenuOpen(false);

        if (section === "home") {
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
        }

        document.getElementById(section)?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    const navItems = [
        { label: "Home", section: "home" },
        { label: "Features", section: "features" },
        { label: "How It Works", section: "how-it-works" },
        { label: "About", section: "about" },
    ];

    return (
        <div className="landing-page">
            <div className="landing-background-grid" />

            <header className="landing-header">
                <div className="landing-nav-container">
                    <Logo />

                    <button
                        className={`landing-menu-toggle ${menuOpen ? "active" : ""}`}
                        onClick={() => setMenuOpen(!menuOpen)}
                        aria-label="Toggle navigation menu"
                        aria-expanded={menuOpen}
                    >
                        <span />
                        <span />
                        <span />
                    </button>

                    <nav
                        className={`landing-nav ${menuOpen ? "landing-nav-open" : ""}`}
                        aria-label="Main navigation"
                    >
                        {navItems.map((item) => (
                            <button
                                key={item.section}
                                className={`landing-nav-link ${item.section === "home" ? "nav-home" : ""
                                    }`}
                                onClick={() => goToSection(item.section)}
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>

                    {/* <div className="landing-nav-actions">

                        <button
                            className="landing-login-btn"
                            onClick={() => navigate("/login")}
                        >
                            Log in
                        </button>
                        <button
                            className="landing-signup-btn"
                            onClick={() => navigate("/register")}
                        >
                            Sign up <ArrowIcon diagonal />
                        </button>
                    </div> */}
                    <div className="landing-nav-actions">
                        {user ? (
                            <div className="landing-account-wrapper">
                                <button
                                    type="button"
                                    className={`landing-account-btn ${accountOpen ? "account-open" : ""}`}
                                    onClick={() => {
                                        setAccountOpen((previous) => !previous);
                                        setLogoutError("");
                                    }}
                                    aria-expanded={accountOpen}
                                    aria-label="Open account menu"
                                >
                                    <span className="landing-avatar">{initials || "U"}</span>

                                    <span className="landing-account-info">
                                        <strong>{displayName}</strong>
                                        <span>Personal workspace</span>
                                    </span>

                                    <svg className="landing-account-chevron" viewBox="0 0 24 24" fill="none">
                                        <path d="m7 10 5 5 5-5" />
                                    </svg>
                                </button>

                                {accountOpen && (
                                    <div className="landing-account-dropdown">
                                        <div className="landing-dropdown-user">
                                            <span className="landing-avatar landing-dropdown-avatar">
                                                {initials || "U"}
                                            </span>

                                            <div>
                                                <strong>{displayName}</strong>
                                                <span>{user?.email || "Signed in"}</span>
                                            </div>
                                        </div>

                                        <div className="landing-dropdown-divider" />

                                        {logoutError && (
                                            <p className="landing-logout-error">{logoutError}</p>
                                        )}

                                        <button
                                            type="button"
                                            className="landing-logout-btn"
                                            onClick={handleLogout}
                                            disabled={loggingOut}
                                        >
                                            <svg viewBox="0 0 24 24" fill="none">
                                                <path d="M10 17l5-5-5-5m5 5H3" />
                                                <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
                                            </svg>
                                            {loggingOut ? "Signing out..." : "Sign out"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <>
                                <button
                                    className="landing-login-btn"
                                    onClick={() => navigate("/login")}
                                >
                                    Log in
                                </button>

                                <button
                                    className="landing-signup-btn"
                                    onClick={() => navigate("/register")}
                                >
                                    Sign up <ArrowIcon diagonal />
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main>
                <section className="landing-hero" id="home">
                    <div className="landing-hero-content">
                        <motion.div
                            className="landing-eyebrow"
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.65 }}
                        >
                            <span className="eyebrow-pulse" />
                            YOUR DATA. BETTER DECISIONS.
                        </motion.div>

                        <motion.h1
                            initial={{ opacity: 0, y: 24 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.8, delay: 0.1 }}
                        >
                            Turn raw data into
                            <span className="hero-gradient-text">
                                {" "}meaningful insights.
                            </span>
                        </motion.h1>

                        <motion.p
                            className="landing-hero-description"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.8, delay: 0.22 }}
                        >
                            Make sense of your datasets with intelligent
                            profiling, data quality detection and guided
                            cleaning &mdash; all in one focused workspace.
                        </motion.p>

                        <motion.div
                            className="landing-hero-actions"
                            initial={{ opacity: 0, y: 18 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.7, delay: 0.35 }}
                        >
                            <button
                                className="landing-primary-btn"
                                onClick={openWorkspace}
                            >
                                Analyze your dataset <ArrowIcon />
                            </button>

                            <button
                                className="landing-text-btn"
                                onClick={() => goToSection("how-it-works")}
                            >
                                See how it works <ArrowIcon />
                            </button>
                        </motion.div>

                        <motion.button
                            className="landing-upload-card"
                            onClick={openWorkspace}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.7, delay: 0.48 }}
                            whileHover={{
                                y: -4,
                                borderColor: "rgba(42, 220, 225, 0.65)",
                            }}
                            whileTap={{ scale: 0.985 }}
                        >
                            <span className="upload-card-icon">
                                <UploadIcon />
                            </span>
                            <span className="upload-card-copy">
                                <strong>Start with your dataset</strong>
                                <small>CSV and Excel files supported</small>
                            </span>
                            <span className="upload-card-arrow">
                                <ArrowIcon />
                            </span>
                        </motion.button>

                        <motion.div
                            className="landing-hero-note"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.7 }}
                        >
                            <span className="note-check">&#10003;</span>
                            A guided workflow from upload to clean data
                        </motion.div>
                    </div>

                    <motion.div
                        className="landing-hero-visual"
                        initial={{ opacity: 0, x: 35 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 1, delay: 0.2 }}
                    >
                        <DataVisual />
                    </motion.div>

                    <div className="landing-hero-bottom-glow" />
                </section>

                <section className="landing-trust-strip">
                    <div className="trust-strip-inner">
                        <span>ONE WORKSPACE</span>
                        <i />
                        <span>DATA PROFILING</span>
                        <i />
                        <span>QUALITY INSIGHTS</span>
                        <i />
                        <span>GUIDED CLEANING</span>
                    </div>
                </section>

                <section className="landing-features" id="features">
                    <div className="landing-section-heading">
                        <motion.span
                            className="section-kicker"
                            initial={{ opacity: 0, y: 12 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                        >
                            WHAT YOU CAN DO
                        </motion.span>

                        <motion.h2
                            initial={{ opacity: 0, y: 18 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                        >
                            Everything your data
                            <span> needs to move forward.</span>
                        </motion.h2>

                        <motion.p
                            initial={{ opacity: 0, y: 15 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                        >
                            From understanding your data to improving its
                            quality, bring your preparation workflow together.
                        </motion.p>
                    </div>

                    <div className="landing-feature-grid">
                        {features.map((feature, index) => (
                            <motion.article
                                className="landing-feature-card"
                                key={feature.number}
                                initial={{ opacity: 0, y: 28 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.2 }}
                                transition={{
                                    duration: 0.55,
                                    delay: index * 0.09,
                                }}
                                whileHover={{ y: -7 }}
                            >
                                <div className="feature-card-top">
                                    <span className="feature-number">
                                        {feature.number}
                                    </span>
                                    <span className="feature-icon">
                                        {index === 0 && (
                                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                <ellipse cx="12" cy="5" rx="8" ry="3" />
                                                <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
                                            </svg>
                                        )}
                                        {index === 1 && (
                                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                                                <path d="m9 12 2 2 4-4" />
                                            </svg>
                                        )}
                                        {index === 2 && (
                                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                <path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6" />
                                            </svg>
                                        )}
                                        {index === 3 && (
                                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                <path d="M12 3a7 7 0 0 0-4 12.7c.8.6 1 1.2 1 2.3h6c0-1.1.2-1.7 1-2.3A7 7 0 0 0 12 3Z" />
                                                <path d="M9 21h6m-5-3h4m-2-15v2m-7 5H5m14 0h-2m-9-5-1.4-1.4m10.8 0L16 6" />
                                            </svg>
                                        )}
                                    </span>
                                </div>

                                <h3>{feature.title}</h3>
                                <p>{feature.description}</p>

                                <div className="feature-card-bottom">
                                    <span>{feature.tag}</span>
                                    <span className="feature-card-arrow">
                                        <ArrowIcon diagonal />
                                    </span>
                                </div>
                            </motion.article>
                        ))}
                    </div>
                </section>

                <section className="landing-process" id="how-it-works">
                    <div className="process-heading">
                        <div>
                            <span className="section-kicker">SIMPLE BY DESIGN</span>
                            <h2>
                                From raw data
                                <span> to ready data.</span>
                            </h2>
                        </div>

                        <p>
                            A clear, guided process that helps you understand
                            your data and improve it one step at a time.
                        </p>
                    </div>

                    <div className="landing-process-grid">
                        {steps.map((step, index) => (
                            <motion.div
                                className="landing-process-card"
                                key={step.number}
                                initial={{ opacity: 0, y: 25 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.25 }}
                                transition={{
                                    duration: 0.55,
                                    delay: index * 0.1,
                                }}
                            >
                                <div className="process-card-number">
                                    <span>{step.number}</span>
                                    {index !== steps.length - 1 && (
                                        <div className="process-connector" />
                                    )}
                                </div>
                                <h3>{step.title}</h3>
                                <p>{step.description}</p>
                            </motion.div>
                        ))}
                    </div>
                </section>

                <section className="landing-about" id="about">
                    <motion.div
                        className="landing-about-inner"
                        initial={{ opacity: 0, y: 28 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{ duration: 0.7 }}
                    >
                        <div className="about-decoration about-decoration-one" />
                        <div className="about-decoration about-decoration-two" />

                        <div className="about-content">
                            <span className="section-kicker">
                                ABOUT DATASET ADVISOR
                            </span>

                            <h2>
                                Better data is the
                                <span> beginning of better work.</span>
                            </h2>

                            <p>
                                AI Dataset Advisor brings essential dataset
                                understanding and guided cleaning into one
                                place. Its goal is simple: help you spend less
                                time struggling with raw data and more time
                                working with data you understand.
                            </p>

                            <div className="about-actions">
                                <button
                                    className="landing-primary-btn"
                                    onClick={openWorkspace}
                                >
                                    Explore the workspace <ArrowIcon />
                                </button>

                                <button
                                    className="landing-about-expert"
                                    onClick={handleExpertClick}
                                >
                                    Talk to a Data Expert <ArrowIcon diagonal />
                                </button>
                            </div>
                        </div>

                        <div className="about-side-mark" aria-hidden="true">
                            <div className="about-mark-ring">
                                <div className="about-mark-core">
                                    <svg viewBox="0 0 100 100" fill="none">
                                        <path
                                            d="M50 8L86 29V71L50 92L14 71V29L50 8Z"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                        />
                                        <path
                                            d="M32 62V38L50 27L68 38V62L50 73L32 62Z"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                        />
                                        <path
                                            d="M32 38L50 49L68 38M50 49V73"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                        />
                                    </svg>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </section>

            </main>

            <footer className="landing-footer">
                <div className="landing-footer-main">
                    <div className="footer-brand-column">
                        <Logo />
                        <p>
                            Make your data easier to understand, improve and
                            prepare &mdash; one guided step at a time.
                        </p>
                        <span className="footer-brand-caption">
                            YOUR DATA. BETTER DECISIONS.
                        </span>
                    </div>

                    <div className="footer-links-column">
                        <h4>Explore</h4>
                        <button onClick={() => goToSection("home")}>Home</button>
                        <button onClick={() => goToSection("features")}>Features</button>
                        <button onClick={() => goToSection("how-it-works")}>
                            How It Works
                        </button>
                        <button onClick={() => goToSection("about")}>About</button>
                    </div>

                    <div className="footer-links-column">
                        <h4>Workspace</h4>
                        <button onClick={openWorkspace}>Upload Dataset</button>
                        <button onClick={openWorkspace}>Dataset Profiling</button>
                        <button onClick={openWorkspace}>Guided Cleaning</button>
                    </div>

                    <div className="footer-cta-column">
                        <span className="footer-mini-label">READY TO BEGIN?</span>
                        <h4>Make your next dataset your best one.</h4>
                        <button
                            className="footer-cta-btn"
                            onClick={openWorkspace}
                        >
                            Open workspace <ArrowIcon />
                        </button>
                        <button
                            className="footer-expert-link"
                            onClick={() => setNotice("expert")}
                        >
                            Talk to a Data Expert <ArrowIcon diagonal />
                        </button>
                    </div>
                </div>

                <div className="landing-footer-bottom">
                    <span>
                        &copy; {new Date().getFullYear()} AI Dataset Advisor. All
                        rights reserved.
                    </span>
                    <span className="footer-bottom-right">
                        Built for better data workflows.
                    </span>
                </div>
            </footer>
            <NoticeModal
                type={notice}
                onClose={() => setNotice(null)}
                onWorkspace={openWorkspace}
            />
        </div>
    );
}
