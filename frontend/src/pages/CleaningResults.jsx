import { useEffect } from "react";
import { motion } from "framer-motion";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  Download,
  ShieldCheck,
  Check,
} from "lucide-react";
import "../styles/CleaningResults.css";
import { completeWorkflowStep } from "../utils/workflowProgress.js";

export default function CleaningResults() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();


const storageKey = `cleaning-results-${id}`;

let savedResultState = null;

try {
  savedResultState = JSON.parse(
    sessionStorage.getItem(storageKey) || "null"
  );
} catch {
  savedResultState = null;
}

const resultState = location.state || savedResultState || {};

const {
  source,
  cleanResult,
  reviewResult,
  applyResult,
  preview,
  skippedSuggestions = [],
} = resultState;

useEffect(() => {
  if (
    resultState &&
    (
      (resultState.source === "auto" && resultState.cleanResult) ||
      (resultState.source === "guided" && resultState.applyResult?.applied)
    )
  ) {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify(resultState)
    );
  }
}, [id, location.state]);

  // const {
  //   source,
  //   cleanResult,
  //   reviewResult,
  //   applyResult,
  //   preview,
  //   skippedSuggestions = [],
  // } = location.state || {};

 const actionLabels = {
  drop_duplicates: "Remove duplicate rows",
  drop_column: "Remove column",
  drop_columns: "Remove columns",
  impute_median: "Fill missing values with median",
  impute_mode: "Fill missing values with mode",
  normalize_text: "Normalize text",
  flag_outliers: "Flag potential outliers",
  convert_numeric: "Convert to numeric",
  convert_datetime: "Convert to datetime",
  fill_missing: "Fill missing values",
  remove_missing: "Remove rows with missing values",
};

  const isAuto = source === "auto";
  const isGuided = source === "guided";

  const hasCleaningResult =
    (isAuto && Boolean(cleanResult)) ||
    (isGuided && Boolean(applyResult?.applied));

  const mode = isAuto
    ? "Auto Cleaning"
    : "Guided Step-by-Step";

  // Get actual before/after statistics.
  const rowsBefore = isAuto
    ? cleanResult?.rows_before
    : applyResult?.rows_before;

  const rowsAfter = isAuto
    ? reviewResult?.rows_after ?? cleanResult?.rows_after
    : applyResult?.rows_after;

  const columnsBefore = isAuto
    ? cleanResult?.columns_before
    : applyResult?.columns_before;

  const columnsAfter = isAuto
    ? reviewResult?.columns_after ?? cleanResult?.columns_after
    : applyResult?.columns_after;

  const missingBefore = isAuto
    ? cleanResult?.initial_snapshot?.missing_cells
    : (
        preview?.initial?.missing_cells ??
        preview?.initial_snapshot?.missing_cells
    );
  // const missingBefore = isAuto
  //   ? cleanResult?.initial_snapshot?.missing_cells
  //   : preview?.initial?.missing_cells;
  //     preview?.initial_snapshot?.missing_cells;

  const missingAfter = isAuto
    ? reviewResult?.missing_cells ?? cleanResult?.missing_cells
    : applyResult?.missing_cells;

  const formatValue = (value) =>
    value === undefined || value === null
      ? "—"
      : Number(value).toLocaleString();

  // Build audit log from actual performed operations.
  const auditLogs = [];

  if (isAuto && cleanResult?.steps) {
  cleanResult.steps.forEach((step, index) => {
    const suggestion = step.suggestion || {};

    const actionKey =
      suggestion.recommended_action ||
      suggestion.action ||
      step.recommended_action ||
      step.action;

    const actionName =
      suggestion.description ||
      suggestion.title ||
      actionLabels[actionKey] ||
      step.description ||
      step.title ||
      (typeof actionKey === "string" ? actionKey : null) ||
      "Cleaning operation";

    auditLogs.push({
      id: `AUTO-${index + 1}`,
      type: "auto",
      status: "Applied",
      description: actionName,
    });
  });
}

  if (isAuto && reviewResult?.approved_actions) {
  reviewResult.approved_actions.forEach((action, index) => {
    const suggestion = action.suggestion || {};

    const actionKey =
      suggestion.recommended_action ||
      suggestion.action ||
      action.recommended_action ||
      action.action;

    const actionName =
      suggestion.description ||
      suggestion.title ||
      action.description ||
      action.title ||
      actionLabels[actionKey] ||
      (typeof actionKey === "string" ? actionKey : null) ||
      "Approved cleaning operation";

    auditLogs.push({
      id: `REVIEW-${index + 1}`,
      type: "review",
      status: "Approved",
      description: actionName,
    });
  });
}

  if (isGuided && applyResult?.applied_actions) {
  applyResult.applied_actions.forEach((action, index) => {
    const suggestion = action.suggestion || {};

    const actionName =
      actionLabels[suggestion.recommended_action] ||
      suggestion.description ||
      suggestion.title ||
      suggestion.action ||
      suggestion.recommended_action ||
      "Guided cleaning operation";

    auditLogs.push({
      id: `GUIDED-${index + 1}`,
      type: "guided",
      status: "Reviewed & Applied",
      description: actionName,
      actionLabel: actionName,
    });
  });
}

  const rejectedActions = reviewResult?.rejected_actions || [];

  const handleDownload = () => {
    window.location.href =
      `/api/datasets/${id}/cleaning/download`;
  };

  const handleContinue = () => {
    completeWorkflowStep(id, 4);

    navigate(`/app/d/${id}/models`);
};

  // const handleContinue = () => {
  //   navigate(`/app/d/${id}/models`);
  // };

  if (!hasCleaningResult) {
    return (
        <main className="cr-main">
            <section className="cr-card">
                <h2>Cleaning results are not available</h2>
                <p>
                    Please complete Auto Cleaning or Guided Cleaning
                    before opening this page.
                </p>

                <button
                    type="button"
                    className="cr-btn-next"
                    onClick={() => navigate(`/app/d/${id}/overview`)}
                >
                    Return to Overview
                </button>
            </section>
        </main>
    );
}

  return (
    <div className="cr-page">
      <div className="cr-glow-top-left" />
      <div className="cr-ring-right" />

      <motion.main
  className="cr-main"
  initial={{ opacity: 0, y: 25 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.7, ease: "easeOut" }}
>

        {/* PAGE HEADER */}
        <motion.div
  className="cr-header-row"
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.5, delay: 0.15 }}
>
          <div>
            <h1 className="cr-title">
              Cleaning Summary &amp; Results
            </h1>
          </div>

          <span className="cr-mode-badge">
            Mode: {mode}
          </span>
        </motion.div>

        {/* BEFORE AND AFTER STATISTICS */}
        <motion.section
  className="cr-stats-grid"
  initial="hidden"
  animate="visible"
  variants={{
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.25,
      },
    },
  }}
>
          <motion.div
  className="cr-card cr-stat-card"
  variants={{
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  }}
  transition={{ duration: 0.45 }}
>
            <span className="cr-stat-label">Rows</span>

            <div className="cr-stat-comparison">
              <div>
                <span className="cr-stat-small">Before</span>
                <strong>{formatValue(rowsBefore)}</strong>
              </div>

              <ArrowRight size={18} />

              <div>
                <span className="cr-stat-small">After</span>
                <strong>{formatValue(rowsAfter)}</strong>
              </div>
            </div>
          </motion.div>

          <motion.div
  className="cr-card cr-stat-card"
  variants={{
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  }}
  transition={{ duration: 0.45 }}
>
            <span className="cr-stat-label">Columns</span>

            <div className="cr-stat-comparison">
              <div>
                <span className="cr-stat-small">Before</span>
                <strong>{formatValue(columnsBefore)}</strong>
              </div>

              <ArrowRight size={18} />

              <div>
                <span className="cr-stat-small">After</span>
                <strong>{formatValue(columnsAfter)}</strong>
              </div>
            </div>
          </motion.div>

          <div className="cr-card cr-stat-card">
            <span className="cr-stat-label">Missing Cells</span>

            <div className="cr-stat-comparison">
              <div>
                <span className="cr-stat-small">Before</span>
                <strong>{formatValue(missingBefore)}</strong>
              </div>

              <ArrowRight size={18} />

              <div>
                <span className="cr-stat-small">After</span>
                <strong>{formatValue(missingAfter)}</strong>
              </div>
            </div>
          </div>

        </motion.section>

        {/* AUDIT LOG */}
        <motion.section
  className="cr-card cr-audit-card"
  initial={{ opacity: 0, y: 25 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.6, delay: 0.35 }}
>
          <div className="cr-audit-header">
            <div>
              <h2 className="cr-section-title">
                What Changed
              </h2>

              <p className="cr-section-sub">
                {auditLogs.length} performed transformation records
              </p>
            </div>

            <span className="cr-complete-pill">
              <Check size={13} />
              Complete
            </span>
          </div>

{auditLogs.length > 0 ? (
  <div className="cr-audit-list">
    {auditLogs.map((item, index) => (
      <motion.div
        key={item.id}
        className="cr-audit-row"
        initial={{ opacity: 0, x: -25 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{
          duration: 0.5,
          delay: 0.4 + index * 0.15,
          ease: "easeOut",
        }}
      >
        <div className="cr-audit-left">
          <span
            className={`cr-status-badge ${
              item.type === "guided" ? "reviewed" : item.type
            }`}
          >
            {item.status}
          </span>

          <span className="cr-audit-desc">
            {item.description}
          </span>
        </div>

        <span className="cr-audit-index">
          {item.type === "auto"
            ? "AUTO"
            : item.type === "review"
              ? "REVIEW"
              : "GUIDED"}
        </span>
      </motion.div>
    ))}
  </div>
) : (
  <p className="cr-empty-message">
    No performed operations were returned.
  </p>
)}
          {/* Rejected / skipped actions are separate */}
          {rejectedActions.length > 0 && (
            <div className="cr-skipped-section">
              <h3>Rejected Review Suggestions</h3>

              {rejectedActions.map((action, index) => (
                <p key={`${action}-${index}`}>
                  {action}
                </p>
              ))}
            </div>
          )}

          {isGuided && skippedSuggestions.length > 0 && (
            <div className="cr-skipped-section">
              <h3>Skipped Suggestions</h3>

              {skippedSuggestions.map((item, index) => (
                <p key={item.id || index}>
                  {item.description || item.title || item.action || "Skipped suggestion"}
                </p>
              ))}
            </div>
          )}
        </motion.section>

        {/* ACTION BAR */}
        <motion.section
  className="cr-card cr-action-bar"
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.5, delay: 0.65 }}
>
          <div className="cr-action-left">
            <button
              type="button"
              className="cr-btn-primary"
              onClick={handleDownload}
            >
              <Download size={15} />
              Download Cleaned CSV
            </button>

            <span className="cr-file-meta">
              Cleaned dataset
            </span>
          </div>

          <div className="cr-action-right">
            <span className="cr-next-hint">
              Ready for the next step
            </span>

            <button
              type="button"
              className="cr-btn-next"
              onClick={handleContinue}
            >
              Continue to Models
              <ArrowRight size={15} />
            </button>
          </div>
        </motion.section>

        {/* FOOTER */}
        <p className="cr-workspace-note">
          <ShieldCheck size={14} />
          Your original file remains untouched in your workspace.
        </p>

      </motion.main>
    </div>
  );
}