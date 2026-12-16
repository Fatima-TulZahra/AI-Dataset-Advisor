import { useEffect, useState } from "react";
import { ClipboardList, RefreshCw, Search } from "lucide-react";
import { getAdminAuditLogs } from "../api/admin";

export default function AdminAuditPage() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [reloadKey, setReloadKey] = useState(0);
    const limit = 25;

    useEffect(() => {
        let alive = true;
        setLoading(true);
        setError("");
        getAdminAuditLogs(page, limit)
            .then(result => { if (alive) setData(result); })
            .catch(err => { if (alive) setError(err.message || "Unable to load audit logs."); })
            .finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, [page, reloadKey]);

    const items = data?.items || [];
    const filtered = items.filter(item =>
        [item.admin_email, item.action, item.request_method, item.request_path, item.target_type, item.target_id]
            .filter(Boolean).join(" ").toLowerCase().includes(search.toLowerCase())
    );

    return (
        <section className="admin-page">
            <div className="admin-page-heading">
                <div>
                    <span className="admin-eyebrow">SECURITY & COMPLIANCE</span>
                    <h1>Audit Logs</h1>
                    <p>Review recorded administrator API activity.</p>
                </div>
                <button className="admin-refresh" onClick={() => setReloadKey(k => k + 1)} disabled={loading}>
                    <RefreshCw size={16} className={loading ? "admin-spinning" : ""} /> Refresh
                </button>
            </div>

            <div className="admin-audit-intro admin-panel">
                <ClipboardList size={21} />
                <div><strong>{data?.total ?? 0} recorded events</strong><p>Activity records are displayed newest first.</p></div>
            </div>

            {error && <div className="admin-error">{error}</div>}

            <div className="admin-table-toolbar">
                <div className="admin-search"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search admin, action or endpoint..." /></div>
                <span>{filtered.length} events on this page</span>
            </div>

            <div className="admin-table-wrap">
                <table className="admin-table">
                    <thead><tr>
                        <th>Administrator</th><th>Action</th><th>Method</th><th>Request path</th><th>Date & time</th>
                    </tr></thead>
                    <tbody>
                        {loading ? <tr><td colSpan={5} className="admin-empty">Loading audit records...</td></tr>
                        : filtered.length === 0 ? <tr><td colSpan={5} className="admin-empty">No matching audit records found.</td></tr>
                        : filtered.map(item => (
                            <tr key={item.id}>
                                <td>{item.admin_email}</td>
                                <td><span className="admin-action-tag">{item.action}</span></td>
                                <td>{item.request_method}</td>
                                <td>{item.request_path}</td>
                                <td>{item.created_at ? new Date(item.created_at).toLocaleString() : "—"}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="admin-pagination">
                <span>Page {data?.page || page} · {data?.total || 0} total records</span>
                <div>
                    <button disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>Previous</button>
                    <button disabled={loading || page * limit >= (data?.total || 0)} onClick={() => setPage(p => p + 1)}>Next</button>
                </div>
            </div>
        </section>
    );
}
