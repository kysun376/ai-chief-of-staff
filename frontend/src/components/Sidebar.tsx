import { NavLink } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

const NAV = [
  { to: "/", label: "Dashboard", icon: "⊞" },
  { to: "/comms", label: "Comms Management", icon: "✉" },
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
    <aside className="w-60 min-h-screen bg-white border-r border-gray-200 flex flex-col">
      <div className="px-5 py-5 border-b border-gray-100">
        <h1 className="text-base font-semibold text-gray-900">Chief of Staff</h1>
        {user && <p className="text-xs text-gray-400 mt-0.5 truncate">{user.email}</p>}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                isActive
                  ? "bg-brand-50 text-brand-700 font-medium"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`
            }
          >
            <span className="text-base leading-none">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-gray-100">
        {user && (
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center text-xs font-semibold text-violet-600">
              {user.email[0].toUpperCase()}
            </div>
            <span className="text-xs text-gray-500 truncate">{user.name ?? user.email}</span>
          </div>
        )}
        <button
          onClick={logout}
          className="w-full text-xs text-gray-400 hover:text-red-500 text-left transition-colors"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
