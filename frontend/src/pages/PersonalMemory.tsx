import { useState, useEffect } from "react";
import { memoryApi } from "../api/client";

const PREF_FIELDS = [
  { key: "working_hours", label: "Working Hours", placeholder: "e.g. 9am–6pm PT, no meetings before 9am" },
  { key: "hated_phrases", label: "Phrases to Never Use", placeholder: "e.g. synergy, circle back, move the needle" },
  { key: "communication_style", label: "Communication Style", placeholder: "e.g. direct and concise, no fluff, warm but brief" },
  { key: "no_go_times", label: "No-Go Meeting Times", placeholder: "e.g. Fridays after 3pm, Monday mornings" },
  { key: "stakeholders", label: "Key Stakeholders", placeholder: "e.g. John Smith (CEO, high priority), Jane Lee (investor)" },
  { key: "goals", label: "Current Priorities", placeholder: "e.g. Product launch Q2, hiring 3 engineers" },
];

export default function PersonalMemory() {
  const [prefs, setPrefs] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    memoryApi.getPreferences()
      .then((r) => {
        setPrefs(Object.fromEntries(Object.entries(r.data.preferences).map(([k, v]) => [k, String(v ?? "")])));
        setFiles(r.data.uploaded_files || []);
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const filled = Object.fromEntries(Object.entries(prefs).filter(([, v]) => v.trim()));
    await memoryApi.updatePreferences(filled).catch(() => {});
    setSaving(false);
    setSavedMsg("Saved!");
    setTimeout(() => setSavedMsg(""), 2000);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    await memoryApi.uploadFile(file, "document").catch(() => {});
    setUploading(false);
    memoryApi.getPreferences().then((r) => setFiles(r.data.uploaded_files || [])).catch(() => {});
  };

  return (
    <div className="p-8 bg-slate-950 min-h-screen max-w-2xl">
      <div className="mb-8">
        <h1 className="text-xl font-bold text-white">Personal Memory</h1>
        <p className="text-sm text-slate-500 mt-1">
          This context is injected into every AI call. The more you fill in, the better the AI knows you.
        </p>
      </div>

      {/* Preferences form */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Personal Operating Manual</h2>
        {PREF_FIELDS.map(({ key, label, placeholder }) => (
          <div key={key}>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">{label}</label>
            <textarea
              rows={2}
              placeholder={placeholder}
              value={prefs[key] || ""}
              onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.value }))}
              className="w-full text-sm bg-slate-800 border border-slate-700 text-white placeholder-slate-500 rounded-xl px-3.5 py-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
            />
          </div>
        ))}
        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 disabled:opacity-50 transition-colors"
          >
            {saving ? "Saving…" : "Save to Memory"}
          </button>
          {savedMsg && <span className="text-xs text-emerald-400">{savedMsg}</span>}
        </div>
      </div>

      {/* File upload */}
      <div className="mt-4 bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Upload Documents</h2>
        <p className="text-xs text-slate-600 mb-4">PDF, DOCX, TXT — max 20MB. Your documents are chunked and embedded into your personal memory.</p>
        <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 text-sm border border-slate-700 text-slate-400 rounded-lg hover:bg-slate-800 hover:text-slate-200 hover:border-slate-600 transition-colors">
          <span>{uploading ? "Uploading…" : "Choose file"}</span>
          <input type="file" accept=".pdf,.docx,.txt" onChange={handleUpload} className="hidden" disabled={uploading} />
        </label>

        {files.length > 0 && (
          <div className="mt-4 space-y-1.5">
            <p className="text-xs text-slate-500 font-medium mb-2">Uploaded files</p>
            {files.map((f) => (
              <div key={f} className="text-xs text-slate-400 flex items-center gap-2 px-3 py-2 bg-slate-800/50 border border-slate-800 rounded-lg">
                <span className="text-slate-600">📄</span> {f}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
