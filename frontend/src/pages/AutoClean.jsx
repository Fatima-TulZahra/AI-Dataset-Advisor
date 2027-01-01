//   Add animation
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { completeWorkflowStep } from "../utils/workflowProgress.js";

import {
    getCleaningSuggestions,
    runAutoClean,
    runReviewActions
} from "../api/datasets";

import "../styles/AutoClean.css";

export default function AutoClean() {
    const { id } = useParams();

    const navigate = useNavigate();

    const [suggestions, setSuggestions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cleaning, setCleaning] = useState(false);
    const [reviewing, setReviewing] = useState(false);

    const [error, setError] = useState("");
    const [cleanError, setCleanError] = useState("");

    const [cleanResult, setCleanResult] = useState(null);
    const [reviewResult, setReviewResult] = useState(null);

    // Review animation states
    const [reviewPlaybackResult, setReviewPlaybackResult] = useState(null);
    const [reviewStepIndex, setReviewStepIndex] = useState(-1);
    const [reviewPlaying, setReviewPlaying] = useState(false);

    const [reviewDecisions, setReviewDecisions] = useState({});

    const [currentStepIndex, setCurrentStepIndex] = useState(-1);
    const [isPlaying, setIsPlaying] = useState(false);

    const [previewMode, setPreviewMode] = useState("original");
    const [hideRemovedColumns, setHideRemovedColumns] = useState(false);

    // Refs for automatic horizontal scrolling
    const tableContainerRef = useRef(null);
    const columnRefs = useRef({});

    const [retryCount, setRetryCount] = useState(0);

    const reviewActions = suggestions.filter(
        (item) => !item.safe_for_auto
    );

    const cleaningCompleted =
    Boolean(cleanResult) &&
    !cleaning &&
    !reviewing &&
    !isPlaying &&
    !reviewPlaying &&
    (reviewActions.length === 0 || Boolean(reviewResult));

const cleaningLocked = cleaningCompleted;

useEffect(() => {
    if (cleaningCompleted) {
        completeWorkflowStep(id, 3);
    }
}, [cleaningCompleted, id]);

    // Load suggestions
    useEffect(() => {
        const loadSuggestions = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await getCleaningSuggestions(id);

                setSuggestions(response.suggestions || []);
            } catch (err) {
                setError(
                    err.message || "Unable to load cleaning suggestions."
                );
            } finally {
                setLoading(false);
            }
        };

        loadSuggestions();
    }, [id, retryCount]);

    // Get automatic cleaning steps
    const steps = useMemo(() => {
        if (!cleanResult) return [];

        if (Array.isArray(cleanResult.steps)) {
            return cleanResult.steps;
        }

        if (Array.isArray(cleanResult.automatic_actions)) {
            return cleanResult.automatic_actions.map((action, index) => ({
                step: index + 1,
                title:
                    typeof action === "string"
                        ? action
                        : action.title ||
                        action.description ||
                        action.action ||
                        `Cleaning operation ${index + 1}`,
            }));
        }

        return [];
    }, [cleanResult]);

    // Get review cleaning steps
    const reviewSteps = useMemo(() => {
        if (!reviewPlaybackResult) return [];

        return Array.isArray(reviewPlaybackResult.steps)
            ? reviewPlaybackResult.steps
            : [];
    }, [reviewPlaybackResult]);

    // Automatic cleaning playback
    useEffect(() => {
        if (!isPlaying || steps.length === 0) return;

        if (currentStepIndex >= steps.length - 1) {
            setIsPlaying(false);
            return;
        }

        const timer = setTimeout(() => {
            setCurrentStepIndex((previous) => previous + 1);
        }, 1500);

        return () => clearTimeout(timer);
    }, [isPlaying, currentStepIndex, steps]);

    // Review cleaning playback
    useEffect(() => {
        if (!reviewPlaying || reviewSteps.length === 0) return;

        if (reviewStepIndex >= reviewSteps.length - 1) {
            const timer = setTimeout(() => {
                setReviewPlaying(false);
                setReviewResult(reviewPlaybackResult);
            }, 1500);

            return () => clearTimeout(timer);
        }

        const timer = setTimeout(() => {
            setReviewStepIndex((previous) => previous + 1);
        }, 1500);

        return () => clearTimeout(timer);
    }, [
        reviewPlaying,
        reviewStepIndex,
        reviewSteps,
        reviewPlaybackResult
    ]);

    // Automatically scroll to the column being changed
    useEffect(() => {
        if (loading || error || previewMode !== "cleaned") return;

        const container = tableContainerRef.current;

        if (!container) return;

        const changedColumns = [
            ...(currentChanges.changed_cells || []).map(
                (cell) => cell.column
            ),
            ...(currentChanges.columns_added || []),
            ...(currentChanges.columns_removed || [])
        ];

        if (changedColumns.length === 0) return;

        // Find the first changed column that currently exists in the table
        const targetColumn = changedColumns.find(
            (column) => columnRefs.current[column]
        );

        if (targetColumn) {
            const targetElement = columnRefs.current[targetColumn];

            const containerRect = container.getBoundingClientRect();
            const targetRect = targetElement.getBoundingClientRect();

            const scrollLeft =
                container.scrollLeft +
                targetRect.left -
                containerRect.left -
                container.clientWidth / 2 +
                targetRect.width / 2;

            container.scrollTo({
                left: Math.max(0, scrollLeft),
                behavior: "smooth"
            });

        } else if (currentChanges.columns_removed?.length > 0) {
            // Removed columns are no longer present in the table.
            // Move towards the right side to show the column change context.
            container.scrollTo({
                left: container.scrollWidth,
                behavior: "smooth"
            });
        }

    }, [
        currentStepIndex,
        reviewStepIndex,
        previewMode,
        isPlaying,
        reviewPlaying,
        loading,
        error
    ]);
    // Give removed columns time to show their red highlight
    useEffect(() => {
        setHideRemovedColumns(false);

        const timer = setTimeout(() => {
            setHideRemovedColumns(true);
        }, 1000);

        return () => clearTimeout(timer);
    }, [currentStepIndex, reviewStepIndex]);

    // Run Auto Clean
    const handleAutoClean = async () => {
        try {
            setCleaning(true);
            setCleanError("");

            setCleanResult(null);
            setReviewResult(null);
            setReviewPlaybackResult(null);
            setReviewStepIndex(-1);
            setReviewPlaying(false);

            setReviewDecisions({});

            setCurrentStepIndex(-1);
            setIsPlaying(false);
            setPreviewMode("original");

            const response = await runAutoClean(id);

            setCleanResult(response);

            const responseSteps = Array.isArray(response.steps)
                ? response.steps
                : response.automatic_actions || [];

            setPreviewMode("cleaned");

            if (responseSteps.length > 0) {
                setCurrentStepIndex(-1);
                setIsPlaying(true);
            } else {
                setCurrentStepIndex(-1);
            }

        } catch (err) {
            setCleanError(
                err.message || "Automatic cleaning failed."
            );
        } finally {
            setCleaning(false);
        }
    };

    // Start a fresh cleaning run
    const handleRedoCleaning = () => {
    if (!cleaningCompleted) return;

    const confirmed = window.confirm(
        "Redo cleaning from the original dataset? Your current on-screen results will be cleared."
    );

    if (!confirmed) return;

    setCleanResult(null);
    setReviewResult(null);
    setReviewPlaybackResult(null);

    setReviewStepIndex(-1);
    setReviewPlaying(false);
    setReviewDecisions({});

    setCurrentStepIndex(-1);
    setIsPlaying(false);

    setPreviewMode("original");
    setHideRemovedColumns(false);

    setCleanError("");
};

    // Review decisions
    const handleReviewDecision = (actionId, decision) => {
        setReviewDecisions((previous) => ({
            ...previous,
            [actionId]: decision,
        }));
    };

    // Apply review decisions with animation
    const handleApplyReview = async () => {
    if (!allDecisionsMade || reviewing || reviewPlaying || cleaningLocked) {
        return;
    }

    try {
        setReviewing(true);
        setCleanError("");

        setReviewResult(null);
        setReviewPlaybackResult(null);
        setReviewStepIndex(-1);
        setReviewPlaying(false);

        const approvedActionIds = reviewActions
            .filter((item) => reviewDecisions[item.id] === "approved")
            .map((item) => item.id);

        const response = await runReviewActions(id, approvedActionIds);

        setPreviewMode("cleaned");

        const playbackResponse = {
            ...response,
            rows: response.rows_after,
            columns: response.columns_after,
            missing_cells: response.missing_cells
        };

        setReviewPlaybackResult(playbackResponse);

        const responseSteps = Array.isArray(response.steps)
            ? response.steps
            : [];

        if (responseSteps.length > 0) {
            setReviewStepIndex(-1);
            setReviewPlaying(true);
        } else {
            setReviewResult(playbackResponse);
        }

    } catch (err) {
        setCleanError(
            err.message || "Unable to apply review decisions."
        );
    } finally {
        setReviewing(false);
    }
};

    // Action labels
    const getAction = (action) => {
        const actions = {
            impute_median: "Fill with Median",
            impute_mode: "Fill with Mode",
            drop_column: "Drop Column",
            flag_outliers: "Flag Outliers",
            winsorize: "Winsorize",
            remove_duplicates: "Remove Duplicates",
            normalize_text: "Normalize Text",
            convert_data_types: "Convert Data Types",
        };

        return actions[action] || action || "Cleaning operation";
    };

    // Step title
    const getStepTitle = (step, index) => {
        if (typeof step === "string") {
            return getAction(step);
        }

        return (
            step.title ||
            step.description ||
            step.action_name ||
            getAction(step.action) ||
            `Cleaning operation ${index + 1}`
        );
    };

    // Extract snapshot
    const getSnapshot = (step) => {
        if (!step) return null;

        return step.snapshot || step;
    };

    // Loading
if (loading) {
    return (
        <div className="autoclean-container">
            <div
                className="autoclean-loading"
                role="status"
                aria-live="polite"
            >
                <span className="autoclean-loading-spinner" />
                <span>Loading cleaning analysis...</span>
            </div>
        </div>
    );
}

// Error
if (error) {
    return (
        <div className="autoclean-container">
            <div className="autoclean-error-state" role="alert">
                <h2>Unable to Load Cleaning Analysis</h2>
                <p>{error}</p>

                <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setRetryCount((previous) => previous + 1)}
                >
                    Try Again
                </button>
            </div>
        </div>
    );
}

    // Automatic snapshots
    const initialSnapshot = cleanResult?.initial_snapshot || null;

    const currentStep =
        currentStepIndex >= 0
            ? steps[currentStepIndex]
            : null;

    const currentSnapshot = getSnapshot(currentStep);

    // Review snapshots
    const currentReviewStep =
        reviewStepIndex >= 0
            ? reviewSteps[reviewStepIndex]
            : null;

    const currentReviewSnapshot =
        getSnapshot(currentReviewStep);

    const reviewInitialSnapshot =
        reviewPlaybackResult?.initial_snapshot || null;

    // Final snapshot
    const finalSnapshot =
        reviewResult ||
        (reviewSteps.length > 0
            ? getSnapshot(reviewSteps[reviewSteps.length - 1])
            : steps.length > 0
                ? getSnapshot(steps[steps.length - 1])
                : cleanResult?.final_snapshot || initialSnapshot);

    // Select snapshot
    const selectedSnapshot =
        previewMode === "original"
            ? initialSnapshot
            : reviewPlaying
                ? currentReviewSnapshot ||
                reviewInitialSnapshot ||
                initialSnapshot
                : reviewResult ||
                currentSnapshot ||
                (currentStepIndex < 0 ? initialSnapshot : finalSnapshot);

    const preview = selectedSnapshot?.preview || [];

    const previewColumns =
        selectedSnapshot?.column_names ||
        Object.keys(preview[0] || {});

    // Animation metadata
    const currentChanges =
        previewMode === "cleaned"
            ? reviewPlaying
                ? currentReviewStep?.changes || {}
                : currentStep?.changes || {}
            : {};

            // Preserve changed cells from all completed cleaning operations
    const automaticChangedCells =
    previewMode === "cleaned"
        ? steps
            .slice(
                0,
                reviewPlaybackResult
                    ? steps.length
                    : Math.max(0, currentStepIndex + 1)
            )
            .flatMap((step) =>
                (step?.changes?.changed_cells || []).map(
                    (cell) =>
                        `${String(cell.row_id)}::${cell.column}`
                )
            )
        : [];

// Include changes from review operations
    const reviewChangedCells =
    previewMode === "cleaned" && reviewPlaybackResult
        ? (
            reviewResult
                ? reviewSteps
                : reviewPlaying
                    ? reviewSteps.slice(0, reviewStepIndex + 1)
                    : []
        ).flatMap((step) =>
            (step?.changes?.changed_cells || []).map(
                (cell) =>
                    `${String(cell.row_id)}::${cell.column}`
            )
        )
        : [];

// Combine all changed cells without duplicates
    const changedCells = new Set([
    ...automaticChangedCells,
    ...reviewChangedCells
]);


    // Preserve columns added by all completed automatic steps
        const automaticAddedColumns =
        previewMode === "cleaned"
        ? steps
            .slice(
                0,
                reviewPlaybackResult
                    ? steps.length
                    : Math.max(0, currentStepIndex + 1)
            )
            .flatMap(
                (step) => step?.changes?.columns_added || []
            )
        : [];

// Include columns added during review operations
        const reviewAddedColumns =
        previewMode === "cleaned" && reviewPlaybackResult
        ? (
            reviewResult
                ? reviewSteps
                : reviewPlaying
                    ? reviewSteps.slice(0, reviewStepIndex + 1)
                    : []
        ).flatMap(
            (step) => step?.changes?.columns_added || []
        )
        : [];

// Combine all added columns
        const addedColumns = new Set([
    ...automaticAddedColumns,
    ...reviewAddedColumns,
    ...(currentChanges.columns_added || [])
]);
    const removedColumns = new Set(
        currentChanges.columns_removed || []
    );

    // Get the dataset snapshot before the current cleaning operation
    const previousSnapshot = reviewPlaying
        ? reviewStepIndex === 0
            ? reviewPlaybackResult?.initial_snapshot
            : getSnapshot(reviewSteps[reviewStepIndex - 1])
        : currentStepIndex === 0
            ? cleanResult?.initial_snapshot
            : getSnapshot(steps[currentStepIndex - 1]);

    const previousPreview = previousSnapshot?.preview || [];

    const previousRowIds = previousSnapshot?.row_ids || [];

    // Keep removed columns visible temporarily for their exit animation
    const displayColumns = [
        ...previewColumns,
        ...(
            hideRemovedColumns
                ? []
                : Array.from(removedColumns).filter(
                    (column) => !previewColumns.includes(column)
                )
        )
    ];

    const removedRows = new Set(
        currentChanges.removed_row_ids || []
    );

    const rowIds = selectedSnapshot?.row_ids || [];

    // Visible column changes
    const columnChanges = [
        ...Array.from(addedColumns).map((column) => ({
            column,
            type: "added"
        })),
        ...Array.from(removedColumns).map((column) => ({
            column,
            type: "removed"
        }))
    ];

    // Automatic progress
    const totalSteps = steps.length;

    const completedSteps =
        currentStepIndex >= 0
            ? Math.min(currentStepIndex + 1, totalSteps)
            : 0;

    const progress =
        totalSteps > 0
            ? Math.round((completedSteps / totalSteps) * 100)
            : cleanResult
            ? 100
            : 0;

    // Suggestions summary
    const safeCount = suggestions.filter(
        (item) => item.safe_for_auto
    ).length;

    const reviewCount = reviewActions.length;

    const decisionsCount = Object.keys(reviewDecisions).length;

    const allDecisionsMade =
        reviewCount > 0 &&
        reviewActions.every(
            (item) => reviewDecisions[item.id] !== undefined
        );

    const approvedCount = reviewActions.filter(
        (item) => reviewDecisions[item.id] === "approved"
    ).length;

    const rejectedCount = reviewActions.filter(
        (item) => reviewDecisions[item.id] === "rejected"
    ).length;

    // Step status
    const getStepStatus = (index) => {
        if (index < currentStepIndex) {
            return "complete";
        }

        if (index === currentStepIndex && isPlaying) {
            return "running";
        }

        if (index === currentStepIndex && !isPlaying) {
            return "complete";
        }

        return "waiting";
    };

    // Navigate to result
    const handleSeeResult = () => {
        navigate(`/app/d/${id}/clean/results`, {
            state: {
                source: "auto",
                cleanResult,
                reviewResult,
            },
        });
    };

    return (
        <main className="autoclean-container">

            {/* Header */}
            <header className="autoclean-header">

                <div>
                    <h1>Auto Cleaning Studio</h1>

                    <p>
                        Review and monitor your dataset cleaning process.
                    </p>
                </div>

                <div className="mode-badge">
                    <span className="dot" />
                    {cleaning
                    ? "PREPARING CLEANING"
    : reviewing
        ? "APPLYING REVIEW DECISIONS"
        : isPlaying
            ? "CLEANING IN PROGRESS"
            : reviewPlaying
                ? "REVIEW ANIMATION IN PROGRESS"
                : cleaningCompleted
                    ? "CLEANING COMPLETED"
                    : cleanResult && reviewCount > 0
                        ? "REVIEW REQUIRED"
                        : cleanResult
                            ? "CLEANING COMPLETED"
                            : "AUTO CLEAN MODE"}
                </div>

            </header>

            {/* Main Grid */}
            <section className="main-grid">

                {/* LEFT PANEL */}
                <div className="panel steps-panel">

                    <div className="panel-header">

                        <h2>
                            {cleanResult
                                ? "Cleaning Steps"
                                : "Detected Issues"}
                        </h2>

                        <span className="progress-badge">
                            {cleanResult
                                ? `${progress}%`
                                : `${suggestions.length} Issues`}
                        </span>

                    </div>

                    <p className="subtitle">
                        {cleanResult
                            ? "Track each cleaning operation."
                            : "Review the detected problems in your dataset."}
                    </p>

                    {/* Progress Bar */}
                    {cleanResult && totalSteps > 0 && (

                        <div className="progress-bar-container">

                            {steps.map((step, index) => (

                                <div
                                    key={step.step ?? index}
                                    className={`progress-segment ${index < completedSteps
                                        ? "complete"
                                        : index === currentStepIndex
                                            ? "running"
                                            : "waiting"
                                        }`}
                                />

                            ))}

                        </div>

                    )}

                    {/* Steps List */}
                    <div className="steps-list">

                        {cleanResult ? (

                            steps.map((step, index) => {

                                const status = getStepStatus(index);

                                return (
                                    <div
                                    className={`step-item ${status}`}
                                    key={step.step ?? index}
                                    aria-current={status === "running" ? "step" : undefined}
                                    >
                                        <div className="step-icon" aria-hidden="true">
                                            {status === "complete" ? (
                                                "✓"
                                            ) : status === "running" ? (
                                            <span className="spinner" />
                                        ) : (
                                            index + 1)}
                                            </div>
                                            <div className="step-content">
    <h3>{getStepTitle(step, index)}</h3>

    {status === "running" && (
        <p>Cleaning operation in progress...</p>
    )}

    {status === "waiting" && (
        <p>Waiting for previous operations</p>
    )}
</div>

<span className="step-status">
    {status === "complete"
        ? "Completed"
        : status === "running"
            ? "Running"
            : "Waiting"}
</span>
                                            
                                    </div>
                                );
                            })

                        ) : (

                            suggestions.length > 0 ? (

                                suggestions.map((item, index) => (

                                    <div
                                        className="step-item waiting"
                                        key={item.id || index}
                                    >

                                        <div className="step-icon">
                                            {index + 1}
                                        </div>

                                        <div className="step-content">

                                            <h3>
                                                {item.column || "Dataset issue"}
                                            </h3>

                                            <p>
                                                {getAction(item.recommended_action)}
                                            </p>

                                        </div>

                                        <span className="step-status">
                                            {item.safe_for_auto
                                                ? "Auto Safe"
                                                : "Review"}
                                        </span>

                                    </div>

                                ))

                            ) : (

                                <p className="subtitle">
                                    No cleaning issues detected.
                                </p>

                            )

                        )}

                    </div>

                    {/* Cleaning Progress */}
                    {cleanResult && (

                        <div className="cleaning-progress-summary">

                            <div className="progress-summary-header">

                                <span>Cleaning Progress</span>

                                <strong>{progress}%</strong>

                            </div>

                            <div className="progress-track">

                                <div
                                    className="progress-fill"
                                    style={{
                                        width: `${progress}%`,
                                    }}
                                />

                            </div>

                            <p>
                                {completedSteps} of {totalSteps} operations completed
                            </p>

                        </div>

                    )}

                    {/* Summary */}
                    {!cleanResult && (

                        <div className="cleaning-summary">

                            <div className="summary-item">
                                <span>Automatic Actions</span>
                                <strong>{safeCount}</strong>
                            </div>

                            <div className="summary-item">
                                <span>Need Review</span>
                                <strong>{reviewCount}</strong>
                            </div>

                        </div>

                    )}

                    {/* Review Actions */}
                    {cleanResult && !isPlaying && reviewCount > 0 && (

                        <div className="review-section">

                            <div className="review-heading">

                                <h3>Actions Requiring Review</h3>

                                <span>
                                    {reviewResult
                                        ? "Applied"
                                        : reviewPlaying
                                            ? `Step ${reviewStepIndex + 1}/${reviewSteps.length}`
                                            : `${decisionsCount}/${reviewCount} Decided`}
                                </span>

                            </div>

                            <p className="review-description">
                                Approve or reject each suggested action.
                                Only approved actions will be applied.
                            </p>

                            {reviewActions.map((item) => {

                                const decision = reviewDecisions[item.id];

                                return (
                                    <div
                                        className="review-action-card"
                                        key={item.id}
                                    >

                                        <div className="review-action-info">

                                            <h4>
                                                {item.column || "Dataset issue"}
                                            </h4>

                                            <p>
                                                {getAction(item.recommended_action)}
                                            </p>

                                            {item.reason && (
                                                <small>{item.reason}</small>
                                            )}

                                        </div>

                                        <div className="review-buttons">

                                            <button
                                                type="button"
                                                className={`review-btn approve ${decision === "approved" ? "selected" : ""
                                                    }`}
                                                onClick={() =>
                                                    handleReviewDecision(
                                                        item.id,
                                                        "approved"
                                                    )
                                                }
                                                disabled={
                                                    cleaningLocked ||
                                                    reviewing ||
                                                    reviewPlaying ||
                                                    !!reviewResult
                                                }
                                            >
                                                ✓ Approve
                                            </button>

                                            <button
                                                type="button"
                                                className={`review-btn reject ${decision === "rejected" ? "selected" : ""
                                                    }`}
                                                onClick={() =>
                                                    handleReviewDecision(
                                                        item.id,
                                                        "rejected"
                                                    )
                                                }
                                                disabled={
                                                    cleaningLocked ||
                                                    reviewing ||
                                                    reviewPlaying ||
                                                    !!reviewResult
                                                }
                                            >
                                                ✕ Reject
                                            </button>

                                        </div>

                                    </div>
                                );
                            })}

                            {!reviewResult ? (

                                <button
                                    type="button"
                                    className="btn-primary review-submit-btn"
                                    onClick={handleApplyReview}
                                    disabled={
                                        cleaningLocked ||
                                        reviewing ||
                                        reviewPlaying ||
                                        !allDecisionsMade
                                    }
                                >
                                    {reviewing
                                        ? "Applying Decisions..."
                                        : reviewPlaying
                                            ? "Animating Review Changes..."
                                            : "Apply Review Decisions →"}
                                </button>

                            ) : (

                                <div className="review-result-summary">

                                    <strong>Review Completed</strong>

                                    <p>
                                        Approved: {reviewResult.approved_actions?.length ?? approvedCount}
                                        {" | "}
                                        Rejected: {reviewResult.rejected_actions?.length ?? rejectedCount}
                                    </p>

                                </div>

                            )}

                        </div>

                    )}

                    {/* Action Buttons */}
<div className="action-buttons">

    {!cleanResult ? (
        <button
            type="button"
            className="btn-primary"
            onClick={handleAutoClean}
            disabled={cleaning || suggestions.length === 0}
        >
            {cleaning
                ? "Preparing Dataset..."
                : "Run Auto Clean →"}
        </button>
    ) : (
        <>
        {cleaningCompleted && (
                <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleRedoCleaning}
                >
                    ↻ Redo Cleaning
                </button>
            )}
            
            <button
                type="button"
                className="btn-secondary"
                onClick={handleSeeResult}
                disabled={!cleaningCompleted || !finalSnapshot}
            >
                See Results →
            </button>

        </>
    )}

</div>

                    {/* Cleaning Error */}
                    {cleanError && (
                        <div className="autoclean-error">
                            {cleanError}
                        </div>
                    )}
                    {cleaningCompleted && (

                        <div className="cleaning-complete">

                            <h3>
                                {reviewResult
                                    ? "Cleaned Dataset Ready"
                                    : "Automatic Cleaning Completed!"}
                            </h3>

                            <p>
                                {reviewResult?.cleaned_file ||
                                    cleanResult.cleaned_file ||
                                    "Your cleaned dataset is ready."}
                            </p>

                        </div>

                    )}

                </div>

                {/* RIGHT PANEL: DATASET PREVIEW */}
                <div className="panel data-panel">

                    <div className="panel-header">

                        <div className="header-title">

                            <span className="status-dot" />

                            <h2>Your Data, Live</h2>

                        </div>

                        {/* Original / Cleaned Toggle */}
                        <div className="toggle-group">

                            <button
                                type="button"
                                className={`toggle-btn ${previewMode === "original" ? "active" : ""
                                    }`}
                                onClick={() => setPreviewMode("original")}
                                disabled={!cleanResult}
                            >
                                Original
                            </button>

                            <button
                                type="button"
                                className={`toggle-btn ${previewMode === "cleaned" ? "active" : ""
                                    }`}
                                onClick={() => setPreviewMode("cleaned")}
                                disabled={!cleanResult}
                            >
                                Cleaned
                            </button>

                        </div>

                    </div>

                    <p className="subtitle">

                        {previewMode === "original"
                            ? "Original dataset preview"
                            : reviewPlaying
                                ? `Applying review action ${reviewStepIndex + 1} of ${reviewSteps.length}`
                                : isPlaying
                                    ? "Latest cleaning step preview"
                                    : reviewResult
                                        ? "Final reviewed dataset preview"
                                        : "Automatically cleaned dataset preview"}

                    </p>

                    {/* Dataset Statistics */}
                    <div className="stats-bar">

                        <div className="stat-item">

                            <span className="stat-value">
                                {selectedSnapshot?.rows ?? "—"}
                            </span>

                            <span className="stat-label">
                                Rows
                            </span>

                        </div>

                        <div className="stat-divider" />

                        <div className="stat-item">

                            <span className="stat-value">
                                {selectedSnapshot?.columns ?? "—"}
                            </span>

                            <span className="stat-label">
                                Columns
                            </span>

                        </div>

                        <div className="stat-divider" />

                        <div className="stat-item">

                            <span className="stat-value">
                                {selectedSnapshot?.missing_cells ?? "—"}
                            </span>

                            <span className="stat-label">
                                Missing Values
                            </span>

                        </div>

                    </div>

                    {/* Column Changes */}
                    <AnimatePresence>
                        {columnChanges.length > 0 &&
                        (reviewPlaying || isPlaying || currentStepIndex < steps.length - 1) && (

                            <motion.div
                                className="column-changes-panel"
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                            >

                                {columnChanges.map((item) => (

                                    <motion.div
                                        key={`${item.type}-${item.column}`}
                                        className={`column-change-item ${item.type}`}
                                        initial={{
                                            opacity: 0,
                                            x: item.type === "removed" ? -25 : 25,
                                            scale: 0.9
                                        }}
                                        animate={{
                                            opacity: 1,
                                            x: 0,
                                            scale: 1
                                        }}
                                        exit={{
                                            opacity: 0,
                                            scale: 0.7
                                        }}
                                    >

                                        <span className="column-change-icon">
                                            {item.type === "added" ? "+" : "−"}
                                        </span>

                                        <span className="column-change-name">
                                            {item.column}
                                        </span>

                                        <span className="column-change-label">
                                            {item.type === "added" ? "COLUMN ADDED" : "COLUMN REMOVED"}
                                        </span>

                                    </motion.div>

                                ))}

                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Dataset Table */}
                    <div
                        className="table-container"
                        ref={tableContainerRef}
                    >

                        {preview.length > 0 ? (

                            <table>

                                <thead>

                                    <tr>

                                        <AnimatePresence mode="popLayout">

                                            {displayColumns.map((column) => (

                                                <motion.th
                                                    key={column}
                                                    ref={(element) => {
                                                        columnRefs.current[column] = element;
                                                    }}
                                                    layout
                                                    initial={{
                                                        opacity: 0,
                                                        backgroundColor: "rgba(34, 211, 238, 0.3)"
                                                    }}
                                                    animate={{
                                                        opacity: 1,
                                                        backgroundColor: removedColumns.has(column)
                                                            ? "rgba(255, 60, 60, 0.35)"
                                                            : addedColumns.has(column)
                                                                ? "rgba(34, 211, 238, 0.2)"
                                                                : "rgba(0,0,0,0)"
                                                    }}

                                                    exit={{
                                                        opacity: 0,
                                                        scale: 0.8
                                                    }}
                                                    transition={{
                                                        duration: 0.4
                                                    }}
                                                    className={[
                                                        addedColumns.has(column) ? "added-column" : "",
                                                        removedColumns.has(column) ? "removed-column" : ""
                                                    ].filter(Boolean).join(" ")}
                                                >

                                                    {column}

                                                    {addedColumns.has(column) && (
                                                        <span className="change-indicator">
                                                            ADDED
                                                        </span>
                                                    )}

                                                </motion.th>

                                            ))}

                                        </AnimatePresence>

                                    </tr>

                                </thead>

                                <tbody>

                                    <AnimatePresence mode="popLayout">

                                        {preview.map((row, index) => {

                                            const rowId = String(
                                                rowIds[index] ?? index
                                            );

                                            return (

                                                <motion.tr
                                                    key={rowId}
                                                    layout
                                                    initial={{
                                                        opacity: 0,
                                                        backgroundColor: "rgba(34, 211, 238, 0.25)"
                                                    }}
                                                    animate={{
                                                        opacity: 1,
                                                        backgroundColor: "rgba(0, 0, 0, 0)"
                                                    }}
                                                    exit={{
                                                        opacity: 0,
                                                        x: -35,
                                                        height: 0
                                                    }}
                                                    transition={{
                                                        duration: 0.45
                                                    }}
                                                >

                                                    <AnimatePresence mode="popLayout">

                                                        {displayColumns.map((column) => {

                                                            const isRemovedColumn = removedColumns.has(column);

                                                            const previousRowIndex = previousRowIds.findIndex(
                                                                (previousId) => String(previousId) === String(rowIds[index] ?? index)
                                                            );

                                                            const previousRow = previousPreview[previousRowIndex];

                                                            const value = isRemovedColumn
                                                                ? previousRow?.[column]
                                                                : row[column];

                                                            const isMissing =
                                                                value === null ||
                                                                value === undefined ||
                                                                value === "";

                                                            const isChanged = changedCells.has(
                                                                `${rowId}::${column}`
                                                            );

                                                            const isAdded = addedColumns.has(column);

                                                            return (

                                                                <motion.td
                                                                    key={column}
                                                                    layout
                                                                    initial={{
                                                                        opacity: 0
                                                                    }}
                                                                    animate={{
                                                                        opacity: 1,
                                                                        backgroundColor: isRemovedColumn
                                                                            ? "rgba(255, 60, 60, 0.30)"
                                                                            : isChanged
                                                                                ? "rgba(34, 197, 94, 0.22)"
                                                                                : isAdded
                                                                                    ? "rgba(34, 211, 238, 0.15)"
                                                                                    : "rgba(0, 0, 0, 0)"
                                                                    }}
                                                                    exit={{
                                                                        opacity: 0,
                                                                        scale: 0.8
                                                                    }}
                                                                    transition={{
                                                                        duration: 0.4
                                                                    }}
                                                                    className={[
                                                                        isMissing ? "missing-cell" : "",
                                                                        isChanged ? "changed-cell" : "",
                                                                        isAdded ? "added-column-cell" : "",
                                                                        isRemovedColumn ? "removed-column-cell" : "",
                                                                    ].filter(Boolean).join(" ")}
                                                                >

                                                                    {isMissing
                                                                        ? "NULL"
                                                                        : String(value)}

                                                                    {isChanged && (
                                                                        <span className="change-indicator">
                                                                            UPDATED
                                                                        </span>
                                                                    )}

                                                                    {isAdded && (
                                                                        <span className="change-indicator">
                                                                            ADDED
                                                                        </span>
                                                                    )}

                                                                </motion.td>

                                                            );
                                                        })}

                                                    </AnimatePresence>

                                                </motion.tr>
                                            );
                                        })}

                                    </AnimatePresence>

                                </tbody>

                            </table>

                        ) : (

                            <div className="empty-preview">

                                <p>
                                    {cleanResult
                                        ? "Dataset preview is not available in the cleaning response."
                                        : "Run Auto Clean to load the original and cleaned dataset previews."}
                                </p>

                            </div>

                        )}

                    </div>

                    {/* Table Footer */}
                    <div className="table-footer">

                        <span>
                            Showing first {preview.length} rows
                        </span>

                        <div className="legend">

                            <span className="legend-box" />

                            <span>
                                {previewMode === "original"
                                    ? "Original Data"
                                    : "Cleaned Data"}
                            </span>

                        </div>

                    </div>

                </div>
            </section>

                {/* Information Banner */}
            <div className="info-banner" role="status" aria-live="polite">
                <span className="info-icon">ⓘ</span>
                <p>
                    {cleanResult
            ? `Your original dataset remains unchanged. The cleaned dataset is saved separately as ${
                reviewResult?.cleaned_file ||
                cleanResult.cleaned_file ||
                "cleaned.csv"
            }.`
            : "Your original dataset will remain unchanged. You can compare your original and cleaned dataset using the preview switch."}
    </p>
</div>

        </main>
    );
}
