import { useEffect, useState } from "react";
import { Activity, Database, HardDrive, RefreshCw, Server } from "lucide-react";
import { getAdminHealth } from "../api/admin";

function StatusCard({ title, value, description, icon: Icon }) {
    const healthy = value === "healthy" || value === "configured";
    return (
        <article className="admin-panel admin-status-card">
            <div className="admin-status-card-top">
                <div className="admin-metric-icon"><Icon size={19} /></div>
                <span className={`admin-status-pill ${healthy ? "is-healthy" : "is-warning"}`}>
                    <span /> {value || "unknown"}
                </span>
            </div>
            <h2>{title}</h2>
            <p>{description}</p>
        </article>
    );
}

export default function AdminHealthPage() {
    const [health, setHealth] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let alive = true;
        setLoading(true);
        setError("");
        getAdminHealth()
            .then(data => { if (alive) setHealth(data); })
            .catch(err => { if (alive) setError(err.message || "Unable to check system health."); })
            .finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, [reloadKey]);

    const overallHealthy = health?.status === "healthy";

    return (
        <section className="admin-page">
            <div className="admin-page-heading">
                <div>
                    <span className="admin-eyebrow">SYSTEM MONITORING</span>
                    <h1>System Health</h1>
                    <p>Monitor the availability and configuration of core services.</p>
                </div>
                <button className="admin-refresh" onClick={() => setReloadKey(k => k + 1)} disabled={loading}>
                    <RefreshCw size={16} className={loading ? "admin-spinning" : ""} /> Refresh
                </button>
            </div>

            {error && <div className="admin-error">{error}</div>}

            <div className="admin-health-summary admin-panel">
                <div className="admin-health-summary-icon"><Activity size={23} /></div>
                <div>
                    <span className="admin-eyebrow">OVERALL STATUS</span>
                    <h2>{loading ? "Checking services..." : health ? (overallHealthy ? "All configured services are healthy" : "Attention required") : "Status unavailable"}</h2>
                    <p>Last checked: {health ? new Date().toLocaleString() : "Not available"}</p>
                </div>
                <span className={`admin-status-pill ${overallHealthy ? "is-healthy" : "is-warning"}`}>
                    <span /> {loading ? "checking" : health?.status || "unknown"}
                </span>
            </div>

            <div className="admin-health-grid">
                <StatusCard title="Backend API" value={loading ? "checking" : health?.api} description="Admin API response status." icon={Server} />
                <StatusCard title="Database" value={loading ? "checking" : health?.database} description="Database connectivity check." icon={Database} />
                <StatusCard title="Storage Configuration" value={loading ? "checking" : health?.storage_configuration} description="Required storage environment settings." icon={HardDrive} />
            </div>

            <div className="admin-panel admin-health-note">
                <h2>Monitoring information</h2>
                <p>Storage status currently checks whether required configuration values are present. It does not perform a live storage upload or connectivity test.</p>
            </div>
        </section>
    );
}
