import { useState, useEffect } from "react";
import { goalApi } from "../api/client";
import ModuleCard from "../components/ModuleCard";

export default function GoalSetting() {
  const [report, setReport] = useState<any>(null);
  const [goals, setGoals] = useState<any[]>([]);
  const [status, setStatus] = useState<any>({});
  const [running, setRunning] = useState(false);
  const [newGoal, setNewGoal] = useState("");

  const load = () => {
    goalApi.results().then((r) => setReport(r.data.report)).catch(() => {});
    goalApi.status().then((r) => setStatus(r.data)).catch(() => {});
    goalApi.getGoals().then((r) => setGoals(r.data)).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const handleRun = async () => {
    setRunning(true);
    await goalApi.run().catch(() => {});
    setTimeout(() => { load(); setRunning(false); }, 8000);
  };

  const addGoal = async () => {
    if (!newGoal.trim()) return;
    await goalApi.addGoal(newGoal).catch(() => {});
    setNewGoal("");
    load();
  };

  const deleteGoal = async (id: string) => {
    await goalApi.deleteGoal(id).catch(() => {});
    load();
  };

  return (
    <div className="p-8 bg-slate-950 min-h-screen">
      <ModuleCard title="Goal Setting" icon="🎯" lastRun={status.last_run_at} status={status.last_run_status} onRun={handleRun} running={running} />

      {/* Goals input */}
      <div className="mt-6 bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">My Current Priorities</h3>
        <div className="flex gap-2 mb-4">
          <input
            placeholder="e.g. Product launch by end of quarter"
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addGoal()}
            className="flex-1 text-sm bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
          />
          <button
            onClick={addGoal}
            className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors font-medium"
          >
            Add
          </button>
        </div>
        {goals.length > 0 ? (
          <div className="space-y-1.5">
            {goals.map((g) => (
              <div key={g.id} className="flex items-center justify-between px-3 py-2.5 bg-slate-800/50 border border-slate-800 rounded-lg">
                <span className="text-sm text-slate-200">{g.goal_text}</span>
                <button onClick={() => deleteGoal(g.id)} className="text-slate-600 hover:text-red-400 ml-2 transition-colors text-xs">✕</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-600 text-center py-2">No priorities added yet.</p>
        )}
      </div>

      {/* Weekly report */}
      {report && (
        <div className="mt-4 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Weekly Accountability Report</h3>
          <div className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">{report.report_text}</div>

          {report.time_audit && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Time Audit</p>
              <div className="space-y-2">
                {Object.entries(report.time_audit as Record<string, number>).map(([k, v]) => (
                  <div key={k} className="flex items-center gap-3">
                    <div className="w-36 text-xs text-slate-400 truncate">{k}</div>
                    <div className="flex-1 bg-slate-800 rounded-full h-1.5">
                      <div className="bg-indigo-500 h-1.5 rounded-full transition-all" style={{ width: `${v}%` }} />
                    </div>
                    <div className="text-xs text-slate-500 w-10 text-right">{v}%</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.stale_stakeholders && report.stale_stakeholders.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Haven't Spoken In 14+ Days</p>
              <div className="flex flex-wrap gap-1.5">
                {report.stale_stakeholders.map((s: string, i: number) => (
                  <span key={i} className="px-2.5 py-1 bg-orange-500/10 text-orange-400 text-xs rounded-full border border-orange-500/20">{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!report && !running && (
        <div className="text-center py-16">
          <p className="text-slate-600 text-sm">No accountability report yet.</p>
          <p className="text-slate-700 text-xs mt-1">Add your goals and click "Run Now".</p>
        </div>
      )}
    </div>
  );
}
