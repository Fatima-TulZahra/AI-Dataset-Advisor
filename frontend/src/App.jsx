//Both merge
import { useEffect, useState } from "react";

import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
    Outlet,
    useLocation,
} from "react-router-dom";

import Header from "./components/Header";
import AnalysisWorkflow from "./components/AnalysisWorkflow";

import { AuthProvider } from "./context/AuthContext";

// Authentication (future use)
// import ProtectedRoute from "./components/ProtectedRoute";

// Pages
// import Landing from "./pages/Landing";
// import Signup from "./pages/Signup";
// import Login from "./pages/Login";

import Upload from "./pages/Upload";
import Overview from "./pages/Overview";
import AutoClean from "./pages/AutoClean";
import GuidedCleaning from "./pages/GuidedCleaning";

// import NotFound from "./pages/NotFound";

import { initializeSession } from "./api/datasets";


// Initialize backend session
function BackendSession() {

    const [status, setStatus] = useState("loading");

    useEffect(() => {
        initializeSession()
            .then(() => setStatus("success"))
            .catch((error) => {
                console.error("Backend Session Error:", error);
                setStatus("error");
            });
    }, []);

    if (status === "loading") {
        return <h2>Connecting to backend...</h2>;
    }

    if (status === "error") {
        return <h2>Backend session initialization failed.</h2>;
    }

    return <Outlet />;
}


// Common Layout for App Pages
function AppLayout() {

    const location = useLocation();

    let currentStep = 1;

    if (location.pathname.includes("/overview")) {
        currentStep = 2;
    }
    else if (
        location.pathname.includes("/clean/auto") ||
        location.pathname.includes("/cleaning/guided")
    ) {
        currentStep = 3;
    }
    else if (location.pathname.includes("/clean/results")) {
        currentStep = 4;
    }
    else if (location.pathname.includes("/recommendations")) {
        currentStep = 5;
    }
    else if (location.pathname.includes("/download")) {
        currentStep = 6;
    }

    return (
        <>
            <Header />

            <AnalysisWorkflow currentStep={currentStep} />

            <Outlet />
        </>
    );
}


export default function App() {

    return (
        <AuthProvider>

            <BrowserRouter>

                <Routes>

                    {/* Future: Public routes */}
                    {/*
                    <Route path="/" element={<Landing />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/login" element={<Login />} />
                    */}

                    {/* Current working routes */}
                    <Route element={<BackendSession />}>

                        <Route
                            path="/"
                            element={<Navigate to="/app/upload" replace />}
                        />

                        <Route
                            path="/app"
                            element={<Navigate to="/app/upload" replace />}
                        />

                        {/* Common Layout */}
                        <Route element={<AppLayout />}>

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

                        </Route>

                    </Route>

                    {/* Future: Enable authentication protection */}
                    {/*
                    <Route element={<ProtectedRoute />}>
                        <Route element={<BackendSession />}>
                            Your protected routes will go here.
                        </Route>
                    </Route>
                    */}

                    {/* Future: Not Found page */}
                    {/*
                    <Route path="*" element={<NotFound />} />
                    */}

                </Routes>

            </BrowserRouter>

        </AuthProvider>
    );
}
