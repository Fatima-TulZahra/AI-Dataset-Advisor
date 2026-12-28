import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    initializeSession,
    listDatasets,
    deleteDataset,
} from "../api/datasets";
import "../styles/MyDatasets.css";

function FileIcon() {
    return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10z" />
            <path d="M13 3v7h7M8 15h8M8 18h5" />
        </svg>
    );
}

export default function MyDatasets() {
    const navigate = useNavigate();

    const [datasets, setDatasets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryCount, setRetryCount] = useState(0);

    const [datasetToDelete, setDatasetToDelete] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [deleteError, setDeleteError] = useState("");

    useEffect(() => {
        let active = true;

        async function loadDatasets() {
            try {
                await initializeSession();

                const result = await listDatasets();

                if (active) {
                    setDatasets(
                        Array.isArray(result?.datasets)
                            ? result.datasets
                            : []
                    );

                    setError("");
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.message || "Unable to load your datasets."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        setLoading(true);
        setError("");

        loadDatasets();

        return () => {
            active = false;
        };
    }, [retryCount]);

    // Delete dataset
    const handleDelete = async () => {
        if (!datasetToDelete) {
            return;
        }

        try {
            setDeletingId(datasetToDelete.dataset_id);
            setDeleteError("");

            await deleteDataset(datasetToDelete.dataset_id);

            setDatasets((previous) =>
                previous.filter(
                    (item) =>
                        item.dataset_id !== datasetToDelete.dataset_id
                )
            );

            setDatasetToDelete(null);

        } catch (err) {
            setDeleteError(
                err.message || "Unable to delete this dataset."
            );
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <main className="my-datasets-page">
            <section className="datasets-hero">
                <div>
                    <div className="datasets-eyebrow">
                        <span className="datasets-eyebrow-dot" />
                        YOUR WORKSPACE
                    </div>

                    <h1>
                        My <span>Datasets</span>
                    </h1>

                    <p>
                        All your uploaded datasets, organized in one place.
                    </p>
                </div>

                <Link
                    to="/app/upload"
                    className="datasets-primary-btn"
                >
                    <span>+</span> New Analysis
                </Link>
            </section>

            <section className="datasets-content">
                <div className="datasets-section-heading">
                    <div>
                        <h2>Your data library</h2>
                        <p>
                            Open a dataset to continue your analysis.
                        </p>
                    </div>

                    {!loading && !error && (
                        <span className="datasets-count">
                            {datasets.length}{" "}
                            {datasets.length === 1
                                ? "DATASET"
                                : "DATASETS"}
                        </span>
                    )}
                </div>

                {deleteError && !datasetToDelete && (
                    <div
                        className="datasets-delete-error"
                        role="alert"
                    >
                        {deleteError}
                    </div>
                )}

                {loading && (
                    <div className="datasets-state">
                        <div className="datasets-spinner" />
                        <p>Loading your datasets...</p>
                    </div>
                )}

                {!loading && error && (
                    <div className="datasets-state datasets-error">
                        <h3>Could not load datasets</h3>
                        <p>{error}</p>

                        <button
                            type="button"
                            onClick={() =>
                                setRetryCount((prev) => prev + 1)
                            }
                        >
                            Try again
                        </button>
                    </div>
                )}

                {!loading && !error && datasets.length === 0 && (
                    <div className="datasets-empty">
                        <div className="empty-icon">
                            <FileIcon />
                        </div>

                        <h3>
                            Your workspace is waiting for data
                        </h3>

                        <p>
                            Upload your first CSV or Excel dataset to start
                            exploring its quality, structure and insights.
                        </p>

                        <Link
                            to="/app/upload"
                            className="datasets-primary-btn"
                        >
                            Upload your first dataset
                        </Link>
                    </div>
                )}

                {!loading && !error && datasets.length > 0 && (
                    <div className="datasets-grid">
                        {datasets.map((dataset) => {
                            const ready =
                                dataset.status !==
                                "awaiting_sheet_selection";

                            const isDeleting =
                                deletingId === dataset.dataset_id;

                            return (
                                <article
                                    className="dataset-card"
                                    key={dataset.dataset_id}
                                >
                                    <div className="dataset-card-top">
                                        <div className="dataset-file-icon">
                                            <FileIcon />
                                        </div>

                                        <span
                                            className={`dataset-status ${ready ? "ready" : "pending"}`}
                                        >
                                            <span />
                                            {ready
                                                ? "Ready"
                                                : "Needs sheet selection"}
                                        </span>
                                    </div>

                                    <h3 title={dataset.filename}>
                                        {dataset.filename}
                                    </h3>

                                    {dataset.selected_sheet && (
                                        <p className="dataset-sheet">
                                            Sheet: {dataset.selected_sheet}
                                        </p>
                                    )}

                                    <div className="dataset-stats">
                                        <div>
                                            <strong>
                                                {dataset.rows ?? "—"}
                                            </strong>
                                            <span>Rows</span>
                                        </div>

                                        <div>
                                            <strong>
                                                {dataset.columns ?? "—"}
                                            </strong>
                                            <span>Columns</span>
                                        </div>

                                        <div>
                                            <strong>
                                                {dataset.filename
                                                    ?.split(".")
                                                    .pop()
                                                    ?.toUpperCase() || "FILE"}
                                            </strong>
                                            <span>Format</span>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        className="dataset-open-btn"
                                        disabled={isDeleting}
                                        onClick={() => {
                                            if (ready) {
                                                navigate(
                                                    `/app/datasets/${dataset.dataset_id}/view`
                                                );
                                            } else {
                                                navigate(
                                                    `/app/d/${dataset.dataset_id}/overview`
                                                );
                                            }
                                        }}
                                    >
                                        {ready
                                            ? "Open dataset"
                                            : "Continue setup"}

                                        <span>↗</span>
                                    </button>

                                    <button
                                        type="button"
                                        className="dataset-delete-btn"
                                        disabled={deletingId !== null}
                                        onClick={() => {
                                            setDeleteError("");
                                            setDatasetToDelete(dataset);
                                        }}
                                    >
                                        Delete dataset
                                    </button>
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Delete Confirmation Popup */}
            {datasetToDelete && (
                <div
                    className="delete-modal-overlay"
                    onClick={(event) => {
                        if (
                            event.target === event.currentTarget &&
                            deletingId === null
                        ) {
                            setDatasetToDelete(null);
                        }
                    }}
                >
                    <div
                        className="delete-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-modal-title"
                    >
                        <div className="delete-modal-icon">
                            !
                        </div>

                        <h2 id="delete-modal-title">
                            Confirm Deletion
                        </h2>

                        <p>
                            Are you sure you want to delete
                            <strong>
                                {" "}{datasetToDelete.filename}
                            </strong>
                            ?
                        </p>

                        <p className="delete-modal-warning">
                            This action cannot be undone.
                        </p>

                        {deleteError && (
                            <div
                                className="datasets-delete-error"
                                role="alert"
                            >
                                {deleteError}
                            </div>
                        )}

                        <div className="delete-modal-actions">
                            <button
                                type="button"
                                className="delete-cancel-btn"
                                onClick={() => {
                                    setDatasetToDelete(null);
                                    setDeleteError("");
                                }}
                                disabled={deletingId !== null}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="delete-confirm-btn"
                                onClick={handleDelete}
                                disabled={deletingId !== null}
                            >
                                {deletingId !== null
                                    ? "Deleting..."
                                    : "Yes, Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}