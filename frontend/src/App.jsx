//  Yah Fatima ka hai
import { useEffect, useState } from "react";
import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
    Outlet,
} from "react-router-dom";

import Header from "./components/Header";
import { AuthProvider } from "./context/AuthContext";

// Authentication (future use)
// import ProtectedRoute from "./components/ProtectedRoute";

// Pages
// import Landing from "./pages/Landing";
// import Signup from "./pages/Signup";
// import Login from "./pages/Login";

import Upload from "./pages/Upload";
import Overview from "./pages/Overview";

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



//        Yah Mubashra ka hai
// import { BrowserRouter, Route, Routes } from "react-router-dom";
// import { AuthProvider } from "./context/AuthContext";
// import ProtectedRoute from "./components/ProtectedRoute";
// import Landing from "./pages/Landing";
// import Signup from "./pages/Signup";
// import Login from "./pages/Login";
// import Workspace from "./pages/Workspace";
// import Upload from "./pages/Upload";
// import Overview from "./pages/Overview";
// import NotFound from "./pages/NotFound";

// export default function App() {
//   return (
//     <AuthProvider>
//       <BrowserRouter>
//         <Routes>
//           <Route path="/" element={<Landing />} />
//           <Route path="/signup" element={<Signup />} />
//           <Route path="/login" element={<Login />} />
//           <Route element={<ProtectedRoute />}>
//             <Route path="/app" element={<Workspace />} />
//             <Route path="/app/upload" element={<Upload />} />
//             <Route path="/app/d/:id/overview" element={<Overview />} />
//           </Route>
//           <Route path="*" element={<NotFound />} />
//         </Routes>
//       </BrowserRouter>
//     </AuthProvider>
//   );
// }




// import { useEffect, useState } from "react";

// const API = "http://localhost:8000";

// export default function App() {
//   const [status, setStatus] = useState("checking...");

//   useEffect(() => {
//     fetch(`${API}/api/health`, { credentials: "include" })
//       .then((r) => r.json())
//       .then((d) => setStatus(d.status))
//       .catch(() => setStatus("backend not reachable"));
//   }, []);

//   return (
//     <div style={{ fontFamily: "sans-serif", padding: 24 }}>
//       <h1>AI Dataset Advisor</h1>
//       <p>Backend status: <strong>{status}</strong></p>
//     </div>
//   );
// }
