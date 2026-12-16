import { request } from "./client";

export const submitFeedback = async (rating, category, message) => {
    return await request("/feedback", {
        method: "POST",
        body: {
            rating,
            category,
            message,
        },
    });
};