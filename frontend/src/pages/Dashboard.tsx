import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { commsApi, briefingApi, marketScanApi, goalApi, actionItemsApi } from "../api/client";
import ModuleCard from "../components/ModuleCard";

const MODULES = [
  { key: "comms", title: "Comms", icon: "✉", api: commsApi, href: "/comms", desc: "Triage inbox & draft replies" },
  { key: "briefing", title: "Briefing Room", icon: "📋", api: briefingApi, href: "/briefing", desc: "Pre-meeting briefs & research" },
  { key: "market_scan", title: "Market Scan", icon: "📡", api: marketScanApi, href: "/market-scan", desc: "Signals from your sources" },
  { key: "goal_setting", title: "Goal Setting", icon: "🎯", api: goalApi, href: "/goal-setting", desc: "Accountability & time audit" },
];

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default function Dashboard() {
  const [statuses, setStatuses] = useState<Record<string, any>>({});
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
      setTimeout(() => {
        api.status().then((r) => setStatuses((s) => ({ ...s, [key]: r.data }))).catch(() => {});
        setRunning((r) => ({ ...r, [key]: false }));
      }, 3000);
    } catch {
      setRunning((r) => ({ ...r, [key]: false }));
    }
  };

  return (
    <div className="p-8 bg-slate-950 min-h-screen">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">{greeting()}</h1>
        <p className="text-sm text-slate-500 mt-1">
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </p>
      </div>

      {/* Action items alert */}
      {openCount > 0 && (
        <Link
          to="/action-items"
          className="flex items-center justify-between mb-6 px-4 py-3 bg-indigo-600/10 border border-indigo-500/20 rounded-xl text-sm text-indigo-300 hover:bg-indigo-600/20 transition-colors"
        >
          <span>
            <strong className="text-white">{openCount}</strong> open action item{openCount !== 1 ? "s" : ""} waiting
          </span>
          <span className="text-indigo-400">View all →</span>
        </Link>
      )}

      {/* Module grid */}
      <div className="grid grid-cols-2 gap-4">
        {MODULES.map(({ key, title, icon, api, href, desc }) => {
          const st = statuses[key] || {};
          return (
            <div key={key} className="group relative">
              <ModuleCard
                title={title}
                icon={icon}
                lastRun={st.last_run_at}
                status={st.last_run_status}
                onRun={() => handleRun(key, api as typeof commsApi)}
                running={!!running[key]}
              >
                <p className="text-xs text-slate-600">{desc}</p>
                <Link
                  to={href}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-indigo-400 transition-colors mt-1"
                >
                  Open module →
                </Link>
              </ModuleCard>
            </div>
          );
        })}
      </div>
    </div>
  );
}
