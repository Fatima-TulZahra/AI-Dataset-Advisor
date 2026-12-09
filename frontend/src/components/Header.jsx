import { useLocation, NavLink } from "react-router-dom";
import "../Styles/Header.css";

export default function Header() {
    const location = useLocation();

    const isOverview = location.pathname.includes("/overview");
    const isUpload = location.pathname === "/app/upload";

    return (
        <header>
            <div className="header-container">

                <div className="logo-section">
                    <div className="logo-icon">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                        </svg>
                    </div>

                    <span className="brand-name">AI Dataset Advisor</span>
                </div>

                <nav className="main-nav">
                    <ul>
                        <li><a href="#">Home</a></li>

                        <li>
                            <a href="#" className={isOverview ? "active" : ""}>
                                Dashboard
                            </a>
                        </li>

                        <li><a href="#">My Datasets</a></li>

                        <li>
                            <NavLink
                                to="/app/upload"
                                className={isUpload ? "active" : ""}
                            >
                                New Analysis
                            </NavLink>
                        </li>
                    </ul>
                </nav>

                <div className="user-actions">
                    <div className="status-badge">
                        <span className="dot"></span>
                        <span>Dataset Workspace</span>
                    </div>

                    <button className="account-btn">
                        <div className="avatar">A</div>
                        <span>Account</span>
                    </button>
                </div>

            </div>
        </header>
    );
}
