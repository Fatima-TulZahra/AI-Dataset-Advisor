import React from "react";
import "../Styles/AnalysisWorkflow.css";
import { Check } from "lucide-react";

export default function AnalysisWorkflow({ currentStep = 1 }) {

    const steps = [
        { id: 1, label: "Upload Dataset" },
        { id: 2, label: "Overview" },
        { id: 3, label: "Cleaning Method" },
        { id: 4, label: "Cleaning Results" },
        { id: 5, label: "Algorithm Recommendations\n& Results" },
        { id: 6, label: "Download Datasets" },
    ];

    // Validate current step
    const activeStep = Math.min(
        Math.max(Number(currentStep) || 1, 1),
        6
    );

    return (
        <div className="workflow-container">

            {/* Header Section */}

            <div className="workflow-header">
                <span className="workflow-title">
                    ANALYSIS WORKFLOW
                </span>

                <span className="workflow-step-counter">
                    STEP {String(activeStep).padStart(2, "0")} / 06
                </span>
            </div>

            {/* Timeline Section */}

            <div className="timeline">

                {steps.map((step, index) => {

                    let status = "pending";

                    if (step.id < activeStep) {
                        status = "completed";
                    } else if (step.id === activeStep) {
                        status = "active";
                    }

                    return (
                        <div key={step.id} className="timeline-item">

                            {/* Connector Line */}

                            {index !== 0 && (
                                <div
                                    className={`connector-line ${
                                        step.id <= activeStep
                                            ? "line-active"
                                            : ""
                                    }`}
                                />
                            )}

                            {/* Circle / Icon */}

                            <div className={`step-circle ${status}`}>

                                {status === "completed" ? (
                                    <Check size={16} strokeWidth={3} />
                                ) : (
                                    <span>{step.id}</span>
                                )}

                            </div>

                            {/* Step Label */}

                            <div className={`step-label ${status}`}>
                                {step.label}
                            </div>

                        </div>
                    );
                })}

            </div>

        </div>
    );
}
