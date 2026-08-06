import { useState } from "react";
import { Outlet, NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  AlertCircle,
  BarChart3,
  BookOpen,
  CircleHelp,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";

export default function Layout() {
  const { user, role, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const navItems = [
    { to: "/", icon: LayoutDashboard, label: "Dashboard" },
    { to: "/incidents", icon: AlertCircle, label: "Incidents" },
    { to: "/analytics", icon: BarChart3, label: "Analytics" },
    { to: "/playbook", icon: BookOpen, label: "Playbook" },
    { to: "/how-to-use", icon: CircleHelp, label: "How To Use" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 md:flex">
      <aside
        className={`hidden md:flex md:flex-col md:sticky md:top-0 md:h-screen border-r border-slate-800/60 bg-slate-950/80 backdrop-blur-sm transition-all duration-300 ${
          sidebarCollapsed ? "md:w-20" : "md:w-72"
        }`}
      >
        <div className="relative flex items-center justify-between px-3 h-16 border-b border-slate-800/60">
          <div className={`flex items-center min-w-0 ${sidebarCollapsed ? "justify-center flex-1" : "gap-2"}`}>
            {sidebarCollapsed ? (
              <img src="/favicon.svg" alt="Nectar ICL" className="h-9 w-9" />
            ) : (
              <img
                src="/nectar-icl-logo.svg"
                alt="Nectar ICL"
                className="h-10 w-auto"
              />
            )}
          </div>
          <button
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            className={`shrink-0 p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition-colors ${
              sidebarCollapsed ? "ml-2 border border-slate-700/70 bg-slate-900/70" : "ml-3"
            }`}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center rounded-lg text-sm transition-colors ${
                  sidebarCollapsed ? "justify-center px-2 py-3" : "gap-2 px-3 py-2.5"
                } ${
                  isActive
                    ? "bg-blue-600/20 text-blue-400"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                }`
              }
              title={sidebarCollapsed ? item.label : undefined}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto border-t border-slate-800/60 p-3">
          {!sidebarCollapsed && (
            <div className="mb-2 min-w-0 rounded-lg bg-slate-900/70 px-3 py-2">
              <p className="truncate text-xs text-slate-300">{user?.email}</p>
              <p className="mt-1 flex items-center gap-1 text-xs capitalize text-blue-300">
                <ShieldCheck className="h-3.5 w-3.5" /> {role}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            title="Sign out"
            className={`flex w-full items-center rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-white ${sidebarCollapsed ? "justify-center" : "gap-2"}`}
          >
            <LogOut className="h-4 w-4" />
            {!sidebarCollapsed && "Sign out"}
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="md:hidden border-b border-slate-800/60 bg-slate-950/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="h-16 px-4 flex items-center justify-between">
            <img src="/nectar-icl-logo.svg" alt="Nectar ICL" className="h-9 w-auto" />
            <button
              onClick={() => setMobileOpen((prev) => !prev)}
              className="p-2 text-slate-300 hover:text-white hover:bg-slate-800/60 rounded-lg transition-colors"
              title="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="md:hidden fixed inset-0 z-40 bg-slate-950/70">
            <div className="absolute inset-y-0 left-0 w-72 border-r border-slate-800/60 bg-slate-950 p-3 pt-20">
              <nav className="space-y-1">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                        isActive
                          ? "bg-blue-600/20 text-blue-400"
                          : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                      }`
                    }
                  >
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </NavLink>
                ))}
              </nav>
              <div className="mt-6 border-t border-slate-800 pt-4">
                <p className="truncate px-3 text-xs text-slate-400">{user?.email}</p>
                <p className="mt-1 px-3 text-xs capitalize text-blue-300">{role}</p>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="mt-3 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            </div>
            <button
              aria-label="Close menu overlay"
              className="absolute inset-0 -z-10"
              onClick={() => setMobileOpen(false)}
            />
          </div>
        )}

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
