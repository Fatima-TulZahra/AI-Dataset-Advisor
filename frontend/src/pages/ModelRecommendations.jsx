import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { request } from '../api/client';
import {
  Sparkles,
  BarChart2,
  Play,
  RotateCcw,
  Award,
  Download,
  FileSpreadsheet,
  Cpu,
  FileText,
  CheckCircle2,
  X,
  Database,
  Layers,
  Target,
} from 'lucide-react';
import '../styles/ModelRecommendations.css';
import { completeWorkflowStep } from '../utils/workflowProgress.js';
export default function ModelRecommendations() {
  const [taskTab, setTaskTab] = useState('classification');
  const [suggestedTask, setSuggestedTask] = useState('classification');
  const [trainingState, setTrainingState] = useState('idle');
  const [trainingResults, setTrainingResults] = useState(null);
  const [recommendationsLocked, setRecommendationsLocked] = useState(false);
  const [showBanner, setShowBanner] = useState(true);
  const navigate = useNavigate();

const { id } = useParams();

const [datasetInfo, setDatasetInfo] = useState(null);
const [targetColumn, setTargetColumn] = useState('');
const [recommendations, setRecommendations] = useState([]);

const [loadingInfo, setLoadingInfo] = useState(true);
const [loadingRecommendations, setLoadingRecommendations] = useState(false);
const [apiError, setApiError] = useState('');
const [recommendationMessage, setRecommendationMessage] = useState('');

const hasRecommendations = recommendations.length > 0;
const isTraining = trainingState === 'training';
const isTrainingCompleted = trainingState === 'completed';
const isWorkflowBusy = loadingRecommendations || isTraining;

const isConfigurationLocked =
  loadingInfo || isWorkflowBusy || recommendationsLocked;

const canGetRecommendations =
  Boolean(targetColumn) && !isConfigurationLocked;

const canTrainModels =
  recommendationsLocked &&
  hasRecommendations &&
  !isTraining &&
  !isTrainingCompleted;

const getSuggestedTask = (column) => {
  if (!column) return 'classification';

  const dtype = String(column.dtype || '').toLowerCase();
  const uniqueValues = Number(column.unique_values || 0);

  // Numeric columns with many distinct values are likely regression targets.
  if (
    dtype.includes('float') ||
    (dtype.includes('int') && uniqueValues > 20)
  ) {
    return 'regression';
  }

  return 'classification';
};

useEffect(() => {
  let active = true;

  const loadDatasetInfo = async () => {
    try {
      setLoadingInfo(true);
      setApiError('');

      const data = await request(`/datasets/${id}/models/info`);

      if (!active) return;

      setDatasetInfo(data);

      setTargetColumn('');
setRecommendations([]);
setRecommendationsLocked(false);
setTrainingResults(null);
setTrainingState('idle');

setSuggestedTask('classification');
setTaskTab('classification');

    } catch (error) {
      if (active) {
        setApiError(error.message || 'Could not load dataset information.');
      }
    } finally {
      if (active) setLoadingInfo(false);
    }
  };

  if (id) loadDatasetInfo();

  return () => {
    active = false;
  };
}, [id]);

const handleRecommend = async () => {
  if (!targetColumn || recommendationsLocked) return;

  try {
    setLoadingRecommendations(true);
    setApiError('');
    setRecommendationMessage('');
    setRecommendations([]);
    setTrainingResults(null);
    setTrainingState('idle');
    setShowBanner(false);

    const data = await request(`/datasets/${id}/models/recommend`, {
      method: 'POST',
      body: {
        target_column: targetColumn,
        task: taskTab,
      },
    });

    const receivedRecommendations = data.recommendations || [];

    if (receivedRecommendations.length === 0) {
      throw new Error('No suitable model recommendations were generated.');
    }

    setRecommendations(receivedRecommendations);

    // Lock target and task after successful recommendations.
    setRecommendationsLocked(true);

    setRecommendationMessage(
      `Top ${receivedRecommendations.length} recommendations generated using ${data.rows_used} rows.`
    );

  } catch (error) {
    setApiError(error.message || 'Model recommendations failed.');
    setRecommendationsLocked(false);
  } finally {
    setLoadingRecommendations(false);
  }
};

const handleRedoRecommendations = () => {
    if (isWorkflowBusy) return;
  setRecommendations([]);
  setRecommendationsLocked(false);
  setRecommendationMessage('');
  setTrainingResults(null);
  setTrainingState('idle');
  setShowBanner(false);
  setApiError('');
};

  const topAlgorithms = recommendations.map((algo, index) => ({
  rank: `RANK #${index + 1}`,
  badge: index === 0 ? 'TOP RECOMMENDED' : 'RECOMMENDED',
  name: algo.algorithm,
  desc: `Selected by the AI meta-model for your ${taskTab} dataset.`,
  score: Number.isFinite(Number(algo.predicted_score))
  ? Number(algo.predicted_score).toFixed(3)
  : 'N/A',
  featured: index === 0,
  //score: Number(algo.predicted_score).toFixed(3), 
}));


const modelsList = trainingResults?.results || [];

const formatMetric = (value) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return 'N/A';
  }

  return Number(value).toFixed(3);
};

const getModelLabel = (model) =>
  model.is_baseline
    ? 'Baseline (Simple Reference)'
    : model.algorithm;

const handleTrainModels = async () => {
  if (!canTrainModels || isTraining) return;

  try {
    setTrainingState('training');
    setShowBanner(false);
    setApiError('');
    setTrainingResults(null);

    const data = await request(`/datasets/${id}/models/train`, {
      method: 'POST',
      body: {
        target_column: targetColumn,
        task: taskTab,
        algorithms: recommendations.map((item) => item.algorithm),
      },
    });

    if (
      !Array.isArray(data.results) ||
      data.results.length === 0 ||
      !data.best_model ||
      !data.primary_metric
    ) {
      throw new Error(
        'Training completed, but valid evaluation results were not returned.'
      );
    }

    setTrainingResults(data);
    setTrainingState('completed');
    setShowBanner(true);

  } catch (error) {
    setTrainingState('idle');
    setApiError(error.message || 'Model training failed.');
  }
};

const handleRedoTraining = () => {
  if (isTraining) return;

  setTrainingResults(null);
  setTrainingState('idle');
  setShowBanner(false);
  setApiError('');
};

  return (
    <div className="rec-page">
      <div className="rec-ambient-glow" />

      {/* MAIN CONTENT */}
      <main className="rec-main">
        {/* HEADER */}
        <div className="rec-header-row">
          <div>
            <p className="rec-eyebrow">
              <BarChart2 size={14} />
              AUTOMATED MODEL SELECTION
            </p>
            <h1 className="rec-title">Algorithm Recommendations &amp; Results</h1>
          </div>

          <div className="rec-meta-badges">
            <span className="rec-meta-badge">
              <Database size={14} />
              Dataset: <strong>{datasetInfo?.filename || 'Loading...'}</strong>            </span>
            <span className="rec-meta-badge">
              <Layers size={14} />
              Task: <strong>{taskTab}</strong>
            </span>
            <span className="rec-meta-badge">
              <Target size={14} />
              Target: <strong>{targetColumn || 'Not selected'}</strong>
            </span>
          </div>
        </div>

{/* DATASET AND TARGET SELECTION */}
<div className="rec-card rec-target-card">
  <div className="rec-target-card-heading">
    <div>
      <h2 className="rec-section-heading">Dataset & Target Selection</h2>
      <p className="rec-section-sub">
        Select the column your machine learning model should predict.
      </p>
    </div>
    <span className="rec-target-step">MODEL CONFIGURATION</span>
  </div>

  {loadingInfo ? (
    <p className="rec-section-sub">Loading cleaned dataset information...</p>
  ) : datasetInfo ? (
    <>
      <div className="rec-dataset-stats">
        <div className="rec-dataset-stat">
          <span>Dataset</span>
          <strong>{datasetInfo.filename}</strong>
        </div>
        <div className="rec-dataset-stat">
          <span>Total Rows</span>
          <strong>{datasetInfo.rows}</strong>
        </div>
        <div className="rec-dataset-stat">
          <span>Total Columns</span>
          <strong>{datasetInfo.columns_count}</strong>
        </div>
      </div>

      <div className="rec-target-layout">
        {/* LEFT COLUMN */}
        <div className="rec-target-panel">
          <div className="rec-target-panel-heading">
            <Target size={18} />
            <h3>Choose Target Column</h3>
          </div>

          <label htmlFor="target-column" className="rec-target-label">
            Target column
          </label>

          <select
            id="target-column"
            className="rec-target-select"
            value={targetColumn}
            disabled={isWorkflowBusy || hasRecommendations}
            onChange={(event) => {
              const selected = datasetInfo.columns.find(
                (column) => column.name === event.target.value
              );

              setTargetColumn(event.target.value);
              setTrainingResults(null);
              setTrainingState('idle');
              setRecommendationMessage('');
              setApiError('');

              if (selected) {
                const detectedTask = getSuggestedTask(selected);
                setSuggestedTask(detectedTask);
                setTaskTab(detectedTask);
              }
            }}
          >
            <option value="">Choose a target column</option>
            {datasetInfo.columns.map((column) => (
              <option key={column.name} value={column.name}>
                {column.name}
              </option>
            ))}
          </select>

          <p className="rec-target-help">
            The selected column will be used as the prediction target.
            Choose a column that contains the outcome you want to predict.
          </p>

          <div className="rec-target-column-list">
            <span className="rec-target-list-heading">
              Available columns
            </span>

            {datasetInfo.columns.map((column) => (
              <button
                type="button"
                key={column.name}
                className={`rec-column-option ${
                  targetColumn === column.name ? 'selected' : ''
                }`}
                disabled={isWorkflowBusy || hasRecommendations}
                onClick={() => {
                  setTargetColumn(column.name);
                  const detectedTask = getSuggestedTask(column);
                  setSuggestedTask(detectedTask);
                  setTaskTab(detectedTask);
                  setApiError('');
                  setRecommendationMessage('');
                  setTrainingResults(null);
                  setTrainingState('idle');
                }}
              >
                <span>{column.name}</span>
                <span>{column.dtype}</span>
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="rec-target-panel rec-target-details-panel">
          <div className="rec-target-panel-heading">
            <Database size={18} />
            <h3>Target Column Details</h3>
          </div>

          {(() => {
            const selected = datasetInfo.columns.find(
              (column) => column.name === targetColumn
            );

            if (!selected) {
              return (
                <div className="rec-target-empty">
                  <Target size={27} />
                  <strong>No target selected</strong>
                  <p>
                    Select a column from the left to view its details here.
                  </p>
                </div>
              );
            }

            return (
              <>
                <div className="rec-selected-column-name">
                  <span>Selected target</span>
                  <strong>{selected.name}</strong>
                </div>

                <div className="rec-target-detail-grid">
                  <div className="rec-target-detail-item">
                    <span>Data type</span>
                    <strong>{selected.dtype}</strong>
                  </div>

                  <div className="rec-target-detail-item">
                    <span>Unique values</span>
                    <strong>{selected.unique_values}</strong>
                  </div>

                  <div className="rec-target-detail-item">
                    <span>Missing values</span>
                    <strong>
                      {selected.missing_values ?? 'Not provided'}
                    </strong>
                  </div>
                </div>

                <div className="rec-target-samples">
                  <span>Sample values</span>
                  <div className="rec-sample-list">
                    {selected.sample_values?.length ? (
                      selected.sample_values.map((value, index) => (
                        <span key={`${value}-${index}`}>{value}</span>
                      ))
                    ) : (
                      <span className="rec-no-samples">
                        Sample values not available
                      </span>
                    )}
                  </div>
                </div>

                <div className="rec-task-hint">
                  <span>Suggested task based on column type</span>
                  <strong>{suggestedTask.toUpperCase()}</strong>
                  <p>
                    This task is automatically suggested based on the selected
                    column's data type and number of unique values.
                  </p>
                </div>
              </>
            );
          })()}
        </div>
      </div>

      <div className="rec-recommend-actions">
        <button
          type="button"
          className="rec-btn-primary"
          onClick={handleRecommend}
          disabled={!canGetRecommendations}
        >
          <Sparkles size={14} />
          {loadingRecommendations
            ? 'GENERATING RECOMMENDATIONS...'
            : 'GET AI RECOMMENDATIONS'}
        </button>

        {hasRecommendations && (
          <button
            type="button"
            className="rec-btn-primary rec-redo-button"
            onClick={handleRedoRecommendations}
            disabled={isWorkflowBusy}
          >
            <RotateCcw size={15} />
            Change Target & Redo
          </button>
        )}
      </div>
    </>
  ) : (
    <p className="rec-section-sub">
      Dataset information could not be loaded.
    </p>
  )}

  {apiError && (
    <p className="rec-inline-error">{apiError}</p>
  )}

  {recommendationMessage && (
    <p className="rec-inline-success">{recommendationMessage}</p>
  )}
</div>

        {/* SUCCESS BANNER (Page 2) */}
        {trainingState === 'completed' && showBanner && (
          <div className="rec-alert-banner">
            <div className="rec-alert-left">
              <CheckCircle2 size={16} />
              <span>Training and evaluation completed. Performance results are ready below.</span>
            </div>
            <button className="rec-alert-close" onClick={() => setShowBanner(false)}>
              <X size={16} />
            </button>
          </div>
        )}

        {/* TOP 3 RECOMMENDED ALGORITHMS */}
        <section>
          <h2 className="rec-section-heading">Top 3 Recommended Algorithms</h2>
          <p className="rec-section-sub">
            Our AI recommendation engine ranked the most suitable algorithms based on your dataset characteristics.
          </p>

          {!loadingRecommendations && recommendations.length === 0 && (
            <p className="rec-section-sub">
               Select a target column and click GET AI RECOMMENDATIONS to see your results.
            </p>
          )}

        {topAlgorithms.length > 0 && (
          <div className="rec-algo-grid">
            {topAlgorithms.map((algo) => (
              <div
                key={algo.name}
                className={`rec-algo-card ${algo.featured ? 'featured' : ''}`}
              >
                <div>
                  <div className="rec-algo-top">
                    <span className="rec-algo-rank">{algo.rank}</span>
                    <span className={`rec-algo-badge ${algo.featured ? 'featured' : ''}`}>
                      {algo.badge}
                    </span>
                  </div>
                  <div className="rec-icon-box">
                    <BarChart2 size={16} />
                  </div>
                  <h3 className="rec-algo-name">{algo.name}</h3>
                  <p className="rec-algo-desc">{algo.desc}</p>
                </div>

                <div className="rec-algo-footer">
                  <span className="rec-algo-score-label">Predicted Score</span>
                  <span className="rec-algo-score-value">{algo.score}</span>
                </div>
              </div>
            ))}
          </div>
        )}
        </section>

        {/* TRAIN & COMPARE MODELS */}
        <section className="rec-card">
          <div className="rec-train-header">
            <div>
              <h2 className="rec-section-heading">Train &amp; Compare Models</h2>
              <p className="rec-section-sub">
                Train the recommended models together with a baseline model to evaluate them on your cleaned dataset.
              </p>
            </div>

            <div className="rec-train-actions">
              {isTrainingCompleted && (
                <button
                type="button"
                className="rec-btn-primary rec-redo-button"
                onClick={handleRedoTraining}
                >
                  <RotateCcw size={15} />
                  Redo Model Training
                  </button>
                )}
                
                <button
                type="button"
                className="rec-btn-primary"
                onClick={handleTrainModels}
                disabled={!canTrainModels}
                >
                  <Play size={14} fill="currentColor" />
                  {isTraining
                  ? 'TRAINING & EVALUATING...'
                  : isTrainingCompleted
                  ? 'TRAINING COMPLETED'
                  : 'TRAIN & COMPARE'}
                  </button>
                  </div>
          </div>
<div className="rec-models-progress-grid">
  {trainingState === 'training' ? (
    <div className="rec-progress-card">
      <div className="rec-progress-top">
        <span className="rec-progress-name">
          Model evaluation in progress
        </span>
        <span className="rec-status-pill">
          Running
        </span>
      </div>

      <p className="rec-section-sub">
        Recommended models and baseline are being evaluated.
        Please wait while cross-validation completes.
      </p>
    </div>
  ) : trainingState === 'completed' ? (
    <div className="rec-progress-card">
      <div className="rec-progress-top">
        <span className="rec-progress-name">
          Model evaluation
        </span>
        <span className="rec-status-pill done">
          Completed
        </span>
      </div>

      <p className="rec-section-sub">
        {modelsList.length} models have been evaluated successfully.
        Performance comparison is available below.
      </p>
    </div>
  ) : (
    <p className="rec-section-sub">
      Generate recommendations first, then train and compare the models.
    </p>
  )}
</div>
        </section>

        {/* EXPANDED RESULTS (PAGE 2) */}

{trainingState === 'completed' && trainingResults && (
  <div className="rec-results-wrapper">
    {/* WINNER BANNER */}
    <section className="rec-winner-card">
      <div className="rec-winner-top">
        <div className="rec-winner-badges">
          <span>Best Performing Model</span>
          <span className="rec-winner-pill">
            <Award size={12} />
            Winner
          </span>
        </div>
        <span className="rec-winner-status">
          <CheckCircle2 size={14} />
          Evaluation Completed
        </span>
      </div>

      <div className="rec-winner-body">
        <div>
          <h3 className="rec-winner-title">
            {trainingResults.best_model}
          </h3>
          <p className="rec-section-sub">
            Best result based on {trainingResults.primary_metric.toUpperCase()}
            {' '}using {trainingResults.rows_used} rows.
          </p>
        </div>
        <div className="rec-winner-score-box">
          <span className="rec-winner-score-label">
            {trainingResults.primary_metric.toUpperCase()}
          </span>
          <span className="rec-winner-score-val">
            {formatMetric(
            modelsList.find(
            (item) => item.algorithm === trainingResults.best_model
            )?.metrics?.[trainingResults.primary_metric]
            )}
          </span>
        </div>
      </div>
    </section>

    {/* PERFORMANCE TABLE AND CHART */}
    <div className="rec-comparison-grid">
      <div className="rec-card">
        <h3 className="rec-section-heading">Model Performance Comparison</h3>
        <p className="rec-section-sub">
          Actual cross-validation metrics for the recommended models and baseline.
        </p>

        <div className="rec-table-wrap">
          <table className="rec-table">
            <thead>
              <tr>
                <th>Model</th>
                {taskTab === 'classification' ? (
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
              {modelsList.map((model) => {
                const metrics = model.metrics || {};
                const isBest = model.algorithm === trainingResults.best_model;

                return (
                  <tr
                    key={model.algorithm}
                    className={isBest ? 'best-row' : ''}
                  >
                    <td className="model-cell">
                      {/* {model.algorithm} */}
                      {getModelLabel(model)}
                      {model.is_baseline && (
                        <span className="rec-best-tag">BASELINE</span>
                      )}
                      {isBest && (
                        <span className="rec-best-tag">BEST</span>
                      )}
                    </td>

                    {taskTab === 'classification' ? (
                      <>
                        <td>{formatMetric(metrics.acc)}</td>
                        <td>{formatMetric(metrics.precision)}</td>
                        <td>{formatMetric(metrics.recall)}</td>
                        <td className={`f1-cell ${isBest ? 'best' : ''}`}>
                          {formatMetric(metrics.f1)}
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{formatMetric(metrics.mae)}</td>
                        <td>{formatMetric(metrics.rmse)}</td>
                        <td className={`f1-cell ${isBest ? 'best' : ''}`}>
                          {formatMetric(metrics.r2)}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rec-card">
        <div className="rec-chart-header">
          <div>
            <h3 className="rec-section-heading">
              {taskTab === 'classification' ? 'Macro F1' : 'R²'} Comparison
            </h3>
            <p className="rec-section-sub">
              Comparison of the primary evaluation metric.
            </p>
          </div>
          <BarChart2 size={16} color="#22D3EE" />
        </div>

        <div className="rec-chart-bars">
          {modelsList.map((model) => {
            const rawMetric = model.metrics?.[trainingResults.primary_metric];

            const valid =
            rawMetric !== null &&
            rawMetric !== undefined &&
            Number.isFinite(Number(rawMetric));

            const metric = valid ? Number(rawMetric) : 0;

            const width = valid
              ? Math.max(0, Math.min(100, metric * 100))
              : 0;

            return (
              <div key={model.algorithm}>
                <div className="rec-bar-label-row">
                  <span>{getModelLabel(model)}</span>
                  <strong>{valid ? metric.toFixed(3) : 'N/A'}</strong>
                </div>
                <div className="rec-bar-track">
                  <div
                    className={`rec-bar-fill ${
                      model.algorithm === trainingResults.best_model
                        ? 'best'
                        : model.is_baseline
                        ? 'baseline'
                        : ''
                    }`}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>

    <div className="rec-next-action">
  <button
    type="button"
    className="rec-btn-primary"
    onClick={() => {
 // console.log("Top algorithms:", topAlgorithms);
  // console.log("First algorithm:", topAlgorithms?.[0]);

  completeWorkflowStep(id, 5);

  navigate(`/app/d/${id}/models/results`, {
    state: {
      trainingResults,
      targetColumn,
      taskTab,
      datasetInfo,
      recommendedModel:
        topAlgorithms?.[0]?.algorithm ||
        topAlgorithms?.[0]?.name ||
        null,
    },
  });
}}
    
    disabled={!isTrainingCompleted || !trainingResults}
  >
    Continue to Results Dashboard
    <span>→</span>
  </button>

  <p className="rec-section-sub">
    View your model evaluation in the Results Dashboard.
  </p>
</div>

  </div>
)}
      </main>
    </div>
  );
}
