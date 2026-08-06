import { useEffect, useState } from "react";
import { BarChart3, CheckCircle, RotateCcw, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatDuration } from "@/lib/time";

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
interface SlaData { overall: { total: number; resolved: number; classified: number; met: number; missed: number; at_risk: number; unknown: number; pending: number; compliance_rate: number }; sla_windows: Record<string, { targetResponse: number; maxResponse: number; targetResolution: number; maxResolution: number }> }

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [mttr, setMttr] = useState<MttrData | null>(null);
  const [sla, setSla] = useState<SlaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [appliedStartDate, setAppliedStartDate] = useState("");
  const [appliedEndDate, setAppliedEndDate] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (appliedStartDate) params.set("start", appliedStartDate);
    if (appliedEndDate) params.set("end", appliedEndDate);
    const suffix = params.toString() ? `?${params}` : "";
    setLoading(true);
    Promise.all([
      apiFetch(`/api/analytics/summary${suffix}`).then(r => r.json()),
      apiFetch(`/api/analytics/mttr${suffix}`).then(r => r.json()),
      apiFetch(`/api/analytics/sla${suffix}`).then(r => r.json()),
    ]).then(([s, m, sl]) => {
      setSummary(s);
      setMttr(m);
      setSla(sl);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [appliedStartDate, appliedEndDate]);

  if (loading) {
    return <div className="space-y-6"><div className="grid grid-cols-1 lg:grid-cols-2 gap-6">{[...Array(4)].map((_, i) => <div key={i} className="h-48 rounded-xl bg-slate-800/50 animate-pulse" />)}</div></div>;
  }

  const maxMTTR = mttr?.trend?.length ? Math.max(...mttr.trend.map(t => t.avg_mttr)) : 1;
  const compliance = sla?.overall?.compliance_rate ?? 0;
  const mttrBySeverity = mttr?.by_severity ?? [];
  const hasAppliedRange = Boolean(appliedStartDate || appliedEndDate);

  function applyDateRange() {
    if (!fromInput) return;
    setAppliedStartDate(fromInput);
    setAppliedEndDate(toInput);
  }

  function clearDateRange() {
    setFromInput("");
    setToInput("");
    setAppliedStartDate("");
    setAppliedEndDate("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Analytics</h1>
          <p className="text-slate-400 text-sm mt-1">Operational incident MTTR and SLA compliance. Service requests are excluded.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="text-xs text-slate-400">
            From
            <input
              type="date"
              value={fromInput}
              onChange={(event) => setFromInput(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700/60 bg-slate-900/70 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500/60"
            />
          </label>
          <label className="text-xs text-slate-400">
            To
            <input
              type="date"
              value={toInput}
              min={fromInput || undefined}
              onChange={(event) => setToInput(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700/60 bg-slate-900/70 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500/60"
            />
          </label>
          <button
            onClick={applyDateRange}
            disabled={!fromInput}
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Apply
          </button>
          {(fromInput || toInput || hasAppliedRange) && (
            <button
              onClick={clearDateRange}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800/70"
            >
              <RotateCcw className="h-4 w-4" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 md:gap-4">
        {[
          { label: "Target Compliance", value: `${compliance}%`, icon: CheckCircle, color: compliance >= 80 ? "text-green-400" : "text-red-400", bg: compliance >= 80 ? "bg-green-500/10 border-green-500/20" : "bg-red-500/10 border-red-500/20" },
          { label: "Avg MTTR", value: formatDuration(summary?.avg_mttr_minutes || 0), icon: BarChart3, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20" },
          { label: "SLA Met", value: sla?.overall?.met ?? 0, icon: CheckCircle, color: "text-green-400", bg: "bg-green-500/10 border-green-500/20" },
          { label: "Target Missed", value: sla?.overall?.at_risk ?? 0, icon: BarChart3, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20" },
          { label: "SLA Breached", value: sla?.overall?.missed ?? 0, icon: XCircle, color: "text-red-400", bg: "bg-red-500/10 border-red-500/20" },
          { label: "SLA Unknown", value: sla?.overall?.unknown ?? 0, icon: XCircle, color: "text-slate-400", bg: "bg-slate-500/10 border-slate-500/20" },
        ].map(card => (
          <div key={card.label} className={`${card.bg} border rounded-xl p-4`}>
            <div className={`${card.color} mb-2`}><card.icon className="w-5 h-5" /></div>
            <div className="text-2xl font-bold text-white">{card.value}</div>
            <div className="text-xs text-slate-400 mt-0.5">{card.label}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">Target compliance counts resolved incidents completed within the target resolution window.{(sla?.overall?.classified ?? 0) > 0 && ` ${sla?.overall?.met ?? 0} of ${sla?.overall?.classified ?? 0} classified resolutions met target.`}</p>

      {/* MTTR Trend */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-300 mb-4">
          MTTR Trend {hasAppliedRange ? "(selected range)" : "(30 days)"}
        </h2>
        {!mttr?.trend?.length ? (
          <p className="text-slate-500 text-sm">No resolved incidents yet.</p>
        ) : (
          <div className="space-y-3">
            {mttr.trend.map(point => (
              <div key={point.date} className="grid grid-cols-[6.5rem_1fr_auto_auto] items-center gap-3">
                <span className="text-xs text-slate-500">{point.date}</span>
                <div className="h-3 rounded-full bg-slate-900/80 ring-1 ring-slate-700/50 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all duration-500"
                    style={{ width: `${Math.max((point.avg_mttr / maxMTTR) * 100, point.count > 0 ? 6 : 0)}%` }}
                  />
                </div>
                <span className="w-20 text-right text-xs font-medium text-slate-200">{formatDuration(point.avg_mttr)}</span>
                <span className="w-8 text-right text-xs text-slate-500">{point.count}</span>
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
                      style={{ width: `${Math.min((s.avg_mttr / (sla?.sla_windows?.[s.severity]?.maxResolution || 1)) * 100, 100)}%` }}
                  />
                </div>
                <span className="text-sm text-slate-300 w-24 text-right">{formatDuration(s.avg_mttr)} avg</span>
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
            const w = sla?.sla_windows?.[sev] || { targetResponse: 0, maxResponse: 0, targetResolution: 0, maxResolution: 0 };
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
