import { useState, useEffect } from "react";
import { actionItemsApi } from "../api/client";

const PRIORITY_COLORS: Record<string, string> = {
  high: "text-red-500",
  medium: "text-orange-400",
  low: "text-gray-400",
};

export default function ActionItems() {
  const [items, setItems] = useState<any[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [filter, setFilter] = useState<"open" | "done" | "all">("open");
  const [actionMsg, setActionMsg] = useState("");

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
    setActionMsg(result.data.error ? `Error: ${result.data.error}` : `Calendar block created!`);
    setTimeout(() => setActionMsg(""), 3000);
    load();
  };

  const syncApple = async (id: string) => {
    const result = await actionItemsApi.syncApple(id).catch(() => ({ data: { error: "failed" } }));
    setActionMsg(result.data.error ? `Error: ${result.data.error}` : `Synced to Apple Reminders!`);
    setTimeout(() => setActionMsg(""), 3000);
    load();
  };

  return (
    <div className="p-8 max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Action Items</h1>
        <div className="flex gap-1">
          {(["open", "done", "all"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 text-xs rounded-lg capitalize transition-colors ${filter === f ? "bg-brand-500 text-white" : "text-gray-500 hover:bg-gray-100"}`}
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
          className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <button onClick={addItem} className="px-4 py-2 text-sm bg-brand-500 text-white rounded-lg hover:bg-brand-600 transition-colors">Add</button>
      </div>

      {actionMsg && (
        <div className="mb-3 px-3 py-2 bg-green-50 text-green-700 text-xs rounded-lg border border-green-100">{actionMsg}</div>
      )}

      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.id} className={`bg-white border border-gray-200 rounded-xl px-4 py-3 ${item.status === "done" ? "opacity-50" : ""}`}>
            <div className="flex items-start gap-3">
              <button onClick={() => toggleDone(item)} className="mt-0.5 shrink-0">
                <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${item.status === "done" ? "bg-green-400 border-green-400" : "border-gray-300 hover:border-brand-500"}`}>
                  {item.status === "done" && <span className="text-white text-xs leading-none">✓</span>}
                </div>
              </button>
              <div className="flex-1 min-w-0">
                <p className={`text-sm text-gray-800 ${item.status === "done" ? "line-through" : ""}`}>{item.title}</p>
                {item.notes && <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{item.notes}</p>}
                <div className="flex items-center gap-2 mt-1">
                  <span className={`text-xs font-medium ${PRIORITY_COLORS[item.priority] || ""}`}>{item.priority}</span>
                  {item.source_module && <span className="text-xs text-gray-300">via {item.source_module}</span>}
                  {item.due_date && <span className="text-xs text-gray-400">Due {item.due_date}</span>}
                  {item.gcal_event_id && <span className="text-xs text-green-400">📅 Blocked</span>}
                  {item.apple_reminder_id && <span className="text-xs text-blue-400">⏰ In Reminders</span>}
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <button
                  onClick={() => blockTime(item.id)}
                  disabled={!!item.gcal_event_id}
                  title="Block 30 min on calendar"
                  className="text-xs px-2 py-1 border border-gray-200 rounded-lg text-gray-400 hover:text-brand-600 hover:border-brand-200 disabled:opacity-30 transition-colors"
                >
                  📅
                </button>
                <button
                  onClick={() => syncApple(item.id)}
                  disabled={!!item.apple_reminder_id}
                  title="Sync to Apple Reminders"
                  className="text-xs px-2 py-1 border border-gray-200 rounded-lg text-gray-400 hover:text-blue-500 hover:border-blue-200 disabled:opacity-30 transition-colors"
                >
                  ⏰
                </button>
                <button
                  onClick={() => deleteItem(item.id)}
                  title="Delete"
                  className="text-xs px-2 py-1 border border-gray-200 rounded-lg text-gray-300 hover:text-red-400 hover:border-red-200 transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>
        ))}

        {items.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-12">No {filter} action items.</p>
        )}
      </div>
    </div>
  );
}
