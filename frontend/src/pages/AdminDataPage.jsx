import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Search, RefreshCw } from "lucide-react";
import { getAdminUsers, getAdminDatasets, getAdminUsage } from "../api/admin";

export default function AdminDataPage() {
    const location = useLocation();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [reloadKey, setReloadKey] = useState(0);

    const config = location.pathname.endsWith("/users")
        ? { title: "User Management", subtitle: "Review registered accounts.", load: getAdminUsers, kind: "users" }
        : location.pathname.endsWith("/datasets")
        ? { title: "Dataset Management", subtitle: "Review datasets stored on the platform.", load: getAdminDatasets, kind: "datasets" }
        : { title: "Usage Analytics", subtitle: "Monitor daily upload quota usage.", load: getAdminUsage, kind: "usage" };

    useEffect(() => {
        let alive = true;
        setLoading(true);
        setError("");
        config.load(page, 20).then(result => {
            if (alive) setData(result);
        }).catch(err => {
            if (alive) setError(err.message || "Unable to load records.");
        }).finally(() => {
            if (alive) setLoading(false);
        });
        return () => { alive = false; };
    }, [location.pathname, page, reloadKey]);

    const items = config.kind === "usage" ? (data?.users || []) : (data?.items || []);
    const filtered = items.filter(item =>
        JSON.stringify(item).toLowerCase().includes(search.toLowerCase())
    );

    const columns = config.kind === "users"
        ? [["name", "Name"], ["email", "Email"], ["role", "Role"], ["dataset_count", "Datasets"], ["created_at", "Joined"]]
        : config.kind === "datasets"
        ? [["filename", "Filename"], ["file_type", "Type"], ["status", "Status"], ["rows", "Rows"], ["columns", "Columns"], ["owner_email", "Owner"], ["created_at", "Created"]]
        : [["name", "Name"], ["email", "Email"], ["uploads_today", "Uploads today"], ["remaining", "Remaining"], ["limit_reached", "Limit reached"]];

    return (
        <section className="admin-page">
            <div className="admin-page-heading">
                <div><span className="admin-eyebrow">MANAGEMENT</span><h1>{config.title}</h1><p>{config.subtitle}</p></div>
                <button className="admin-refresh" onClick={() => setReloadKey(key => key + 1)} disabled={loading}>
                    <RefreshCw size={16} /> Refresh
                </button>
            </div>

            <div className="admin-table-toolbar">
                <div className="admin-search"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search records..." /></div>
                <span>{config.kind === "usage" ? `${items.length} accounts` : `${data?.total ?? 0} records`}</span>
            </div>

            {error && <div className="admin-error">{error}</div>}
            <div className="admin-table-wrap">
                <table className="admin-table">
                    <thead><tr>{columns.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
                    <tbody>
                        {loading ? <tr><td colSpan={columns.length} className="admin-empty">Loading records...</td></tr>
                        : filtered.length === 0 ? <tr><td colSpan={columns.length} className="admin-empty">No matching records found.</td></tr>
                        : filtered.map((item, index) => (
                            <tr key={item.id || item.user_id || index}>
                                {columns.map(([key]) => {
                                    let value = item[key];
                                    if (key === "created_at" && value) value = new Date(value).toLocaleString();
                                    if (key === "limit_reached") value = value ? "Yes" : "No";
                                    if (value === null || value === undefined || value === "") value = "?";
                                    return <td key={key}>{String(value)}</td>;
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {config.kind !== "usage" && (
                <div className="admin-pagination">
                    <span>Page {data?.page || page} ? {data?.total || 0} total records</span>
                    <div>
                        <button disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>Previous</button>
                        <button disabled={loading || page * 20 >= (data?.total || 0)} onClick={() => setPage(p => p + 1)}>Next</button>
                    </div>
                </div>
            )}
        </section>
    );
}
