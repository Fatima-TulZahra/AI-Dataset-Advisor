import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart2,
  Award,
  Database,
  Target,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Brain,
  Activity,
  Layers3,
} from 'lucide-react';
import '../styles/ModelResults.css';
import { completeWorkflowStep } from '../utils/workflowProgress.js';

export default function ModelResults() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [activeChart, setActiveChart] = useState(null);

useEffect(() => {
  if (!activeChart) return;

  const handleEscape = (event) => {
    if (event.key === 'Escape') setActiveChart(null);
  };

  window.addEventListener('keydown', handleEscape);
  return () => window.removeEventListener('keydown', handleEscape);
}, [activeChart]);

  const {
    trainingResults,
    targetColumn,
    taskTab,
    datasetInfo,
    recommendedModel,
  } = location.state || {};

  useEffect(() => {
    const hasValidResults =
        Boolean(trainingResults) &&
        Array.isArray(trainingResults.results) &&
        trainingResults.results.length > 0;

    if (hasValidResults) {
        completeWorkflowStep(id, 6);
    }
}, [id, trainingResults]);

  if (!trainingResults) {
    return (
      <main className="mr-page">
        <div className="mr-empty">
          <BarChart2 size={32} />
          <h2>Results are not available</h2>
          <p>Complete model training before opening the results dashboard.</p>
          <button onClick={() => navigate(`/app/d/${id}/models`)}>
            <ArrowLeft size={15} />
            Back to Recommendations
          </button>
        </div>
      </main>
    );
  }

  const results = Array.isArray(trainingResults.results)
    ? trainingResults.results
    : [];

  const isClassification =
    String(taskTab || '').toLowerCase() === 'classification';

  const formatMetric = (value) =>
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
      ? 'N/A'
      : Number(value).toFixed(3);

  const getModelLabel = (model) =>
    model.is_baseline
      ? 'Baseline (Simple Reference)'
      : model.algorithm;

  const bestModel = trainingResults.best_model;

  const winner = results.find(
    (item) => item.algorithm === bestModel
  );

  const metricDefinitions = isClassification
  ? [
      {
        key: 'acc',
        label: 'Accuracy',
        description: 'Measures the percentage of all predictions that are correct.',
        higherIsBetter: true,
      },
      {
        key: 'precision',
        label: 'Precision',
        description: 'Measures how many predicted positive cases were actually positive.',
        higherIsBetter: true,
      },
      {
        key: 'recall',
        label: 'Recall',
        description: 'Measures how many actual positive cases the model correctly identified.',
        higherIsBetter: true,
      },
      {
        key: 'f1',
        label: 'Macro F1',
        description: 'Balances precision and recall across all classes. Higher is better.',
        higherIsBetter: true,
      },
    ]
  : [
      {
        key: 'mae',
        label: 'Mean Absolute Error (MAE)',
        description: 'Measures the average absolute difference between predicted and actual values. Lower is better.',
        higherIsBetter: false,
      },
      {
        key: 'rmse',
        label: 'Root Mean Squared Error (RMSE)',
        description: 'Measures prediction errors while penalizing larger errors more heavily. Lower is better.',
        higherIsBetter: false,
      },
      {
        key: 'r2',
        label: 'R² Score',
        description: 'Measures how much variation in the target values the model explains. Higher is better.',
        higherIsBetter: true,
      },
    ];

      const chartData = metricDefinitions.map((metric) => ({
  ...metric,
  values: results
    .map((model) => ({
      algorithm: model.algorithm,
      label: getModelLabel(model),
      score: Number(model.metrics?.[metric.key]),
      isWinner: model.algorithm === bestModel,
      isBaseline: Boolean(model.is_baseline),
    }))
    .filter((item) => Number.isFinite(item.score)),
}));

  // Prefer the original uploaded filename when the backend provides it.
  const originalFilename =
  datasetInfo?.original_filename ||
  datasetInfo?.source_filename ||
  datasetInfo?.uploaded_filename ||
  (
    datasetInfo?.filename &&
    datasetInfo.filename.toLowerCase() !== 'cleaned.csv'
      ? datasetInfo.filename
      : null
  );

const makeCleanedFilename = (filename) => {
  if (!filename) return null;

  const lastDot = filename.lastIndexOf('.');
  const hasExtension = lastDot > 0;

  const name = hasExtension
    ? filename.slice(0, lastDot)
    : filename;

  const extension = hasExtension
    ? filename.slice(lastDot)
    : '';

  if (name.toLowerCase().endsWith('_cleaned')) {
    return filename;
  }

  return `${name}_cleaned${extension}`;
};

  const datasetFilename =
  datasetInfo?.cleaned_filename ||
  (datasetInfo?.filename &&
    datasetInfo.filename.toLowerCase() !== 'cleaned.csv'
    ? datasetInfo.filename
    : null) ||
    makeCleanedFilename(originalFilename) ||
    'Cleaned dataset name unavailable';

  const primaryMetricDefinition = metricDefinitions.find(
    (metric) => metric.key === trainingResults.primary_metric
  );

  const primaryMetricLabel =
    primaryMetricDefinition?.label ||
    trainingResults.primary_metric ||
    'Primary metric';

    const renderMetricChart = (metric) => {
  const values = metric.values;

  if (!values.length) {
    return (
      <p className="mr-chart-empty">
        No valid scores available for this metric.
      </p>
    );
  }

  const scores = values.map((item) => item.score);
  const isErrorMetric = ['mae', 'rmse'].includes(metric.key);
  const isR2 = metric.key === 'r2';

  let minValue = 0;
  let maxValue = 1;

  if (isErrorMetric) {
    minValue = 0;
    maxValue = Math.max(...scores) * 1.15;
  } else if (isR2) {
    minValue = Math.min(0, ...scores);
    maxValue = Math.max(0, ...scores);
  } else {
    const usesPercentage = Math.max(...scores) > 1;
    minValue = 0;
    maxValue = usesPercentage ? 100 : 1;
  }

  if (maxValue === minValue) {
    maxValue = minValue + 1;
  }

  const chartWidth = 620;
  const chartHeight = 300;
  const plotLeft = 55;
  const plotRight = 605;
  const plotTop = 25;
  const plotBottom = 220;
  const plotHeight = plotBottom - plotTop;
  const plotWidth = plotRight - plotLeft;

  const yPosition = (value) =>
    plotTop +
    ((maxValue - value) / (maxValue - minValue)) * plotHeight;

  const zeroY = yPosition(0);
  const slotWidth = plotWidth / values.length;
  const barWidth = Math.min(52, slotWidth * 0.58);

  const tickValues = Array.from(
    { length: 5 },
    (_, index) => maxValue - (index * (maxValue - minValue)) / 4
  );

  return (
    <svg
      className="mr-column-chart"
      viewBox={`0 0 ${chartWidth} ${chartHeight}`}
      role="img"
      aria-label={`${metric.label} comparison chart`}
    >
      {tickValues.map((tick, index) => {
        const y = yPosition(tick);

        return (
          <g key={index}>
            <line
              x1={plotLeft}
              y1={y}
              x2={plotRight}
              y2={y}
              stroke="rgba(145, 170, 186, 0.18)"
              strokeDasharray="4 5"
            />

            <text
              x={plotLeft - 9}
              y={y + 4}
              textAnchor="end"
              className="mr-chart-axis-label"
            >
              {tick.toFixed(2)}
            </text>
          </g>
        );
      })}

      <line
        x1={plotLeft}
        y1={zeroY}
        x2={plotRight}
        y2={zeroY}
        stroke="#91aaba"
        strokeWidth="1.5"
      />

      {values.map((item, index) => {
        const x =
          plotLeft +
          slotWidth * index +
          (slotWidth - barWidth) / 2;

        const scoreY = yPosition(item.score);
        const barY = Math.min(scoreY, zeroY);
        const barHeight = Math.max(2, Math.abs(zeroY - scoreY));

        const fill = item.isWinner
          ? '#62e6a8'
          : item.isBaseline
            ? '#718096'
            : '#38d5e8';

        return (
          <g key={`${metric.key}-${item.algorithm}`}>
            <title>
              {item.label}: {formatMetric(item.score)}
              {item.isWinner ? ' — Best performing model' : ''}
            </title>

            <rect
              x={x}
              y={barY}
              width={barWidth}
              height={barHeight}
              rx="5"
              fill={fill}
              className="mr-chart-bar"
            />

            <text
              x={x + barWidth / 2}
              y={item.score >= 0 ? barY - 7 : barY + barHeight + 15}
              textAnchor="middle"
              className="mr-chart-value"
            >
              {formatMetric(item.score)}
            </text>

            <text
              x={x + barWidth / 2}
              y="245"
              textAnchor="middle"
              className="mr-chart-model-label"
            >
              {item.label.length > 12
                ? `${item.label.slice(0, 11)}…`
                : item.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

  return (
    <main className="mr-page">
      {/* HEADER */}
      <header className="mr-header">
        <div>
          <p className="mr-section-eyebrow">
            <BarChart2 size={14} />
            MODEL EVALUATION
          </p>

          <h1>Results Dashboard</h1>

          <p>
            Your models have been trained. Review their actual evaluation
            performance below.
          </p>
        </div>
      </header>

      {/* DATASET AND TASK CONTEXT */}
      <section className="mr-summary-grid">
  <div className="mr-summary-card">
    <Database size={19} />
    <span>Dataset used</span>
    <strong title={datasetFilename}>{datasetFilename}</strong>
  </div>

  <div className="mr-summary-card">
    <Target size={19} />
    <span>Target column</span>
    <strong>{targetColumn || 'Not available'}</strong>
  </div>

  <div className="mr-summary-card">
    <BarChart2 size={19} />
    <span>ML task</span>
    <strong>{isClassification ? 'Classification' : 'Regression'}</strong>
  </div>

  <div className="mr-summary-card">
    <Layers3 size={19} />
    <span>Models evaluated</span>
    <strong>{results.length}</strong>
  </div>

  <div className="mr-summary-card">
    <Activity size={19} />
    <span>Rows used for evaluation</span>
    <strong>{trainingResults.rows_used ?? 'N/A'}</strong>
  </div>
</section>

<div className="mr-model-highlight-grid">

  {/* BEST PERFORMING MODEL */}
  <section className="mr-model-card mr-best-model-card">
    <div className="mr-model-card-heading">
      <Brain size={25} />
      <span>BEST PERFORMING MODEL</span>
    </div>

    <h2>{bestModel || 'Not available'}</h2>

    <p>
      This model achieved the best overall evaluation performance
      during training.
    </p>
  </section>

  {/* AI RECOMMENDED MODEL */}
  <section className="mr-model-card mr-ai-model-card">
    <div className="mr-model-card-heading">
      <Brain size={25} />
      <span>AI RECOMMENDED MODEL</span>
    </div>

    <h2>
      {typeof recommendedModel === 'string'
        ? recommendedModel
        : recommendedModel?.algorithm ||
          recommendedModel?.name ||
          'Recommendation unavailable'}
    </h2>

    <p>
      This model was recommended by AI before training.
      Its actual performance is evaluated separately.
    </p>
  </section>

</div>


      {/* VISUAL METRIC CHARTS */}
<section className="mr-charts-section">
  <div className="mr-section-heading">
    <div>
      <p className="mr-section-eyebrow">
        <Layers3 size={14} />
        VISUAL PERFORMANCE ANALYSIS
      </p>

      <h2>Model Performance Charts</h2>

      <p>
        Compare actual evaluation scores across the trained models.
        Select any chart to enlarge it.
      </p>
    </div>
  </div>

  <div className="mr-charts-grid">
    {chartData.map((metric) => (
      <article className="mr-chart-card" key={metric.key}>
        <div className="mr-chart-title">
  <div>
    <h3>{metric.label}</h3>

    <p className="mr-metric-description">
      {metric.description}
    </p>
  </div>
</div>

        {renderMetricChart(metric)}

        <div className="mr-chart-legend">
          <span><i className="winner-dot" /> Overall winner</span>
          <span><i className="model-dot" /> Other models</span>
          <span><i className="baseline-dot" /> Baseline</span>
        </div>

        <p className="mr-chart-note">
  Green highlights the overall best-performing model,
  selected using the primary evaluation metric.
</p>

        <button
          type="button"
          className="mr-chart-expand"
          onClick={() => setActiveChart(metric.key)}
        >
          <BarChart2 size={14} />
          Enlarge chart
        </button>
      </article>
    ))}
  </div>
</section>

      {/* EXACT NUMERIC SCORES */}
      <section className="mr-results-card">
        <div className="mr-section-heading">
          <div>
            <h2>Detailed Evaluation Scores</h2>
            <p>
              Exact metric values from model evaluation. These are actual
              evaluation scores, not recommendation predictions.
            </p>
          </div>
        </div>

        <div className="mr-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Model</th>

                {isClassification ? (
                  <>
                    <th>Accuracy</th>
                    <th>Precision</th>
                    <th>Recall</th>
                    <th>Macro F1</th>
                  </>
                ) : (
                  <>
                    <th>MAE</th>
                    <th>RMSE</th>
                    <th>R²</th>
                  </>
                )}
              </tr>
            </thead>

            <tbody>
              {results.map((model) => (
                <tr
                  key={model.algorithm}
                  className={
                    model.algorithm === bestModel
                      ? 'mr-best-row'
                      : ''
                  }
                >
                  <td>
                    <span className="mr-table-model-name">
                      {getModelLabel(model)}
                    </span>

                    {model.algorithm === bestModel && (
                      <span className="mr-table-winner-tag">
                        <Award size={11} />
                        Winner
                      </span>
                    )}
                  </td>

                  {isClassification ? (
                    <>
                      <td>{formatMetric(model.metrics?.acc)}</td>
                      <td>{formatMetric(model.metrics?.precision)}</td>
                      <td>{formatMetric(model.metrics?.recall)}</td>
                      <td>{formatMetric(model.metrics?.f1)}</td>
                    </>
                  ) : (
                    <>
                      <td>{formatMetric(model.metrics?.mae)}</td>
                      <td>{formatMetric(model.metrics?.rmse)}</td>
                      <td>{formatMetric(model.metrics?.r2)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {activeChart && (
  <div
    className="mr-chart-modal-overlay"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget) {
        setActiveChart(null);
      }
    }}
  >
    <section
      className="mr-chart-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mr-modal-title"
    >
      <div className="mr-chart-modal-header">
        <div>
          <span>EXPANDED PERFORMANCE CHART</span>

          <h2 id="mr-modal-title">
            {chartData.find((item) => item.key === activeChart)?.label}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setActiveChart(null)}
          aria-label="Close enlarged chart"
        >
          ×
        </button>
      </div>

      <div className="mr-chart-modal-body">
        {renderMetricChart(
          chartData.find((item) => item.key === activeChart)
        )}
      </div>

      <p>
        Chart displays actual evaluation values. Use the detailed
        evaluation table below for exact model comparisons.
      </p>
    </section>
  </div>
)}

      {/* DOWNLOADS */}
      <section className="mr-downloads-section">
        <div className="mr-downloads-heading">
          <div>
            <h2>Download Your Results</h2>
            <p>
              Download the cleaned dataset, trained model, and evaluation report.
            </p>
          </div>
        </div>

        <div className="mr-downloads-grid">
          <div className="mr-download-card">
            <div className="mr-download-icon">
              <FileSpreadsheet size={23} />
            </div>

            <div>
              <h3>Cleaned Dataset</h3>
              <p>
                Download the cleaned CSV file used for model training.
              </p>
            </div>

            <a
              className="mr-download-button"
              href={`/api/datasets/${id}/cleaning/download`}
              download
            >
              <Download size={15} />
              Download CSV
            </a>
          </div>

          <div className="mr-download-card">
            <div className="mr-download-icon">
              <Brain size={23} />
            </div>

            <div>
              <h3>Trained Model</h3>
              <p>
                Download the best-performing trained model for future use.
              </p>
            </div>

            <a
              className="mr-download-button"
              href={`/api/datasets/${id}/models/download`}
              download
            >
              <Download size={15} />
              Download Model
            </a>
          </div>

          <div className="mr-download-card">
            <div className="mr-download-icon">
              <FileText size={23} />
            </div>

            <div>
              <h3>Evaluation Report</h3>
              <p>
                Download the PDF report containing model evaluation results.
              </p>
            </div>

            <a
              className="mr-download-button"
              href={`/api/datasets/${id}/models/report`}
              download
            >
              <Download size={15} />
              Download PDF
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}

