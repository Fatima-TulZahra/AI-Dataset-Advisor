import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
    ArrowLeft,
    Download,
    ChevronLeft,
    ChevronRight,
    Database,
    FileSpreadsheet,
    RefreshCw
} from "lucide-react";

import { getCleanedDatasetPreview } from "../api/datasets";

import "../styles/DatasetDetails.css";

export default function DatasetDetails() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [dataset, setDataset] = useState(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        async function loadDataset() {
            setLoading(true);
            setError("");

            try {
                const result = await getCleanedDatasetPreview(
                    id,
                    page,
                    pageSize
                );

                if (active) {
                    setDataset(result);
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.message || "Unable to load cleaned dataset."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadDataset();

        return () => {
            active = false;
        };
    }, [id, page, pageSize]);

    function handlePageSizeChange(event) {
        setPageSize(Number(event.target.value));
        setPage(1);
    }

    function handleDownload() {
        window.location.href =
            `/api/datasets/${id}/cleaning/download`;
    }

    const startRow = dataset
        ? (dataset.page - 1) * dataset.page_size + 1
        : 0;

    const endRow = dataset
        ? Math.min(
            dataset.page * dataset.page_size,
            dataset.total_rows
        )
        : 0;

    return (
        <main className="dataset-details-page">

            <div className="dd-container">

                <button
                    type="button"
                    className="dd-back-btn"
                    onClick={() => navigate("/app/datasets")}
                >
                    <ArrowLeft size={17} />
                    Back to My Datasets
                </button>

                <section className="dd-header">

                    <div className="dd-title-area">

                        <div className="dd-eyebrow">
                            <span />
                            DATASET WORKSPACE
                        </div>

                        <h1>
                            Dataset <span>Details</span>
                        </h1>

                        <p>
                            View and download your cleaned dataset.
                        </p>

                    </div>

                    {dataset && (
                        <button
                            type="button"
                            className="dd-download-btn"
                            onClick={handleDownload}
                        >
                            <Download size={17} />
                            Download Cleaned CSV
                        </button>
                    )}

                </section>

                {loading && (
                    <div className="dd-state">

                        <div className="dd-spinner" />

                        <h3>Loading cleaned dataset...</h3>

                        <p>
                            Retrieving your cleaned data.
                        </p>

                    </div>
                )}

                {!loading && error && (
                    <div className="dd-state dd-error">

                        <div className="dd-state-icon">
                            <FileSpreadsheet size={28} />
                        </div>

                        <h3>
                            Cleaned dataset unavailable
                        </h3>

                        <p>
                            {error.includes("Apply cleaning first")
                                ? "This dataset has not been cleaned yet. Complete Auto Cleaning or Guided Cleaning first."
                                : error}
                        </p>

                        <div className="dd-error-actions">

                            <button
                                type="button"
                                onClick={() => navigate("/app/datasets")}
                            >
                                Back to My Datasets
                            </button>

                            <button
                                type="button"
                                onClick={() => navigate(`/app/d/${id}/overview`)}
                            >
                                Open Analysis Workflow
                            </button>

                        </div>

                    </div>
                )}

                {!loading && dataset && (
                    <>

                        <section className="dd-stats">

                            <div className="dd-file-card">

                                <div className="dd-file-icon">
                                    <FileSpreadsheet size={24} />
                                </div>

                                <div>
                                    <span>FILE NAME</span>
                                    <h3 title={dataset.filename}>
                                        {dataset.filename}
                                    </h3>
                                    <small>Cleaned CSV</small>
                                </div>

                            </div>

                            <div className="dd-stat-card">

                                <div className="dd-stat-icon">
                                    <Database size={20} />
                                </div>

                                <span>TOTAL ROWS</span>

                                <strong>
                                    {dataset.total_rows.toLocaleString()}
                                </strong>

                            </div>

                            <div className="dd-stat-card">

                                <div className="dd-stat-icon">
                                    <FileSpreadsheet size={20} />
                                </div>

                                <span>TOTAL COLUMNS</span>

                                <strong>
                                    {dataset.total_columns}
                                </strong>

                            </div>

                        </section>

                        <section className="dd-table-section">

                            <div className="dd-table-heading">

                                <div>
                                    <h2>Cleaned Data Preview</h2>

                                    <p>
                                        Showing the actual cleaned dataset stored in your workspace.
                                    </p>
                                </div>

                                <span className="dd-clean-badge">
                                    CLEANED DATA
                                </span>

                            </div>

                            <div className="dd-table-wrapper">

                                <table className="dd-table">

                                    <thead>
                                        <tr>
                                            <th className="dd-index-column">
                                                #
                                            </th>

                                            {dataset.columns.map((column, index) => (
                                                <th key={index}>
                                                    {column}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>

                                    <tbody>

                                        {dataset.data.length > 0 ? (
                                            dataset.data.map((row, rowIndex) => (
                                                <tr key={rowIndex}>

                                                    <td className="dd-row-number">
                                                        {startRow + rowIndex}
                                                    </td>

                                                    {dataset.columns.map((column, colIndex) => (
                                                        <td key={colIndex}>
                                                            {row[column] === null ||
                                                            row[column] === undefined ||
                                                            row[column] === ""
                                                                ? "—"
                                                                : String(row[column])}
                                                        </td>
                                                    ))}

                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td
                                                    colSpan={dataset.columns.length + 1}
                                                    className="dd-empty-row"
                                                >
                                                    No rows available.
                                                </td>
                                            </tr>
                                        )}

                                    </tbody>

                                </table>

                            </div>

                            <div className="dd-table-footer">

                                <div className="dd-page-info">

                                    <span>
                                        Rows {startRow}–{endRow} of {dataset.total_rows}
                                    </span>

                                    <label>
                                        Rows per page

                                        <select
                                            value={pageSize}
                                            onChange={handlePageSizeChange}
                                        >
                                            <option value={10}>10</option>
                                            <option value={25}>25</option>
                                            <option value={50}>50</option>
                                        </select>
                                    </label>

                                </div>

                                <div className="dd-pagination">

                                    <button
                                        type="button"
                                        disabled={page <= 1}
                                        onClick={() => setPage(page - 1)}
                                        aria-label="Previous page"
                                    >
                                        <ChevronLeft size={18} />
                                    </button>

                                    <span>
                                        Page {dataset.page} of {dataset.total_pages}
                                    </span>

                                    <button
                                        type="button"
                                        disabled={page >= dataset.total_pages}
                                        onClick={() => setPage(page + 1)}
                                        aria-label="Next page"
                                    >
                                        <ChevronRight size={18} />
                                    </button>

                                </div>

                            </div>

                        </section>

                        <div className="dd-bottom-note">
                            <RefreshCw size={14} />
                            This preview displays the final cleaned CSV, not the original uploaded file.
                        </div>

                    </>
                )}

            </div>

        </main>
    );
}