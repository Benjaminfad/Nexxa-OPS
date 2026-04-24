import { useEffect, useState } from "react";
import { BarChart3, CheckCircle, XCircle } from "lucide-react";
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
}

interface TrendPoint { date: string; avg_mttr: number; count: number }
interface MttrBySeverityPoint { severity: string; avg_mttr: number; count: number }
interface MttrData { trend: TrendPoint[]; by_severity: MttrBySeverityPoint[] }
interface SlaData { overall: { total: number; met: number; missed: number; at_risk: number; pending: number; compliance_rate: number }; sla_windows: Record<string, any> }

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [mttr, setMttr] = useState<MttrData | null>(null);
  const [sla, setSla] = useState<SlaData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(apiUrl("/api/analytics/summary")).then(r => r.json()),
      fetch(apiUrl("/api/analytics/mttr")).then(r => r.json()),
      fetch(apiUrl("/api/analytics/sla")).then(r => r.json()),
    ]).then(([s, m, sl]) => {
      setSummary(s);
      setMttr(m);
      setSla(sl);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="space-y-6"><div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{[...Array(4)].map((_, i) => <div key={i} className="h-48 rounded-xl bg-slate-800/50 animate-pulse" />)}</div></div>;
  }

  const maxMTTR = mttr?.trend?.length ? Math.max(...mttr.trend.map(t => t.avg_mttr)) : 1;
  const compliance = sla?.overall?.compliance_rate ?? 0;
  const mttrBySeverity = mttr?.by_severity ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <p className="text-slate-400 text-sm mt-1">MTTR trends and SLA compliance</p>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {[
          { label: "Compliance Rate", value: `${compliance}%`, icon: CheckCircle, color: compliance >= 80 ? "text-green-400" : "text-red-400", bg: compliance >= 80 ? "bg-green-500/10 border-green-500/20" : "bg-red-500/10 border-red-500/20" },
          { label: "Avg MTTR", value: summary?.avg_mttr_minutes ? `${summary.avg_mttr_minutes}m` : "-", icon: BarChart3, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20" },
          { label: "SLA Met", value: sla?.overall?.met ?? 0, icon: CheckCircle, color: "text-green-400", bg: "bg-green-500/10 border-green-500/20" },
          { label: "SLA Missed", value: sla?.overall?.missed ?? 0, icon: XCircle, color: "text-red-400", bg: "bg-red-500/10 border-red-500/20" },
        ].map(card => (
          <div key={card.label} className={`${card.bg} border rounded-xl p-4`}>
            <div className={`${card.color} mb-2`}><card.icon className="w-5 h-5" /></div>
            <div className="text-2xl font-bold text-white">{card.value}</div>
            <div className="text-xs text-slate-400 mt-0.5">{card.label}</div>
          </div>
        ))}
      </div>

      {/* MTTR Trend */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-300 mb-4">MTTR Trend (30 days)</h2>
        {!mttr?.trend?.length ? (
          <p className="text-slate-500 text-sm">No resolved incidents yet.</p>
        ) : (
          <div className="space-y-1">
            {mttr.trend.map(point => (
              <div key={point.date} className="flex items-center gap-3">
                <span className="text-xs text-slate-500 w-24 shrink-0">{point.date}</span>
                <div className="flex-1 h-6 bg-slate-700/40 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full flex items-center justify-end px-2"
                    style={{ width: `${Math.max((point.avg_mttr / maxMTTR) * 100, point.count > 0 ? 4 : 0)}%` }}
                  >
                    {point.avg_mttr > 0 && <span className="text-xs text-white font-medium">{point.avg_mttr}m</span>}
                  </div>
                </div>
                <span className="text-xs text-slate-500 w-6 text-right">{point.count}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MTTR by Severity */}
      {mttrBySeverity.length > 0 && (
        <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-300 mb-4">MTTR by Severity</h2>
          <div className="space-y-3">
            {mttrBySeverity.map((s) => (
              <div key={s.severity} className="flex items-center gap-3">
                <span className="text-sm font-bold text-slate-300 w-8">{s.severity}</span>
                <div className="flex-1 h-6 bg-slate-700/40 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      s.severity === "P1" ? "bg-red-600" :
                      s.severity === "P2" ? "bg-amber-600" :
                      s.severity === "P3" ? "bg-yellow-600" : "bg-green-600"
                    }`}
                    style={{ width: `${Math.min((s.avg_mttr / 480) * 100, 100)}%` }}
                  />
                </div>
                <span className="text-sm text-slate-300 w-20 text-right">{s.avg_mttr}m avg</span>
                <span className="text-xs text-slate-500 w-6">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SLA Windows Reference */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-300 mb-4">SLA Reference</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {(["P1", "P2", "P3", "P4"] as const).map(sev => {
            const w = sla?.sla_windows?.[sev] || {};
            return (
              <div key={sev} className="p-3 bg-slate-900/60 rounded-lg">
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded mb-2 inline-block ${
                  sev === "P1" ? "bg-red-600 text-red-100" :
                  sev === "P2" ? "bg-amber-600 text-amber-100" :
                  sev === "P3" ? "bg-yellow-600/80 text-yellow-100" :
                  "bg-green-600/80 text-green-100"
                }`}>{sev}</span>
                <div className="space-y-1 mt-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Target</span>
                    <span className="text-slate-300">{w.targetResponse}m / {w.targetResolution}m</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Max</span>
                    <span className="text-slate-300">{w.maxResponse}m / {w.maxResolution}m</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

