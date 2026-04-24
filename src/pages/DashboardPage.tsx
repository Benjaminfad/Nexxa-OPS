import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle, TrendingUp, Clock, Plus } from "lucide-react";
import { apiUrl } from "@/lib/api";

interface Summary {
  total: number;
  open: number;
  resolved: number;
  escalated: number;
  sla_met: { met: number; missed: number; at_risk: number };
  severity_counts: Record<string, number>;
  avg_mttr_minutes: number;
  created_today: number;
  recent_activity: { id: string; description: string; severity: string; status: string; date: string }[];
}

const SEV_COLORS: Record<string, string> = {
  P1: "bg-red-600 text-red-100 border-red-500/50",
  P2: "bg-amber-600 text-amber-100 border-amber-500/50",
  P3: "bg-yellow-600/80 text-yellow-100 border-yellow-500/50",
  P4: "bg-green-600/80 text-green-100 border-green-500/50",
};

export default function DashboardPage() {
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(apiUrl("/api/analytics/summary"))
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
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
      label: "Open Incidents",
      value: data.open,
      icon: AlertCircle,
      color: "text-amber-400",
      bg: "bg-amber-500/10 border-amber-500/20",
      href: "/incidents?status=open",
    },
    {
      label: "Resolved Today",
      value: data.resolved,
      icon: CheckCircle,
      color: "text-green-400",
      bg: "bg-green-500/10 border-green-500/20",
      href: "/incidents?status=resolved",
    },
    {
      label: "Avg MTTR",
      value: data.avg_mttr_minutes > 0 ? `${Math.round(data.avg_mttr_minutes)}m` : "-",
      icon: Clock,
      color: "text-blue-400",
      bg: "bg-blue-500/10 border-blue-500/20",
      href: "/analytics",
    },
    {
      label: "SLA Compliance",
      value: data.sla_met.met + data.sla_met.missed > 0
        ? `${Math.round((data.sla_met.met / (data.sla_met.met + data.sla_met.missed)) * 100)}%`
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Operations Dashboard</h1>
          <p className="text-slate-400 text-sm mt-1">
            {data.total} total incidents - {data.created_today} created today
          </p>
        </div>
        <Link
          to="/incidents/new"
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Incident
        </Link>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {statCards.map(card => (
          <Link
            key={card.label}
            to={card.href}
            className={`group ${card.bg} border rounded-xl p-4 hover:scale-[1.02] transition-transform`}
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
          <h2 className="text-sm font-semibold text-slate-300 mb-4">Incidents by Severity</h2>
          <div className="space-y-3">
            {(["P1", "P2", "P3", "P4"] as const).map(sev => {
              const count = data.severity_counts[sev] || 0;
              const pct = data.total > 0 ? (count / data.total) * 100 : 0;
              return (
                <div key={sev} className="flex items-center gap-3">
                  <span className={`text-xs font-bold w-8 px-1.5 py-0.5 rounded ${SEV_COLORS[sev]}`}>{sev}</span>
                  <div className="flex-1 h-2 bg-slate-700/50 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${SEV_COLORS[sev].split(" ")[0]}`}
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
            <p className="text-slate-500 text-sm">No incidents yet.</p>
          ) : (
            <div className="space-y-2">
              {data.recent_activity.map(incident => (
                <Link
                  key={incident.id}
                  to={`/incidents/${incident.id}`}
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-700/30 transition-colors group"
                >
                  <span className={`text-xs font-bold w-8 px-1.5 py-0.5 rounded shrink-0 ${SEV_COLORS[incident.severity]}`}>
                    {incident.severity}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-200 truncate group-hover:text-white transition-colors">
                      {incident.description}
                    </p>
                    <p className="text-xs text-slate-500">{incident.date}</p>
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

