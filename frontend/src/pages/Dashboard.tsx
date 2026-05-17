import { useEffect, useState } from "react";
import { commsApi, briefingApi, marketScanApi, goalApi, actionItemsApi } from "../api/client";
import ModuleCard from "../components/ModuleCard";

const MODULES = [
  { key: "comms", title: "Comms Management", icon: "✉", api: commsApi },
  { key: "briefing", title: "Briefing Room", icon: "📋", api: briefingApi },
  { key: "market_scan", title: "Market Scan", icon: "📡", api: marketScanApi },
  { key: "goal_setting", title: "Goal Setting", icon: "🎯", api: goalApi },
];

export default function Dashboard() {
  const [statuses, setStatuses] = useState<Record<string, { last_run_at?: string; last_run_status?: string }>>({});
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const [openCount, setOpenCount] = useState(0);

  useEffect(() => {
    MODULES.forEach(({ key, api }) => {
      api.status().then((r) => setStatuses((s) => ({ ...s, [key]: r.data }))).catch(() => {});
    });
    actionItemsApi.list("open").then((r) => setOpenCount(r.data.length)).catch(() => {});
  }, []);

  const handleRun = async (key: string, api: typeof commsApi) => {
    setRunning((r) => ({ ...r, [key]: true }));
    try {
      await api.run();
      // Poll status after a short delay
      setTimeout(() => {
        api.status().then((r) => setStatuses((s) => ({ ...s, [key]: r.data }))).catch(() => {});
        setRunning((r) => ({ ...r, [key]: false }));
      }, 3000);
    } catch {
      setRunning((r) => ({ ...r, [key]: false }));
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Good morning</h1>
        <p className="text-sm text-gray-500 mt-1">
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </p>
      </div>

      {openCount > 0 && (
        <div className="mb-6 px-4 py-3 bg-brand-50 border border-brand-100 rounded-lg text-sm text-brand-700">
          You have <strong>{openCount}</strong> open action items.{" "}
          <a href="/action-items" className="underline hover:no-underline">View all →</a>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        {MODULES.map(({ key, title, icon, api }) => {
          const st = statuses[key] || {};
          return (
            <ModuleCard
              key={key}
              title={title}
              icon={icon}
              lastRun={st.last_run_at}
              status={st.last_run_status}
              onRun={() => handleRun(key, api as typeof commsApi)}
              running={!!running[key]}
            />
          );
        })}
      </div>
    </div>
  );
}
