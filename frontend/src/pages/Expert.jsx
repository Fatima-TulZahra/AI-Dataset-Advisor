
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { request } from "../api/client";
import { askDataExpert } from "../api/advisor";
import "../styles/Expert.css";

const suggestedQuestions = [
    {
        icon: "01",
        title: "Understand my dataset",
        question: "Give me a detailed summary of my dataset.",
        description: "Explore structure and important statistics."
    },
    {
        icon: "02",
        title: "Find data quality issues",
        question: "Identify missing values and other data quality issues.",
        description: "Discover problems that need attention."
    },
    {
        icon: "03",
        title: "Analyze my columns",
        question: "Explain my dataset columns and their statistics.",
        description: "Understand what each feature represents."
    },
    {
        icon: "04",
        title: "Check ML readiness",
        question: "Evaluate whether my dataset is ready for machine learning.",
        description: "Get practical preparation recommendations."
    }
];

const initialMessage = {
    role: "assistant",
    text: "Welcome to your Data Expert workspace. I've loaded your dataset profile and I'm ready to help you explore its structure, understand data quality, and prepare it for machine learning. What would you like to investigate?"
};

function formatNumber(value) {
    return Number(value || 0).toLocaleString();
}

function MessageText({ text }) {
    return (
        <div className="expert-message-text">
            {String(text || "").split("\n").map((line, index) => (
                <p key={index}>{line || "\u00A0"}</p>
            ))}
        </div>
    );
}

export default function Expert() {
    const { id: datasetId } = useParams();
    const navigate = useNavigate();
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    const [profile, setProfile] = useState(null);
    const [messages, setMessages] = useState([initialMessage]);
    const [question, setQuestion] = useState("");
    const [loading, setLoading] = useState(false);
    const [profileError, setProfileError] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        request(`/datasets/${datasetId}/profile`)
            .then((data) => {
                if (active) setProfile(data);
            })
            .catch((err) => {
                if (active) {
                    setProfileError(
                        err.message || "Unable to load dataset information."
                    );
                }
            });

        return () => {
            active = false;
        };
    }, [datasetId]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end"
        });
    }, [messages, loading]);

    const sendQuestion = async (text = question) => {
        const cleanQuestion = text.trim();

        if (!cleanQuestion || loading) return;

        const history = messages
            .filter((message) =>
                message.role === "user" || message.role === "assistant"
            )
            .slice(-10)
            .map((message) => ({
                role: message.role,
                content: message.text
            }));

        setError("");
        setQuestion("");

        setMessages((current) => [
            ...current,
            { role: "user", text: cleanQuestion }
        ]);

        setLoading(true);

        try {
            const response = await askDataExpert(
                datasetId,
                cleanQuestion,
                history
            );

            setMessages((current) => [
                ...current,
                {
                    role: "assistant",
                    text: response.answer,
                    summary: response.dataset_summary
                }
            ]);
        } catch (err) {
            setError(
                err.message || "Unable to get an answer. Please try again."
            );
        } finally {
            setLoading(false);
            inputRef.current?.focus();
        }
    };

    const clearChat = () => {
        if (loading) return;

        setMessages([{
            ...initialMessage,
            text: "Conversation cleared. Your dataset is still connected. What would you like to explore next?"
        }]);

        setError("");
        setQuestion("");
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        sendQuestion();
    };

    const missingPercentage = profile && profile.rows && profile.columns
        ? (
            (Number(profile.total_missing || 0) /
                (Number(profile.rows) * Number(profile.columns))) * 100
        ).toFixed(1)
        : "0.0";

    return (
        <main className="expert-page">
            <div className="expert-background-grid" />

            <div className="expert-workspace">
                <header className="expert-topbar">
                    <button
                        className="expert-back"
                        onClick={() => navigate(`/app/d/${datasetId}/overview`)}
                    >
                        <span className="expert-back-arrow">←</span>
                        <span>Back to Overview</span>
                    </button>

                    <div className="expert-connection">
                        <span className="expert-connection-dot" />
                        DATASET CONNECTED
                    </div>
                </header>

                <section className="expert-heading">
                    <div className="expert-heading-copy">
                        <div className="expert-eyebrow">
                            <span className="expert-eyebrow-line" />
                            INTELLIGENT DATA WORKSPACE
                        </div>

                        <h1>
                            Your data.
                            <span> Your intelligence.</span>
                        </h1>

                        <p>
                            Explore your dataset, uncover quality issues,
                            and get intelligent recommendations through
                            natural conversation.
                        </p>
                    </div>

                    <div className="expert-heading-status">
                        <span className="expert-status-symbol">AI</span>
                        <div>
                            <strong>Data Intelligence</strong>
                            <span>Dataset-aware assistant</span>
                        </div>
                    </div>
                </section>

                <section className="expert-layout">
                    <aside className="expert-sidebar">
                        <div className="expert-panel expert-dataset-panel">
                            <div className="expert-panel-heading">
                                <div>
                                    <span className="expert-section-label">
                                        CONNECTED SOURCE
                                    </span>
                                    <h2>Dataset overview</h2>
                                </div>
                                <span className="expert-panel-indicator" />
                            </div>

                            {profile ? (
                                <>
                                    <div className="expert-stat-grid">
                                        <div className="expert-stat">
                                            <span className="expert-stat-icon">R</span>
                                            <strong>{formatNumber(profile.rows)}</strong>
                                            <span>Total rows</span>
                                        </div>

                                        <div className="expert-stat">
                                            <span className="expert-stat-icon">C</span>
                                            <strong>{formatNumber(profile.columns)}</strong>
                                            <span>Features</span>
                                        </div>

                                        <div className="expert-stat">
                                            <span className="expert-stat-icon">M</span>
                                            <strong>{formatNumber(profile.total_missing)}</strong>
                                            <span>Missing cells</span>
                                        </div>

                                        <div className="expert-stat">
                                            <span className="expert-stat-icon">D</span>
                                            <strong>{formatNumber(profile.duplicate_rows)}</strong>
                                            <span>Duplicate rows</span>
                                        </div>
                                    </div>

                                    <div className="expert-quality">
                                        <div className="expert-quality-heading">
                                            <span>Missing data ratio</span>
                                            <strong>{missingPercentage}%</strong>
                                        </div>
                                        <div className="expert-quality-track">
                                            <div
                                                className="expert-quality-fill"
                                                style={{
                                                    width: `${Math.min(Number(missingPercentage), 100)}%`
                                                }}
                                            />
                                        </div>
                                        <span className="expert-quality-caption">
                                            Calculated from dataset profile
                                        </span>
                                    </div>
                                </>
                            ) : (
                                <div className="expert-profile-state">
                                    {profileError || "Loading dataset information..."}
                                </div>
                            )}
                        </div>

                        <div className="expert-panel expert-capabilities">
                            <span className="expert-section-label">
                                EXPLORE WITH AI
                            </span>
                            <h2>What I can help with</h2>

                            {[
                                ["01", "Dataset understanding"],
                                ["02", "Missing value analysis"],
                                ["03", "Duplicates & outliers"],
                                ["04", "Feature statistics"],
                                ["05", "Data preparation"],
                                ["06", "Machine learning readiness"]
                            ].map(([number, label]) => (
                                <div className="expert-capability" key={number}>
                                    <span>{number}</span>
                                    <p>{label}</p>
                                    <span className="expert-capability-arrow">↗</span>
                                </div>
                            ))}
                        </div>

                        <div className="expert-sidebar-note">
                            <span className="expert-note-icon">i</span>
                            <p>
                                Answers use computed dataset information
                                and available profiling results. Always
                                review recommendations before applying changes.
                            </p>
                        </div>
                    </aside>

                    <section className="expert-chat">
                        <div className="expert-chat-header">
                            <div className="expert-chat-identity">
                                <div className="expert-ai-avatar">
                                    <span>AI</span>
                                    <i />
                                </div>

                                <div>
                                    <h2>Data Advisor</h2>
                                    <p>
                                        <span className="expert-live-dot" />
                                        Ready to analyze your data
                                    </p>
                                </div>
                            </div>

                            <div className="expert-chat-actions">
                                <span className="expert-context-label">
                                    DATASET CONTEXT ACTIVE
                                </span>
                                <button
                                    className="expert-clear"
                                    onClick={clearChat}
                                    disabled={loading}
                                >
                                    <span>↻</span> New conversation
                                </button>
                            </div>
                        </div>

                        <div className="expert-chat-body">
                            {messages.length === 1 && (
                                <div className="expert-welcome">
                                    <div className="expert-welcome-icon">
                                        <span>AI</span>
                                    </div>

                                    <span className="expert-welcome-label">
                                        YOUR PERSONAL DATA ANALYST
                                    </span>

                                    <h3>
                                        What would you like
                                        <br />
                                        to discover today?
                                    </h3>

                                    <p>
                                        Ask questions in natural language.
                                        I'll help you understand your dataset
                                        and make informed data decisions.
                                    </p>

                                    <div className="expert-prompt-grid">
                                        {suggestedQuestions.map((item) => (
                                            <button
                                                className="expert-prompt-card"
                                                key={item.icon}
                                                onClick={() => sendQuestion(item.question)}
                                                disabled={loading}
                                            >
                                                <span className="expert-prompt-number">
                                                    {item.icon}
                                                </span>
                                                <strong>{item.title}</strong>
                                                <span className="expert-prompt-description">
                                                    {item.description}
                                                </span>
                                                <span className="expert-prompt-arrow">↗</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="expert-messages">
                                {messages.map((message, index) => (
                                    <div
                                        className={`expert-message ${message.role}`}
                                        key={index}
                                    >
                                        {message.role === "assistant" && (
                                            <div className="expert-message-avatar">
                                                AI
                                            </div>
                                        )}

                                        <div className="expert-message-content">
                                            <div className="expert-message-meta">
                                                <span>
                                                    {message.role === "assistant"
                                                        ? "DATA ADVISOR"
                                                        : "YOU"}
                                                </span>
                                                {message.role === "assistant" && (
                                                    <span className="expert-ai-tag">
                                                        AI RESPONSE
                                                    </span>
                                                )}
                                            </div>

                                            <div className="expert-bubble">
                                                <MessageText text={message.text} />
                                            </div>

                                            {message.summary && (
                                                <div className="expert-response-summary">
                                                    <span className="expert-summary-heading">
                                                        DATASET CHECK
                                                    </span>
                                                    <div className="expert-summary-items">
                                                        <span>
                                                            <strong>{formatNumber(message.summary.rows)}</strong>
                                                            Rows
                                                        </span>
                                                        <span>
                                                            <strong>{formatNumber(message.summary.columns)}</strong>
                                                            Columns
                                                        </span>
                                                        <span>
                                                            <strong>{formatNumber(message.summary.cleaning_suggestions)}</strong>
                                                            Suggestions
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}

                                {loading && (
                                    <div className="expert-message assistant">
                                        <div className="expert-message-avatar">AI</div>
                                        <div className="expert-message-content">
                                            <div className="expert-message-meta">
                                                <span>DATA ADVISOR</span>
                                            </div>
                                            <div className="expert-bubble expert-thinking">
                                                <span className="expert-thinking-indicator" />
                                                Analyzing your question
                                                <span className="expert-thinking-dots">
                                                    <i />
                                                    <i />
                                                    <i />
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div ref={messagesEndRef} />
                            </div>
                        </div>

                        {error && (
                            <div className="expert-error">
                                <span>!</span>
                                {error}
                            </div>
                        )}

                        <div className="expert-composer-area">
                            <form
                                className="expert-composer"
                                onSubmit={handleSubmit}
                            >
                                <div className="expert-composer-input-wrap">
                                    <span className="expert-input-symbol">✦</span>
                                    <input
                                        ref={inputRef}
                                        value={question}
                                        onChange={(event) => setQuestion(event.target.value)}
                                        placeholder="Ask anything about your dataset..."
                                        maxLength={1000}
                                        disabled={loading}
                                    />

                                    <span className="expert-input-hint">
                                        {question.length}/1000
                                    </span>
                                </div>

                                <button
                                    type="submit"
                                    disabled={!question.trim() || loading}
                                >
                                    <span>{loading ? "Working" : "Send"}</span>
                                    <span className="expert-send-arrow">↑</span>
                                </button>
                            </form>

                            <div className="expert-composer-footer">
                                <span>AI-powered dataset assistance</span>
                                <span>Review insights before making changes</span>
                            </div>
                        </div>
                    </section>
                </section>
            </div>
        </main>
    );
}
