import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "./store/authStore";
import { api } from "./api/client";

import Sidebar from "./components/Sidebar";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Comms from "./pages/Comms";
import BriefingRoom from "./pages/BriefingRoom";
import MarketScan from "./pages/MarketScan";
import GoalSetting from "./pages/GoalSetting";
import PersonalMemory from "./pages/PersonalMemory";
import ActionItems from "./pages/ActionItems";
import Settings from "./pages/Settings";

function ProtectedLayout() {
  const { token, setUser, logout } = useAuthStore();

  // Hydrate user profile on first load
  useEffect(() => {
    if (token) {
      api.get("/auth/me").then((r) => setUser(r.data)).catch(() => logout());
    }
  }, [token]);

  if (!token) return <Navigate to="/login" replace />;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 overflow-y-auto bg-gray-50">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/comms" element={<Comms />} />
          <Route path="/briefing" element={<BriefingRoom />} />
          <Route path="/market-scan" element={<MarketScan />} />
          <Route path="/goal-setting" element={<GoalSetting />} />
          <Route path="/memory" element={<PersonalMemory />} />
          <Route path="/action-items" element={<ActionItems />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/*" element={<ProtectedLayout />} />
      </Routes>
    </BrowserRouter>
  );
}
