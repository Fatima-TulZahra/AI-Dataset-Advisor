import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

import Header from "./components/Header";
import Upload from "./pages/Upload";
import Overview from "./pages/Overview";
import GuidedCleaning from "./pages/GuidedCleaning";

function Workspace() {
    return <Navigate to="/app/upload" replace />;
}

function Login() {
    return <Navigate to="/app/upload" replace />;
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
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<Navigate to="/app/upload" replace />} />
                    <Route path="/login" element={<Login />} />

                    <Route element={<ProtectedRoute />}>
                        <Route path="/app" element={<Workspace />} />

                        <Route
                            path="/app/upload"
                            element={
                                <>
                                    <Header />
                                    <Upload />
                                </>
                            }
                        />

                        <Route
                            path="/app/d/:id/overview"
                            element={
                                <>
                                    <Header />
                                    <Overview />
                                </>
                            }
                        />

                        <Route
                            path="/app/d/:id/cleaning/guided"
                            element={
                                <>
                                    <Header />
                                    <GuidedCleaning />
                                </>
                            }
                        />
                    </Route>

                    <Route path="*" element={<NotFound />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}