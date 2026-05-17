import { useState, useEffect } from "react";
import { marketScanApi } from "../api/client";
import ModuleCard from "../components/ModuleCard";

export default function MarketScan() {
  const [report, setReport] = useState<any>(null);
  const [sources, setSources] = useState<any[]>([]);
  const [status, setStatus] = useState<any>({});
  const [running, setRunning] = useState(false);
  const [newSource, setNewSource] = useState({ platform: "twitter", handle: "", name: "" });

  const load = () => {
    marketScanApi.results().then((r) => setReport(r.data.report)).catch(() => {});
    marketScanApi.status().then((r) => setStatus(r.data)).catch(() => {});
    marketScanApi.getSources().then((r) => setSources(r.data)).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const handleRun = async () => {
    setRunning(true);
    await marketScanApi.run().catch(() => {});
    setTimeout(() => { load(); setRunning(false); }, 10000);
  };

  const addSource = async () => {
    if (!newSource.handle) return;
    await marketScanApi.addSource(newSource.platform, newSource.handle, newSource.name).catch(() => {});
    setNewSource({ platform: "twitter", handle: "", name: "" });
    load();
  };

  const removeSource = async (id: string) => {
    await marketScanApi.deleteSource(id).catch(() => {});
    load();
  };

  const inputClass = "bg-slate-800 border border-slate-700 text-sm text-white placeholder-slate-500 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors";

  return (
    <div className="p-8 bg-slate-950 min-h-screen">
      <ModuleCard title="Market Scan" icon="📡" lastRun={status.last_run_at} status={status.last_run_status} onRun={handleRun} running={running} />

      {/* Signal sources */}
      <div className="mt-6 bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Signal Sources</h3>
        <div className="flex gap-2 mb-4">
          <select
            value={newSource.platform}
            onChange={(e) => setNewSource((s) => ({ ...s, platform: e.target.value }))}
            className={`${inputClass} text-xs`}
          >
            <option value="twitter">Twitter/X</option>
            <option value="substack">Substack</option>
            <option value="rss">RSS URL</option>
          </select>
          <input
            placeholder={newSource.platform === "twitter" ? "@handle" : newSource.platform === "substack" ? "publication-name" : "https://..."}
            value={newSource.handle}
            onChange={(e) => setNewSource((s) => ({ ...s, handle: e.target.value }))}
            className={`${inputClass} flex-1 text-xs`}
          />
          <input
            placeholder="Display name"
            value={newSource.name}
            onChange={(e) => setNewSource((s) => ({ ...s, name: e.target.value }))}
            className={`${inputClass} w-32 text-xs`}
          />
          <button
            onClick={addSource}
            className="px-3 py-2 text-xs bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors font-medium"
          >
            Add
          </button>
        </div>
        {sources.length > 0 ? (
          <div className="space-y-1.5">
            {sources.map((s) => (
              <div key={s.id} className="flex items-center justify-between text-xs px-3 py-2 bg-slate-800/50 border border-slate-800 rounded-lg">
                <span>
                  <span className="text-slate-500 capitalize">{s.platform}</span>
                  <span className="text-slate-600 mx-1.5">·</span>
                  <span className="text-slate-300">{s.handle_or_url}</span>
                </span>
                <button onClick={() => removeSource(s.id)} className="text-slate-600 hover:text-red-400 transition-colors">✕</button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-600 text-center py-2">No sources added yet.</p>
        )}
      </div>

      {/* Today's report */}
      {report && (
        <div className="mt-4 bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Today's Signal Report</h3>
            {report.audio_path && (
              <audio controls className="h-8">
                <source src={`http://localhost:8000${report.audio_path}`} type="audio/mpeg" />
              </audio>
            )}
          </div>
          <div className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">{report.summary_text}</div>
        </div>
      )}

      {!report && !running && (
        <div className="text-center py-16">
          <p className="text-slate-600 text-sm">No signal report yet.</p>
          <p className="text-slate-700 text-xs mt-1">Add sources above and click "Run Now".</p>
        </div>
      )}
    </div>
  );
}
