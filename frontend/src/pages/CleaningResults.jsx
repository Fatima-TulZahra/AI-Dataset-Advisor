
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  Download,
  ShieldCheck,
  Check,
} from "lucide-react";
import "../styles/CleaningResults.css";

export default function CleaningResults() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const {
    source,
    cleanResult,
    reviewResult,
    applyResult,
    preview,
    skippedSuggestions = [],
  } = location.state || {};

  const isAuto = source === "auto";
  const isGuided = source === "guided";

  const mode = isAuto
    ? "Auto Cleaning"
    : "Guided Step-by-Step";

  // Dataset name is not currently passed in navigation state.
  const datasetName = `Dataset ${id}`;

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
    : preview?.initial?.missing_cells;

  const missingAfter = isAuto
    ? reviewResult?.missing_cells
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

      auditLogs.push({
        id: `AUTO-${index + 1}`,
        type: "auto",
        status: "Applied",
        description:
          suggestion.description ||
          suggestion.title ||
          suggestion.action ||
          step.action ||
          "Automatic cleaning operation",
      });
    });
  }

  if (isAuto && reviewResult?.approved_actions) {
    reviewResult.approved_actions.forEach((action, index) => {
      const suggestion = action.suggestion || {};

      auditLogs.push({
        id: `REVIEW-${index + 1}`,
        type: "review",
        status: "Approved",
        description:
          suggestion.description ||
          suggestion.title ||
          suggestion.action ||
          "Approved review operation",
      });
    });
  }

  if (isGuided && applyResult?.applied_actions) {
    applyResult.applied_actions.forEach((action, index) => {
      const suggestion = action.suggestion || {};

      auditLogs.push({
        id: `GUIDED-${index + 1}`,
        type: "guided",
        status: "Applied",
        description:
          suggestion.description ||
          suggestion.title ||
          suggestion.action ||
          "Guided cleaning operation",
      });
    });
  }

  const rejectedActions = reviewResult?.rejected_actions || [];

  const handleDownload = () => {
    window.location.href =
      `/api/datasets/${id}/cleaning/download`;
  };

  const handleContinue = () => {
    navigate(`/app/d/${id}/models`);
  };

  return (
    <div className="cr-page">
      <div className="cr-glow-top-left" />
      <div className="cr-ring-right" />

      <main className="cr-main">

        {/* PAGE HEADER */}
        <div className="cr-header-row">
          <div>
            <h1 className="cr-title">
              Cleaning Summary &amp; Results
            </h1>

            <p className="cr-subtitle">
              Audit log of transformations applied to{" "}
              <span className="cr-code-inline">
                {datasetName}
              </span>
            </p>
          </div>

          <span className="cr-mode-badge">
            Mode: {mode}
          </span>
        </div>

        {/* BEFORE AND AFTER STATISTICS */}
        <section className="cr-stats-grid">

          <div className="cr-card cr-stat-card">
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
          </div>

          <div className="cr-card cr-stat-card">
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
          </div>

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

        </section>

        {/* AUDIT LOG */}
        <section className="cr-card cr-audit-card">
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
              {auditLogs.map((item) => (
                <div key={item.id} className="cr-audit-row">
                  <div className="cr-audit-left">
                    <span className={`cr-status-badge ${item.type}`}>
                      {item.status}
                    </span>

                    <span className="cr-audit-desc">
                      {item.description}
                    </span>
                  </div>

                  <span className="cr-audit-index">
                    {item.id}
                  </span>
                </div>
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
        </section>

        {/* ACTION BAR */}
        <section className="cr-card cr-action-bar">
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
        </section>

        {/* FOOTER */}
        <p className="cr-workspace-note">
          <ShieldCheck size={14} />
          Your original file remains untouched in your workspace.
        </p>

      </main>
    </div>
  );
}