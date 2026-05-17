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

  return (
    <div className="p-8">
      <ModuleCard title="Market Scan" icon="📡" lastRun={status.last_run_at} status={status.last_run_status} onRun={handleRun} running={running} />

      {/* Signal sources */}
      <div className="mt-6 bg-white border border-gray-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Signal Sources</h3>
        <div className="flex gap-2 mb-3">
          <select
            value={newSource.platform}
            onChange={(e) => setNewSource((s) => ({ ...s, platform: e.target.value }))}
            className="text-xs border border-gray-200 rounded-lg px-2 py-1.5"
          >
            <option value="twitter">Twitter/X</option>
            <option value="substack">Substack</option>
            <option value="rss">RSS URL</option>
          </select>
          <input
            placeholder={newSource.platform === "twitter" ? "@handle" : newSource.platform === "substack" ? "publication-name" : "https://..."}
            value={newSource.handle}
            onChange={(e) => setNewSource((s) => ({ ...s, handle: e.target.value }))}
            className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1.5"
          />
          <input
            placeholder="Display name"
            value={newSource.name}
            onChange={(e) => setNewSource((s) => ({ ...s, name: e.target.value }))}
            className="w-32 text-xs border border-gray-200 rounded-lg px-2 py-1.5"
          />
          <button onClick={addSource} className="px-3 py-1.5 text-xs bg-brand-500 text-white rounded-lg hover:bg-brand-600 transition-colors">Add</button>
        </div>
        <div className="space-y-1.5">
          {sources.map((s) => (
            <div key={s.id} className="flex items-center justify-between text-xs text-gray-600 px-2 py-1 bg-gray-50 rounded-lg">
              <span><span className="text-gray-400 capitalize">{s.platform}</span> · {s.handle_or_url}</span>
              <button onClick={() => removeSource(s.id)} className="text-gray-300 hover:text-red-400 transition-colors">✕</button>
            </div>
          ))}
        </div>
      </div>

      {/* Today's report */}
      {report && (
        <div className="mt-4 bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-700">Today's Signal Report</h3>
            {report.audio_path && (
              <audio controls className="h-8">
                <source src={`http://localhost:8000${report.audio_path}`} type="audio/mpeg" />
              </audio>
            )}
          </div>
          <pre className="text-sm text-gray-700 whitespace-pre-wrap font-sans">{report.summary_text}</pre>
        </div>
      )}

      {!report && !running && (
        <p className="text-sm text-gray-400 text-center py-12">No signal report yet. Add sources above and click "Run Now".</p>
      )}
    </div>
  );
}
