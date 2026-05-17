import { useState, useEffect } from "react";
import { actionItemsApi } from "../api/client";

const PRIORITY_COLORS: Record<string, string> = {
  high: "text-red-400",
  medium: "text-orange-400",
  low: "text-slate-500",
};

export default function ActionItems() {
  const [items, setItems] = useState<any[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [filter, setFilter] = useState<"open" | "done" | "all">("open");
  const [actionMsg, setActionMsg] = useState("");
  const [isError, setIsError] = useState(false);

  const load = () => actionItemsApi.list(filter).then((r) => setItems(r.data)).catch(() => {});

  useEffect(() => { load(); }, [filter]);

  const addItem = async () => {
    if (!newTitle.trim()) return;
    await actionItemsApi.create({ title: newTitle }).catch(() => {});
    setNewTitle("");
    load();
  };

  const toggleDone = async (item: any) => {
    await actionItemsApi.update(item.id, { status: item.status === "open" ? "done" : "open" }).catch(() => {});
    load();
  };

  const deleteItem = async (id: string) => {
    await actionItemsApi.delete(id).catch(() => {});
    load();
  };

  const blockTime = async (id: string) => {
    const result = await actionItemsApi.blockTime(id, 30).catch(() => ({ data: { error: "failed" } }));
    setIsError(!!result.data.error);
    setActionMsg(result.data.error ? `Error: ${result.data.error}` : "Calendar block created!");
    setTimeout(() => setActionMsg(""), 3000);
    load();
  };

  const syncApple = async (id: string) => {
    const result = await actionItemsApi.syncApple(id).catch(() => ({ data: { error: "failed" } }));
    setIsError(!!result.data.error);
    setActionMsg(result.data.error ? `Error: ${result.data.error}` : "Synced to Apple Reminders!");
    setTimeout(() => setActionMsg(""), 3000);
    load();
  };

  return (
    <div className="p-8 bg-slate-950 min-h-screen max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">Action Items</h1>
        <div className="flex gap-1 bg-slate-900 border border-slate-800 rounded-lg p-1">
          {(["open", "done", "all"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 text-xs rounded-md capitalize transition-colors ${
                filter === f
                  ? "bg-indigo-600 text-white"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Add item */}
      <div className="flex gap-2 mb-5">
        <input
          placeholder="Add action item…"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addItem()}
          className="flex-1 text-sm bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
        />
        <button
          onClick={addItem}
          className="px-4 py-2.5 text-sm bg-indigo-600 text-white rounded-xl hover:bg-indigo-500 transition-colors font-medium"
        >
          Add
        </button>
      </div>

      {actionMsg && (
        <div className={`mb-4 px-3.5 py-2.5 text-xs rounded-xl border ${
          isError
            ? "bg-red-500/10 text-red-400 border-red-500/20"
            : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
        }`}>
          {actionMsg}
        </div>
      )}

      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.id}
            className={`bg-slate-900 border border-slate-800 rounded-xl px-4 py-3.5 transition-opacity ${item.status === "done" ? "opacity-40" : ""}`}
          >
            <div className="flex items-start gap-3">
              <button onClick={() => toggleDone(item)} className="mt-0.5 shrink-0">
                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
                  item.status === "done"
                    ? "bg-emerald-500 border-emerald-500"
                    : "border-slate-600 hover:border-indigo-500"
                }`}>
                  {item.status === "done" && <span className="text-white text-xs leading-none">✓</span>}
                </div>
              </button>
              <div className="flex-1 min-w-0">
                <p className={`text-sm text-slate-100 ${item.status === "done" ? "line-through text-slate-500" : ""}`}>
                  {item.title}
                </p>
                {item.notes && <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{item.notes}</p>}
                <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
                  {item.priority && (
                    <span className={`text-xs font-medium capitalize ${PRIORITY_COLORS[item.priority] || "text-slate-500"}`}>
                      {item.priority}
                    </span>
                  )}
                  {item.source_module && (
                    <span className="text-xs text-slate-600">via {item.source_module}</span>
                  )}
                  {item.due_date && (
                    <span className="text-xs text-slate-500">Due {item.due_date}</span>
                  )}
                  {item.gcal_event_id && (
                    <span className="text-xs text-emerald-500">📅 Blocked</span>
                  )}
                  {item.apple_reminder_id && (
                    <span className="text-xs text-indigo-400">⏰ In Reminders</span>
                  )}
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <button
                  onClick={() => blockTime(item.id)}
                  disabled={!!item.gcal_event_id}
                  title="Block 30 min on calendar"
                  className="text-xs px-2 py-1.5 border border-slate-700 rounded-lg text-slate-500 hover:text-emerald-400 hover:border-emerald-500/30 disabled:opacity-30 transition-colors"
                >
                  📅
                </button>
                <button
                  onClick={() => syncApple(item.id)}
                  disabled={!!item.apple_reminder_id}
                  title="Sync to Apple Reminders"
                  className="text-xs px-2 py-1.5 border border-slate-700 rounded-lg text-slate-500 hover:text-indigo-400 hover:border-indigo-500/30 disabled:opacity-30 transition-colors"
                >
                  ⏰
                </button>
                <button
                  onClick={() => deleteItem(item.id)}
                  title="Delete"
                  className="text-xs px-2 py-1.5 border border-slate-700 rounded-lg text-slate-600 hover:text-red-400 hover:border-red-500/30 transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>
        ))}

        {items.length === 0 && (
          <div className="text-center py-16">
            <p className="text-slate-600 text-sm">No {filter} action items.</p>
          </div>
        )}
      </div>
    </div>
  );
}
