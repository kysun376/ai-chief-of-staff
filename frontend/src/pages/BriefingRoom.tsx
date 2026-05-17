import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { briefingApi } from "../api/client";
import ModuleCard from "../components/ModuleCard";

function toDateStr(d: Date) {
  return d.toISOString().split("T")[0];
}

export default function BriefingRoom() {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [status, setStatus] = useState<any>({});
  const [running, setRunning] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [researching, setResearching] = useState<string | null>(null);
  const [researchOpen, setResearchOpen] = useState<string | null>(null);
  const [researchHints, setResearchHints] = useState<Record<string, string>>({});

  const dateStr = toDateStr(selectedDate);
  const isToday = dateStr === toDateStr(new Date());

  const load = (d: string) => {
    briefingApi.results(d).then((r) => setMeetings(r.data)).catch(() => {});
    briefingApi.status().then((r) => setStatus(r.data)).catch(() => {});
  };

  useEffect(() => { load(dateStr); }, [dateStr]);

  const handleRun = async () => {
    setRunning(true);
    await briefingApi.run(dateStr).catch(() => {});
    setTimeout(() => { load(dateStr); setRunning(false); }, 8000);
  };

  const handleDelete = async (meetingId: string) => {
    await briefingApi.deleteMeeting(meetingId).catch(() => {});
    setMeetings((prev) => prev.filter((m) => m.id !== meetingId));
  };

  const handleResearch = async (meetingId: string) => {
    setResearchOpen(null);
    setResearching(meetingId);
    try {
      const hints = researchHints[meetingId] || "";
      const res = await briefingApi.research(meetingId, hints);
      setMeetings((prev) => prev.map((m) => m.id === meetingId ? { ...m, pre_brief: res.data.brief } : m));
    } catch {
      // silently fail — brief stays as-is
    } finally {
      setResearching(null);
    }
  };

  const shiftDay = (delta: number) => {
    setExpanded(null);
    setSelectedDate((d) => {
      const next = new Date(d);
      next.setDate(next.getDate() + delta);
      return next;
    });
  };

  return (
    <div className="p-8">
      <ModuleCard title="Briefing Room" icon="📋" lastRun={status.last_run_at} status={status.last_run_status} onRun={handleRun} running={running} />

      {/* Date navigation */}
      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={() => shiftDay(-1)}
          className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          ←
        </button>
        <span className="text-sm font-medium text-gray-700">
          {selectedDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          {isToday && <span className="ml-2 text-xs text-brand-500 font-normal">Today</span>}
        </span>
        <button
          onClick={() => shiftDay(1)}
          className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          →
        </button>
        {!isToday && (
          <button
            onClick={() => { setExpanded(null); setSelectedDate(new Date()); }}
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors ml-1"
          >
            Back to today
          </button>
        )}
      </div>

      <div className="mt-4 space-y-3">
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
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(m.id); }}
                    className="text-gray-300 hover:text-red-400 transition-colors text-xs px-1"
                    title="Remove"
                  >
                    ✕
                  </button>
                  <span className="text-gray-300 text-xs">{expanded === m.id ? "▲" : "▼"}</span>
                </div>
              </div>
            </button>

            {expanded === m.id && (
              <div className="px-4 pb-4 border-t border-gray-100 space-y-4">
                {m.pre_brief && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Pre-Meeting Brief</p>
                      {researching === m.id ? (
                        <span className="text-xs text-violet-500 animate-pulse">Researching…</span>
                      ) : researchOpen === m.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            autoFocus
                            type="text"
                            placeholder="e.g. Qualified Health company"
                            value={researchHints[m.id] || ""}
                            onChange={(e) => setResearchHints((prev) => ({ ...prev, [m.id]: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") handleResearch(m.id); if (e.key === "Escape") setResearchOpen(null); }}
                            className="text-xs border border-violet-200 rounded-lg px-2 py-1 w-44 focus:outline-none focus:ring-1 focus:ring-violet-300"
                          />
                          <button
                            onClick={() => handleResearch(m.id)}
                            className="text-xs px-2 py-1 rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors"
                          >
                            Go
                          </button>
                          <button
                            onClick={() => setResearchOpen(null)}
                            className="text-xs text-gray-400 hover:text-gray-600"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setResearchOpen(m.id)}
                          className="text-xs px-2.5 py-1 rounded-lg border border-violet-200 text-violet-600 hover:bg-violet-50 transition-colors"
                        >
                          🔍 Deep Research
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      <ReactMarkdown
                        components={{
                          h1: ({ children }) => <p className="text-sm font-semibold text-gray-800 mt-3 mb-1">{children}</p>,
                          h2: ({ children }) => <p className="text-sm font-semibold text-gray-800 mt-3 mb-1">{children}</p>,
                          h3: ({ children }) => <p className="text-xs font-semibold text-gray-700 mt-2 mb-0.5">{children}</p>,
                          p: ({ children }) => <p className="text-sm text-gray-700 leading-relaxed">{children}</p>,
                          strong: ({ children }) => <span className="font-semibold text-gray-800">{children}</span>,
                          ul: ({ children }) => <ul className="space-y-1 my-1">{children}</ul>,
                          li: ({ children }) => (
                            <li className="text-sm text-gray-700 flex gap-2 leading-relaxed">
                              <span className="text-gray-300 shrink-0 mt-0.5">•</span>
                              <span>{children}</span>
                            </li>
                          ),
                        }}
                      >
                        {m.pre_brief}
                      </ReactMarkdown>
                    </div>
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
            No meetings briefed for this day. Click "Run Now" to generate pre-meeting briefs.
          </p>
        )}
      </div>
    </div>
  );
}
