import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { LayoutDashboard, LogOut, Users, Database, BarChart3, Activity, ClipboardList, MessageSquare, UserRound } from "lucide-react";
import { useState } from "react";
import "../styles/Admin.css";

export default function AdminLayout() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [loggingOut, setLoggingOut] = useState(false);

    const handleLogout = async () => {
        setLoggingOut(true);
        try {
            await logout();
            navigate("/login", { replace: true });
        } finally {
            setLoggingOut(false);
        }
    };

    return (
        <div className="admin-shell">
            <aside className="admin-sidebar">
                <div className="admin-brand">
                    <div className="admin-brand-icon">
                        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
                            <path d="M20 4L34 12V28L20 36L6 28V12L20 4Z"
                                stroke="currentColor" strokeWidth="1.7" />
                            <path d="M13 25V15L20 11L27 15V25L20 29L13 25Z"
                                stroke="currentColor" strokeWidth="1.7" />
                            <path d="M13 15L20 19L27 15M20 19V29"
                                stroke="currentColor" strokeWidth="1.7" />
                        </svg>
                    </div>
                    <div className="admin-brand-text">
                        <strong>DATASET</strong>
                        <span>ADVISOR</span>
                        <small>ADMIN CONSOLE</small>
                    </div>
                </div>

                <div className="admin-sidebar-nav">
                    <div className="admin-nav-label">WORKSPACE</div>
                <NavLink to="/admin" end className={({ isActive }) =>
                    `admin-nav-link ${isActive ? "active" : ""}`
                }>
                    <LayoutDashboard size={18} /> Dashboard
                </NavLink>
                <NavLink to="/admin/users" className={({ isActive }) =>
                    `admin-nav-link ${isActive ? "active" : ""}`
                }>
                    <Users size={18} /> Users
                </NavLink>
                <NavLink to="/admin/datasets" className={({ isActive }) =>
                    `admin-nav-link ${isActive ? "active" : ""}`
                }>
                    <Database size={18} /> Datasets
                </NavLink>
                <NavLink to="/admin/usage" className={({ isActive }) =>
                    `admin-nav-link ${isActive ? "active" : ""}`
                }>
                    <BarChart3 size={18} /> Usage Analytics
                </NavLink>

                <div className="admin-nav-label admin-nav-section">SYSTEM</div>
                <NavLink to="/admin/health" className={({ isActive }) =>
                    `admin-nav-link ${isActive ? "active" : ""}`
                }>
                    <Activity size={18} /> System Health
                </NavLink>
                <NavLink to="/admin/support" className={({ isActive }) =>
                    `admin-nav-link ${isActive ? "active" : ""}`
                }>
                    <MessageSquare size={18} /> Support Tickets
                </NavLink>

                <NavLink to="/admin/audit-logs" className={({ isActive }) =>
                    `admin-nav-link ${isActive ? "active" : ""}`
                }>
                    <ClipboardList size={18} /> Audit Logs
                </NavLink>

                </div>

                <div className="admin-sidebar-bottom">
                    <NavLink to="/app/upload" className={({ isActive }) =>
                        `admin-nav-link ${isActive ? "active" : ""}`
                    }>
                        <UserRound size={18} /> User Workspace
                    </NavLink>
                    <div className="admin-profile">
                        <div className="admin-avatar">{user?.name?.[0]?.toUpperCase() || "A"}</div>
                        <div className="admin-profile-info">
                            <strong>{user?.name || "Administrator"}</strong>
                            <span>Administrator</span>
                        </div>
                    </div>
                    <button className="admin-logout" onClick={handleLogout} disabled={loggingOut}>
                        <LogOut size={17} /> {loggingOut ? "Signing out..." : "Sign out"}
                    </button>
                </div>
            </aside>

            <main className="admin-main">
                <header className="admin-topbar">
                    <div><span>ADMINISTRATION</span><strong>Control Center</strong></div>
                    <div className="admin-secure"><span /> Secure Admin Session</div>
                </header>
                <section className="admin-content"><Outlet /></section>
            </main>
        </div>
    );
}
