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
    <div className="p-8">
      <ModuleCard title="Goal Setting" icon="🎯" lastRun={status.last_run_at} status={status.last_run_status} onRun={handleRun} running={running} />

      {/* Goals input */}
      <div className="mt-6 bg-white border border-gray-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">My Current Priorities</h3>
        <div className="flex gap-2 mb-3">
          <input
            placeholder="e.g. Product launch by end of quarter"
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addGoal()}
            className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2"
          />
          <button onClick={addGoal} className="px-3 py-2 text-xs bg-brand-500 text-white rounded-lg hover:bg-brand-600 transition-colors">Add</button>
        </div>
        <div className="space-y-1.5">
          {goals.map((g) => (
            <div key={g.id} className="flex items-center justify-between text-sm text-gray-700 px-3 py-2 bg-gray-50 rounded-lg">
              <span>{g.goal_text}</span>
              <button onClick={() => deleteGoal(g.id)} className="text-gray-300 hover:text-red-400 ml-2 transition-colors">✕</button>
            </div>
          ))}
        </div>
      </div>

      {/* Weekly report */}
      {report && (
        <div className="mt-4 bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-700">Weekly Accountability Report</h3>
          <pre className="text-sm text-gray-700 whitespace-pre-wrap font-sans">{report.report_text}</pre>

          {report.time_audit && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Time Audit</p>
              {Object.entries(report.time_audit as Record<string, number>).map(([k, v]) => (
                <div key={k} className="flex items-center gap-2 mb-1">
                  <div className="w-32 text-xs text-gray-500 truncate">{k}</div>
                  <div className="flex-1 bg-gray-100 rounded-full h-2">
                    <div className="bg-brand-500 h-2 rounded-full" style={{ width: `${v}%` }} />
                  </div>
                  <div className="text-xs text-gray-400 w-10 text-right">{v}%</div>
                </div>
              ))}
            </div>
          )}

          {report.stale_stakeholders && report.stale_stakeholders.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Haven't Spoken In 14+ Days</p>
              <div className="flex flex-wrap gap-1.5">
                {report.stale_stakeholders.map((s: string, i: number) => (
                  <span key={i} className="px-2 py-1 bg-orange-50 text-orange-700 text-xs rounded-full border border-orange-100">{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!report && !running && (
        <p className="text-sm text-gray-400 text-center py-12">No accountability report yet. Add your goals and click "Run Now".</p>
      )}
    </div>
  );
}
