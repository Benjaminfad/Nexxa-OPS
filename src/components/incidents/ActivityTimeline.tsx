import {
  BellRing,
  CheckCircle2,
  CircleDot,
  History,
  Pencil,
  PlusCircle,
  TrendingUp,
} from "lucide-react";
import { displayNameFromEmail } from "@/lib/user";

export interface IncidentActivity {
  action: string;
  message: string;
  changes: Array<{
    field: string;
    label: string;
    from?: string;
    to?: string;
  }>;
  actor_id: string;
  actor_name: string;
  actor_email: string;
  actor_role: string;
  created_at: string;
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function activityIcon(action: string) {
  if (action === "created") return PlusCircle;
  if (action === "escalated") return TrendingUp;
  if (action === "status_changed") return CheckCircle2;
  if (action === "client_notified" || action === "client_notification_changed") return BellRing;
  if (action === "updated") return Pencil;
  return CircleDot;
}

function activityColor(action: string) {
  if (action === "created") return "border-blue-500/40 bg-blue-500/10 text-blue-300";
  if (action === "escalated") return "border-amber-500/40 bg-amber-500/10 text-amber-300";
  if (action === "status_changed") return "border-green-500/40 bg-green-500/10 text-green-300";
  if (action === "client_notified" || action === "client_notification_changed") {
    return "border-cyan-500/40 bg-cyan-500/10 text-cyan-300";
  }
  return "border-slate-600 bg-slate-800 text-slate-300";
}

function valueLabel(value: string | undefined) {
  return value || "Unset";
}

interface ActivityTimelineProps {
  activity: IncidentActivity[];
  loading: boolean;
  error: string;
}

export default function ActivityTimeline({ activity, loading, error }: ActivityTimelineProps) {
  return (
    <section className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-5 sm:p-6">
      <div className="mb-5 flex items-center gap-2">
        <History className="h-4 w-4 text-blue-300" />
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Activity Timeline</h2>
          <p className="mt-0.5 text-xs text-slate-500">Who changed this incident and when</p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-label="Loading incident activity">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-16 animate-pulse rounded-lg bg-slate-900/60" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          {error}
        </div>
      ) : activity.length === 0 ? (
        <p className="rounded-lg bg-slate-900/50 px-3 py-4 text-sm text-slate-500">No activity has been recorded yet.</p>
      ) : (
        <ol className="space-y-0">
          {activity.map((entry, index) => {
            const Icon = activityIcon(entry.action);
            const actorName = entry.actor_name || displayNameFromEmail(entry.actor_email) || "System";
            return (
              <li key={`${entry.created_at}-${entry.action}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
                {index < activity.length - 1 && (
                  <span className="absolute left-[17px] top-9 h-[calc(100%-1.25rem)] w-px bg-slate-700" aria-hidden="true" />
                )}
                <span className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${activityColor(entry.action)}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1 rounded-lg border border-slate-800 bg-slate-900/45 px-3 py-2.5">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                    <p className="text-sm font-medium text-slate-200">{entry.message}</p>
                    <time className="shrink-0 text-xs text-slate-500" dateTime={entry.created_at}>
                      {formatTimestamp(entry.created_at)}
                    </time>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span className="truncate text-slate-400">{actorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 capitalize text-slate-400">
                      {entry.actor_role || "system"}
                    </span>
                  </div>
                  {entry.changes.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {entry.changes.map((change, changeIndex) => (
                        <span key={`${change.field}-${changeIndex}`} className="rounded-md border border-slate-700/70 bg-slate-950/60 px-2 py-1 text-xs text-slate-400">
                          {change.from !== undefined || change.to !== undefined
                            ? `${change.label}: ${valueLabel(change.from)} → ${valueLabel(change.to)}`
                            : `${change.label} updated`}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
