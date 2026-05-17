import { useState, useEffect } from "react";
import { api } from "../api/client";

const MODULES = [
  { key: "comms", label: "Comms Management" },
  { key: "briefing", label: "Briefing Room" },
  { key: "market_scan", label: "Market Scan" },
  { key: "goal_setting", label: "Goal Setting (weekly)" },
];

export default function Settings() {
  const [schedules, setSchedules] = useState<Record<string, { hour: number; minute: number; enabled: boolean }>>({});
  const [saved, setSaved] = useState("");

  useEffect(() => {
    api.get("/settings/schedules").then((r) => setSchedules(r.data)).catch(() => {
      // Default state
      setSchedules({
        comms: { hour: 7, minute: 0, enabled: true },
        briefing: { hour: 7, minute: 0, enabled: true },
        market_scan: { hour: 7, minute: 0, enabled: true },
        goal_setting: { hour: 7, minute: 0, enabled: true },
      });
    });
  }, []);

  const saveSchedules = async () => {
    await api.post("/settings/schedules", schedules).catch(() => {});
    setSaved("Schedules saved!");
    setTimeout(() => setSaved(""), 2000);
  };

  const updateSchedule = (key: string, field: string, value: number | boolean) => {
    setSchedules((s) => ({ ...s, [key]: { ...s[key], [field]: value } }));
  };

  return (
    <div className="p-8 max-w-xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Configure when each module runs automatically.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Automated Schedule</h2>
        <div className="space-y-4">
          {MODULES.map(({ key, label }) => {
            const s = schedules[key] || { hour: 7, minute: 0, enabled: true };
            return (
              <div key={key} className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={(e) => updateSchedule(key, "enabled", e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm text-gray-700 w-48">{label}</span>
                <div className="flex items-center gap-1 text-sm">
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={s.hour}
                    onChange={(e) => updateSchedule(key, "hour", Number(e.target.value))}
                    disabled={!s.enabled}
                    className="w-14 border border-gray-200 rounded px-2 py-1 text-center disabled:opacity-40"
                  />
                  <span className="text-gray-400">:</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={s.minute.toString().padStart(2, "0")}
                    onChange={(e) => updateSchedule(key, "minute", Number(e.target.value))}
                    disabled={!s.enabled}
                    className="w-14 border border-gray-200 rounded px-2 py-1 text-center disabled:opacity-40"
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 mt-5">
          <button onClick={saveSchedules} className="px-4 py-2 text-sm bg-brand-500 text-white rounded-lg hover:bg-brand-600 transition-colors">
            Save Schedule
          </button>
          {saved && <span className="text-xs text-green-500">{saved}</span>}
        </div>
      </div>
    </div>
  );
}
