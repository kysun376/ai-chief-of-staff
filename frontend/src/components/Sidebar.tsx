import { NavLink } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

const NAV = [
  { to: "/", label: "Dashboard", icon: "⊞" },
  { to: "/comms", label: "Comms", icon: "✉" },
  { to: "/briefing", label: "Briefing Room", icon: "📋" },
  { to: "/market-scan", label: "Market Scan", icon: "📡" },
  { to: "/goal-setting", label: "Goal Setting", icon: "🎯" },
  { to: "/memory", label: "Personal Memory", icon: "🧠" },
  { to: "/action-items", label: "Action Items", icon: "✅" },
  { to: "/settings", label: "Settings", icon: "⚙" },
];

export default function Sidebar() {
  const { user, logout } = useAuthStore();

  return (
    <aside className="w-56 min-h-screen bg-slate-900 border-r border-slate-800 flex flex-col shrink-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
            AI
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white leading-tight">Chief of Staff</p>
            {user && <p className="text-xs text-slate-500 truncate">{user.email}</p>}
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-150 ${
                isActive
                  ? "bg-indigo-600/20 text-indigo-300 font-medium border border-indigo-500/20"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-transparent"
              }`
            }
          >
            <span className="text-sm leading-none w-4 text-center shrink-0">{item.icon}</span>
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-slate-800">
        {user && (
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-xs font-semibold text-indigo-300 shrink-0">
              {user.email[0].toUpperCase()}
            </div>
            <span className="text-xs text-slate-500 truncate">{user.name ?? user.email}</span>
          </div>
        )}
        <button
          onClick={logout}
          className="w-full text-xs text-slate-600 hover:text-red-400 text-left transition-colors"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
