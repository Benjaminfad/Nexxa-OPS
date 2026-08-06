import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, AlertTriangle, CheckCircle, TrendingUp, Clock, Plus, ClipboardList } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import { withRememberedIncidentCategory } from "@/lib/incident-category";
import { formatDuration } from "@/lib/time";

interface Summary {
  total: number;
  open: number;
  active: number;
  resolved: number;
  resolved_today: number;
  escalated: number;
  approaching_breach: number;
  breached: number;
  compliance_rate: number;
  sla_met: { met: number; missed: number; at_risk: number; unknown: number };
  severity_counts: Record<string, number>;
  avg_mttr_minutes: number;
  created_today: number;
  request_counts?: { total: number; open: number; active: number; resolved: number; escalated: number; created_today: number };
  recent_activity: { id: string; description: string; category: string; severity: string; status: string; date: string }[];
}

const SEV_COLORS: Record<string, string> = {
  P1: "bg-red-600 text-red-100 border-red-500/50",
  P2: "bg-amber-600 text-amber-100 border-amber-500/50",
  P3: "bg-yellow-600/80 text-yellow-100 border-yellow-500/50",
  P4: "bg-green-600/80 text-green-100 border-green-500/50",
};

export default function DashboardPage() {
  const { canRespond } = useAuth();
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch("/api/analytics/summary")
      .then(r => r.json())
      .then((summary) => {
        setData({
          ...summary,
          recent_activity: (summary.recent_activity || []).map(withRememberedIncidentCategory),
        });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 rounded-xl bg-slate-800/50 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return <div className="text-slate-400">Failed to load dashboard</div>;

  const statCards = [
    {
      label: "Active Incidents",
      value: data.active ?? data.open + data.escalated,
      icon: AlertCircle,
      color: "text-amber-400",
      bg: "bg-amber-500/10 border-amber-500/20",
      href: "/incidents?status=unresolved",
    },
    {
      label: "SLA Breached",
      value: data.breached ?? 0,
      icon: AlertTriangle,
      color: "text-red-400",
      bg: "bg-red-500/10 border-red-500/20",
      href: "/incidents?status=unresolved",
    },
    {
      label: "Approaching Breach",
      value: data.approaching_breach ?? 0,
      icon: Clock,
      color: "text-orange-400",
      bg: "bg-orange-500/10 border-orange-500/20",
      href: "/incidents?status=unresolved",
    },
    {
      label: "Open Requests",
      value: data.request_counts?.active ?? 0,
      icon: ClipboardList,
      color: "text-cyan-400",
      bg: "bg-cyan-500/10 border-cyan-500/20",
      href: "/requests?status=unresolved",
    },
    {
      label: "Resolved Today",
      value: data.resolved_today ?? 0,
      icon: CheckCircle,
      color: "text-green-400",
      bg: "bg-green-500/10 border-green-500/20",
      href: "/incidents?status=resolved",
    },
    {
      label: "Avg MTTR",
      value: formatDuration(data.avg_mttr_minutes),
      icon: Clock,
      color: "text-blue-400",
      bg: "bg-blue-500/10 border-blue-500/20",
      href: "/analytics",
    },
    {
      label: "Target Compliance",
      value: Number.isFinite(data.compliance_rate)
        ? `${data.compliance_rate}%`
        : "-",
      icon: TrendingUp,
      color: data.sla_met.missed > 0 ? "text-red-400" : "text-green-400",
      bg: data.sla_met.missed > 0 ? "bg-red-500/10 border-red-500/20" : "bg-green-500/10 border-green-500/20",
      href: "/analytics",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Operations Dashboard</h1>
          <p className="text-slate-400 text-sm mt-1">
            {data.total} incidents - {data.resolved} resolved - {data.request_counts?.total ?? 0} requests
          </p>
        </div>
        {canRespond && <div className="flex flex-wrap gap-2">
          <Link
            to="/requests/new"
            className="flex items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-cyan-200 ring-1 ring-cyan-500/25 transition-colors hover:bg-slate-700"
          >
            <ClipboardList className="w-4 h-4" />
            New Request
          </Link>
          <Link
            to="/incidents/new"
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500"
          >
            <Plus className="w-4 h-4" />
            New Incident
          </Link>
        </div>}
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-3 md:gap-4">
        {statCards.map(card => (
          <Link
            key={card.label}
            to={card.href}
            className={`group ${card.bg} border rounded-xl p-4 shadow-lg shadow-slate-950/20 hover:-translate-y-0.5 hover:border-white/20 transition-all`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className={`${card.color}`}>
                <card.icon className="w-5 h-5" />
              </span>
            </div>
            <div className="text-2xl font-bold text-white">{card.value}</div>
            <div className="text-sm text-slate-400 mt-0.5">{card.label}</div>
          </Link>
        ))}
      </div>

      {/* Bottom Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        {/* Severity Breakdown */}
        <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 md:p-5">
          <h2 className="text-sm font-semibold text-slate-300 mb-4">All Incidents by Severity</h2>
          <div className="space-y-3">
            {(["P1", "P2", "P3", "P4"] as const).map(sev => {
              const count = data.severity_counts[sev] || 0;
              const pct = data.total > 0 ? (count / data.total) * 100 : 0;
              return (
                <div key={sev} className="flex items-center gap-3">
                  <span className={`text-xs font-bold w-8 px-1.5 py-0.5 rounded ${SEV_COLORS[sev]}`}>{sev}</span>
                  <div className="flex-1 h-3 bg-slate-900/70 rounded-full overflow-hidden ring-1 ring-slate-700/40">
                    <div
                      className={`h-full rounded-full ${SEV_COLORS[sev].split(" ")[0]} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-sm text-slate-300 w-8 text-right">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 md:p-5">
          <h2 className="text-sm font-semibold text-slate-300 mb-4">Recent Activity</h2>
          {data.recent_activity.length === 0 ? (
            <p className="text-slate-500 text-sm">No activity yet.</p>
          ) : (
            <div className="space-y-2">
              {data.recent_activity.map(incident => (
                <Link
                  key={incident.id}
                  to={`${incident.category === "request" ? "/requests" : "/incidents"}/${incident.id}`}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-700/30 transition-colors group"
                >
                  <span className={`text-xs font-bold w-8 px-1.5 py-0.5 rounded shrink-0 ${SEV_COLORS[incident.severity]}`}>
                    {incident.severity}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-200 truncate group-hover:text-white transition-colors">
                      {incident.description}
                    </p>
                    <p className="text-xs text-slate-500 capitalize">{incident.category === "request" ? "Request" : "Incident"} - {incident.date}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${
                    incident.status === "open" ? "bg-amber-500/20 text-amber-400" :
                    incident.status === "resolved" ? "bg-green-500/20 text-green-400" :
                    "bg-red-500/20 text-red-400"
                  }`}>
                    {incident.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
