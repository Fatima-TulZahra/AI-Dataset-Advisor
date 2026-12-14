import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { request } from '../api/client';
import {
  Sparkles,
  Check,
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
export default function ModelRecommendations() {
  const [taskTab, setTaskTab] = useState('classification');
  const [suggestedTask, setSuggestedTask] = useState('classification');
  const [trainingState, setTrainingState] = useState('idle'); // 'idle' | 'training' | 'completed'
  const [progress, setProgress] = useState(0);
  const [showBanner, setShowBanner] = useState(true);
  const [trainingResults, setTrainingResults] = useState(null);

  const steps = [
    { id: 1, label: 'Upload Dataset', status: 'done' },
    { id: 2, label: 'Select Target & Task', status: 'done' },
    { id: 3, label: 'Dataset Profiling', status: 'done' },
    { id: 4, label: 'Cleaning Needed', status: 'done' },
    { id: 5, label: 'Apply Cleaning', status: 'done' },
    { id: 6, label: 'View Cleaned', status: 'done' },
    { id: 7, label: 'Recommendations', status: 'active' },
  ];


const { id } = useParams();

const [datasetInfo, setDatasetInfo] = useState(null);
const cleanedCsvFilename = datasetInfo?.filename
  ? `${datasetInfo.filename.replace(/\.[^/.]+$/, '')}_cleaned.csv`
  : 'cleaned_dataset.csv';
const [targetColumn, setTargetColumn] = useState('');
const [recommendations, setRecommendations] = useState([]);
const [loadingInfo, setLoadingInfo] = useState(true);
const [loadingRecommendations, setLoadingRecommendations] = useState(false);
const [apiError, setApiError] = useState('');
const [recommendationMessage, setRecommendationMessage] = useState('');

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

      if (data.columns?.length) {
        const defaultTarget = data.columns[data.columns.length - 1];

        setTargetColumn(defaultTarget.name);

        const suggested = getSuggestedTask(defaultTarget);
        setSuggestedTask(suggested);
        setTaskTab(suggested);
      }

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
  if (!targetColumn) {
    setApiError('Please select a target column.');
    return;
  }

  try {
    setLoadingRecommendations(true);
    setApiError('');
    setRecommendationMessage('');
    setRecommendations([]);
    setTrainingResults(null);
    setTrainingState('idle');
    setProgress(0);
    setShowBanner(false);


    const data = await request(`/datasets/${id}/models/recommend`, {
      method: 'POST',
      body: {
        target_column: targetColumn,
        task: taskTab,
      },
    });

    setRecommendations(data.recommendations || []);
    setRecommendationMessage(
      `Top ${data.recommendations?.length || 0} recommendations generated using ${data.rows_used} rows.`
    );
  } catch (error) {
    setApiError(error.message || 'Model recommendations failed.');
  } finally {
    setLoadingRecommendations(false);
  }
};

  const topAlgorithms = recommendations.map((algo, index) => ({
  rank: `RANK #${index + 1}`,
  badge: index === 0 ? 'TOP RECOMMENDED' : 'RECOMMENDED',
  name: algo.algorithm,
  desc: `Selected by the AI meta-model for your ${taskTab} dataset.`,
  score: Number(algo.predicted_score).toFixed(3),
  featured: index === 0,
}));


const modelsList = trainingResults?.results || [];

const formatMetric = (value) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return 'N/A';
  }

  return Number(value).toFixed(3);
};

const handleTrainModels = async () => {
  if (trainingState === 'training' || recommendations.length === 0) return;

  try {
    setTrainingState('training');
    setProgress(0);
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

    setTrainingResults(data);
    setProgress(100);
    setTrainingState('completed');
    setShowBanner(true);
  } catch (error) {
    setTrainingState('idle');
    setProgress(0);
    setApiError(error.message || 'Model training failed.');
  }
};

const handleReset = () => {
  setTrainingState('idle');
  setProgress(0);
  setShowBanner(false);
  setTrainingResults(null);
};

  // const modelsList = [
  //   { name: 'Random Forest', accuracy: '89%', precision: '88%', recall: '87%', f1: 0.88, isBest: true },
  //   { name: 'Gradient Boosting', accuracy: '87%', precision: '86%', recall: '85%', f1: 0.85, isBest: false },
  //   { name: 'Logistic Regression', accuracy: '83%', precision: '82%', recall: '81%', f1: 0.82, isBest: false },
  //   { name: 'Baseline Model', accuracy: '76%', precision: '75%', recall: '74%', f1: 0.74, isBest: false },
  // ];

  // const handleTrainModels = () => {
  //   if (trainingState === 'training') return;
  //   setTrainingState('training');
  //   setProgress(0);
  //   setShowBanner(true);

  //   let current = 0;
  //   const interval = setInterval(() => {
  //     current += 20;
  //     setProgress(current);
  //     if (current >= 100) {
  //       clearInterval(interval);
  //       setTrainingState('completed');
  //     }
  //   }, 220);
  // };

  // const handleReset = () => {
  //   setTrainingState('idle');
  //   setProgress(0);
  // };

  return (
    <div className="rec-page">
      <div className="rec-ambient-glow" />

      {/* NAVBAR */}
      {/* <header className="rec-navbar">
        <div className="rec-navbar-inner">
          <div className="rec-brand">
            <div className="rec-brand-icon">
              <Sparkles size={16} strokeWidth={2.5} />
            </div>
            <span className="rec-brand-title">AI Dataset Advisor</span>
          </div>

          <nav className="rec-nav-links">
            <a href="#home" className="rec-nav-link">Home</a>
            <a href="#dashboard" className="rec-nav-link">Dashboard</a>
            <a href="#datasets" className="rec-nav-link">My Datasets</a>
            <a href="#new-analysis" className="rec-nav-link active">New Analysis</a>
          </nav>

          <div className="rec-nav-right">
            <span className="rec-quota-pill">
              <span className="rec-quota-dot" />
              Free: 2 uploads left
            </span>
            <div className="rec-account-pill">
              <span className="rec-avatar">M</span>
              <span>Account</span>
            </div>
          </div>
        </div>
      </header> */}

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

        {/* 7-STEP STEPPER */}
        <div className="rec-card">
          <div className="rec-stepper-grid">
            {steps.map((step, idx) => {
              const isDone = step.status === 'done';
              const isActive = step.status === 'active';
              return (
                <div key={step.id} className="rec-step-item">
                  {idx < steps.length - 1 && (
                    <div className={`rec-step-line ${isDone ? 'done' : ''}`} />
                  )}
                  <div className={`rec-step-circle ${isDone ? 'done' : isActive ? 'active' : ''}`}>
                    {isDone ? <Check size={15} strokeWidth={2.5} /> : step.id}
                  </div>
                  <span className={`rec-step-label ${isActive ? 'active' : ''}`}>
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="rec-stepper-bar-track">
            <div className="rec-stepper-bar-fill" />
          </div>
        </div>

        {/* TABS */}
        <div className="rec-tabs">
          <button
            className={`rec-tab-btn ${taskTab === 'classification' ? 'active' : ''}`}
            onClick={() => {
            setTaskTab('classification');
            setRecommendations([]);

            setTrainingResults(null);
            setTrainingState('idle');
            setProgress(0);

            setRecommendationMessage('');
            setShowBanner(false);
          }}
          >
            Classification
          </button>
          <button
            className={`rec-tab-btn ${taskTab === 'regression' ? 'active' : ''}`}
            onClick={() => {
            setTaskTab('regression');
            setRecommendations([]);

            setTrainingResults(null);
            setTrainingState('idle');
            setProgress(0);

            setRecommendationMessage('');
            setShowBanner(false);
          }}
          >
            Regression
          </button>
        </div>


{/* DATASET AND TARGET SELECTION */}
<div className="rec-card" style={{ marginBottom: '22px' }}>
  <h2 className="rec-section-heading">Dataset & Target Selection</h2>

  {loadingInfo ? (
    <p className="rec-section-sub">Loading cleaned dataset information...</p>
  ) : datasetInfo ? (
    <>
      <p className="rec-section-sub">
        Dataset: <strong>{datasetInfo.filename}</strong>
        {' '} | Rows: <strong>{datasetInfo.rows}</strong>
        {' '} | Columns: <strong>{datasetInfo.columns_count}</strong>
      </p>

      <div className="rec-target-selection">
  <label htmlFor="target-column" className="rec-target-label">
    Select Target Column
  </label>

  <p className="rec-section-sub">
    Choose the column you want your machine learning model to predict.
  </p>

  <select
    id="target-column"
    className="rec-target-select"
    value={targetColumn}
    onChange={(event) => {
      const selected = datasetInfo.columns.find(
        (column) => column.name === event.target.value
      );

      setTargetColumn(event.target.value);

      setRecommendations([]);

      setTrainingResults(null);
      setTrainingState('idle');
      setProgress(0);

      setRecommendationMessage('');

      if (selected) {
        const suggested = getSuggestedTask(selected);
        setSuggestedTask(suggested);
        setTaskTab(suggested);
      }
    }}
  >
    {datasetInfo.columns.map((column) => (
      <option key={column.name} value={column.name}>
        {column.name} — {column.dtype} — {column.unique_values} unique values
      </option>
    ))}
  </select>

  {(() => {
    const selected = datasetInfo.columns.find(
      (column) => column.name === targetColumn
    );

    return selected ? (
      <div className="rec-target-details">
        <span>Selected target: <strong>{selected.name}</strong></span>
        <span>Data type: <strong>{selected.dtype}</strong></span>
        <span>Unique values: <strong>{selected.unique_values}</strong></span>
      </div>
    ) : null;
  })()}

  <p className="rec-task-suggestion">
    Suggested task: <strong>{suggestedTask}</strong>
    {' '} — You can change Classification or Regression above.
  </p>
</div>


      <div style={{ marginTop: '18px' }}>
        <button
          className="rec-btn-primary"
          onClick={handleRecommend}
          disabled={loadingRecommendations || !targetColumn}
        >
          <Sparkles size={14} />
          {loadingRecommendations
            ? 'GENERATING RECOMMENDATIONS...'
            : 'GET AI RECOMMENDATIONS'}
        </button>
      </div>
    </>
  ) : (
    <p className="rec-section-sub">
      Dataset information could not be loaded.
    </p>
  )}

  {apiError && (
    <p style={{ color: '#f87171', marginTop: '12px' }}>
      {apiError}
    </p>
  )}

  {recommendationMessage && (
    <p style={{ color: '#4adead', marginTop: '12px' }}>
      {recommendationMessage}
    </p>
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
              {trainingState === 'completed' && (
                <button className="rec-btn-reset" onClick={handleReset}>
                  <RotateCcw size={14} />
                  Reset
                </button>
              )}
              <button
                className="rec-btn-primary"
                onClick={handleTrainModels}
                disabled={
                  trainingState === 'training' ||
                  recommendations.length === 0 ||
                  loadingRecommendations
                }
              >
                <Play size={14} fill="currentColor" />
                {trainingState === 'idle' && 'TRAIN & COMPARE'}
                {trainingState === 'training' && 'TRAINING & EVALUATING...'}
                {trainingState === 'completed' && 'TRAIN AGAIN'}
              </button>
            </div>
          </div>

          {/* <div className="rec-models-progress-grid">
            {modelsList.map((model) => {
              const pct = trainingState === 'completed' ? 100 : progress;
              const isDone = trainingState === 'completed';
              return (
                <div key={model.name} className="rec-progress-card">
                  <div className="rec-progress-top">
                    <span className="rec-progress-name">{model.name}</span>
                    <span className={`rec-status-pill ${isDone ? 'done' : ''}`}>
                      {isDone ? 'Completed' : trainingState === 'training' ? 'Running' : 'Pending'}
                    </span>
                  </div>
                  <div className="rec-progress-meta">
                    <span>Progress</span>
                    <strong>{pct}%</strong>
                  </div>
                  <div className="rec-progress-track">
                    <div
                      className={`rec-progress-fill ${isDone ? 'done' : ''}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div> */}


<div className="rec-models-progress-grid">
  {trainingState === 'training' ? (
    <div className="rec-progress-card">
      <div className="rec-progress-top">
        <span className="rec-progress-name">Model evaluation</span>
        <span className="rec-status-pill">Running</span>
      </div>
      <p className="rec-section-sub">
        Evaluating recommended algorithms with cross-validation. Please wait...
      </p>
    </div>
  ) : trainingState === 'completed' ? (
    modelsList.map((model) => (
      <div className="rec-progress-card" key={model.algorithm}>
        <div className="rec-progress-top">
          <span className="rec-progress-name">{model.algorithm}</span>
          <span className="rec-status-pill done">Completed</span>
        </div>
        <div className="rec-progress-meta">
          <span>{model.is_baseline ? 'Baseline comparison' : 'Model evaluation'}</span>
          <strong>100%</strong>
        </div>
        <div className="rec-progress-track">
          <div className="rec-progress-fill done" style={{ width: '100%' }} />
        </div>
      </div>
    ))
  ) : (
    <p className="rec-section-sub">
      Generate recommendations first, then click TRAIN &amp; COMPARE.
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
          {/* <span className="rec-winner-score-val">
            {Number(
              modelsList.find(
                (item) => item.algorithm === trainingResults.best_model
              )?.metrics?.[trainingResults.primary_metric]
            ).toFixed(3)}
          </span> */}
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

                // const formatMetric = (value) =>
                //   Number.isFinite(Number(value))
                //     ? Number(value).toFixed(3)
                //     : 'N/A';

                return (
                  <tr
                    key={model.algorithm}
                    className={isBest ? 'best-row' : ''}
                  >
                    <td className="model-cell">
                      {model.algorithm}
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

            // const metric = Number(
            //   model.metrics?.[trainingResults.primary_metric]
            // );
            // const valid = Number.isFinite(metric);

            const width = valid
              ? Math.max(0, Math.min(100, metric * 100))
              : 0;

            return (
              <div key={model.algorithm}>
                <div className="rec-bar-label-row">
                  <span>{model.algorithm}</span>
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

    {/* DOWNLOADS */}
    <section className="rec-card">
      <h3 className="rec-section-heading">Download Your Results</h3>
      <p className="rec-section-sub">
  Download your cleaned dataset, best trained model, and model evaluation report.
</p>

      <div className="rec-downloads-grid">
        <div className="rec-download-card">
          <div>
            <div className="rec-icon-box">
              <FileSpreadsheet size={16} />
            </div>
            <h4 className="rec-download-title">
              Download Cleaned Dataset (CSV)
            </h4>
            <p className="rec-download-desc">
              Processed dataset ready for downstream modeling.
            </p>
          </div>
          <a
  className="rec-btn-primary rec-download-btn"
  href={`/api/datasets/${id}/cleaning/download`}
  download={cleanedCsvFilename}
  style={{ textDecoration: 'none', textAlign: 'center' }}
>
  <Download size={14} />
  Download CSV
</a>
        </div>

        <div className="rec-download-card">
          <div>
            <div className="rec-icon-box">
              <Cpu size={16} />
              </div>
              <h4 className="rec-download-title">
                Download Best Trained Model
                </h4>
                <p className="rec-download-desc">
                  Download the best evaluated model for future predictions.
                  </p>
                  </div>

                  <a
                  className="rec-btn-primary rec-download-btn"
                  href={`/api/datasets/${id}/models/download`}
                  style={{ textDecoration: 'none', textAlign: 'center' }}
                  >
                    <Download size={14} />
                    Download Model
                    </a>
                  </div>

        {/* <div className="rec-download-card">
          <div>
            <div className="rec-icon-box">
              <Cpu size={16} />
            </div>
            <h4 className="rec-download-title">Download Best Trained Model</h4>
            <p className="rec-download-desc">
              Model export is not available yet.
            </p>
          </div>
          <button className="rec-btn-primary rec-download-btn" disabled>
            <Download size={14} />
            Coming soon
          </button>
        </div> */}

        <div className="rec-download-card">
          <div>
            <div className="rec-icon-box">
              <FileText size={16} />
              </div>
              <h4 className="rec-download-title">
                Download Evaluation Report (PDF)
                </h4>
                <p className="rec-download-desc">
                  Download the complete model evaluation report.
                  </p>
                  </div>
                <a
                className="rec-btn-primary rec-download-btn"
                href={`/api/datasets/${id}/models/report`}
                style={{ textDecoration: 'none', textAlign: 'center' }}
                >
                  <Download size={14} />
                  Download PDF
                  </a>
        </div>

        {/* <div className="rec-download-card">
          <div>
            <div className="rec-icon-box">
              <FileText size={16} />
            </div>
            <h4 className="rec-download-title">Download Evaluation Report (PDF)</h4>
            <p className="rec-download-desc">
              PDF report export is not available yet.
            </p>
          </div>
          <button className="rec-btn-primary rec-download-btn" disabled>
            <Download size={14} />
            Coming soon
          </button>
        </div>*/}
      </div>

    </section>
  </div>
)}
      </main>
    </div>
  );
}











        {/* {trainingState === 'completed' && (
          <div className="rec-results-wrapper"> */}
            {/* WINNER BANNER */}
            {/* <section className="rec-winner-card">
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
                  Training Completed
                </span>
              </div>

              <div className="rec-winner-body">
                <div>
                  <h3 className="rec-winner-title">Random Forest</h3>
                  <p className="rec-section-sub">
                    Random Forest achieved the highest Macro F1 score (0.88) across all trained models.
                  </p>
                </div>
                <div className="rec-winner-score-box">
                  <span className="rec-winner-score-label">Macro F1</span>
                  <span className="rec-winner-score-val">0.88</span>
                </div>
              </div>
            </section> */}

            {/* COMPARISON TABLE + CHART */}
            {/* <div className="rec-comparison-grid">
              <div className="rec-card">
                <h3 className="rec-section-heading">Model Performance Comparison</h3>
                <p className="rec-section-sub">
                  Evaluation metrics across all trained classification models.
                </p>

                <div className="rec-table-wrap">
                  <table className="rec-table">
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>Accuracy</th>
                        <th>Precision</th>
                        <th>Recall</th>
                        <th style={{ textAlign: 'right' }}>Macro F1</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modelsList.map((m) => (
                        <tr key={m.name} className={m.isBest ? 'best-row' : ''}>
                          <td className="model-cell">
                            {m.name}
                            {m.isBest && <span className="rec-best-tag">BEST</span>}
                          </td>
                          <td>{m.accuracy}</td>
                          <td>{m.precision}</td>
                          <td>{m.recall}</td>
                          <td className={`f1-cell ${m.isBest ? 'best' : ''}`}>
                            {m.f1.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div> */}

              {/* <div className="rec-card">
                <div className="rec-chart-header">
                  <div>
                    <h3 className="rec-section-heading">Macro F1 Comparison</h3>
                    <p className="rec-section-sub">
                      Higher score indicates better balanced precision and recall.
                    </p>
                  </div>
                  <BarChart2 size={16} color="#22D3EE" />
                </div>

                <div className="rec-chart-bars">
                  {modelsList.map((m) => (
                    <div key={m.name}>
                      <div className="rec-bar-label-row">
                        <span>{m.name}</span>
                        <strong>{m.f1.toFixed(2)}</strong>
                      </div>
                      <div className="rec-bar-track">
                        <div
                          className={`rec-bar-fill ${
                            m.isBest ? 'best' : m.name === 'Baseline Model' ? 'baseline' : ''
                          }`}
                          style={{ width: `${m.f1 * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div> */}

            {/* DOWNLOADS */}
            {/* { <section className="rec-card">
              <h3 className="rec-section-heading">Download Your Results</h3>
              <p className="rec-section-sub">
                Export the cleaned dataset, best trained model, and evaluation summary.
              </p>

              <div className="rec-downloads-grid">
                <div className="rec-download-card">
                  <div>
                    <div className="rec-icon-box">
                      <FileSpreadsheet size={16} />
                    </div>
                    <h4 className="rec-download-title">Download Cleaned Dataset (CSV)</h4>
                    <p className="rec-download-desc">
                      Processed dataset ready for downstream modeling.
                    </p>
                  </div>
                  <button
                    className="rec-btn-primary rec-download-btn"
                    onClick={() => alert('Downloading Cleaned Dataset (CSV)')}
                  >
                    <Download size={14} />
                    Download Cleaned Dataset (CSV)
                  </button>
                </div>

                <div className="rec-download-card">
                  <div>
                    <div className="rec-icon-box">
                      <Cpu size={16} />
                    </div>
                    <h4 className="rec-download-title">Download Best Trained Model</h4>
                    <p className="rec-download-desc">
                      Serialized Random Forest artifact (.pkl) for inference.
                    </p>
                  </div>
                  <button
                    className="rec-btn-primary rec-download-btn"
                    onClick={() => alert('Downloading Best Trained Model')}
                  >
                    <Download size={14} />
                    Download Best Trained Model
                  </button>
                </div>

                <div className="rec-download-card">
                  <div>
                    <div className="rec-icon-box">
                      <FileText size={16} />
                    </div>
                    <h4 className="rec-download-title">Download Evaluation Report (PDF)</h4>
                    <p className="rec-download-desc">
                      Summary of dataset profiling, cleaning, and model comparison.
                    </p>
                  </div>
                  <button
                    className="rec-btn-primary rec-download-btn"
                    onClick={() => alert('Downloading Evaluation Report (PDF)')}
                  >
                    <Download size={14} />
                    Download Evaluation Report (PDF)
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}  */}
