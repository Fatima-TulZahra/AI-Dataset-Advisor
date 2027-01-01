import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { completeWorkflowStep } from "../utils/workflowProgress.js";

import {
    uploadDataset,
    selectExcelSheet,
    getUploadUsage,
} from "../api/datasets";

import "../styles/Upload.css";

const saveUploadUsage = (data) => {
    if (!data) return;
    try {
        sessionStorage.setItem("ai_dataset_upload_usage", JSON.stringify(data));
    } catch {}
};

export default function Upload() {
    const navigate = useNavigate();

    const [file, setFile] = useState(null);
    const [datasetId, setDatasetId] = useState(null);
    const [sheets, setSheets] = useState([]);
    const [selectedSheet, setSelectedSheet] = useState("");
    const [isExcel, setIsExcel] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("error");
    const [isDragging, setIsDragging] = useState(false);
    const [usage, setUsage] = useState(() => {
        try {
            return JSON.parse(sessionStorage.getItem("ai_dataset_upload_usage")) || null;
        } catch {
            return null;
        }
    });

    useEffect(() => {
        let active = true;
        getUploadUsage()
            .then((data) => {
                if (active) {
                    setUsage(data);
                    saveUploadUsage(data);
                }
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, []);

    const formatResetTime = (value) => {
        if (!value) return "5:00 AM PKT";
        return new Intl.DateTimeFormat("en-PK", {
            timeZone: "Asia/Karachi",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
            timeZoneName: "short",
        }).format(new Date(value));
    };

    // Select CSV or Excel file
    const handleFile = async (selectedFile) => {
        if (!selectedFile) return;

        const extension = selectedFile.name
            .split(".")
            .pop()
            .toLowerCase();

        if (!["csv", "xlsx"].includes(extension)) {
            setMessage("Please select a CSV or XLSX file.");
            setMessageType("error");
            return;
        }

        if (selectedFile.size > 20 * 1024 * 1024) {
            setMessage("File size must be less than 20 MB.");
            setMessageType("error");
            return;
        }

        setFile(selectedFile);
        setDatasetId(null);
        setSheets([]);
        setSelectedSheet("");
        setMessage("");
        setMessageType("error");

        if (extension === "xlsx") {
            setIsExcel(true);
            setLoading(true);

            try {
                const response = await uploadDataset(selectedFile);

                if (!response.dataset_id) {
                    throw new Error(
                        "Dataset ID was not returned by the server."
                    );
                }

                setDatasetId(response.dataset_id);
                setSheets(response.sheets || []);

                if (!response.sheets?.length) {
                    setMessage("No Excel sheets found.");
                    setMessageType("error");
                }

            } catch (error) {
                setFile(null);
                setDatasetId(null);
                setSheets([]);
                setSelectedSheet("");
                setIsExcel(false);

                setMessage(
                    error.message || "Excel upload failed."
                );
                setMessageType("error");

            } finally {
                setLoading(false);
            }

        } else {
            setIsExcel(false);
        }
    };

    // Upload CSV or process selected Excel sheet
    const handleContinue = async () => {
        if (!file) {
            setMessage("Please select a file first.");
            setMessageType("error");
            return;
        }

        setLoading(true);
        setMessage("");

        try {
            let id = datasetId;
            let latestUsage = null;

            // Upload CSV
            if (!isExcel) {
                const response = await uploadDataset(file);
                id = response.dataset_id;
                latestUsage = response.usage || await getUploadUsage();
                setUsage(latestUsage);
                saveUploadUsage(latestUsage);
            }

            // Select Excel sheet
            else {
                if (!selectedSheet || !id) {
                    setMessage("Please select an Excel sheet.");
                    setMessageType("error");
                    return;
                }

                const response = await selectExcelSheet(id, selectedSheet);
                latestUsage = response.usage || await getUploadUsage();
                setUsage(latestUsage);
                saveUploadUsage(latestUsage);
            }

            // Validate Dataset ID
            if (!id) {
                throw new Error(
                    "Dataset ID was not returned by the server."
                );
            }

            // Mark Upload stage as completed
            completeWorkflowStep(id, 1);

            // Navigate to Dataset Overview
            navigate(`/app/d/${id}/overview`, {
                state: {
                    filename: file.name,
                    uploadUsage: latestUsage,
                },
            });

        } catch (error) {
            setMessage(
                error.message || "Unable to process dataset."
            );
            setMessageType("error");
            const detail = error?.extra?.detail;
            const resetAt = detail?.resets_at;

            setMessage(
                (error.message || "Unable to process dataset.") +
                (resetAt ? ` Your limit resets at ${formatResetTime(resetAt)}.` : "")
            );

            if (error?.code === "daily_upload_limit_reached") {
                const updatedUsage = {
                    limit: detail.limit || 3,
                    used: detail.used || 3,
                    remaining: 0,
                    resets_at: resetAt,
                };
                setUsage(updatedUsage);
                saveUploadUsage(updatedUsage);
            }

        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="upload-page">

            <div className="upload-heading">
                <span>NEW ANALYSIS</span>

                <h1>Upload your dataset</h1>

                <p>
                    Start with a file. We'll profile it before
                    suggesting any changes.
                </p>
            </div>

            <div className="upload-container">

                <div className="upload-info">
                    <div className="info-icon">✦</div>

                    <div>
                        <strong>
                            Step 1 of 6: Choose the file you want to look at.
                        </strong>

                        <p>Nothing is changed or shared.</p>
                    </div>
                </div>

                {usage && (
                    <div className="upload-quota">
                        <div className="quota-top">
                            <div>
                                <strong>Daily upload allowance</strong>
                                <p>{usage.remaining} of {usage.limit} uploads remaining today</p>
                            </div>
                            <span className={usage.remaining === 0 ? "quota-count quota-empty" : "quota-count"}>
                                {usage.remaining}/{usage.limit}
                            </span>
                        </div>
                        <div className="quota-track">
                            <div
                                className="quota-progress"
                                style={{
                                    width: `${Math.max(0, Math.min(100, (usage.used / usage.limit) * 100))}%`
                                }}
                            />
                        </div>
                        <small>Resets: {formatResetTime(usage.resets_at)}</small>
                    </div>
                )}

                <div
                    className={`drop-area ${
                        isDragging ? "drag-active" : ""
                    }`}
                    onDragOver={(event) => {
                        event.preventDefault();
                        setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(event) => {
                        event.preventDefault();
                        setIsDragging(false);
                        handleFile(event.dataTransfer.files[0]);
                    }}
                >

                    <div className="upload-icon">⇧</div>

                    <h2>Drop your file here</h2>

                    <p>CSV or Excel (.xlsx), up to 20 MB</p>

                    <label className="browse-button">
                        Browse files

                        <input
                            type="file"
                            accept=".csv,.xlsx"
                            hidden
                            disabled={loading}
                            onChange={(event) => {
                                handleFile(event.target.files[0]);
                                event.target.value = "";
                            }}
                        />
                    </label>

                    {file && (
                        <div className="selected-file">
                            <span>📄</span>
                            <span>{file.name}</span>
                        </div>
                    )}

                    {loading && (
                        <div
                            className="upload-loading"
                            role="status"
                            aria-live="polite"
                        >
                            <span className="small-spinner"></span>
                            <span>Processing file...</span>
                        </div>
                    )}

                    {isExcel && sheets.length > 0 && (
                        <div className="sheet-selection">

                            <h3>Select Excel Sheet</h3>

                            <select
                                value={selectedSheet}
                                onChange={(event) =>
                                    setSelectedSheet(event.target.value)
                                }
                                disabled={loading}
                            >
                                <option value="">
                                    Choose a sheet
                                </option>

                                {sheets.map((sheet) => (
                                    <option key={sheet} value={sheet}>
                                        {sheet}
                                    </option>
                                ))}
                            </select>

                        </div>
                    )}

                                        {usage?.remaining === 0 && (
                        <div className="upload-limit-alert" role="alert">
                            <div className="limit-alert-icon">!</div>

                            <div className="limit-alert-content">
                                <strong>Daily upload limit reached</strong>

                                <p>
                                    You've used all {usage.limit} uploads available for today.
                                    You can upload more files when your daily allowance resets.
                                </p>

                                <div className="limit-alert-footer">
                                    <span className="limit-used-count">
                                        {usage.used}/{usage.limit} uploads used
                                    </span>

                                    <span>
                                        Resets: {formatResetTime(usage.resets_at)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    {message && (
                        <p
                            className={`upload-message ${
                                messageType === "error"
                                    ? "message-error"
                                    : "message-success"
                            }`}
                            role="alert"
                        >
                            {message}
                        </p>
                    )}

                    {usage?.remaining === 0 ? (
    <div className="upload-limit-alert" role="alert">
        <div className="limit-alert-icon">!</div>
        <div className="limit-alert-content">
            <strong>Daily upload limit reached</strong>
            <p>
                You've used all {usage.limit} uploads available for today.
                You can upload more files when your daily allowance resets.
            </p>
            <div className="limit-alert-footer">
                <span className="limit-used-count">
                    {usage.used}/{usage.limit} uploads used
                </span>
                <span>
                    Resets: {formatResetTime(usage.resets_at)}
                </span>
            </div>
        </div>
    </div>
) : message ? (
    <p
        className={`upload-message ${
            messageType === "error"
                ? "message-error"
                : "message-success"
        }`}
        role="alert"
    >
        {message}
    </p>
) : null}

                    {/* {usage?.remaining === 0 ? (
                        <div className="upload-limit-alert" role="alert">
                            <div className="limit-alert-icon">!</div>
                            <div className="limit-alert-content">
                                <strong>Daily upload limit reached</strong>
                                <p>
                                    You've used all {usage.limit} uploads available for today.
                                    You can upload more files when your daily allowance resets.
                                </p>
                                <div className="limit-alert-footer">
                                    <span className="limit-used-count">
                                        {usage.used}/{usage.limit} uploads used
                                    </span>
                                    <span>
                                        Resets: {formatResetTime(usage.resets_at)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ) : message && (
                        <p className="upload-message">{message}</p>
                    )
                } */}


                </div>

                <div className="upload-cards">

                    <div className="upload-card">
                        <span>🛡</span>

                        <div>
                            <strong>Your upload</strong>
                            <p>Maximum file size: 20 MB.</p>
                        </div>
                    </div>

                    <div className="upload-card">
                        <span>▦</span>

                        <div>
                            <strong>Excel with several sheets?</strong>
                            <p>
                                Choose which sheet you want to analyze.
                            </p>
                        </div>
                    </div>

                </div>

                <div className="upload-actions">

                    <button
                        className="back-button"
                        type="button"
                        onClick={() => navigate("/app/datasets")}
                    >
                        ← My datasets
                    </button>

                    <button
                        className="continue-button"
                        type="button"
                        onClick={handleContinue}
                        disabled={
                            loading ||
                            !file ||
                            usage?.remaining === 0 ||
                            (isExcel && (!datasetId || !selectedSheet))
                        }
                    >
                        {loading
                            ? "Please wait..."
                            : "Upload and continue →"}
                    </button>

                </div>

            </div>
        </div>
    );
}