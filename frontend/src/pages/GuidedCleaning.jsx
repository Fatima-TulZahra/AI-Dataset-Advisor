
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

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

function formatLabel(value) {
    return String(value || "Data issue")
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatValue(value) {
    if (value === null || value === undefined || value === "") {
        return "NULL";
    }

    if (typeof value === "object") {
        return JSON.stringify(value);
    }

    return String(value);
}

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function GuidedCleaning() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [suggestions, setSuggestions] = useState([]);
    const [decisions, setDecisions] = useState({});

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [preview, setPreview] = useState(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewError, setPreviewError] = useState("");

    const [applying, setApplying] = useState(false);
    const [applyResult, setApplyResult] = useState(null);
    const [applyError, setApplyError] = useState("");

    const [search, setSearch] = useState("");
    const [activeTab, setActiveTab] = useState("preview");

    const [animatedSnapshot, setAnimatedSnapshot] = useState(null);
    const [activeAnimationStep, setActiveAnimationStep] = useState(null);
    const [animationProgress, setAnimationProgress] = useState(0);
    const [animationMessage, setAnimationMessage] = useState("");

    const loadSuggestions = async () => {
        setLoading(true);
        setError("");

        try {
            const data = await request(
                `/datasets/${id}/cleaning/suggestions`
            );

            setSuggestions(data.suggestions || []);
            setDecisions({});
            setPreview(null);
            setAnimatedSnapshot(null);
            setActiveAnimationStep(null);
            setApplyResult(null);
            setApplyError("");
        } catch (err) {
            setError(
                err.message || "Unable to load cleaning suggestions."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSuggestions();
    }, [id]);

    const acceptedSuggestions = useMemo(() => {
        return suggestions.filter(
            (item) => decisions[suggestionKey(item)] === "accepted"
        );
    }, [suggestions, decisions]);

    useEffect(() => {
        if (acceptedSuggestions.length === 0) {
            setPreview(null);
            setAnimatedSnapshot(null);
            setActiveAnimationStep(null);
            setPreviewError("");
            setPreviewLoading(false);
            return;
        }

        let active = true;

        const loadPreview = async () => {
            setPreviewLoading(true);
            setPreviewError("");

            try {
                const result = await request(
                    `/datasets/${id}/cleaning/preview`,
                    {
                        method: "POST",
                        body: acceptedSuggestions,
                    }
                );

                if (active) {
                    setPreview(result);
                    setAnimatedSnapshot(null);
                    setActiveAnimationStep(null);
                    setAnimationProgress(0);
                }
            } catch (err) {
                if (active) {
                    setPreview(null);
                    setPreviewError(
                        err.message || "Unable to generate dataset preview."
                    );
                }
            } finally {
                if (active) {
                    setPreviewLoading(false);
                }
            }
        };

        loadPreview();

        return () => {
            active = false;
        };
    }, [id, acceptedSuggestions]);

    const decide = (item, decision) => {
        const key = suggestionKey(item);

        setDecisions((previous) => ({
            ...previous,
            [key]: decision,
        }));

        setApplyResult(null);
        setApplyError("");
        setAnimatedSnapshot(null);
        setActiveAnimationStep(null);
    };

    const accepted = acceptedSuggestions.length;

    const skipped = Object.values(decisions).filter(
        (value) => value === "skipped"
    ).length;

    const remaining = suggestions.length - accepted - skipped;

    const applyCleaning = async () => {
        if (accepted === 0) {
            setApplyError("Please accept at least one recommendation first.");
            return;
        }

        if (!preview || previewLoading) {
            setApplyError("Please wait until the dataset preview is ready.");
            return;
        }

        setApplying(true);
        setApplyError("");
        setApplyResult(null);
        setAnimationProgress(0);
        setAnimationMessage("Preparing your dataset...");
        setAnimatedSnapshot(preview.initial);
        setActiveAnimationStep(null);
        setActiveTab("preview");

        try {
            const result = await request(
                `/datasets/${id}/cleaning/apply`,
                {
                    method: "POST",
                    body: acceptedSuggestions,
                }
            );

            if (result.applied && preview.steps?.length) {
                const totalSteps = preview.steps.length;

                await wait(500);

                for (let index = 0; index < totalSteps; index++) {
                    const step = preview.steps[index];

                    setAnimationMessage(
                        `Step ${index + 1} of ${totalSteps}: ${actionLabels[step.suggestion?.recommended_action] ||
                        formatLabel(step.suggestion?.type)
                        }`
                    );

                    setActiveAnimationStep(step.step);
                    setAnimatedSnapshot(step.after);
                    setAnimationProgress(
                        Math.round(((index + 1) / totalSteps) * 100)
                    );

                    await wait(900);
                }

                setAnimationMessage("All cleaning operations completed.");
                await wait(350);
            }

            setApplyResult(result);
        } catch (err) {
            setApplyError(
                err.message || "Unable to apply cleaning recommendations."
            );
            setAnimatedSnapshot(null);
            setActiveAnimationStep(null);
            setAnimationProgress(0);
            setAnimationMessage("");
        } finally {
            setApplying(false);
        }
    };

    const lastStep = preview?.steps?.length
        ? preview.steps[preview.steps.length - 1]
        : null;

    const activeStep = preview?.steps?.find(
        (step) => step.step === activeAnimationStep
    );

    const currentSnapshot =
        animatedSnapshot || preview?.final || null;

    // const changedCells =
    //     activeStep?.changes?.changed_cells ||
    //     lastStep?.changes?.changed_cells ||
    //     [];

    // const changedCellKeys = new Set(
    //     changedCells.map(
    //         (cell) => `${cell.row_id}::${cell.column}`
    //     )
    // );

    // const removedRowIds = new Set(
    //     activeStep?.changes?.removed_row_ids ||
    //     lastStep?.changes?.removed_row_ids ||
    //     []
    // );

    // During animation, show the current operation.
    // Otherwise, show the combined changes from all operations.

    const visibleSteps =
        applying && activeStep
            ? [activeStep]
            : preview?.steps || [];

    const visibleChanges = visibleSteps.map(
        (step) => step.changes || {}
    );

    const changedCellsMap = new Map();

    visibleChanges.forEach((changes) => {
        (changes.changed_cells || []).forEach((cell) => {
            const key = `${cell.row_id}::${cell.column}`;

            if (changedCellsMap.has(key)) {
                const existing = changedCellsMap.get(key);

                changedCellsMap.set(key, {
                    ...existing,
                    new_value: cell.new_value,
                });
            } else {
                changedCellsMap.set(key, cell);
            }
        });
    });

    const changedCells = Array.from(
        changedCellsMap.values()
    );

    const changedCellKeys = new Set(
        changedCells.map(
            (cell) => `${cell.row_id}::${cell.column}`
        )
    );

    const removedRowIds = new Set(
        visibleChanges.flatMap(
            (changes) => changes.removed_row_ids || []
        )
    );

    const addedColumns = [
        ...new Set(
            visibleChanges.flatMap(
                (changes) => changes.columns_added || []
            )
        )
    ];

    const addedColumnSet = new Set(addedColumns);

    const removedColumns = [
        ...new Set(
            visibleChanges.flatMap(
                (changes) => changes.columns_removed || []
            )
        )
    ];

    const totalChangedCells = visibleChanges.reduce(
        (total, changes) =>
            total + (changes.total_changed_cells || 0),
        0
    );

    const totalRowsRemoved = visibleChanges.reduce(
        (total, changes) =>
            total + (changes.rows_removed || 0),
        0
    );

    const filteredSuggestions = suggestions.filter((item) => {
        const searchable = [
            item.type,
            item.column,
            item.reason,
            item.recommended_action,
        ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

        return searchable.includes(search.toLowerCase());
    });

    if (loading) {
        return (
            <div className="guided-loading">
                <div className="loading-spinner" />
                <h2>Analyzing your dataset...</h2>
                <p>Finding cleaning opportunities</p>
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

                <button
                    onClick={() =>
                        navigate(`/app/d/${id}/overview`)
                    }
                >
                    Back to Overview
                </button>
            </div>
        );
    }

    return (
        <main className="guided-page">

            <header className="workspace-header">
                <div className="workspace-heading">
                    <button
                        className="guided-back"
                        onClick={() =>
                            navigate(`/app/d/${id}/overview`)
                        }
                    >
                        ← Back to Overview
                    </button>

                    <div className="guided-label">
                        DATA QUALITY WORKSPACE
                    </div>

                    <h1>
                        Guided <span>Cleaning</span>
                    </h1>

                    <p>
                        Review recommendations and watch your dataset
                        transform through real cleaning operations.
                    </p>
                </div>

                <div className="workspace-status">
                    <span className="status-dot" />
                    DATASET CONNECTED
                </div>
            </header>

            <section className="guided-steps">
                <div className="step-item completed">
                    <span>01</span>
                    <div>
                        <strong>Upload</strong>
                        <small>Completed</small>
                    </div>
                </div>

                <div className="step-line completed-line" />

                <div className="step-item completed">
                    <span>02</span>
                    <div>
                        <strong>Overview</strong>
                        <small>Completed</small>
                    </div>
                </div>

                <div className="step-line active-line" />

                <div className="step-item current">
                    <span>03</span>
                    <div>
                        <strong>Guided Cleaning</strong>
                        <small>In progress</small>
                    </div>
                </div>

                <div className="step-line" />

                <div className="step-item">
                    <span>04</span>
                    <div>
                        <strong>Results</strong>
                        <small>Pending</small>
                    </div>
                </div>
            </section>

            <section className="guided-summary">
                <div className="stat-card">
                    <div className="stat-icon cyan">⌕</div>
                    <div>
                        <span>DETECTED ISSUES</span>
                        <h2>{suggestions.length}</h2>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon green">✓</div>
                    <div>
                        <span>ACCEPTED</span>
                        <h2>{accepted}</h2>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon orange">↗</div>
                    <div>
                        <span>SKIPPED</span>
                        <h2>{skipped}</h2>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon purple">◷</div>
                    <div>
                        <span>REMAINING</span>
                        <h2>{remaining}</h2>
                    </div>
                </div>
            </section>

            <section className="cleaning-workspace">

                <aside className="recommendations-panel">
                    <div className="panel-heading">
                        <div>
                            <span className="panel-eyebrow">
                                ANALYSIS ENGINE
                            </span>

                            <h2>Cleaning suggestions</h2>

                            <p>
                                Review and select operations for your dataset.
                            </p>
                        </div>

                        <span className="issue-count">
                            {suggestions.length} ISSUES
                        </span>
                    </div>

                    <div className="suggestion-search">
                        <span>⌕</span>

                        <input
                            type="text"
                            placeholder="Search issues or columns..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <div className="recommendation-list">
                        {filteredSuggestions.length === 0 ? (
                            <div className="empty-recommendations">
                                <h3>No matching issues</h3>
                                <p>Try another search term.</p>
                            </div>
                        ) : (
                            filteredSuggestions.map((item, index) => {
                                const key = suggestionKey(item);
                                const decision = decisions[key];

                                return (
                                    <motion.article
                                        key={key}
                                        className={`recommendation-card ${decision === "accepted"
                                            ? "recommendation-accepted"
                                            : decision === "skipped"
                                                ? "recommendation-skipped"
                                                : ""
                                            }`}
                                        layout
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{
                                            duration: 0.25,
                                            delay: Math.min(index * 0.025, 0.2),
                                        }}
                                    >
                                        <div className="recommendation-top">
                                            <span
                                                className={`severity-badge ${item.severity || "unknown"
                                                    }`}
                                            >
                                                {item.severity || "unknown"}
                                            </span>

                                            <span className="recommendation-number">
                                                ISSUE {String(index + 1).padStart(2, "0")}
                                            </span>
                                        </div>

                                        <h3>{formatLabel(item.type)}</h3>

                                        {item.column && (
                                            <div className="column-tag">
                                                COLUMN: {item.column}
                                            </div>
                                        )}

                                        <p className="recommendation-reason">
                                            {item.reason || "Review this dataset issue."}
                                        </p>

                                        <div className="recommended-action">
                                            <span>RECOMMENDED ACTION</span>
                                            <strong>
                                                {actionLabels[item.recommended_action] ||
                                                    item.recommended_action ||
                                                    "Manual review"}
                                            </strong>
                                        </div>

                                        {item.count !== undefined && (
                                            <div className="affected-count">
                                                Affected records:
                                                <strong>{item.count}</strong>
                                            </div>
                                        )}

                                        <div className="recommendation-footer">
                                            <span
                                                className={
                                                    item.safe_for_auto
                                                        ? "safety-label safe"
                                                        : "safety-label unsafe"
                                                }
                                            >
                                                {item.safe_for_auto
                                                    ? "● Auto safe"
                                                    : "● Manual review"}
                                            </span>

                                            <div className="decision-buttons">
                                                <button
                                                    className={`accept-button ${decision === "accepted"
                                                        ? "selected"
                                                        : ""
                                                        }`}
                                                    disabled={applying}
                                                    onClick={() =>
                                                        decide(
                                                            item,
                                                            decision === "accepted"
                                                                ? "skipped"
                                                                : "accepted"
                                                        )
                                                    }
                                                >
                                                    {decision === "accepted"
                                                        ? "✓ Accepted"
                                                        : "Accept"}
                                                </button>

                                                <button
                                                    className={`skip-button ${decision === "skipped"
                                                        ? "selected"
                                                        : ""
                                                        }`}
                                                    disabled={applying}
                                                    onClick={() =>
                                                        decide(
                                                            item,
                                                            decision === "skipped"
                                                                ? "accepted"
                                                                : "skipped"
                                                        )
                                                    }
                                                >
                                                    {decision === "skipped"
                                                        ? "Skipped"
                                                        : "Skip"}
                                                </button>
                                            </div>
                                        </div>
                                    </motion.article>
                                );
                            })
                        )}
                    </div>
                </aside>

                <section className="dataset-panel">
                    <div className="dataset-panel-header">
                        <div>
                            <span className="panel-eyebrow">
                                LIVE DATASET INSPECTOR
                            </span>

                            <h2>Dataset preview</h2>

                            <p>
                                Watch actual dataset changes as operations run.
                            </p>
                        </div>

                        <span className="live-indicator">
                            <span />
                            {applying ? "PROCESSING" : "LIVE PREVIEW"}
                        </span>
                    </div>

                    <div className="preview-tabs">
                        <button
                            className={activeTab === "preview" ? "active" : ""}
                            onClick={() => setActiveTab("preview")}
                        >
                            Dataset
                        </button>

                        <button
                            className={activeTab === "changes" ? "active" : ""}
                            onClick={() => setActiveTab("changes")}
                        >
                            Changes
                            {/* {lastStep?.changes?.total_changed_cells > 0 && (
                                <span className="tab-count">
                                    {lastStep.changes.total_changed_cells}
                                </span>
                            )} */}
                            {(
                                totalChangedCells +
                                totalRowsRemoved +
                                addedColumns.length +
                                removedColumns.length
                            ) > 0 && (
                                    <span className="tab-count">
                                        {(
                                            totalChangedCells +
                                            totalRowsRemoved +
                                            addedColumns.length +
                                            removedColumns.length
                                        )}
                                    </span>
                                )}
                        </button>
                    </div>

                    {applying && (
                        <motion.div
                            className="cleaning-animation-status"
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                        >
                            <div className="animation-status-top">
                                <span className="animation-pulse" />
                                <strong>{animationMessage}</strong>
                                <span>{animationProgress}%</span>
                            </div>

                            <div className="animation-progress-track">
                                <motion.div
                                    className="animation-progress-fill"
                                    animate={{ width: `${animationProgress}%` }}
                                    transition={{ duration: 0.4 }}
                                />
                            </div>
                        </motion.div>
                    )}

                    {previewLoading && (
                        <div className="preview-loading">
                            <div className="loading-spinner small-spinner" />
                            <p>Processing actual dataset operations...</p>
                        </div>
                    )}

                    {previewError && !previewLoading && (
                        <div className="preview-error">
                            <h3>Preview unavailable</h3>
                            <p>{previewError}</p>
                        </div>
                    )}

                    {!previewLoading && !previewError && !preview && (
                        <div className="preview-empty">
                            <div className="preview-empty-icon">⌁</div>
                            <h3>Your dataset preview will appear here</h3>
                            <p>
                                Accept a cleaning recommendation to see
                                the actual changes.
                            </p>
                        </div>
                    )}

                    {!previewLoading &&
                        !previewError &&
                        preview &&
                        activeTab === "preview" && (
                            <div className="dataset-table-container">
                                <div className="table-toolbar">
                                    <div>
                                        <span className="table-dot" />
                                        {applying ? "Cleaning in progress" : "Current dataset"}
                                    </div>

                                    <span>
                                        {currentSnapshot?.rows ?? 0} rows
                                        {" · "}
                                        {currentSnapshot?.columns_count ?? 0} columns
                                    </span>
                                </div>

                                <div className="dataset-table-scroll">
                                    <table className="dataset-table">
                                        <thead>
                                            <tr>
                                                <th className="row-number">#</th>

                                                {currentSnapshot?.columns?.map(
                                                    (column) => (
                                                        <th key={column}>
                                                            {column}
                                                        </th>
                                                    )
                                                )}
                                            </tr>
                                        </thead>

                                        <tbody>
                                            <AnimatePresence mode="popLayout">
                                                {currentSnapshot?.preview_rows?.map(
                                                    (row, rowIndex) => {
                                                        const rowId = String(
                                                            currentSnapshot.preview_row_ids?.[rowIndex] ??
                                                            rowIndex
                                                        );

                                                        return (
                                                            <motion.tr
                                                                key={rowId}
                                                                layout
                                                                initial={{
                                                                    opacity: 0,
                                                                    backgroundColor: "rgba(34,211,238,0.25)",
                                                                }}
                                                                animate={{
                                                                    opacity: 1,
                                                                    backgroundColor: "rgba(0,0,0,0)",
                                                                }}
                                                                exit={{
                                                                    opacity: 0,
                                                                    x: -35,
                                                                    height: 0,
                                                                }}
                                                                transition={{
                                                                    duration: 0.45,
                                                                }}
                                                            >
                                                                <td className="row-number">
                                                                    {rowIndex + 1}
                                                                </td>

                                                                {currentSnapshot.columns.map(
                                                                    (column) => {
                                                                        // const changed =
                                                                        //     changedCellKeys.has(
                                                                        //         `${rowId}::${column}`
                                                                        //     );

                                                                        const changed =
                                                                            changedCellKeys.has(
                                                                                `${rowId}::${column}`
                                                                            ) || addedColumnSet.has(column);

                                                                        return (
                                                                            <td
                                                                                key={column}
                                                                                className={
                                                                                    changed
                                                                                        ? "changed-cell"
                                                                                        : ""
                                                                                }
                                                                                title={
                                                                                    changed
                                                                                        ? "Changed by cleaning operation"
                                                                                        : ""
                                                                                }
                                                                            >
                                                                                {formatValue(row[column])}

                                                                                {/* {changed && (
                                                                                    <motion.span
                                                                                        className="change-indicator"
                                                                                        initial={{
                                                                                            opacity: 0,
                                                                                            scale: 0.7,
                                                                                        }}
                                                                                        animate={{
                                                                                            opacity: 1,
                                                                                            scale: 1,
                                                                                        }}
                                                                                    >
                                                                                        UPDATED
                                                                                    </motion.span>
                                                                                )} */}

                                                                                {changed && (
                                                                                    <motion.span
                                                                                        className="change-indicator"
                                                                                        initial={{
                                                                                            opacity: 0,
                                                                                            scale: 0.7,
                                                                                        }}
                                                                                        animate={{
                                                                                            opacity: 1,
                                                                                            scale: 1,
                                                                                        }}
                                                                                    >
                                                                                        {addedColumnSet.has(column) ? "ADDED" : "UPDATED"}
                                                                                    </motion.span>
                                                                                )}
                                                                            </td>
                                                                        );
                                                                    }
                                                                )}
                                                            </motion.tr>
                                                        );
                                                    }
                                                )}
                                            </AnimatePresence>
                                        </tbody>
                                    </table>
                                </div>

                                <div className="table-footer">
                                    Showing up to 12 rows from the actual dataset.
                                </div>
                            </div>
                        )}

                    {!previewLoading &&
                        !previewError &&
                        preview &&
                        activeTab === "changes" && (
                            <div className="changes-panel">
                                {/* <div className="change-stat-grid">
                                    <div>
                                        <span>ROWS REMOVED</span>
                                        <strong>
                                            {activeStep?.changes?.rows_removed ??
                                                lastStep?.changes?.rows_removed ?? 0}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>CELLS CHANGED</span>
                                        <strong>
                                            {activeStep?.changes?.total_changed_cells ??
                                                lastStep?.changes?.total_changed_cells ?? 0}
                                        </strong>
                                    </div>

                                    <div>
                                        <span>COLUMNS REMOVED</span>
                                        <strong>
                                            {activeStep?.changes?.columns_removed?.length ??
                                                lastStep?.changes?.columns_removed?.length ?? 0}
                                        </strong>
                                    </div>
                                </div> */}

                                <div className="change-stat-grid">
                                    <div>
                                        <span>ROWS REMOVED</span>
                                        <strong>{totalRowsRemoved}</strong>
                                    </div>

                                    <div>
                                        <span>CELLS CHANGED</span>
                                        <strong>{totalChangedCells}</strong>
                                    </div>

                                    <div>
                                        <span>COLUMNS ADDED</span>
                                        <strong>{addedColumns.length}</strong>
                                    </div>

                                    <div>
                                        <span>COLUMNS REMOVED</span>
                                        <strong>{removedColumns.length}</strong>
                                    </div>
                                </div>

                                <h3>Operation changes</h3>

                                {activeStep && !activeStep.applied && (
                                    <p className="no-change-message">
                                        This recommendation requires manual review.
                                        No automatic operation was performed.
                                    </p>
                                )}

                                {changedCells.length === 0 &&
                                    totalRowsRemoved === 0 &&
                                    addedColumns.length === 0 &&
                                    removedColumns.length === 0 && (
                                        <p className="no-change-message">
                                            No dataset values changed in this operation.
                                        </p>
                                    )}

                                <div className="change-list">
                                    {changedCells.slice(0, 30).map(
                                        (cell, index) => (
                                            <div
                                                className="change-item"
                                                key={`${cell.row_id}-${cell.column}-${index}`}
                                            >
                                                <span className="change-column">
                                                    {cell.column}
                                                </span>

                                                <span className="old-value">
                                                    {formatValue(cell.old_value)}
                                                </span>

                                                <span className="change-arrow">→</span>

                                                <span className="new-value">
                                                    {formatValue(cell.new_value)}
                                                </span>
                                            </div>
                                        )
                                    )}
                                </div>

                                {addedColumns.map((column) => (
                                    <div className="removed-column" key={column}>
                                        Added column: {column}
                                    </div>
                                ))}

                                {/* {(activeStep?.changes?.removed_row_ids ||
                                    lastStep?.changes?.removed_row_ids)?.length > 0 && (
                                        <p className="removed-info">
                                            Removed row IDs:
                                            {" "}
                                            {(activeStep?.changes?.removed_row_ids ||
                                                lastStep?.changes?.removed_row_ids).join(", ")}
                                        </p>
                                    )} */}

                                {removedRowIds.size > 0 && (
                                    <p className="removed-info">
                                        Removed row IDs:
                                        {" "}
                                        {Array.from(removedRowIds).join(", ")}
                                    </p>
                                )}

                                {/* {(activeStep?.changes?.columns_removed ||
                                    lastStep?.changes?.columns_removed || []).map(
                                        (column) => (
                                            <div className="removed-column" key={column}>
                                                Removed column: {column}
                                            </div>
                                        )
                                    )} */}

                                {removedColumns.map((column) => (
                                    <div className="removed-column" key={column}>
                                        Removed column: {column}
                                    </div>
                                ))}
                            </div>
                        )}

                    {preview && !previewLoading && (
                        <div className="preview-bottom-stats">
                            <div>
                                <span>ORIGINAL ROWS</span>
                                <strong>{preview.initial.rows}</strong>
                            </div>

                            <div>
                                <span>CURRENT ROWS</span>
                                <strong>{currentSnapshot?.rows ?? preview.final.rows}</strong>
                            </div>

                            <div>
                                <span>OPERATIONS</span>
                                <strong>{preview.steps.length}</strong>
                            </div>
                        </div>
                    )}
                </section>
            </section>

            <section className="apply-workspace">
                <div>
                    <span className="panel-eyebrow">
                        FINALIZE YOUR DATASET
                    </span>

                    <h2>Ready to clean your dataset?</h2>

                    <p>
                        {accepted} recommendation(s) accepted.
                        Your original dataset will remain unchanged.
                    </p>
                </div>

                <button
                    className="apply-cleaning-button"
                    onClick={applyCleaning}
                    disabled={
                        applying ||
                        accepted === 0 ||
                        previewLoading ||
                        !preview
                    }
                >
                    {applying
                        ? "Cleaning in progress..."
                        : "Apply Cleaning →"}
                </button>
            </section>

            {applyError && (
                <div className="apply-error">
                    {applyError}
                </div>
            )}

            {applyResult && (
                <motion.section
                    className="cleaning-result"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45 }}
                >
                    <div className="result-heading">
                        <span className="result-success">
                            {applyResult.applied ? "✓" : "!"}
                        </span>

                        <div>
                            <h2>
                                {applyResult.applied
                                    ? "Cleaning completed"
                                    : "Manual review required"}
                            </h2>

                            <p>
                                {applyResult.message ||
                                    "Cleaning operations processed."}
                            </p>
                        </div>
                    </div>

                    {applyResult.applied && (
                        <>
                            <div className="result-stats">
                                <div>
                                    <span>ROWS BEFORE</span>
                                    <strong>{applyResult.rows_before}</strong>
                                </div>

                                <div>
                                    <span>ROWS AFTER</span>
                                    <strong>{applyResult.rows_after}</strong>
                                </div>

                                <div>
                                    <span>COLUMNS BEFORE</span>
                                    <strong>{applyResult.columns_before}</strong>
                                </div>

                                <div>
                                    <span>COLUMNS AFTER</span>
                                    <strong>{applyResult.columns_after}</strong>
                                </div>
                            </div>

                            <a
                                className="download-cleaned-button"
                                href={`/api/datasets/${id}/cleaning/download`}
                                download="cleaned_dataset.csv"
                            >
                                ↓ Download Cleaned Dataset
                            </a>

                            <button
                                type="button"
                                className="continue-models-button"
                                onClick={() => navigate(`/app/d/${id}/models`)}
                            >
                                Continue to Model Recommendations →
                            </button>

                        </>
                    )}

                    {applyResult.needs_confirmation?.length > 0 && (
                        <div className="manual-review-list">
                            <h3>Recommendations requiring manual review</h3>

                            {applyResult.needs_confirmation.map(
                                (item, index) => (
                                    <p key={index}>
                                        {item.reason ||
                                            item.recommended_action ||
                                            "Manual review required"}
                                    </p>
                                )
                            )}
                        </div>
                    )}
                </motion.section>
            )}

            <p className="guided-notice">
                Original dataset is preserved. All cleaning operations
                create a separate cleaned dataset.
            </p>

        </main>
    );
}
