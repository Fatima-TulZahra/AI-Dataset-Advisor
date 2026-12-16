import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../styles/Header.css";

export default function Header() {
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
            navigate("/login", { replace: true });
        } catch {
            setLogoutError("Logout failed. Please try again.");
        } finally {
            setLoggingOut(false);
        }
    };

    return (
        <header className="app-header">
            <div className="header-container">
                <Link to="/" className="landing-logo" aria-label="AI Dataset Advisor home">
                    <span className="landing-logo-mark">
                        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
                            <path d="M20 4L34 12V28L20 36L6 28V12L20 4Z" stroke="currentColor" strokeWidth="1.7" />
                            <path d="M13 25V15L20 11L27 15V25L20 29L13 25Z" stroke="currentColor" strokeWidth="1.7" />
                            <path d="M13 15L20 19L27 15M20 19V29" stroke="currentColor" strokeWidth="1.7" />
                        </svg>
                    </span>
                    <span className="landing-logo-text">
                        <strong>DATASET</strong>
                        <span>ADVISOR</span>
                    </span>
                </Link>

                <nav className="main-nav" aria-label="Main navigation">
                    <NavLink to="/" end className={({ isActive }) =>
                        `nav-link ${isActive ? "active" : ""}`
                    }>
                        Home
                    </NavLink>

                    <NavLink to="/app/datasets" className={({ isActive }) =>
                        `nav-link ${isActive ? "active" : ""}`
                    }>
                        My Datasets
                    </NavLink>

                    <NavLink to="/app/upload" className={({ isActive }) =>
                        `nav-link ${isActive ? "active" : ""}`
                    }>
                        New Analysis
                    </NavLink>
                    <NavLink to="/app/support" className={({ isActive }) =>
                        `nav-link ${isActive ? "active" : ""}`
                    }>
                        Support Center
                    </NavLink>
            </nav>

                <div className="header-actions">
                    <div className="workspace-status">
                        <span className="status-indicator" />
                        Workspace Active
                    </div>

                    <div className="account-wrapper">
                        <button
                            type="button"
                            className={`account-btn ${accountOpen ? "account-open" : ""}`}
                            onClick={() => {
                                setAccountOpen((previous) => !previous);
                                setLogoutError("");
                            }}
                            aria-expanded={accountOpen}
                            aria-label="Open account menu"
                        >
                            <span className="avatar">{initials || "U"}</span>
                            <span className="account-info">
                                <span className="account-name">{displayName}</span>
                                <span className="account-label">Personal workspace</span>
                            </span>
                            <svg className="account-chevron" viewBox="0 0 24 24" fill="none">
                                <path d="m7 10 5 5 5-5" />
                            </svg>
                        </button>

                        {accountOpen && (
                            <div className="account-dropdown">
                                <div className="dropdown-user">
                                    <span className="avatar dropdown-avatar">{initials || "U"}</span>
                                    <div>
                                        <strong>{displayName}</strong>
                                        <span>{user?.email || "Signed in"}</span>
                                    </div>
                                </div>

                                <div className="dropdown-divider" />

                                {logoutError && <p className="logout-error">{logoutError}</p>}

                                <button
                                    type="button"
                                    className="logout-btn"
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
                </div>
            </div>
        </header>
    );
}
