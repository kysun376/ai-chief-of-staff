interface Props {
  title: string;
  icon: string;
  lastRun?: string | null;
  status?: string | null;
  onRun: () => void;
  running?: boolean;
  children?: React.ReactNode;
}

export default function ModuleCard({ title, icon, lastRun, status, onRun, running, children }: Props) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">{icon}</span>
          <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
        </div>
        <button
          onClick={onRun}
          disabled={running}
          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {running ? "Running…" : "Run Now"}
        </button>
      </div>

      {(lastRun || status) && (
        <div className="flex items-center gap-2 text-xs text-gray-400">
          {status && (
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                status === "success" ? "bg-green-400" :
                status === "error" ? "bg-red-400" :
                status === "running" ? "bg-yellow-400 animate-pulse" : "bg-gray-300"
              }`}
            />
          )}
          {lastRun && <span>Last run: {new Date(lastRun).toLocaleString()}</span>}
        </div>
      )}

      {children}
    </div>
  );
}
