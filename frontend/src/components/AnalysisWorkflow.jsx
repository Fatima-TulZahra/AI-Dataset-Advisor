
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Check } from "lucide-react";
import {
    getWorkflowProgress,
} from "../utils/workflowProgress.js";
import "../styles/AnalysisWorkflow.css";

const steps = [
    { id: 1, label: "Upload Dataset", shortLabel: "Upload" },
    { id: 2, label: "Overview", shortLabel: "Overview" },
    { id: 3, label: "Cleaning", shortLabel: "Cleaning" },
    { id: 4, label: "Cleaning Results", shortLabel: "Clean Results" },
    { id: 5, label: "Recommendations", shortLabel: "Recommendations" },
    { id: 6, label: "Model Results", shortLabel: "Model Results" },
];

export default function AnalysisWorkflow({ currentStep = 1 }) {
    const navigate = useNavigate();
    const { id } = useParams();

    const [completedSteps, setCompletedSteps] = useState([]);

    useEffect(() => {
        setCompletedSteps(getWorkflowProgress(id));

        const handleProgressUpdate = (event) => {
            if (event.detail?.datasetId === id) {
                setCompletedSteps(
                    event.detail.completedSteps || []
                );
            }
        };

        window.addEventListener(
            "workflow-progress-updated",
            handleProgressUpdate
        );

        return () => {
            window.removeEventListener(
                "workflow-progress-updated",
                handleProgressUpdate
            );
        };
    }, [id]);

    const normalizedCompletedSteps = new Set(
        completedSteps
            .map(Number)
            .filter(
                (step) =>
                    Number.isInteger(step) &&
                    step >= 1 &&
                    step <= 6
            )
    );

    const completedCount = normalizedCompletedSteps.size;

    const getStepPath = (stepId) => {
        if (stepId === 1) {
            return "/app/upload";
        }

        if (!id) {
            return null;
        }

        switch (stepId) {
            case 2:
                return `/app/d/${id}/overview`;

            case 3: {
                const selectedMode = sessionStorage.getItem(
                    `workflow-cleaning-mode-${id}`
                );

                return selectedMode === "guided"
                    ? `/app/d/${id}/cleaning/guided`
                    : `/app/d/${id}/clean/auto`;
            }

            case 4:
                return `/app/d/${id}/clean/results`;

            case 5:
                return `/app/d/${id}/models`;

            case 6:
                return `/app/d/${id}/models/results`;

            default:
                return null;
        }
    };

    const handleStepClick = (stepId) => {
        const targetPath = getStepPath(stepId);

        if (targetPath) {
            navigate(targetPath);
        }
    };

    return (
        <section className="workflow-container">

            <div className="workflow-header">
                <div>
                    <div className="workflow-heading">
                        <span>DATASET ANALYSIS</span>
                        <span className="workflow-divider">/</span>
                        <span className="workflow-heading-muted">
                            WORKFLOW
                        </span>
                    </div>

                    <p className="workflow-subtitle">
                        Follow your analysis journey or select a stage to navigate.
                    </p>
                </div>

                <div className="workflow-progress-info">
                    <span>STAGES COMPLETED</span>
                    <strong>
                        {completedCount}
                        <small> / 6</small>
                    </strong>
                </div>
            </div>

            <div className="workflow-track">

                <div
                    className="workflow-base-line"
                    aria-hidden="true"
                />

                {steps.map((step, index) => {
                    const isCompleted =
                        normalizedCompletedSteps.has(step.id);

                    const isActive =
                        Number(currentStep) === step.id;

                    const connectorCompleted =
                        index > 0 &&
                        normalizedCompletedSteps.has(
                            steps[index - 1].id
                        );

                    const stepClasses = [
                        "workflow-step",
                        isCompleted ? "completed" : "",
                        isActive ? "active" : "",
                        !isCompleted && !isActive ? "pending" : "",
                    ]
                        .filter(Boolean)
                        .join(" ");

                    return (
                        <div className="workflow-item" key={step.id}>

                            {index > 0 && (
                                <div
                                    className={`workflow-connector ${
                                        connectorCompleted ? "completed" : ""
                                    }`}
                                    aria-hidden="true"
                                />
                            )}

                            <button
                                type="button"
                                className={stepClasses}
                                onClick={() => handleStepClick(step.id)}
                                aria-current={
                                    isActive ? "step" : undefined
                                }
                                aria-label={`Open ${step.label}${
                                    isCompleted ? ", completed" : ""
                                }`}
                                title={`Open ${step.label}`}
                            >
                                <span className="workflow-node">
                                    {isCompleted ? (
                                        <Check
                                            size={19}
                                            strokeWidth={3}
                                        />
                                    ) : (
                                        <span>{step.id}</span>
                                    )}
                                </span>

                                <span className="workflow-step-name">
                                    {step.shortLabel}
                                </span>

                                <span className="workflow-step-status">
                                    {isCompleted
                                        ? "COMPLETED"
                                        : isActive
                                            ? "CURRENT STAGE"
                                            : "OPEN STAGE"}
                                </span>
                            </button>

                        </div>
                    );
                })}

            </div>

            <div className="workflow-footer">
                <span className="workflow-completion-text">
                    <span className="workflow-footer-dot" />
                    {completedCount} of 6 stages completed
                </span>

                <span className="workflow-navigation-hint">
                    Select any stage to navigate
                </span>
            </div>

        </section>
    );
}