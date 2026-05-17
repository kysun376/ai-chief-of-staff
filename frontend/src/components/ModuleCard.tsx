interface Props {
  title: string;
  icon: string;
  lastRun?: string | null;
  status?: string | null;
  onRun: () => void;
  running?: boolean;
  children?: React.ReactNode;
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function ModuleCard({ title, icon, lastRun, status, onRun, running, children }: Props) {
  return (
    <div className="bg-slate-900 rounded-xl border border-slate-800 p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="text-lg leading-none">{icon}</span>
          <h2 className="text-sm font-semibold text-white">{title}</h2>
        </div>
        <button
          onClick={onRun}
          disabled={running}
          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {running ? "Running…" : "Run Now"}
        </button>
      </div>

      {(lastRun || status) && (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {status && (
            <span className={`inline-block w-1.5 h-1.5 rounded-full ${
              status === "success" ? "bg-emerald-400" :
              status === "error" ? "bg-red-400" :
              status === "running" ? "bg-amber-400 animate-pulse" : "bg-slate-600"
            }`} />
          )}
          {lastRun && <span>Last run {timeAgo(lastRun)}</span>}
        </div>
      )}

      {children}
    </div>
  );
}
