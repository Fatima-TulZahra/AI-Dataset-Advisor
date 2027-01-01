
const getStorageKey = (datasetId) =>
    `workflow-completed-${datasetId}`;

export const getWorkflowProgress = (datasetId) => {
    if (!datasetId) return [];

    try {
        const saved = JSON.parse(
            sessionStorage.getItem(getStorageKey(datasetId)) || "[]"
        );

        return Array.isArray(saved)
            ? [...new Set(saved.filter(
                (step) =>
                    Number.isInteger(step) &&
                    step >= 1 &&
                    step <= 6
            ))].sort((a, b) => a - b)
            : [];
    } catch {
        return [];
    }
};

export const getCompletedSteps = getWorkflowProgress;

export const completeWorkflowStep = (datasetId, step) => {
    if (!datasetId || !Number.isInteger(step) || step < 1 || step > 6) {
        return;
    }

    const completed = getWorkflowProgress(datasetId);

    if (!completed.includes(step)) {
        completed.push(step);
        completed.sort((a, b) => a - b);

        sessionStorage.setItem(
            getStorageKey(datasetId),
            JSON.stringify(completed)
        );

        window.dispatchEvent(
            new CustomEvent("workflow-progress-updated", {
                detail: {
                    datasetId,
                    completedSteps: completed,
                },
            })
        );
    }
};