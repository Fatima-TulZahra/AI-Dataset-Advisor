import { AccessibilityProvider } from "./context/AccessibilityContext";
import AccessibilityToolbar from "./components/AccessibilityToolbar";
import DatasetDetails from "./pages/DatasetDetails";

import { useEffect, useState } from "react";

import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
    Outlet,
    useLocation,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import Header from "./components/Header";
import AnalysisWorkflow from "./components/AnalysisWorkflow";

import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import Upload from "./pages/Upload";
import Overview from "./pages/Overview";
import AutoClean from "./pages/AutoClean";
import GuidedCleaning from "./pages/GuidedCleaning";
import CleaningResults from "./pages/CleaningResults";

import Expert from "./pages/Expert";
import MyDatasets from "./pages/MyDatasets";
import SupportCenter from "./pages/SupportCenter";

import ModelRecommendations from "./pages/ModelRecommendations";
import ModelResults from "./pages/ModelResults";

import { initializeSession } from "./api/datasets";

import AdminRoute from "./components/AdminRoute";
import AdminLayout from "./layouts/AdminLayout";
import AdminDashboard from "./pages/AdminDashboard";
import AdminDataPage from "./pages/AdminDataPage";
import AdminHealthPage from "./pages/AdminHealthPage";
import AdminAuditPage from "./pages/AdminAuditPage";
import AdminSupportPage from "./pages/AdminSupportPage";


function ScrollToTop() {
    const { pathname } = useLocation();

    useEffect(() => {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
    }, [pathname]);

    return null;
}


function BackendSession() {
    const [status, setStatus] = useState("loading");

    useEffect(() => {
        let active = true;

        initializeSession()
            .then(() => {
                if (active) setStatus("success");
            })
            .catch((error) => {
                console.error("Backend Session Error:", error);

                if (active) setStatus("error");
            });

        return () => {
            active = false;
        };
    }, []);

    if (status === "loading") {
        return <h2>Connecting to backend...</h2>;
    }

    if (status === "error") {
        return <h2>Backend session initialization failed.</h2>;
    }

    return <Outlet />;
}


function AppLayout() {
    return (
        <>
            <Header />
            <Outlet />
        </>
    );
}


function WorkflowLayout() {
    const location = useLocation();
    const path = location.pathname;

    let currentStep = 1;

    if (path.includes("/overview")) {
        currentStep = 2;
    } else if (
        path.includes("/clean/auto") ||
        path.includes("/cleaning/guided") ||
        path.includes("/expert")
    ) {
        currentStep = 3;
    } else if (path.includes("/clean/results")) {
        currentStep = 4;
    } else if (path.includes("/models/results"))
    {
        currentStep = 6;
    } else if (
        path.includes("/models") ||
        path.includes("/recommendations")) {
        currentStep = 5;
    }

    return (
        <>
            <AnalysisWorkflow currentStep={currentStep} />
            <Outlet />
        </>
    );
}


function NotFound() {
    return (
        <div style={{ padding: 32 }}>
            <h2>Page not found</h2>
            <a href="/app/upload">Go to Upload</a>
        </div>
    );
}


export default function App() {
    return (
        <BrowserRouter>
            <ScrollToTop />

            <AuthProvider>
                <AccessibilityProvider>

                    {/* Global Accessibility Toolbar */}
                    <AccessibilityToolbar />

                    <Routes>

                        {/* Public pages */}
                        <Route path="/" element={<Landing />} />
                        <Route path="/login" element={<Auth />} />
                        <Route path="/register" element={<Auth />} />


                        {/* Login-protected application */}
                        <Route element={<ProtectedRoute />}>

                            {/* Normal User Application */}
                            <Route element={<BackendSession />}>

                                <Route element={<AppLayout />}>

                                    <Route
                                        path="/app"
                                        element={
                                            <Navigate
                                                to="/app/upload"
                                                replace
                                            />
                                        }
                                    />

                                    <Route
                                        path="/app/datasets"
                                        element={<MyDatasets />}
                                    />

                                    <Route
                                        path="/app/datasets/:id/view"
                                        element={<DatasetDetails />}
                                    />

                                    <Route
                                        path="/app/support"
                                        element={<SupportCenter />}
                                    />


                                    {/* Dataset Workflow */}
                                    <Route element={<WorkflowLayout />}>

                                        <Route
                                            path="/app/upload"
                                            element={<Upload />}
                                        />

                                        <Route
                                            path="/app/d/:id/overview"
                                            element={<Overview />}
                                        />

                                        <Route
                                            path="/app/d/:id/clean/auto"
                                            element={<AutoClean />}
                                        />

                                        <Route
                                            path="/app/d/:id/cleaning/guided"
                                            element={<GuidedCleaning />}
                                        />

                                        <Route
                                            path="/app/d/:id/clean/results"
                                            element={<CleaningResults />}
                                        />

                                        <Route
                                            path="/app/d/:id/expert"
                                            element={<Expert />}
                                        />

                                        <Route
                                            path="/app/d/:id/models"
                                            element={<ModelRecommendations />}
                                        />

                                        <Route
                                            path="/app/d/:id/models/results"
                                            element={<ModelResults />}
                                        />

                                    </Route>

                                </Route>

                            </Route>


                            {/* Admin Application */}
                            <Route element={<AdminRoute />}>

                                <Route element={<AdminLayout />}>

                                    <Route
                                        path="/admin"
                                        element={<AdminDashboard />}
                                    />

                                    <Route
                                        path="/admin/users"
                                        element={<AdminDataPage />}
                                    />

                                    <Route
                                        path="/admin/datasets"
                                        element={<AdminDataPage />}
                                    />

                                    <Route
                                        path="/admin/usage"
                                        element={<AdminDataPage />}
                                    />

                                    <Route
                                        path="/admin/health"
                                        element={<AdminHealthPage />}
                                    />

                                    <Route
                                        path="/admin/audit-logs"
                                        element={<AdminAuditPage />}
                                    />

                                    <Route
                                        path="/admin/support"
                                        element={<AdminSupportPage />}
                                    />

                                </Route>

                            </Route>

                        </Route>


                        {/* Not Found */}
                        <Route path="*" element={<NotFound />} />

                    </Routes>

                </AccessibilityProvider>
            </AuthProvider>

        </BrowserRouter>
    );
}