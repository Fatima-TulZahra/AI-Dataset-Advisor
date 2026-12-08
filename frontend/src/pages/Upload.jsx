import { useState } from "react";
import api from "../services/api";
import "../styles/Upload.css";

export default function Upload({ onComplete }) {

    const [file, setFile] = useState(null);
    const [datasetId, setDatasetId] = useState(null);
    const [sheets, setSheets] = useState([]);
    const [selectedSheet, setSelectedSheet] = useState("");
    const [isExcel, setIsExcel] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");

    // Select file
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

                const formData = new FormData();
                formData.append("file", selectedFile);

                const response = await api.post(
                    "/datasets/upload",
                    formData
                );

                setDatasetId(response.data.dataset_id);
                setSheets(response.data.sheets || []);

                if (!response.data.sheets?.length) {
                    setMessage("No Excel sheets found.");
                }

            } catch (error) {

                const detail = error.response?.data?.detail;

                setMessage(
                    typeof detail === "string"
                        ? detail
                        : "Excel upload failed."
                );

                setIsExcel(false);

            } finally {
                setLoading(false);
            }

        } else {

            setIsExcel(false);

        }
    };

    // Continue to Dataset Overview
    const handleContinue = async () => {

        if (!file) {
            setMessage("Please select a file first.");
            return;
        }

        setLoading(true);
        setMessage("");

        try {

            let id = datasetId;

            // CSV upload
            if (!isExcel) {

                const formData = new FormData();
                formData.append("file", file);

                const response = await api.post(
                    "/datasets/upload",
                    formData
                );

                id = response.data.dataset_id;

            }

            // Excel sheet selection
            if (isExcel) {

                if (!selectedSheet) {
                    setMessage("Please select an Excel sheet.");
                    setLoading(false);
                    return;
                }

                if (!id) {
                    setMessage("Excel file has not been uploaded yet.");
                    setLoading(false);
                    return;
                }

                await api.post(
                    `/datasets/${id}/select-sheet`,
                    null,
                    {
                        params: {
                            sheet_name: selectedSheet
                        }
                    }
                );

            }

            // Open Overview
            onComplete(id, file.name);

        } catch (error) {

            console.log("Upload Error:", error.response?.data);

            const detail = error.response?.data?.detail;

            if (Array.isArray(detail)) {
                setMessage(detail.map(item => item.msg).join(", "));
            } else if (typeof detail === "string") {
                setMessage(detail);
            } else {
                setMessage("Unable to process dataset.");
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
                        <p className="upload-message">{message}</p>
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
                            <p>Choose which sheet you want to analyze.</p>
                        </div>
                    </div>

                </div>

                <div className="upload-actions">

                    <button className="back-button">
                        ← My datasets
                    </button>

                    <button
                        className="continue-button"
                        onClick={handleContinue}
                        disabled={
                            loading ||
                            !file ||
                            (isExcel && (!datasetId || !selectedSheet))
                        }
                    >

                        {loading
                            ? "Please wait..."
                            : "Upload and continue →"
                        }

                    </button>

                </div>

            </div>

        </div>

    );

}
