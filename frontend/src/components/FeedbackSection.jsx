import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { submitFeedback } from "../api/feedback";

const categories = [
    "General",
    "Bug Report",
    "Feature Request",
    "Suggestion",
];

export default function FeedbackSection() {
    const { user, loading } = useAuth();
    const navigate = useNavigate();

    const [rating, setRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [category, setCategory] = useState("General");
    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [status, setStatus] = useState(null);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setStatus(null);

        if (!user) {
            navigate("/login");
            return;
        }

        if (rating === 0) {
            setStatus({
                type: "error",
                message: "Please select a star rating.",
            });
            return;
        }

        if (!message.trim()) {
            setStatus({
                type: "error",
                message: "Please enter your feedback.",
            });
            return;
        }

        setSubmitting(true);

        try {
            const response = await submitFeedback(
                rating,
                category,
                message.trim()
            );

            setStatus({
                type: "success",
                message: response.message || "Thank you for your feedback!",
            });

            setRating(0);
            setHoverRating(0);
            setCategory("General");
            setMessage("");
        } catch (error) {
            if (error.status === 401) {
                setStatus({
                    type: "error",
                    message: "Please log in to submit your feedback.",
                });
            } else {
                setStatus({
                    type: "error",
                    message: error.message || "Something went wrong. Please try again.",
                });
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section className="feedback-section" id="feedback">
            <motion.div
                className="feedback-container"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.6 }}
            >
                <div className="feedback-heading">
                    <span className="section-kicker">
                        YOUR VOICE MATTERS
                    </span>

                    <h2>
                        Help Us <span>Improve.</span>
                    </h2>

                    <p>
                        Your feedback helps us make AI Dataset Advisor
                        better. Share your experience, report an issue,
                        or suggest a feature.
                    </p>
                </div>

                <form
                    className="feedback-card"
                    onSubmit={handleSubmit}
                >
                    <div className="feedback-field">
                        <label>How would you rate your experience?</label>

                        <div
                            className="feedback-stars"
                            role="group"
                            aria-label="Rating from 1 to 5 stars"
                        >
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    className={
                                        star <= (hoverRating || rating)
                                            ? "feedback-star active"
                                            : "feedback-star"
                                    }
                                    onClick={() => setRating(star)}
                                    onMouseEnter={() => setHoverRating(star)}
                                    onMouseLeave={() => setHoverRating(0)}
                                    aria-label={`${star} star${star > 1 ? "s" : ""}`}
                                    aria-pressed={rating === star}
                                >
                                    ★
                                </button>
                            ))}
                        </div>

                        <span className="feedback-rating-hint">
                            {rating === 0
                                ? "Select your rating"
                                : `${rating} out of 5 stars`}
                        </span>
                    </div>

                    <div className="feedback-field">
                        <label htmlFor="feedback-category">
                            Feedback category
                        </label>

                        <select
                            id="feedback-category"
                            value={category}
                            onChange={(event) =>
                                setCategory(event.target.value)
                            }
                        >
                            {categories.map((item) => (
                                <option key={item} value={item}>
                                    {item}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="feedback-field">
                        <label htmlFor="feedback-message">
                            Your feedback
                        </label>

                        <textarea
                            id="feedback-message"
                            value={message}
                            onChange={(event) =>
                                setMessage(event.target.value)
                            }
                            placeholder="Tell us about your experience or share your suggestions..."
                            maxLength={2000}
                            rows={5}
                            required
                        />

                        <span className="feedback-character-count">
                            {message.length}/2000
                        </span>
                    </div>

                    {status && (
                        <div
                            className={`feedback-status ${status.type}`}
                            role="status"
                        >
                            {status.message}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="feedback-submit-btn"
                        disabled={submitting || loading}
                    >
                        {submitting
                            ? "Submitting..."
                            : !user
                                ? "Log in to Submit"
                                : "Submit Feedback"}
                    </button>

                    <p className="feedback-privacy-note">
                        Your feedback is securely associated with your account.
                    </p>
                </form>
            </motion.div>
        </section>
    );
}