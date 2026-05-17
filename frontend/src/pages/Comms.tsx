import { useState, useEffect } from "react";
import { commsApi } from "../api/client";
import ModuleCard from "../components/ModuleCard";

const LABEL_COLORS: Record<string, string> = {
  urgent: "bg-red-100 text-red-700 border-red-200",
  important: "bg-orange-100 text-orange-700 border-orange-200",
  respond_this_week: "bg-blue-100 text-blue-700 border-blue-200",
  ignore: "bg-gray-100 text-gray-500 border-gray-200",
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
    <div className="p-8">
      <ModuleCard
        title="Comms Management"
        icon="✉"
        lastRun={status.last_run_at}
        status={status.last_run_status}
        onRun={handleRun}
        running={running}
      />

      <div className="mt-6 space-y-5">
        {["urgent", "important", "respond_this_week", "ignore"].map((label) => {
          const group = grouped[label] || [];
          if (!group.length) return null;
          return (
            <div key={label}>
              <h3 className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border mb-3 ${LABEL_COLORS[label]}`}>
                {LABEL_LABELS[label]} ({group.length})
              </h3>
              <div className="space-y-2">
                {group.map((email) => (
                  <div key={email.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                    <button
                      className="w-full px-4 py-3 text-left flex items-start justify-between gap-3 hover:bg-gray-50 transition-colors"
                      onClick={() => setExpanded(expanded === email.id ? null : email.id)}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{email.subject}</p>
                        <p className="text-xs text-gray-500 mt-0.5">From: {email.sender}</p>
                        <p className="text-xs text-gray-400 mt-1 line-clamp-1">{email.summary}</p>
                      </div>
                      <span className="text-gray-300 text-xs mt-0.5 shrink-0">{expanded === email.id ? "▲" : "▼"}</span>
                    </button>
                    {expanded === email.id && email.draft_reply && (
                      <div className="px-4 pb-4 border-t border-gray-100">
                        <p className="text-xs font-medium text-gray-500 mt-3 mb-2">Drafted reply:</p>
                        <pre className="text-xs text-gray-700 whitespace-pre-wrap font-sans bg-gray-50 rounded-lg p-3 border border-gray-100">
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
          <p className="text-sm text-gray-400 text-center py-12">
            No emails triaged yet. Click "Run Now" to triage your inbox.
          </p>
        )}
      </div>
    </div>
  );
}
