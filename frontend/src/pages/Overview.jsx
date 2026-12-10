
import { useEffect, useState } from "react";
import { useParams, useLocation, Link } from "react-router-dom";

import { getProfile } from "../api/datasets";

import "../styles/Overview.css";

export default function Overview() {
    const { id } = useParams();
    const location = useLocation();

    const filename = location.state?.filename || "Uploaded Dataset";

    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const loadProfile = async () => {
            try {
                const response = await getProfile(id);
                setProfile(response);

            } catch (error) {
                console.log("Profiling Error:", error);
                setError(error.message || "Unable to load dataset profile.");

            } finally {
                setLoading(false);
            }
        };

        loadProfile();
    }, [id]);

    if (loading) {
        return (
            <div className="overview-loading">
                Analyzing your dataset...
            </div>
        );
    }

    if (error) {
        return (
            <div className="overview-error">
                {error}
            </div>
        );
    }

    if (!profile) return null;

    const columns = profile.column_info || {};

    const columnEntries = Array.isArray(columns)
        ? columns.map((column, index) => [
            column.name || column.column_name || `Column ${index + 1}`,
            column,
        ])
        : Object.entries(columns);

    const missingValues = profile.missing_values || {};

    const getMissing = (name) => {
        if (Array.isArray(missingValues)) {
            const item = missingValues.find(
                (value) => value.column === name || value.name === name
            );

            return item?.missing_count || 0;
        }

        return missingValues[name] || 0;
    };

    const getDataType = (info) => {
        if (typeof info === "string") return info;

        return (
            info?.data_type ||
            info?.dtype ||
            info?.type ||
            "Unknown"
        );
    };

    const getMissingPercentage = (name, info) => {
        if (info?.missing_percentage !== undefined) {
            return Number(info.missing_percentage).toFixed(1);
        }

        const missing = getMissing(name);

        if (!profile.rows) return "0.0";

        return ((missing / profile.rows) * 100).toFixed(1);
    };

    const totalMissing = profile.total_missing || 0;

    const missingPercentage =
        profile.overall_missing_percentage ??
        profile.missing_percentage ?? 0;

    const duplicateRows = profile.duplicate_rows || 0;

    return (
        <div className="overview-page">

            <div className="overview-heading">

                <span>ANALYSIS WORKFLOW</span>

                <div className="overview-steps">
                    <span className="completed">✓ Upload Dataset</span>
                    <span className="current">2 Overview</span>
                    <span>3 Cleaning Method</span>
                    <span>4 Cleaning Results</span>
                    <span>5 Algorithm Recommendations</span>
                    <span>6 Download Dataset</span>
                </div>

            </div>

            <div className="dataset-title">

                <div className="dataset-icon">▤</div>

                <div>
                    <h1>{filename}</h1>
                    <span>Uploaded</span>
                    <p>Understand your data before you clean it.</p>
                </div>

            </div>

            <div className="stats-grid">

                <div className="stat-card">
                    <span>DATASET SIZE</span>
                    <h2>{profile.rows} rows</h2>
                    <p>Records ready to explore</p>
                </div>

                <div className="stat-card">
                    <span>FEATURES</span>
                    <h2>{profile.columns} columns</h2>
                    <p>Dataset features</p>
                </div>

                <div className="stat-card">
                    <span>DUPLICATE CHECK</span>
                    <h2>{duplicateRows} duplicate rows</h2>
                    <p>Duplicate records detected</p>
                </div>

                <div className="stat-card missing-card">
                    <span>MISSING VALUES</span>
                    <h2>{Number(missingPercentage).toFixed(1)}%</h2>
                    <p>Cells missing ({totalMissing})</p>
                </div>

            </div>

            <div className="overview-content">

                <div className="columns-panel">

                    <div className="panel-heading">

                        <div>
                            <h2>▥ Columns</h2>
                            <p>
                                A quick look at your dataset's structure and quality.
                            </p>
                        </div>

                        <span>{columnEntries.length} columns</span>

                    </div>

                    <div className="table-wrapper">

                        <table>

                            <thead>
                                <tr>
                                    <th>COLUMN NAME</th>
                                    <th>DATA TYPE</th>
                                    <th>MISSING</th>
                                    <th>PROFILE</th>
                                </tr>
                            </thead>

                            <tbody>

                                {columnEntries.map(([name, info]) => {
                                    const percentage =
                                        getMissingPercentage(name, info);

                                    const profileLabel =
                                        Number(percentage) > 0
                                            ? "Missing"
                                            : "Clean";

                                    return (
                                        <tr key={name}>

                                            <td>{name}</td>

                                            <td>{getDataType(info)}</td>

                                            <td>{percentage}%</td>

                                            <td>
                                                <span
                                                    className={
                                                        profileLabel === "Missing"
                                                            ? "missing-label"
                                                            : "clean-label"
                                                    }
                                                >
                                                    {profileLabel}
                                                </span>
                                            </td>

                                        </tr>
                                    );
                                })}

                            </tbody>

                        </table>

                    </div>

                </div>

                <div className="next-panel">

                    <div className="next-icon">✦</div>

                    <h2>What happens next</h2>

                    <p>
                        Turn this overview into a cleaner,
                        analysis-ready dataset.
                    </p>

                    <ul>
                        <li>✓ Fill missing values intelligently</li>
                        <li>✓ Review outliers and data types</li>
                    </ul>

                    {/* Auto Clean functionality */}
                    <Link
                        to={`/app/d/${id}/clean/auto`}
                        className="auto-clean-button"
                    >
                        Auto Clean
                    </Link>

                    {/* Guided Cleaning functionality */}
                    <Link
                        to={`/app/d/${id}/cleaning/guided`}
                        className="guided-button"
                    >
                        Guided: review step by step
                    </Link>

                    <small>
                        ◉ Your original file is never modified.
                    </small>

                </div>

            </div>

        </div>
    );
}
