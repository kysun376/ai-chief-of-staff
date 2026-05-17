import { useState, useEffect } from "react";
import { api } from "../api/client";

const ICS_HELP_URL = "https://calendar.google.com/calendar/r/settings";

const MODULES = [
  { key: "comms", label: "Comms Management" },
  { key: "briefing", label: "Briefing Room" },
  { key: "market_scan", label: "Market Scan" },
  { key: "goal_setting", label: "Goal Setting (weekly)" },
];

export default function Settings() {
  const [schedules, setSchedules] = useState<Record<string, { hour: number; minute: number; enabled: boolean }>>({});
  const [saved, setSaved] = useState("");
  const [icsUrl, setIcsUrl] = useState("");
  const [icsSaved, setIcsSaved] = useState("");

  useEffect(() => {
    api.get("/settings/calendar-ics").then((r) => setIcsUrl(r.data.ics_url || "")).catch(() => {});
    api.get("/settings/schedules").then((r) => setSchedules(r.data)).catch(() => {
      setSchedules({
        comms: { hour: 7, minute: 0, enabled: true },
        briefing: { hour: 7, minute: 0, enabled: true },
        market_scan: { hour: 7, minute: 0, enabled: true },
        goal_setting: { hour: 7, minute: 0, enabled: true },
      });
    });
  }, []);

  const saveIcsUrl = async () => {
    await api.post("/settings/calendar-ics", { ics_url: icsUrl }).catch(() => {});
    setIcsSaved("Saved!");
    setTimeout(() => setIcsSaved(""), 2000);
  };

  const saveSchedules = async () => {
    await api.post("/settings/schedules", schedules).catch(() => {});
    setSaved("Schedules saved!");
    setTimeout(() => setSaved(""), 2000);
  };

  const updateSchedule = (key: string, field: string, value: number | boolean) => {
    setSchedules((s) => ({ ...s, [key]: { ...s[key], [field]: value } }));
  };

  const inputClass = "bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors disabled:opacity-40";

  return (
    <div className="p-8 bg-slate-950 min-h-screen max-w-xl">
      <div className="mb-8">
        <h1 className="text-xl font-bold text-white">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Configure when each module runs automatically.</p>
      </div>

      {/* Calendar ICS */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-5">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1">Google Calendar (ICS)</h2>
        <p className="text-xs text-slate-600 mt-2 mb-4 leading-relaxed">
          No OAuth needed.{" "}
          <a href={ICS_HELP_URL} target="_blank" rel="noreferrer" className="text-indigo-400 hover:text-indigo-300 underline transition-colors">
            Open Google Calendar Settings
          </a>
          {" "}→ click your calendar name → scroll to{" "}
          <strong className="text-slate-400">"Secret address in iCal format"</strong> → copy the URL and paste below.
        </p>
        <div className="flex gap-2">
          <input
            type="password"
            placeholder="https://calendar.google.com/calendar/ical/..."
            value={icsUrl}
            onChange={(e) => setIcsUrl(e.target.value)}
            className={`${inputClass} flex-1 text-xs font-mono placeholder-slate-600`}
          />
          <button
            onClick={saveIcsUrl}
            className="px-4 py-2 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors"
          >
            Save
          </button>
          {icsSaved && <span className="text-xs text-emerald-400 self-center">{icsSaved}</span>}
        </div>
        {icsUrl && (
          <p className="text-xs text-emerald-500 mt-3 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
            Calendar connected. Run the Briefing Room to generate today's briefs.
          </p>
        )}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-5">Automated Schedule</h2>
        <div className="space-y-4">
          {MODULES.map(({ key, label }) => {
            const s = schedules[key] || { hour: 7, minute: 0, enabled: true };
            return (
              <div key={key} className="flex items-center gap-4">
                <button
                  onClick={() => updateSchedule(key, "enabled", !s.enabled)}
                  className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${s.enabled ? "bg-indigo-600" : "bg-slate-700"}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${s.enabled ? "translate-x-4" : "translate-x-0"}`} />
                </button>
                <span className={`text-sm w-44 transition-colors ${s.enabled ? "text-slate-200" : "text-slate-600"}`}>{label}</span>
                <div className="flex items-center gap-1.5 text-sm ml-auto">
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={s.hour}
                    onChange={(e) => updateSchedule(key, "hour", Number(e.target.value))}
                    disabled={!s.enabled}
                    className={`${inputClass} w-14 text-center`}
                  />
                  <span className="text-slate-600">:</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={s.minute.toString().padStart(2, "0")}
                    onChange={(e) => updateSchedule(key, "minute", Number(e.target.value))}
                    disabled={!s.enabled}
                    className={`${inputClass} w-14 text-center`}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 mt-6 pt-5 border-t border-slate-800">
          <button
            onClick={saveSchedules}
            className="px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors"
          >
            Save Schedule
          </button>
          {saved && <span className="text-xs text-emerald-400">{saved}</span>}
        </div>
      </div>
    </div>
  );
}
