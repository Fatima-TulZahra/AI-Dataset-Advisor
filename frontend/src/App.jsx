import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Landing from "./pages/Landing";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Workspace from "./pages/Workspace";
import Upload from "./pages/Upload";
import Overview from "./pages/Overview";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<Workspace />} />
            <Route path="/app/upload" element={<Upload />} />
            <Route path="/app/d/:id/overview" element={<Overview />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}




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
