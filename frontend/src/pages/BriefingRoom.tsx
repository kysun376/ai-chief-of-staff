import { useState, useEffect } from "react";
import { briefingApi } from "../api/client";
import ModuleCard from "../components/ModuleCard";

// ─── Helpers ────────────────────────────────────────────────────────────────

function toDateStr(d: Date) {
  return d.toISOString().split("T")[0];
}

const AVATAR_COLORS = [
  "bg-indigo-500/20 text-indigo-300",
  "bg-sky-500/20 text-sky-300",
  "bg-emerald-500/20 text-emerald-300",
  "bg-amber-500/20 text-amber-300",
  "bg-rose-500/20 text-rose-300",
  "bg-violet-500/20 text-violet-300",
];

function Avatar({ name, index, size = "sm" }: { name: string; index: number; size?: "sm" | "md" }) {
  const initials = name.split(/[\s@.]+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
  const sz = size === "md" ? "w-8 h-8 text-sm" : "w-6 h-6 text-xs";
  return (
    <span className={`inline-flex items-center justify-center rounded-full font-semibold shrink-0 ${sz} ${AVATAR_COLORS[index % AVATAR_COLORS.length]}`}>
      {initials}
    </span>
  );
}

function timeAccentBorder(startTime: string | null) {
  if (!startTime) return "border-l-slate-700";
  const h = new Date(startTime).getHours();
  if (h < 12) return "border-l-sky-500";
  if (h < 17) return "border-l-indigo-500";
  return "border-l-slate-600";
}

function formatDuration(start: string, end: string) {
  const mins = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function parseSections(text: string): { title: string; body: string }[] {
  const lines = text.split("\n");
  const sections: { title: string; body: string }[] = [];
  let current: { title: string; body: string } | null = null;

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)/) || line.match(/^\*\*([^*]+)\*\*\s*[—:-]?\s*$/);
    if (headingMatch) {
      if (current) sections.push(current);
      current = { title: headingMatch[1].trim(), body: "" };
    } else if (current) {
      current.body += line + "\n";
    } else if (line.trim()) {
      current = { title: "", body: line + "\n" };
    }
  }
  if (current) sections.push(current);
  return sections.filter((s) => s.title || s.body.trim());
}

function renderBody(body: string) {
  return body.split("\n").map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("- ") || trimmed.startsWith("• ")) {
      return (
        <div key={i} className="flex gap-2 leading-relaxed">
          <span className="text-indigo-400 shrink-0 mt-0.5 text-xs">▸</span>
          <span className="text-sm text-slate-300" dangerouslySetInnerHTML={{ __html: boldify(trimmed.slice(2)) }} />
        </div>
      );
    }
    return <p key={i} className="text-sm text-slate-300 leading-relaxed" dangerouslySetInnerHTML={{ __html: boldify(trimmed) }} />;
  });
}

function boldify(text: string) {
  return text.replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>');
}

// ─── Skeleton ───────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="bg-slate-900 border border-l-4 border-slate-800 border-l-slate-700 rounded-xl px-4 py-3.5 animate-pulse">
      <div className="flex items-center gap-3">
        <div className="w-2 h-2 rounded-full bg-slate-700 shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 bg-slate-700 rounded w-2/5" />
          <div className="flex gap-2">
            <div className="h-3 bg-slate-800 rounded w-20" />
            <div className="h-3 bg-slate-800 rounded w-14" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main ────────────────────────────────────────────────────────────────────

export default function BriefingRoom() {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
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
    setLoading(true);
    Promise.all([
      briefingApi.results(d).then((r) => setMeetings(r.data)).catch(() => setMeetings([])),
      briefingApi.status().then((r) => setStatus(r.data)).catch(() => {}),
    ]).finally(() => setLoading(false));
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
      // silently fail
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

  const briefedCount = meetings.filter((m) => m.pre_brief).length;
  const totalMins = meetings.reduce((acc, m) => {
    if (m.start_time && m.end_time)
      return acc + Math.round((new Date(m.end_time).getTime() - new Date(m.start_time).getTime()) / 60000);
    return acc;
  }, 0);
  const firstMeeting = meetings.find((m) => m.start_time);

  return (
    <div className="min-h-screen bg-slate-950 p-8">
      <ModuleCard title="Briefing Room" icon="📋" lastRun={status.last_run_at} status={status.last_run_status} onRun={handleRun} running={running} />

      {/* Date navigation */}
      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={() => shiftDay(-1)}
          className="w-8 h-8 flex items-center justify-center border border-slate-700 rounded-lg bg-slate-900 hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
        >
          ←
        </button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-white">
            {selectedDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </span>
          {isToday && (
            <span className="text-xs text-indigo-400 font-medium bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-full">
              Today
            </span>
          )}
        </div>
        <button
          onClick={() => shiftDay(1)}
          className="w-8 h-8 flex items-center justify-center border border-slate-700 rounded-lg bg-slate-900 hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
        >
          →
        </button>
        {!isToday && (
          <button
            onClick={() => { setExpanded(null); setSelectedDate(new Date()); }}
            className="text-xs text-slate-500 hover:text-indigo-400 transition-colors ml-1"
          >
            Back to today
          </button>
        )}
      </div>

      {/* Day summary strip */}
      {!loading && meetings.length > 0 && (
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          {[
            `${meetings.length} events`,
            totalMins > 0 ? `${(totalMins / 60).toFixed(1)} hrs` : null,
            firstMeeting?.start_time ? `First at ${new Date(firstMeeting.start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : null,
          ].filter(Boolean).map((label, i) => (
            <span key={i} className="text-xs text-slate-500 bg-slate-900 border border-slate-800 rounded-full px-2.5 py-1">
              {label}
            </span>
          ))}
          {briefedCount > 0 && (
            <span className="text-xs text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 rounded-full px-2.5 py-1 font-medium">
              {briefedCount}/{meetings.length} briefed
            </span>
          )}
        </div>
      )}

      {/* List */}
      <div className="mt-4 space-y-2">
        {loading && [1, 2, 3].map((i) => <SkeletonCard key={i} />)}

        {!loading && meetings.map((m) => {
          const attendees = m.attendees || [];
          const hasBrief = !!m.pre_brief;
          const isExpanded = expanded === m.id;
          const sections = hasBrief ? parseSections(m.pre_brief) : [];

          return (
            <div
              key={m.id}
              className={`bg-slate-900 border border-l-4 border-slate-800 rounded-xl transition-all duration-200 hover:border-slate-700 ${timeAccentBorder(m.start_time)}`}
            >
              {/* Header */}
              <button className="w-full px-4 py-3.5 text-left" onClick={() => setExpanded(isExpanded ? null : m.id)}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`shrink-0 w-2 h-2 rounded-full ${hasBrief ? "bg-emerald-400" : "bg-slate-700"}`}
                      title={hasBrief ? "Brief ready" : "No brief yet"}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{m.title}</p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        {m.start_time && (
                          <span className="text-xs text-slate-400 bg-slate-800 border border-slate-700 rounded-md px-1.5 py-0.5 font-mono">
                            {new Date(m.start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            {m.end_time && ` · ${formatDuration(m.start_time, m.end_time)}`}
                          </span>
                        )}
                        {m.location && (
                          <span className="text-xs text-slate-500 truncate max-w-[160px]">📍 {m.location}</span>
                        )}
                        {attendees.length > 0 && (
                          <div className="flex items-center -space-x-1.5">
                            {attendees.slice(0, 5).map((a: any, i: number) => (
                              <div key={i} className="ring-2 ring-slate-900 rounded-full">
                                <Avatar name={a.displayName || a.email || "?"} index={i} />
                              </div>
                            ))}
                            {attendees.length > 5 && (
                              <span className="text-xs text-slate-500 ml-2">+{attendees.length - 5}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(m.id); }}
                      className="w-6 h-6 flex items-center justify-center text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                      title="Remove"
                    >
                      ✕
                    </button>
                    <span className={`text-slate-600 text-xs transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}>▼</span>
                  </div>
                </div>
              </button>

              {/* Animated expand */}
              <div className={`grid transition-all duration-300 ease-in-out ${isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                <div className="overflow-hidden">
                  <div className="border-t border-slate-800 px-4 pt-4 pb-5 space-y-4">

                    {/* Research bar */}
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Pre-Meeting Brief</p>
                      {researching === m.id ? (
                        <span className="text-xs text-indigo-400 animate-pulse flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" />
                          Researching…
                        </span>
                      ) : researchOpen === m.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            autoFocus
                            type="text"
                            placeholder="e.g. Qualified Health"
                            value={researchHints[m.id] || ""}
                            onChange={(e) => setResearchHints((prev) => ({ ...prev, [m.id]: e.target.value }))}
                            onKeyDown={(e) => { if (e.key === "Enter") handleResearch(m.id); if (e.key === "Escape") setResearchOpen(null); }}
                            className="text-xs border border-slate-600 rounded-lg px-2 py-1 w-40 bg-slate-800 text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                          <button onClick={() => handleResearch(m.id)} className="text-xs px-2.5 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition-colors font-medium">Go</button>
                          <button onClick={() => setResearchOpen(null)} className="text-xs text-slate-500 hover:text-slate-300 w-6 h-6 flex items-center justify-center">✕</button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setResearchOpen(m.id)}
                          className="text-xs px-2.5 py-1 rounded-lg border border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 transition-colors"
                        >
                          🔍 Deep Research
                        </button>
                      )}
                    </div>

                    {/* Brief sections */}
                    {hasBrief ? (
                      <div className="space-y-2">
                        {sections.map((section, i) => (
                          <div key={i} className="rounded-lg border border-slate-800 bg-slate-800/50 overflow-hidden">
                            {section.title && (
                              <div className="px-3 py-2 border-b border-slate-800">
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{section.title}</p>
                              </div>
                            )}
                            <div className="px-3 py-2.5 space-y-1.5">
                              {renderBody(section.body)}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-700 px-4 py-5 text-center">
                        <p className="text-xs text-slate-500">No brief generated yet.</p>
                      </div>
                    )}

                    {/* Last spoke */}
                    {m.last_spoke && m.last_spoke.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-2">Last Time You Spoke</p>
                        <div className="space-y-2">
                          {m.last_spoke.map((ls: any, i: number) => (
                            <div key={i} className="flex gap-2.5 p-2.5 bg-slate-800/50 rounded-lg border border-slate-800">
                              <Avatar name={ls.person || "?"} index={i} />
                              <p className="text-xs text-slate-400 leading-relaxed">
                                <span className="font-semibold text-slate-300">{ls.person}:</span> {ls.notes}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Empty state */}
        {!loading && meetings.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 bg-slate-900 border border-slate-800 rounded-2xl flex items-center justify-center text-3xl mb-4">
              📋
            </div>
            <p className="text-sm font-semibold text-slate-400 mb-1">No meetings for this day</p>
            <p className="text-xs text-slate-600">Click "Run Now" above to generate pre-meeting briefs</p>
          </div>
        )}
      </div>
    </div>
  );
}
