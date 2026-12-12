import { useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    uploadDataset,
    selectExcelSheet,
} from "../api/datasets";

import "../styles/Upload.css";

export default function Upload() {
    const navigate = useNavigate();

    const [file, setFile] = useState(null);
    const [datasetId, setDatasetId] = useState(null);
    const [sheets, setSheets] = useState([]);
    const [selectedSheet, setSelectedSheet] = useState("");
    const [isExcel, setIsExcel] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");

    // Select CSV or Excel file
    const handleFile = async (selectedFile) => {
        if (!selectedFile) return;

        const extension = selectedFile.name.split(".").pop().toLowerCase();

        if (!["csv", "xlsx"].includes(extension)) {
            setMessage("Please select a CSV or XLSX file.");
            return;
        }

        if (selectedFile.size > 20 * 1024 * 1024) {
            setMessage("File size must be less than 20 MB.");
            return;
        }

        setFile(selectedFile);
        setDatasetId(null);
        setSheets([]);
        setSelectedSheet("");
        setMessage("");

        if (extension === "xlsx") {
            setIsExcel(true);
            setLoading(true);

            try {
                const response = await uploadDataset(selectedFile);

                setDatasetId(response.dataset_id);
                setSheets(response.sheets || []);

                if (!response.sheets?.length) {
                    setMessage("No Excel sheets found.");
                }

            } catch (error) {
                setMessage(error.message || "Excel upload failed.");
                setIsExcel(false);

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
            return;
        }

        setLoading(true);
        setMessage("");

        try {
            let id = datasetId;

            // Upload CSV
            if (!isExcel) {
                const response = await uploadDataset(file);
                id = response.dataset_id;
            }

            // Select Excel sheet
            else {
                if (!selectedSheet || !id) {
                    setMessage("Please select an Excel sheet.");
                    return;
                }

                await selectExcelSheet(id, selectedSheet);
            }

            // Validate Dataset ID
            if (!id) {
                throw new Error(
                    "Dataset ID was not returned by the server."
                );
            }

            // Navigate to Dataset Overview
            navigate(`/app/d/${id}/overview`, {
                state: {
                    filename: file.name,
                },
            });

        } catch (error) {
            setMessage(error.message || "Unable to process dataset.");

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

                <div
                    className="drop-area"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                        event.preventDefault();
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
                            onChange={(event) =>
                                handleFile(event.target.files[0])
                            }
                        />
                    </label>

                    {file && (
                        <div className="selected-file">
                            📄 {file.name}
                        </div>
                    )}

                    {loading && (
                        <p className="upload-message">
                            Processing file...
                        </p>
                    )}

                    {isExcel && sheets.length > 0 && (
                        <div className="sheet-selection">

                            <h3>Select Excel Sheet</h3>

                            <select
                                value={selectedSheet}
                                onChange={(event) =>
                                    setSelectedSheet(event.target.value)
                                }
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

                    {message && (
                        <p className="upload-message">
                            {message}
                        </p>
                    )}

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
                        onClick={() => navigate("/app")}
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
