import { useEffect, useState } from "react";
import { Users, Database, UploadCloud, Activity, RefreshCw, ShieldCheck } from "lucide-react";
import { getAdminDashboard } from "../api/admin";

const metrics = [
    { key: "total_users", label: "Total Users", icon: Users, note: "Registered accounts" },
    { key: "total_datasets", label: "Total Datasets", icon: Database, note: "All stored datasets" },
    { key: "today_uploads", label: "Today's Uploads", icon: UploadCloud, note: "Successful uploads today" },
    { key: "active_sessions", label: "Active Sessions", icon: Activity, note: "Non-expired sessions" },
];

export default function AdminDashboard() {
    const [stats, setStats] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    const loadDashboard = async () => {
        setLoading(true);
        setError("");
        try {
            const data = await getAdminDashboard();
            setStats(data);
        } catch (err) {
            setError(err.message || "Unable to load dashboard statistics.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadDashboard(); }, []);

    return (
        <div className="admin-dashboard">
            <div className="admin-page-heading">
                <div>
                    <span className="admin-eyebrow">OVERVIEW</span>
                    <h1>Dashboard</h1>
                    <p>Monitor your platform activity and system usage.</p>
                </div>
                <button className="admin-refresh" onClick={loadDashboard} disabled={loading}>
                    <RefreshCw size={16} className={loading ? "admin-spinning" : ""} />
                    Refresh
                </button>
            </div>

            {error && <div className="admin-error">{error}</div>}

            <div className="admin-metric-grid">
                {metrics.map(({ key, label, icon: Icon, note }) => (
                    <article className="admin-metric-card" key={key}>
                        <div className="admin-metric-top">
                            <span>{label}</span>
                            <div className="admin-metric-icon"><Icon size={19} /></div>
                        </div>
                        <strong className="admin-metric-value">
                            {loading ? "—" : (stats?.[key] ?? 0).toLocaleString()}
                        </strong>
                        <span className="admin-metric-note">{note}</span>
                    </article>
                ))}
            </div>

            <div className="admin-lower-grid">
                <article className="admin-panel">
                    <div className="admin-panel-heading">
                        <div><span className="admin-eyebrow">PLATFORM POLICY</span><h2>Free Plan Usage</h2></div>
                        <span className="admin-policy-badge">Active</span>
                    </div>
                    <div className="admin-quota-number">
                        <strong>{stats?.daily_upload_limit ?? 3}</strong>
                        <span>successful uploads per user / day</span>
                    </div>
                    <p className="admin-panel-description">
                        The daily upload limit applies to each authenticated user. Further uploads are blocked after the limit is reached.
                    </p>
                </article>

                <article className="admin-panel admin-health-panel">
                    <div className="admin-panel-heading">
                        <div><span className="admin-eyebrow">ACCESS CONTROL</span><h2>Admin Security</h2></div>
                        <ShieldCheck size={22} />
                    </div>
                    <div className="admin-security-row"><span className="admin-health-dot" /> Role-based access enabled</div>
                    <p className="admin-panel-description">
                        Administrator APIs verify the signed-in user's role on the backend.
                    </p>
                </article>
            </div>
        </div>
    );
}
