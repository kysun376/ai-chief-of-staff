import { useState, useEffect } from "react";
import { commsApi } from "../api/client";
import ModuleCard from "../components/ModuleCard";

const LABEL_COLORS: Record<string, string> = {
  urgent: "bg-red-500/10 text-red-400 border-red-500/20",
  important: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  respond_this_week: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
  ignore: "bg-slate-700/50 text-slate-500 border-slate-700",
};

const LABEL_LABELS: Record<string, string> = {
  urgent: "Urgent — Act Now",
  important: "Important — Act Today",
  respond_this_week: "Respond This Week",
  ignore: "Ignore",
};

export default function Comms() {
  const [emails, setEmails] = useState<any[]>([]);
  const [status, setStatus] = useState<any>({});
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const loadResults = () => commsApi.results().then((r) => setEmails(r.data)).catch(() => {});
  const loadStatus = () => commsApi.status().then((r) => setStatus(r.data)).catch(() => {});

  useEffect(() => { loadResults(); loadStatus(); }, []);

  const handleRun = async () => {
    setRunning(true);
    await commsApi.run().catch(() => {});
    setTimeout(() => { loadResults(); loadStatus(); setRunning(false); }, 5000);
  };

  const grouped = emails.reduce<Record<string, any[]>>((acc, e) => {
    (acc[e.label] = acc[e.label] || []).push(e);
    return acc;
  }, {});

  return (
    <div className="p-8 bg-slate-950 min-h-screen">
      <ModuleCard
        title="Comms Management"
        icon="✉"
        lastRun={status.last_run_at}
        status={status.last_run_status}
        onRun={handleRun}
        running={running}
      />

      <div className="mt-6 space-y-6">
        {["urgent", "important", "respond_this_week", "ignore"].map((label) => {
          const group = grouped[label] || [];
          if (!group.length) return null;
          return (
            <div key={label}>
              <div className="flex items-center gap-2 mb-3">
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${LABEL_COLORS[label]}`}>
                  {LABEL_LABELS[label]}
                </span>
                <span className="text-xs text-slate-600">{group.length}</span>
              </div>
              <div className="space-y-2">
                {group.map((email) => (
                  <div key={email.id} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                    <button
                      className="w-full px-4 py-3.5 text-left flex items-start justify-between gap-3 hover:bg-slate-800/50 transition-colors"
                      onClick={() => setExpanded(expanded === email.id ? null : email.id)}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100 truncate">{email.subject}</p>
                        <p className="text-xs text-slate-500 mt-0.5">From: {email.sender}</p>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-1">{email.summary}</p>
                      </div>
                      <span className="text-slate-600 text-xs mt-0.5 shrink-0">{expanded === email.id ? "▲" : "▼"}</span>
                    </button>
                    {expanded === email.id && email.draft_reply && (
                      <div className="px-4 pb-4 border-t border-slate-800">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mt-3 mb-2">Drafted reply</p>
                        <pre className="text-xs text-slate-300 whitespace-pre-wrap font-sans bg-slate-800/50 rounded-lg p-3 border border-slate-700 leading-relaxed">
                          {email.draft_reply}
                        </pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {emails.length === 0 && !running && (
          <div className="text-center py-16">
            <p className="text-slate-600 text-sm">No emails triaged yet.</p>
            <p className="text-slate-700 text-xs mt-1">Click "Run Now" to triage your inbox.</p>
          </div>
        )}
      </div>
    </div>
  );
}
