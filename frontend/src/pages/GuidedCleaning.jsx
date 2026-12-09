
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { request } from "../api/client";
import "../styles/GuidedCleaning.css";

const actionLabels = {
    drop_duplicates: "Remove duplicate rows",
    drop_column: "Remove column",
    impute_median: "Fill missing values with median",
    impute_mode: "Fill missing values with mode",
    normalize_text: "Normalize text",
    flag_outliers: "Flag potential outliers",
    convert_numeric: "Convert to numeric",
    convert_datetime: "Convert to datetime",
};

function suggestionKey(item) {
    return [
        item.type || "",
        item.column || "",
        item.recommended_action || "",
    ].join("::");
}

export default function GuidedCleaning() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [suggestions, setSuggestions] = useState([]);
    const [decisions, setDecisions] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [applying, setApplying] = useState(false);
    const [applyResult, setApplyResult] = useState(null);
    const [applyError, setApplyError] = useState("");

    const loadSuggestions = async () => {
        setLoading(true);
        setError("");

        try {
            const data = await request(
                `/datasets/${id}/cleaning/suggestions`
            );

            setSuggestions(data.suggestions || []);
            setDecisions({});
            setApplyResult(null);
            setApplyError("");
        } catch (err) {
            setError(err.message || "Unable to load cleaning suggestions.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSuggestions();
    }, [id]);

    const decide = (item, decision) => {
        const key = suggestionKey(item);

        setDecisions((previous) => ({
            ...previous,
            [key]: decision,
        }));

        setApplyResult(null);
        setApplyError("");
    };

    const accepted = Object.values(decisions).filter(
        (value) => value === "accepted"
    ).length;

    const skipped = Object.values(decisions).filter(
        (value) => value === "skipped"
    ).length;

    const acceptedSuggestions = suggestions.filter(
        (item) => decisions[suggestionKey(item)] === "accepted"
    );

    const applyCleaning = async () => {
        if (acceptedSuggestions.length === 0) {
            setApplyError("Please accept at least one recommendation first.");
            return;
        }

        setApplying(true);
        setApplyError("");
        setApplyResult(null);

        try {
            const result = await request(
                `/datasets/${id}/cleaning/apply`,
                {
                    method: "POST",
                    body: acceptedSuggestions,
                }
            );

            setApplyResult(result);
        } catch (err) {
            setApplyError(
                err.message || "Unable to apply cleaning recommendations."
            );
        } finally {
            setApplying(false);
        }
    };

    if (loading) {
        return (
            <div className="guided-loading">
                Analyzing your dataset...
            </div>
        );
    }

    if (error) {
        return (
            <div className="guided-loading guided-error">
                <h2>Unable to load suggestions</h2>
                <p>{error}</p>

                <button onClick={loadSuggestions}>
                    Try Again
                </button>

                <button onClick={() => navigate(`/app/d/${id}/overview`)}>
                    Back to Overview
                </button>
            </div>
        );
    }

    return (
        <main className="guided-page">
            <header className="guided-header">
                <button
                    className="guided-back"
                    onClick={() => navigate(`/app/d/${id}/overview`)}
                >
                    Back to Overview
                </button>

                <span className="guided-label">
                    DATA CLEANING WORKSPACE
                </span>

                <h1>Guided Cleaning</h1>

                <p>
                    Review the issues detected in your uploaded dataset
                    and decide which recommendations to keep.
                </p>
            </header>

            <div className="guided-steps">
                <span className="completed">01 Upload</span>
                <span className="completed">02 Overview</span>
                <span className="current">03 Guided Cleaning</span>
                <span>04 Results</span>
            </div>

            <section className="guided-summary">
                <div>
                    <span>TOTAL ISSUES</span>
                    <h2>{suggestions.length}</h2>
                </div>

                <div>
                    <span>ACCEPTED FOR REVIEW</span>
                    <h2>{accepted}</h2>
                </div>

                <div>
                    <span>SKIPPED</span>
                    <h2>{skipped}</h2>
                </div>
            </section>

            <section className="suggestions-section">
                <div className="suggestions-heading">
                    <div>
                        <h2>Detected Issues</h2>
                        <p>
                            Recommendations generated from your actual dataset.
                        </p>
                    </div>

                    <span>{suggestions.length} suggestions</span>
                </div>

                {suggestions.length === 0 ? (
                    <div className="no-suggestions">
                        <h2>Great! No issues detected.</h2>
                        <p>
                            The analysis did not find any issues requiring
                            cleaning recommendations.
                        </p>
                    </div>
                ) : (
                    <div className="suggestion-list">
                        {suggestions.map((item) => {
                            const key = suggestionKey(item);

                            return (
                                <article
                                    className="suggestion-card"
                                    key={key}
                                >
                                    <div className="suggestion-top">
                                        <div>
                                            <span
                                                className={`severity ${item.severity}`}
                                            >
                                                {item.severity || "unknown"} severity
                                            </span>

                                            <h3>
                                                {(item.type || "Data issue")
                                                    .replaceAll("_", " ")
                                                    .replace(/\b\w/g, (char) =>
                                                        char.toUpperCase()
                                                    )}
                                            </h3>
                                        </div>

                                        <span
                                            className={
                                                item.safe_for_auto
                                                    ? "safety safe"
                                                    : "safety unsafe"
                                            }
                                        >
                                            {item.safe_for_auto
                                                ? "Safe recommendation"
                                                : "Requires manual review"}
                                        </span>
                                    </div>

                                    <p className="suggestion-reason">
                                        {item.reason}
                                    </p>

                                    {item.column && (
                                        <p className="suggestion-detail">
                                            <strong>Column:</strong>{" "}
                                            {item.column}
                                        </p>
                                    )}

                                    <p className="suggestion-detail">
                                        <strong>Recommended action:</strong>{" "}
                                        {actionLabels[item.recommended_action] ||
                                            item.recommended_action ||
                                            "Review manually"}
                                    </p>

                                    {item.count !== undefined && (
                                        <p className="suggestion-detail">
                                            <strong>Affected records:</strong>{" "}
                                            {item.count}
                                        </p>
                                    )}

                                    <div className="suggestion-actions">
                                        <button
                                            className={
                                                decisions[key] === "accepted"
                                                    ? "accept-button selected"
                                                    : "accept-button"
                                            }
                                            onClick={() =>
                                                decide(item, "accepted")
                                            }
                                        >
                                            {decisions[key] === "accepted"
                                                ? "Selected"
                                                : "Accept recommendation"}
                                        </button>

                                        <button
                                            className={
                                                decisions[key] === "skipped"
                                                    ? "skip-button selected"
                                                    : "skip-button"
                                            }
                                            onClick={() =>
                                                decide(item, "skipped")
                                            }
                                        >
                                            {decisions[key] === "skipped"
                                                ? "Skipped"
                                                : "Skip"}
                                        </button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            <section className="cleaning-apply-section">
                <h2>Apply Cleaning</h2>

                <p>
                    {accepted} recommendation(s) selected.
                    Only supported and verified safe operations will be applied.
                </p>

                <button
                    className="accept-button"
                    onClick={applyCleaning}
                    disabled={applying || accepted === 0}
                >
                    {applying ? "Applying Cleaning..." : "Apply Cleaning"}
                </button>

                {applyError && (
                    <p className="guided-error">
                        {applyError}
                    </p>
                )}

                {applyResult && (
                    <div className="cleaning-result">
                        <h3>
                            {applyResult.applied
                                ? "Cleaning completed"
                                : "Manual review required"}
                        </h3>

                        <p>{applyResult.message || "Cleaning operations processed."}</p>

                        {applyResult.applied && (
                            <>
                                <p>
                                    Rows: {applyResult.rows_before} →{" "}
                                    {applyResult.rows_after}
                                </p>

                                <p>
                                    Columns: {applyResult.columns_before} →{" "}
                                    {applyResult.columns_after}
                                </p>

                                <a
                                    href={`/api/datasets/${id}/cleaning/download`}
                                    download="cleaned_dataset.csv"
                                >
                                    Download Cleaned Dataset
                                </a>
                            </>
                        )}

                        {applyResult.needs_confirmation?.length > 0 && (
                            <div>
                                <h4>Recommendations needing manual review</h4>

                                <ul>
                                    {applyResult.needs_confirmation.map(
                                        (item, index) => (
                                            <li key={index}>
                                                {item.reason ||
                                                    item.recommended_action}
                                            </li>
                                        )
                                    )}
                                </ul>
                            </div>
                        )}
                    </div>
                )}
            </section>

            <p className="guided-notice">
                Your original dataset is preserved. Cleaning operations
                create a separate cleaned dataset.
            </p>
        </main>
    );
}
