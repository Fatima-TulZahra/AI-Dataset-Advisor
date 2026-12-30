import { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { request } from "../api/client";
import { completeWorkflowStep } from "../utils/workflowProgress.js";
import "../styles/Overview.css";

function FileIcon() {
    return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z" />
            <path d="M13 3v7h7M8 15h8M8 18h5" />
        </svg>
    );
}

function SparkleIcon() {
    return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m12 2 1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2Z" />
            <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
        </svg>
    );
}

function Overview() {
    const { id: datasetId } = useParams();
    const location = useLocation();
    const navigate = useNavigate();

    const filename = location.state?.filename || "Uploaded Dataset";
    const uploadUsage = location.state?.uploadUsage;

const handleStartCleaning = (mode) => {
    if (mode !== "auto" && mode !== "guided") return;

    sessionStorage.setItem(
        `workflow-cleaning-mode-${datasetId}`,
        mode
    );

    completeWorkflowStep(datasetId, 2);

    if (mode === "guided") {
        navigate(`/app/d/${datasetId}/cleaning/guided`);
    } else {
        navigate(`/app/d/${datasetId}/clean/auto`);
    }
};

const [profile, setProfile] = useState(null);

const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        let active = true;

        const loadProfile = async () => {
            setLoading(true);
            setError("");
            setProfile(null);

            if (!datasetId) {
                setError("Dataset ID is missing. Please select a dataset and try again.");
                setLoading(false);
                return;
            }

            try {
                const response = await request(`/datasets/${datasetId}/profile`);

                if (active) {
                    if (response) {
                        setProfile(response);
                    } else {
                        setError("No dataset profile was returned. Please try again.");
                    }
                }
            } catch (err) {
                if (active) {
                    setError(err.message || "Unable to load dataset profile.");
                }
            } finally {
                if (active) setLoading(false);
            }
        };

        loadProfile();

        return () => {
            active = false;
        };
    }, [datasetId, retryCount]);

    if (loading) {
        return (
            <div className="overview-state" role="status" aria-live="polite">
                <div className="overview-spinner" aria-hidden="true" />
                <p>Analyzing your dataset...</p>
            </div>
        );
    }

    if (error || !profile) {
        return (
            <div className="overview-state overview-error" role="alert">
                <h2>Unable to load dataset</h2>
                <p>{error || "Dataset information is not available."}</p>

                <div className="overview-error-actions">
                    <button
                        type="button"
                        onClick={() => setRetryCount(count => count + 1)}
                    >
                        Try Again
                    </button>

                    <button
                        type="button"
                        className="overview-back-button"
                        onClick={() => navigate("/app/datasets")}
                    >
                        Back to My Datasets
                    </button>
                </div>
            </div>
        );
    }

    const columns = profile.column_info || {};

    const columnEntries = Array.isArray(columns)
        ? columns.map((column, index) => [
            column.name || column.column_name || `Column ${index + 1}`,
            column
        ])
        : Object.entries(columns);

    const missingValues = profile.missing_values || {};

    const getMissing = (name) => {
        if (Array.isArray(missingValues)) {
            const item = missingValues.find(
                value => value.column === name || value.name === name
            );
            return item?.missing_count || 0;
        }

        return missingValues[name] || 0;
    };

    const getDataType = (info) => {
        if (typeof info === "string") return info;
        return info?.data_type || info?.dtype || info?.type || "Unknown";
    };

    const getMissingPercentage = (name, info) => {
        if (info?.missing_percentage !== undefined) {
            const value = Number(info.missing_percentage);
            return Number.isFinite(value) ? value.toFixed(1) : "0.0";
        }

        const missing = Number(getMissing(name)) || 0;
        const rows = Number(profile.rows) || 0;

        if (!rows) return "0.0";

        return ((missing / rows) * 100).toFixed(1);
    };

    const totalMissing = profile.total_missing || 0;
    const missingPercentage =
        profile.overall_missing_percentage ??
        profile.missing_percentage ??
        0;
    const duplicateRows = profile.duplicate_rows || 0;

    return (
        <main className="overview-page">
            <div className="overview-container">

                <section className="overview-title-section">
                    <div className="dataset-title-icon">
                        <FileIcon />
                    </div>

                    <div className="dataset-title-copy">
                        <div className="dataset-title-meta">
                            <span className="dataset-status-badge">
                                <span />
                                Uploaded successfully
                            </span>
                            <span className="dataset-meta-label">
                                DATASET OVERVIEW
                            </span>
                        </div>

                        <h1 title={filename}>{filename}</h1>
                        <p>Understand your data before you clean it.</p>
                    </div>
                </section>

                {uploadUsage && (
                    <section style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "14px",
                        marginBottom: "24px",
                        padding: "18px 22px",
                        border: "1px solid rgba(32,216,233,0.25)",
                        borderRadius: "14px",
                        background: "rgba(32,216,233,0.07)"
                    }}>
                        <div>
                            <strong>Dataset uploaded successfully</strong>
                            <p style={{ margin: "5px 0 0", opacity: 0.8 }}>
                                {uploadUsage.remaining} of {uploadUsage.limit} daily uploads remaining.
                            </p>
                        </div>
                        <strong style={{ color: "#20d8e9" }}>
                            {uploadUsage.remaining}/{uploadUsage.limit} remaining
                        </strong>
                    </section>
                )}

                <section className="overview-stats-grid">
                    <article className="overview-stat-card">
                        <div className="stat-card-top">
                            <span className="stat-label">DATASET SIZE</span>
                            <span className="stat-icon cyan">
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <rect x="3" y="4" width="18" height="16" rx="3" />
                                    <path d="M3 9h18M8 4v5m8-5v5" />
                                </svg>
                            </span>
                        </div>
                        <h2>{Number(profile.rows || 0).toLocaleString()}</h2>
                        <p>Total records in your dataset</p>
                    </article>

                    <article className="overview-stat-card">
                        <div className="stat-card-top">
                            <span className="stat-label">FEATURES</span>
                            <span className="stat-icon blue">
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                                </svg>
                            </span>
                        </div>
                        <h2>{Number(profile.columns || 0).toLocaleString()}</h2>
                        <p>Columns available for analysis</p>
                    </article>

                    <article className="overview-stat-card">
                        <div className="stat-card-top">
                            <span className="stat-label">DUPLICATE CHECK</span>
                            <span className="stat-icon green">
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <path d="M8 8h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V8Z" />
                                    <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
                                </svg>
                            </span>
                        </div>
                        <h2>{Number(duplicateRows).toLocaleString()}</h2>
                        <p>Duplicate records detected</p>
                    </article>

                    <article className="overview-stat-card">
                        <div className="stat-card-top">
                            <span className="stat-label">MISSING VALUES</span>
                            <span className="stat-icon orange">
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <path d="M12 3 21 19H3L12 3Z" />
                                    <path d="M12 9v4m0 3h.01" />
                                </svg>
                            </span>
                        </div>
                        <h2>{Number(missingPercentage).toFixed(1)}%</h2>
                        <p>{Number(totalMissing).toLocaleString()} missing cells found</p>
                    </article>
                </section>

                <section className="overview-main-grid">
                    <div className="columns-panel">
                        <div className="panel-heading">
                            <div>
                                <div className="panel-title-row">
                                    <h2>Column insights</h2>
                                    <span className="panel-count">
                                        {columnEntries.length} columns
                                    </span>
                                </div>
                                <p>
                                    A quick look at your dataset's structure and quality.
                                </p>
                            </div>
                        </div>

                        <div className="table-wrapper">
                            <table
                                className="overview-table"
                                aria-label="Dataset column insights"
                            >
                                <thead>
                                    <tr>
                                        <th scope="col">COLUMN NAME</th>
                                        <th scope="col">DATA TYPE</th>
                                        <th scope="col">MISSING</th>
                                        <th scope="col">PROFILE</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {columnEntries.map(([name, info]) => {
                                        const percentage = getMissingPercentage(name, info);
                                        const hasMissing = Number(percentage) > 0;

                                        return (
                                            <tr key={name}>
                                                <td className="column-name">{name}</td>
                                                <td>
                                                    <span className="data-type-label">
                                                        {getDataType(info)}
                                                    </span>
                                                </td>
                                                <td>{percentage}%</td>
                                                <td>
                                                    <span
                                                        className={`column-quality ${
                                                            hasMissing
                                                                ? "quality-warning"
                                                                : "quality-clean"
                                                        }`}
                                                    >
                                                        <span />
                                                        {hasMissing ? "Needs attention" : "Clean"}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {columnEntries.length === 0 && (
                            <div className="empty-columns">
                                No column information is available.
                            </div>
                        )}
                    </div>

                    <aside className="next-panel">
                        <div className="next-panel-icon">
                            <SparkleIcon />
                        </div>

                        <span className="next-panel-eyebrow">NEXT STEP</span>
                        <h2>Ready to improve your data?</h2>
                        <p>
                            Review data quality issues and prepare your dataset
                            for reliable analysis.
                        </p>

                        <div className="next-feature-list">
                            <div>
                                <span className="feature-check">1</span>
                                <span>Review missing values</span>
                            </div>
                            <div>
                                <span className="feature-check">2</span>
                                <span>Inspect outliers and data types</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="guided-button primary"
                            onClick={() => handleStartCleaning("guided")}
                            // onClick={() =>
                            //     navigate(`/app/d/${datasetId}/cleaning/guided`)
                            // }
                        >
                            Start guided cleaning
                            <span className="button-arrow">-&gt;</span>
                        </button>

                        <button
                            type="button"
                            className="guided-button secondary"
                            onClick={() => handleStartCleaning("auto")}
                        >
                            Auto Clean
                            </button>
                        <div className="original-file-note">
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                <path d="M12 3 20 6v5c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-3Z" />
                                <path d="m9 12 2 2 4-4" />
                            </svg>
                            Your original file is never modified.
                        </div>
                    </aside>
                </section>
            </div>
        </main>
    );

}
export default Overview;
