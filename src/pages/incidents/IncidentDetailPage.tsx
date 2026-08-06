import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Clock, CheckCircle, AlertCircle, AlertTriangle, Save, Trash2, TrendingUp, Bell, BellOff, Mail, ClipboardList, Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import ActivityTimeline, { type IncidentActivity } from "@/components/incidents/ActivityTimeline";
import {
  normalizeIncidentCategory,
  rememberIncidentCategory,
  withRememberedIncidentCategory,
} from "@/lib/incident-category";
import { formatDuration } from "@/lib/time";

interface Incident {
  id: string;
  date: string;
  description: string;
  category: string;
  severity: string;
  module: string;
  impact: string;
  owner: string;
  response_time: number;
  resolution_time: number;
  elapsed_time: number;
  sla_met: string;
  sla_status: "healthy" | "at_risk" | "breached" | "met" | "missed" | "unknown";
  sla_percentage: number;
  sla_max_minutes: number;
  escalation_summary: string;
  notes: string;
  status: string;
  created_at: string;
  last_escalation: string;
  resolved_at: string;
  client_notified: number;
}

const SEV_COLORS: Record<string, string> = {
  P1: "bg-red-600 text-red-100 border-red-500/50",
  P2: "bg-amber-600 text-amber-100 border-amber-500/50",
  P3: "bg-yellow-600/80 text-yellow-100 border-yellow-500/50",
  P4: "bg-green-600/80 text-green-100 border-green-500/50",
};

function toCategoryValue(category: string) {
  return normalizeIncidentCategory(category);
}

function categoryLabel(category: string) {
  return category === "request" || category === "requests" ? "Requests" : "Issues";
}

function TypeBadge({ category }: { category: string }) {
  const isRequest = category === "request" || category === "requests";
  const Icon = isRequest ? ClipboardList : AlertCircle;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-medium ${
      isRequest
        ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
        : "border-amber-500/30 bg-amber-500/10 text-amber-300"
    }`}>
      <Icon className="h-3.5 w-3.5" />
      {isRequest ? "Requests" : "Issues"}
    </span>
  );
}

function getMttrProgress(incident: Incident): { pct: number; elapsed: number; max: number } | null {
  if (incident.status === "resolved") return null;
  const max = incident.sla_max_minutes || 0;
  const elapsed = incident.elapsed_time || 0;
  return { pct: Math.min(incident.sla_percentage || (max > 0 ? (elapsed / max) * 100 : 0), 100), elapsed, max };
}

export default function IncidentDetailPage() {
  const { canRespond, isAdmin } = useAuth();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [escalationNote, setEscalationNote] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [editCategory, setEditCategory] = useState("issue");
  const [notifying, setNotifying] = useState(false);
  const [notifySuccess, setNotifySuccess] = useState(false);
  const [notifyError, setNotifyError] = useState("");
  const [activity, setActivity] = useState<IncidentActivity[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState("");

  async function loadActivity(incidentId: string) {
    setActivityLoading(true);
    setActivityError("");
    try {
      const response = await apiFetch(`/api/incidents/${incidentId}/activity`);
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || "Failed to load incident activity");
      setActivity(Array.isArray(payload.activity) ? payload.activity : []);
    } catch (error) {
      setActivityError(error instanceof Error ? error.message : "Failed to load incident activity");
    } finally {
      setActivityLoading(false);
    }
  }

  useEffect(() => {
    if (!id) return;
    void loadActivity(id);
    apiFetch(`/api/incidents/${id}`)
      .then(r => r.json())
      .then(d => {
        const nextIncident = withRememberedIncidentCategory(d.incident);
        setIncident(nextIncident);
        setNotes(nextIncident?.notes || "");
        setEditStatus(nextIncident?.status || "");
        setEditCategory(toCategoryValue(nextIncident?.category || "issue"));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  async function handleSave(statusOverride?: string) {
    if (!incident) return;
    const nextStatus = statusOverride || editStatus;
    rememberIncidentCategory(incident.id, editCategory);
    setSaving(true);
    await apiFetch(`/api/incidents/${incident.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        category: editCategory,
        type: editCategory,
        notes,
      }),
    });
    // Refresh
    const r = await apiFetch(`/api/incidents/${incident.id}`);
    const d = await r.json();
    const nextIncident = withRememberedIncidentCategory({
      ...d.incident,
      category: d.incident?.category || editCategory,
    });
    setIncident(nextIncident);
    setEditStatus(nextIncident?.status || "");
    setEditCategory(toCategoryValue(nextIncident?.category || editCategory));
    await loadActivity(incident.id);
    setSaving(false);
  }

  async function handleEscalate() {
    if (!incident) return;
    setEscalating(true);
    await apiFetch(`/api/incidents/${incident.id}/escalate`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: escalationNote || "Escalated to CTO" }),
    });
    const r = await apiFetch(`/api/incidents/${incident.id}`);
    const d = await r.json();
    setIncident(withRememberedIncidentCategory(d.incident));
    setEditStatus("escalated");
    setEscalationNote("");
    await loadActivity(incident.id);
    setEscalating(false);
  }

  async function confirmDeleteIncident() {
    if (!incident) return;
    setDeleting(true);
    await apiFetch(`/api/incidents/${incident.id}`, { method: "DELETE" });
    navigate("/incidents");
  }

  async function handleToggleClientNotified() {
    if (!incident) return;
    const newVal = incident.client_notified ? 0 : 1;
    await apiFetch(`/api/incidents/${incident.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_notified: newVal }),
    });
    const r = await apiFetch(`/api/incidents/${incident.id}`);
    const d = await r.json();
    setIncident(d.incident);
    await loadActivity(incident.id);
  }

  async function handleNotifyClient() {
    if (!incident) return;
    setNotifying(true);
    setNotifySuccess(false);
    setNotifyError("");
    try {
      const response = await apiFetch(`/api/incidents/${incident.id}/notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.error || payload?.detail || "Failed to notify client");
      }
      const r = await apiFetch(`/api/incidents/${incident.id}`);
      const d = await r.json();
      setIncident(withRememberedIncidentCategory(d.incident));
      await loadActivity(incident.id);
      setNotifySuccess(true);
      setTimeout(() => setNotifySuccess(false), 3000);
    } catch (error) {
      setNotifyError(error instanceof Error ? error.message : "Failed to notify client");
    } finally {
      setNotifying(false);
    }
  }

  if (loading) return <div className="h-64 flex items-center justify-center"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;
  if (!incident) return <div className="text-slate-400">Incident not found</div>;

  const mttr = getMttrProgress(incident);
  const canResolve = canRespond && (incident.status === "open" || incident.status === "escalated");
  const canEscalate = canRespond && incident.status === "open";

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-400 hover:text-slate-200 text-sm transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Incidents
      </button>

      {/* Header */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <span className={`text-sm font-bold px-2 py-1 rounded ${SEV_COLORS[incident.severity]}`}>
              {incident.severity}
            </span>
            <div>
              <h1 className="text-lg font-bold text-white">{incident.description}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-400">
                <TypeBadge category={incident.category} />
                <span>{incident.date}</span>
                <span>{incident.module || "No module"}</span>
                <span>{incident.owner || "Unassigned"}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {incident.sla_met === "met" && (
              <span className="text-xs px-2 py-1 rounded bg-green-500/15 text-green-400 border border-green-500/30">SLA Met</span>
            )}
            {incident.sla_met === "missed" && (
              <span className="text-xs px-2 py-1 rounded bg-red-500/15 text-red-400 border border-red-500/30">SLA Missed</span>
            )}
            {canRespond && <button
              onClick={handleToggleClientNotified}
              title={incident.client_notified ? "Client has been notified" : "Client not yet notified"}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                incident.client_notified
                  ? "bg-green-500/15 text-green-400 border-green-500/30 hover:bg-green-500/25"
                  : "bg-slate-700/40 text-slate-400 border-slate-600 hover:bg-slate-700/60 hover:text-slate-300"
              }`}
            >
              {incident.client_notified
                ? <Bell className="w-3.5 h-3.5" />
                : <BellOff className="w-3.5 h-3.5" />
              }
              {incident.client_notified ? "Notified" : "Not Notified"}
            </button>}
            {canRespond && <div className="inline-flex rounded-lg border border-slate-700/70 bg-slate-900/50 p-1">
              {[
                { value: "issue", label: "Issues", icon: AlertCircle },
                { value: "request", label: "Requests", icon: ClipboardList },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setEditCategory(item.value)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    editCategory === item.value
                      ? item.value === "request"
                        ? "bg-cyan-500/15 text-cyan-200"
                        : "bg-amber-500/15 text-amber-200"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              ))}
            </div>}
            {canRespond ? <select
              value={editStatus}
              onChange={e => setEditStatus(e.target.value)}
              className="text-xs px-2 py-1 rounded bg-slate-700/50 border border-slate-600 text-slate-300 focus:outline-none"
            >
              <option value="open">Open</option>
              <option value="escalated">Escalated</option>
              <option value="resolved">Resolved</option>
            </select> : <span className="rounded-lg border border-slate-700 bg-slate-900/50 px-2.5 py-1.5 text-xs capitalize text-slate-300">{incident.status}</span>}
          </div>
        </div>

        {/* MTTR Progress Bar */}
        {mttr && (
          <div className="mt-4 p-3 bg-slate-900/60 rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-xs text-slate-400">Resolution SLA Progress</span>
              </div>
              <span className="text-xs text-slate-400">
                {formatDuration(mttr.elapsed)} / {formatDuration(mttr.max)} max
              </span>
            </div>
            <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  mttr.pct >= 90 ? "bg-red-500" : mttr.pct >= 70 ? "bg-amber-500" : "bg-blue-500"
                }`}
                style={{ width: `${mttr.pct}%` }}
              />
            </div>
            {mttr.pct >= 80 && (
              <div className="flex items-center gap-1 text-red-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span className="text-xs font-medium">
                  {mttr.pct >= 100 ? "SLA BREACHED" : `SLA breach imminent (${Math.round(mttr.pct)}%)`}
                </span>
              </div>
            )}
          </div>
        )}

        {incident.impact && (
          <div className="mt-3 p-3 bg-slate-900/60 rounded-lg">
            <p className="text-xs text-slate-500 mb-1">Business Impact</p>
            <p className="text-sm text-slate-300">{incident.impact}</p>
          </div>
        )}
      </div>

      {/* Escalation Timeline */}
      {incident.escalation_summary && (
        <div className="bg-slate-800/40 border border-red-500/20 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-red-400" />
            <h2 className="text-sm font-semibold text-slate-200">Escalation Log</h2>
          </div>
          <div className="space-y-2">
            {incident.escalation_summary.split(" | ").map((entry, i) => (
              <p key={i} className="text-xs text-slate-400 bg-slate-900/60 rounded px-3 py-2">{entry}</p>
            ))}
          </div>
          {incident.last_escalation && (
            <p className="text-xs text-slate-600 mt-2">Last escalated: {incident.last_escalation}</p>
          )}
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "Response Time", value: formatDuration(incident.response_time), icon: Clock },
          { label: incident.status === "resolved" ? "Resolution Time" : "Elapsed Time", value: formatDuration(incident.status === "resolved" ? incident.resolution_time : incident.elapsed_time), icon: Clock },
          { label: "Status", value: incident.status, icon: CheckCircle },
        ].map(metric => (
          <div key={metric.label} className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <metric.icon className="w-4 h-4 text-slate-400" />
              <span className="text-xs text-slate-500">{metric.label}</span>
            </div>
            <p className="text-xl font-bold text-white">{metric.value}</p>
          </div>
        ))}
      </div>

      <ActivityTimeline activity={activity} loading={activityLoading} error={activityError} />

      {/* Notes */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Notes</label>
          <textarea
            rows={4}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            readOnly={!canRespond}
            placeholder="Add investigation notes, actions taken, root cause..."
            className="w-full px-3 py-2 bg-slate-900/60 border border-slate-700/50 rounded-lg text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-blue-500/50 resize-none"
          />
        </div>
      </div>

      {/* Escalation Form */}
      {canEscalate && (
        <div className="bg-slate-800/40 border border-amber-500/20 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-200">Escalate to CTO</h2>
          </div>
          <input
            type="text"
            value={escalationNote}
            onChange={e => setEscalationNote(e.target.value)}
            placeholder="Reason for escalation (e.g. backend team not responding, client escalating)..."
            className="w-full px-3 py-2 bg-slate-900/60 border border-slate-700/50 rounded-lg text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-amber-500/50"
          />
          <div className="flex justify-end">
            <button
              onClick={handleEscalate}
              disabled={escalating}
              className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors"
            >
              <TrendingUp className="w-4 h-4" />
              {escalating ? "Escalating..." : "Escalate to CTO"}
            </button>
          </div>
        </div>
      )}

      {/* Actions */}
      {canRespond ? <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-5">
        {(notifySuccess || notifyError) && (
          <div className={`mb-4 rounded-lg border px-3 py-2 text-sm ${
            notifySuccess
              ? "border-green-500/30 bg-green-500/10 text-green-300"
              : "border-amber-500/30 bg-amber-500/10 text-amber-300"
          }`}>
            {notifySuccess ? "Client notification sent successfully." : notifyError}
          </div>
        )}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {isAdmin && <button
            onClick={() => setDeleteDialogOpen(true)}
            disabled={deleting}
            className="flex items-center gap-2 px-4 py-2 bg-transparent hover:bg-red-900/20 border border-slate-700 hover:border-red-500/30 text-slate-400 hover:text-red-400 rounded-lg text-sm font-medium transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            {deleting ? "Deleting..." : "Delete Incident"}
          </button>}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {canResolve && (
              <button
                onClick={() => { setEditStatus("resolved"); handleSave("resolved"); }}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-medium transition-colors"
              >
                <CheckCircle className="w-4 h-4" /> Mark Resolved
              </button>
            )}
            <button
              onClick={handleNotifyClient}
              disabled={notifying}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors"
            >
              <Mail className="w-4 h-4" /> {notifying ? "Notifying..." : "Notify Client"}
            </button>
            <button
              onClick={() => handleSave()}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors"
            >
              <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </div> : (
        <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-4 text-sm text-slate-400">
          You have viewer access. Incident updates are read-only.
        </div>
      )}

      {isAdmin && deleteDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-red-500/25 bg-slate-900 shadow-2xl shadow-slate-950/60">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 text-red-300">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">Delete incident?</h2>
                  <p className="mt-1 text-sm text-slate-400">This action cannot be undone.</p>
                </div>
              </div>
              <button
                onClick={() => setDeleteDialogOpen(false)}
                disabled={deleting}
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-5">
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Incident</p>
                <p className="mt-1 line-clamp-2 text-sm font-medium text-slate-100">{incident.description}</p>
                <p className="mt-2 text-xs text-slate-500">
                  #{incident.id} - {incident.severity} - {incident.status}
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  onClick={() => setDeleteDialogOpen(false)}
                  disabled={deleting}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeleteIncident}
                  disabled={deleting}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:opacity-60"
                >
                  {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  {deleting ? "Deleting..." : "Delete Incident"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
