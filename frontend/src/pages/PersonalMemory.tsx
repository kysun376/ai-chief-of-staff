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
    <div className="p-8 max-w-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Personal Memory</h1>
        <p className="text-sm text-gray-500 mt-1">
          This context is injected into every AI call. The more you fill in, the better the AI knows you.
        </p>
      </div>

      {/* Preferences form */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-gray-700">Personal Operating Manual</h2>
        {PREF_FIELDS.map(({ key, label, placeholder }) => (
          <div key={key}>
            <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
            <textarea
              rows={2}
              placeholder={placeholder}
              value={prefs[key] || ""}
              onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.value }))}
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        ))}
        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50 transition-colors"
          >
            {saving ? "Saving…" : "Save to Memory"}
          </button>
          {savedMsg && <span className="text-xs text-green-500">{savedMsg}</span>}
        </div>
      </div>

      {/* File upload */}
      <div className="mt-4 bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Upload Documents</h2>
        <p className="text-xs text-gray-400 mb-3">PDF, DOCX, TXT — max 20MB. Your documents are chunked and embedded into your personal memory.</p>
        <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-600">
          <span>{uploading ? "Uploading…" : "Choose file"}</span>
          <input type="file" accept=".pdf,.docx,.txt" onChange={handleUpload} className="hidden" disabled={uploading} />
        </label>

        {files.length > 0 && (
          <div className="mt-3 space-y-1">
            <p className="text-xs text-gray-500 font-medium">Uploaded files:</p>
            {files.map((f) => (
              <div key={f} className="text-xs text-gray-500 flex items-center gap-1.5">
                <span className="text-gray-300">📄</span> {f}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
