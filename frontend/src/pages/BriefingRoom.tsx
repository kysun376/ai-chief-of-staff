import { useState, useEffect } from "react";
import { briefingApi } from "../api/client";
import ModuleCard from "../components/ModuleCard";

export default function BriefingRoom() {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [status, setStatus] = useState<any>({});
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = () => {
    briefingApi.results().then((r) => setMeetings(r.data)).catch(() => {});
    briefingApi.status().then((r) => setStatus(r.data)).catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const handleRun = async () => {
    setRunning(true);
    await briefingApi.run().catch(() => {});
    setTimeout(() => { load(); setRunning(false); }, 8000);
  };

  return (
    <div className="p-8">
      <ModuleCard title="Briefing Room" icon="📋" lastRun={status.last_run_at} status={status.last_run_status} onRun={handleRun} running={running} />

      <div className="mt-6 space-y-3">
        {meetings.map((m) => (
          <div key={m.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <button
              className="w-full px-4 py-4 text-left hover:bg-gray-50 transition-colors"
              onClick={() => setExpanded(expanded === m.id ? null : m.id)}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{m.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {m.start_time ? new Date(m.start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}{" "}
                    · {(m.attendees || []).length} attendees
                  </p>
                </div>
                <span className="text-gray-300 text-xs">{expanded === m.id ? "▲" : "▼"}</span>
              </div>
            </button>

            {expanded === m.id && (
              <div className="px-4 pb-4 border-t border-gray-100 space-y-4">
                {m.pre_brief && (
                  <div className="mt-3">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Pre-Meeting Brief</p>
                    <pre className="text-sm text-gray-700 whitespace-pre-wrap font-sans">{m.pre_brief}</pre>
                  </div>
                )}
                {m.dossier && m.dossier.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Attendee Dossiers</p>
                    {m.dossier.map((d: any, i: number) => (
                      <div key={i} className="mb-2 p-3 bg-gray-50 rounded-lg text-xs">
                        <p className="font-medium text-gray-700">{d.name || d.email}</p>
                        {d.recent_news?.map((n: any, j: number) => (
                          <p key={j} className="text-gray-500 mt-1">• <a href={n.url} target="_blank" rel="noreferrer" className="hover:underline">{n.title}</a></p>
                        ))}
                        {d.linkedin_summary && <p className="text-gray-400 mt-1 line-clamp-2">{d.linkedin_summary}</p>}
                      </div>
                    ))}
                  </div>
                )}
                {m.last_spoke && m.last_spoke.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Last Time We Spoke</p>
                    {m.last_spoke.map((ls: any, i: number) => (
                      <div key={i} className="text-xs text-gray-600 mb-1">
                        <span className="font-medium">{ls.person}:</span> {ls.notes}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {meetings.length === 0 && !running && (
          <p className="text-sm text-gray-400 text-center py-12">
            No meetings briefed today. Click "Run Now" to generate pre-meeting briefs.
          </p>
        )}
      </div>
    </div>
  );
}
