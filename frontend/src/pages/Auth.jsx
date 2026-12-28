
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../styles/Auth.css";

function Logo() {
    return (
        <Link to="/" className="auth-brand" aria-label="AI Dataset Advisor home">
            <span className="auth-brand-mark">
                <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
                    <path
                        d="M20 4L34 12V28L20 36L6 28V12L20 4Z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                    />
                    <path
                        d="M13 25V15L20 11L27 15V25L20 29L13 25Z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                    />
                    <path
                        d="M13 15L20 19L27 15M20 19V29"
                        stroke="currentColor"
                        strokeWidth="1.7"
                    />
                </svg>
            </span>
            <span className="auth-brand-text">
                <strong>DATASET</strong>
                <span>ADVISOR</span>
            </span>
        </Link>
    );
}

function PasswordField({
    id,
    label,
    value,
    onChange,
    visible,
    onToggle,
    placeholder,
    autoComplete,
    describedBy,
}) {
    return (
        <div className="auth-field">
            <label htmlFor={id}>{label}</label>
            <div className="auth-input-wrap">
                <input
                    id={id}
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={onChange}
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    minLength={8}
                    maxLength={128}
                    required
                    aria-describedby={describedBy}
                />
                <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={onToggle}
                    aria-label={visible ? "Hide password" : "Show password"}
                >
                    {visible ? "Hide" : "Show"}
                </button>
            </div>
        </div>
    );
}

export default function Auth() {
    const location = useLocation();
    const navigate = useNavigate();
    const { login, signup } = useAuth();

    const isRegister = location.pathname === "/register";

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const passwordStrength = useMemo(() => {
        if (!password) return { score: 0, label: "Not entered" };

        let score = 0;
        if (password.length >= 8) score++;
        if (password.length >= 12) score++;
        if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
        if (/\d/.test(password)) score++;
        if (/[^A-Za-z0-9]/.test(password)) score++;

        if (score <= 2) return { score, label: "Weak" };
        if (score <= 3) return { score, label: "Fair" };
        if (score === 4) return { score, label: "Good" };
        return { score, label: "Strong" };
    }, [password]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        const cleanEmail = email.trim().toLowerCase();

        if (isRegister) {
            if (name.trim().length < 2) {
                setError("Please enter your name (at least 2 characters).");
                return;
            }

            if (name.trim().length > 100) {
                setError("Your name cannot exceed 100 characters.");
                return;
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                setError("Please enter a valid email address.");
                return;
            }
        }

        if (password.length < 8) {
            setError("Your password must contain at least 8 characters.");
            return;
        }

        if (password.length > 128) {
            setError("Your password cannot exceed 128 characters.");
            return;
        }

        if (isRegister && password !== confirmPassword) {
            setError("Your passwords do not match. Please try again.");
            return;
        }

        setSubmitting(true);

        try {
            let authenticatedUser;

            if (isRegister) {
                await signup(name.trim(), cleanEmail, password);

                // Account created: require a separate login.
                setPassword("");
                setConfirmPassword("");

                navigate("/login", {
                    replace: true,
                    state: { signupSuccess: true },
                });

            } else {
                authenticatedUser = await login(cleanEmail, password);

                // Redirect according to user role.
                const requestedDestination =
                    location.state?.from?.pathname;

                const destination =
                    authenticatedUser.role === "admin"
                        ? "/admin"
                        : requestedDestination &&
                            requestedDestination !== "/admin"
                            ? requestedDestination
                            : "/app/upload";

                navigate(destination, { replace: true });
            }

        } catch (err) {
            setError(
                err.message || "Something went wrong. Please try again."
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="auth-page">
            <div className="auth-background" aria-hidden="true">
                <div className="auth-grid" />
                <span className="auth-orb auth-orb-one" />
                <span className="auth-orb auth-orb-two" />
                <span className="auth-orb auth-orb-three" />
                <span className="auth-ring auth-ring-one" />
                <span className="auth-ring auth-ring-two" />
            </div>

            <header className="auth-topbar">
                <Logo />
                <Link to="/" className="auth-home-link">
                    <span aria-hidden="true">&lt;-</span> Back to home
                </Link>
            </header>

            <div className="auth-layout">
                <section className="auth-showcase">
                    <div className="auth-showcase-content">
                        <span className="auth-eyebrow">
                            <span className="auth-live-dot" />
                            YOUR DATA. YOUR NEXT MOVE.
                        </span>

                        <h1>
                            {isRegister ? (
                                <>
                                    Make your data
                                    <br />
                                    <span>work smarter.</span>
                                </>
                            ) : (
                                <>
                                    Your insights
                                    <br />
                                    <span>start here.</span>
                                </>
                            )}
                        </h1>

                        <p className="auth-showcase-description">
                            {isRegister
                                ? "Create your account and turn raw datasets into meaningful machine learning insights."
                                : "Welcome back. Continue profiling, cleaning and understanding your datasets in one intelligent workspace."}
                        </p>

                        <div className="auth-feature-list">
                            <div className="auth-feature">
                                <span className="auth-feature-icon">01</span>
                                <span>
                                    <strong>Understand your data</strong>
                                    <small>Automatic dataset profiling</small>
                                </span>
                            </div>
                            <div className="auth-feature">
                                <span className="auth-feature-icon">02</span>
                                <span>
                                    <strong>Find data quality issues</strong>
                                    <small>Discover missing values and outliers</small>
                                </span>
                            </div>
                            <div className="auth-feature">
                                <span className="auth-feature-icon">03</span>
                                <span>
                                    <strong>Prepare smarter datasets</strong>
                                    <small>Guided data cleaning workflow</small>
                                </span>
                            </div>
                        </div>

                        <div className="auth-mini-dashboard" aria-hidden="true">
                            <div className="auth-mini-top">
                                <span>DATASET OVERVIEW</span>
                                <span className="auth-mini-status">
                                    <i /> WORKSPACE READY
                                </span>
                            </div>
                            <div className="auth-mini-title">
                                Your next insight starts here.
                            </div>
                            <div className="auth-mini-stats">
                                <div>
                                    <small>PROFILE</small>
                                    <strong>01</strong>
                                </div>
                                <div>
                                    <small>QUALITY</small>
                                    <strong>02</strong>
                                </div>
                                <div>
                                    <small>CLEANING</small>
                                    <strong>03</strong>
                                </div>
                            </div>
                            <div className="auth-mini-bars">
                                {[30, 48, 39, 65, 78, 54, 88, 68, 96, 74, 58, 82].map(
                                    (height, index) => (
                                        <span
                                            key={index}
                                            style={{ height: `${height}%` }}
                                        />
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="auth-showcase-footer">
                        <span>INTELLIGENT DATA WORKSPACE</span>
                        <span>BUILT FOR BETTER DECISIONS</span>
                    </div>
                </section>

                <section className="auth-form-section">
                    <div className="auth-card">
                        <div className="auth-card-topline">
                            <span className="auth-card-indicator" />
                            SECURE ACCOUNT ACCESS
                            <span className="auth-card-line" />
                        </div>

                        <div className="auth-heading">
                            <span className="auth-eyebrow">
                                {isRegister ? "GET STARTED" : "WELCOME BACK"}
                            </span>

                            <h2>
                                {isRegister
                                    ? "Create your account"
                                    : "Sign in to your workspace"}
                            </h2>

                            <p>
                                {isRegister
                                    ? "Your smarter data workflow begins with one account."
                                    : "Enter your credentials to continue your journey."}
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="auth-form">
                            {isRegister && (
                                <div className="auth-field">
                                    <label htmlFor="auth-name">Full name</label>
                                    <input
                                        id="auth-name"
                                        type="text"
                                        placeholder="Enter your full name"
                                        value={name}
                                        onChange={(event) => {
                                            setName(event.target.value);
                                            setError("");
                                        }}
                                        minLength={2}
                                        maxLength={100}
                                        autoComplete="name"
                                        required
                                    />
                                </div>
                            )}

                            <div className="auth-field">
                                <label htmlFor="auth-email">Email address</label>
                                <input
                                    id="auth-email"
                                    type="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    onChange={(event) => {
                                        setEmail(event.target.value);
                                        setError("");
                                    }}
                                    maxLength={254}
                                    autoComplete="email"
                                    required
                                />
                            </div>

                            <PasswordField
                                id="auth-password"
                                label="Password"
                                value={password}
                                onChange={(event) => {
                                    setPassword(event.target.value);
                                    setError("");
                                }}
                                visible={showPassword}
                                onToggle={() => setShowPassword((value) => !value)}
                                placeholder="Enter your password"
                                autoComplete={
                                    isRegister ? "new-password" : "current-password"
                                }
                                describedBy={
                                    isRegister ? "auth-password-hint" : undefined
                                }
                            />

                            {isRegister && (
                                <>
                                    <div className="auth-strength" id="auth-password-hint">
                                        <div className="auth-strength-heading">
                                            <span>Password strength</span>
                                            <strong
                                                className={`strength-label strength-${passwordStrength.label.toLowerCase().replace(" ", "-")}`}
                                            >
                                                {passwordStrength.label}
                                            </strong>
                                        </div>
                                        <div
                                            className="auth-strength-track"
                                            aria-label={`Password strength: ${passwordStrength.label}`}
                                        >
                                            {[1, 2, 3, 4, 5].map((item) => (
                                                <span
                                                    key={item}
                                                    className={
                                                        item <= passwordStrength.score
                                                            ? "active"
                                                            : ""
                                                    }
                                                />
                                            ))}
                                        </div>
                                        <small>
                                            Use at least 8 characters. A mix of letters,
                                            numbers and symbols makes it stronger.
                                        </small>
                                    </div>

                                    <PasswordField
                                        id="auth-confirm-password"
                                        label="Confirm password"
                                        value={confirmPassword}
                                        onChange={(event) => {
                                            setConfirmPassword(event.target.value);
                                            setError("");
                                        }}
                                        visible={showConfirmPassword}
                                        onToggle={() =>
                                            setShowConfirmPassword((value) => !value)
                                        }
                                        placeholder="Re-enter your password"
                                        autoComplete="new-password"
                                    />
                                    {confirmPassword && (
                                        <p
                                            className={`auth-match ${password === confirmPassword
                                                ? "is-match"
                                                : "is-mismatch"
                                                }`}
                                            aria-live="polite"
                                        >
                                            {password === confirmPassword
                                                ? "Passwords match"
                                                : "Passwords do not match"}
                                        </p>
                                    )}
                                </>
                            )}

                            {error && (
                                <div className="auth-error" role="alert">
                                    <span aria-hidden="true">!</span>
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="auth-submit"
                                disabled={submitting}
                            >
                                <span>
                                    {submitting
                                        ? "Please wait..."
                                        : isRegister
                                            ? "Create account"
                                            : "Sign in to your account"}
                                </span>
                            </button>
                        </form>

                        <div className="auth-switch">
                            {isRegister ? (
                                <>
                                    Already have an account?{" "}
                                    <Link to="/login" state={location.state}>Sign in</Link>
                                </>
                            ) : (
                                <>
                                    New to Dataset Advisor?{" "}
                                    <Link to="/register" state={location.state}>Create an account</Link>
                                </>
                            )}
                        </div>

                        <div className="auth-card-footer">
                            <span>AI DATASET ADVISOR</span>
                            <span>YOUR DATA. YOUR NEXT MOVE.</span>
                        </div>
                    </div>
                </section>
            </div>

            <footer className="auth-page-footer">
                <span>Â© {new Date().getFullYear()} AI Dataset Advisor</span>
                <span>Turn data into better decisions.</span>
            </footer>
        </main>
    );
}
