
import { request } from "./client";

export function askDataExpert(datasetId, question, history = []) {
    return request(`/datasets/${datasetId}/advisor/ask`, {
        method: "POST",
        body: {
            question,
            history,
        },
    });
}
