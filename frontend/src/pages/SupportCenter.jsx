import { useCallback, useEffect, useState } from "react";
import { LifeBuoy, Send, RefreshCw, Clock3, CheckCircle2, MessageSquare } from "lucide-react";
import { createSupportTicket, getMySupportTickets } from "../api/support";
import "../styles/Support.css";

export default function SupportCenter() {
    const [tickets, setTickets] = useState([]);
    const [subject, setSubject] = useState("");
    const [category, setCategory] = useState("General");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const loadTickets = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await getMySupportTickets();
            setTickets(Array.isArray(data) ? data : data?.items || data?.tickets || []);
        } catch (err) {
            setError(err.message || "Unable to load support tickets.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadTickets();
    }, [loadTickets]);

    async function handleSubmit(event) {
        event.preventDefault();
        setSending(true);
        setError("");
        setSuccess("");

        try {
            await createSupportTicket({
                subject: subject.trim(),
                category,
                message: message.trim(),
            });
            setSubject("");
            setMessage("");
            setSuccess("Your support request has been submitted.");
            await loadTickets();
        } catch (err) {
            setError(err.message || "Unable to submit your request.");
        } finally {
            setSending(false);
        }
    }

    function statusLabel(status) {
        return (status || "open").replaceAll("_", " ");
    }

    return (
        <main className="support-page">
            <section className="support-hero">
                <div className="support-hero-icon"><LifeBuoy size={27} /></div>
                <div>
                    <span className="support-eyebrow">HELP & ASSISTANCE</span>
                    <h1>Support Center</h1>
                    <p>Need help with AI Dataset Advisor? Send us a message and track your requests here.</p>
                </div>
            </section>

            <div className="support-grid">
                <section className="support-panel">
                    <div className="support-panel-heading">
                        <div>
                            <h2>Submit a request</h2>
                            <p>Tell us how we can help.</p>
                        </div>
                        <MessageSquare size={22} />
                    </div>

                    <form onSubmit={handleSubmit} className="support-form">
                        <label htmlFor="support-subject">Subject</label>
                        <input id="support-subject" value={subject}
                            onChange={e => setSubject(e.target.value)}
                            placeholder="Briefly describe your issue" required minLength={4} maxLength={160} />

                        <label htmlFor="support-category">Category</label>
                        <select id="support-category" value={category}
                            onChange={e => setCategory(e.target.value)}>
                            <option>General</option>
                            <option>Account</option>
                            <option>Dataset Upload</option>
                            <option>Data Cleaning</option>
                            <option>Recommendations</option>
                            <option>Bug Report</option>
                            <option>Other</option>
                        </select>

                        <label htmlFor="support-message">Message</label>
                        <textarea id="support-message" value={message}
                            onChange={e => setMessage(e.target.value)}
                            placeholder="Explain your issue in detail..."
                            rows={6} required minLength={10} maxLength={10000} />

                        {error && <p className="support-error">{error}</p>}
                        {success && <p className="support-success">{success}</p>}

                        <button type="submit" disabled={sending}>
                            <Send size={16} /> {sending ? "Submitting..." : "Submit Request"}
                        </button>
                    </form>
                </section>

                <section className="support-panel support-history">
                    <div className="support-panel-heading">
                        <div>
                            <h2>My requests</h2>
                            <p>Updates and replies from our team.</p>
                        </div>
                        <button className="support-refresh" onClick={loadTickets}
                            type="button" aria-label="Refresh tickets">
                            <RefreshCw size={17} />
                        </button>
                    </div>

                    {loading ? (
                        <p className="support-empty">Loading your requests...</p>
                    ) : tickets.length === 0 ? (
                        <div className="support-empty">
                            <LifeBuoy size={30} />
                            <p>You haven't submitted any requests yet.</p>
                        </div>
                    ) : (
                        <div className="support-ticket-list">
                            {tickets.map(ticket => (
                                <article className="support-ticket" key={ticket.id}>
                                    <div className="support-ticket-top">
                                        <h3>{ticket.subject}</h3>
                                        <span className={`support-status ${ticket.status || "open"}`}>
                                            {statusLabel(ticket.status)}
                                        </span>
                                    </div>
                                    <p className="support-ticket-category">{ticket.category}</p>
                                    <p className="support-ticket-message">{ticket.message}</p>
                                    {ticket.admin_response && (
                                        <div className="support-admin-reply">
                                            <strong><CheckCircle2 size={15} /> Team response</strong>
                                            <p>{ticket.admin_response}</p>
                                        </div>
                                    )}
                                    <span className="support-ticket-date">
                                        <Clock3 size={13} />
                                        {ticket.created_at ? new Date(ticket.created_at).toLocaleString() : "Recently submitted"}
                                    </span>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}
