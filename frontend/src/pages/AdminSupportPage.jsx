import { useCallback, useEffect, useState } from "react";
import { MessageSquare, RefreshCw, Send, Search } from "lucide-react";
import {
    getAdminSupportTickets,
    updateAdminSupportTicket,
} from "../api/admin";

const statusLabel = {
    open: "Open",
    in_progress: "In progress",
    resolved: "Resolved",
};

export default function AdminSupportPage() {
    const [items, setItems] = useState([]);
    const [total, setTotal] = useState(0);
    const [status, setStatus] = useState("");
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState(null);
    const [priority, setPriority] = useState("medium");
    const [nextStatus, setNextStatus] = useState("open");
    const [response, setResponse] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const loadTickets = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await getAdminSupportTickets(1, 100, status, search);
            setItems(data.items || []);
            setTotal(data.total || 0);
            setSelected((current) =>
                current ? (data.items || []).find((t) => t.id === current.id) || null : null
            );
        } catch (err) {
            setError(err.message || "Could not load support tickets.");
        } finally {
            setLoading(false);
        }
    }, [status, search]);

    useEffect(() => {
        loadTickets();
    }, [loadTickets]);

    const chooseTicket = (ticket) => {
        setSelected(ticket);
        setPriority(ticket.priority || "medium");
        setNextStatus(ticket.status || "open");
        setResponse(ticket.admin_response || "");
        setNotice("");
    };

    const saveTicket = async () => {
        if (!selected) return;
        setSaving(true);
        setError("");
        setNotice("");
        try {
            const updated = await updateAdminSupportTicket(selected.id, {
                status: nextStatus,
                priority,
                admin_response: response,
            });
            setSelected(updated);
            setItems((current) =>
                current.map((ticket) => ticket.id === updated.id ? updated : ticket)
            );
            setNotice("Ticket updated successfully.");
            await loadTickets();
        } catch (err) {
            setError(err.message || "Could not update ticket.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <div className="admin-page-heading">
                <div>
                    <span className="admin-eyebrow">CUSTOMER CARE</span>
                    <h1>Support Tickets</h1>
                    <p>Review user requests, manage priority and send responses.</p>
                </div>
                <button className="admin-refresh" onClick={loadTickets} disabled={loading}>
                    <RefreshCw size={14} className={loading ? "admin-spinning" : ""} />
                    Refresh
                </button>
            </div>

            <div className="admin-metric-grid admin-support-metrics">
                <div className="admin-metric-card">
                    <div className="admin-metric-top">Total tickets <MessageSquare size={17} /></div>
                    <strong className="admin-metric-value">{total}</strong>
                    <span className="admin-metric-note">Matching current filters</span>
                </div>
                <div className="admin-metric-card">
                    <div className="admin-metric-top">Open tickets</div>
                    <strong className="admin-metric-value">{items.filter((t) => t.status === "open").length}</strong>
                    <span className="admin-metric-note">Awaiting attention</span>
                </div>
                <div className="admin-metric-card">
                    <div className="admin-metric-top">In progress</div>
                    <strong className="admin-metric-value">{items.filter((t) => t.status === "in_progress").length}</strong>
                    <span className="admin-metric-note">Currently being handled</span>
                </div>
                <div className="admin-metric-card">
                    <div className="admin-metric-top">Resolved</div>
                    <strong className="admin-metric-value">{items.filter((t) => t.status === "resolved").length}</strong>
                    <span className="admin-metric-note">Completed requests</span>
                </div>
            </div>

            {error && <div className="admin-error">{error}</div>}
            {notice && <div className="admin-support-notice">{notice}</div>}

            <div className="admin-support-toolbar">
                <label className="admin-search">
                    <Search size={16} />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search subject, message or email..."
                    />
                </label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="admin-support-select">
                    <option value="">All statuses</option>
                    <option value="open">Open</option>
                    <option value="in_progress">In progress</option>
                    <option value="resolved">Resolved</option>
                </select>
            </div>

            <div className="admin-support-grid">
                <section className="admin-panel admin-support-list">
                    <div className="admin-panel-heading">
                        <h2>Inbox <span className="admin-support-count">{total}</span></h2>
                    </div>
                    {loading ? <p className="admin-support-muted">Loading tickets...</p> :
                        items.length === 0 ? <p className="admin-support-muted">No support tickets found.</p> :
                        items.map((ticket) => (
                            <button
                                key={ticket.id}
                                className={`admin-ticket-item ${selected?.id === ticket.id ? "selected" : ""}`}
                                onClick={() => chooseTicket(ticket)}
                            >
                                <span className="admin-ticket-item-top">
                                    <strong>{ticket.subject}</strong>
                                    <span className={`admin-ticket-status status-${ticket.status}`}>{statusLabel[ticket.status] || ticket.status}</span>
                                </span>
                                <span className="admin-ticket-email">{ticket.user_name} ? {ticket.user_email}</span>
                                <span className="admin-ticket-preview">{ticket.message}</span>
                                <span className="admin-ticket-meta">
                                    <span className={`admin-ticket-priority priority-${ticket.priority}`}>{ticket.priority} priority</span>
                                    <span>{ticket.category}</span>
                                </span>
                            </button>
                        ))
                    }
                </section>

                <section className="admin-panel admin-support-detail">
                    {!selected ? (
                        <div className="admin-support-empty">
                            <MessageSquare size={30} />
                            <strong>Select a ticket</strong>
                            <span>Choose a request from the inbox to review and respond.</span>
                        </div>
                    ) : (
                        <>
                            <span className="admin-eyebrow">TICKET DETAILS</span>
                            <h2>{selected.subject}</h2>
                            <p className="admin-support-owner">{selected.user_name} ? {selected.user_email}</p>
                            <div className="admin-support-message">{selected.message}</div>
                            <div className="admin-support-controls">
                                <label>Status
                                    <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                                        <option value="open">Open</option>
                                        <option value="in_progress">In progress</option>
                                        <option value="resolved">Resolved</option>
                                    </select>
                                </label>
                                <label>Priority
                                    <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                                        <option value="low">Low</option>
                                        <option value="medium">Medium</option>
                                        <option value="high">High</option>
                                    </select>
                                </label>
                            </div>
                            <label className="admin-support-response-label">
                                Response to user
                                <textarea
                                    rows="5"
                                    value={response}
                                    onChange={(e) => setResponse(e.target.value)}
                                    placeholder="Write a helpful response..."
                                />
                            </label>
                            <button className="admin-support-save" onClick={saveTicket} disabled={saving}>
                                <Send size={15} /> {saving ? "Saving..." : "Save update & send response"}
                            </button>
                        </>
                    )}
                </section>
            </div>
        </div>
    );
}
