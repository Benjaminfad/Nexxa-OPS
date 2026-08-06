import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { apiFetch, downloadCsv } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import { withRememberedIncidentCategory } from "@/lib/incident-category";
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
  status: string;
  sla_met: string;
  created_at: string;
  response_time: number;
  resolution_time: number;
  elapsed_time: number;
  sla_status: "healthy" | "at_risk" | "breached" | "met" | "missed" | "unknown" | "not_applicable";
  sla_percentage: number;
  sla_max_minutes: number;
}

const SEV_COLORS: Record<string, string> = {
  P1: "bg-red-600 text-red-100 border-red-500/50",
  P2: "bg-amber-600 text-amber-100 border-amber-500/50",
  P3: "bg-yellow-600/80 text-yellow-100 border-yellow-500/50",
  P4: "bg-green-600/80 text-green-100 border-green-500/50",
};

const STATUS_COLORS: Record<string, string> = {
  open: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  resolved: "bg-green-500/15 text-green-400 border-green-500/30",
  escalated: "bg-red-500/15 text-red-400 border-red-500/30",
};

function SlaStatusBadge({ incident }: { incident: Incident }) {
  if (incident.status === "resolved") {
    const resolvedLabels: Record<string, { label: string; className: string }> = {
      met: { label: "Target met", className: "border-green-500/30 bg-green-500/15 text-green-300" },
      at_risk: { label: "Target missed", className: "border-amber-500/30 bg-amber-500/15 text-amber-300" },
      missed: { label: "SLA breached", className: "border-red-500/30 bg-red-500/15 text-red-300" },
    };
    const outcome = resolvedLabels[incident.sla_met];
    return outcome
      ? <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${outcome.className}`}>{outcome.label}</span>
      : <span className="inline-flex rounded-full border border-slate-500/30 bg-slate-500/15 px-2 py-0.5 text-xs text-slate-400">Unknown</span>;
  }

  const elapsed = Math.max(0, incident.elapsed_time || 0);
  if (incident.sla_status === "healthy") {
    return <span className="text-xs text-slate-500">Healthy · {formatDuration(elapsed)}</span>;
  }

  const colorMap: Record<string, string> = {
    P1: "bg-red-500/20 text-red-300 border-red-500/40",
    P2: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    P3: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
    P4: "bg-green-500/20 text-green-300 border-green-500/40",
  };

  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${colorMap[incident.severity]}`}>
      <AlertTriangle className="h-3 w-3" />
      {incident.sla_status === "breached" ? "Breached" : "At risk"} · {formatDuration(elapsed)}
    </span>
  );
}

function categoryLabel(category: string) {
  return category === "request" || category === "requests" ? "Requests" : "Issues";
}

function TypeBadge({ category }: { category: string }) {
  const isRequest = category === "request" || category === "requests";
  const Icon = isRequest ? ClipboardList : AlertCircle;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${
      isRequest
        ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
        : "border-amber-500/30 bg-amber-500/10 text-amber-300"
    }`}>
      <Icon className="h-3.5 w-3.5" />
      {isRequest ? "Requests" : "Issues"}
    </span>
  );
}

export default function IncidentsListPage({ category = "issue" }: { category?: "issue" | "request" }) {
  const { canRespond, isAdmin } = useAuth();
  const isRequestView = category === "request";
  const singularLabel = isRequestView ? "request" : "incident";
  const pluralLabel = isRequestView ? "Requests" : "Incidents";
  const basePath = isRequestView ? "/requests" : "/incidents";
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [searchInput, setSearchInput] = useState(searchParams.get("q") || "");

  const PAGE_SIZE = 8;
  const statusFilter = searchParams.get("status") || "";
  const searchTerm = searchParams.get("q") || "";
  const startDate = searchParams.get("start") || "";
  const endDate = searchParams.get("end") || "";
  const currentPage = Math.max(1, Number(searchParams.get("page") || "1"));
  const isBusy = loading || filtering;

  useEffect(() => {
    fetchIncidents();
  }, [category]);

  useEffect(() => {
    setSearchInput(searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    if (loading) return;
    setFiltering(true);
    const timer = window.setTimeout(() => setFiltering(false), 180);
    return () => window.clearTimeout(timer);
  }, [searchTerm, statusFilter, startDate, endDate, currentPage, loading]);

  function updateQuery(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (!value) next.delete(key);
      else next.set(key, value);
    });
    setSearchParams(next);
  }

  function submitSearch() {
    updateQuery({ q: searchInput.trim() || null, page: "1" });
  }

  function fetchIncidents() {
    setLoading(true);
    apiFetch(`/api/incidents?category=${category}`)
      .then((r) => r.json())
      .then((d) => {
        setIncidents((d.incidents || []).map(withRememberedIncidentCategory));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }

  async function handleDelete(id: string) {
    setDeleting(true);
    await apiFetch(`/api/incidents/${id}`, { method: "DELETE" });
    setDeleting(false);
    setConfirmDelete(null);
    fetchIncidents();
  }

  function clearFilters() {
    setSearchParams({});
    setSearchInput("");
  }

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const approachingBreach = incidents.filter((incident) => incident.status !== "resolved" && incident.sla_status === "at_risk");
  const breached = incidents.filter((incident) => incident.status !== "resolved" && incident.sla_status === "breached");

  const filtered = useMemo(() => {
    return incidents.filter((incident) => {
      const statusOk = statusFilter === "unresolved"
        ? incident.status !== "resolved"
        : statusFilter
          ? incident.status === statusFilter
          : true;
      if (!statusOk) return false;
      if (startDate && incident.date < startDate) return false;
      if (endDate && incident.date > endDate) return false;
      if (!normalizedQuery) return true;

      const haystack = [
        incident.id,
        incident.description,
        incident.category,
        incident.module,
        incident.owner,
        incident.severity,
        incident.status,
        incident.date,
      ].join(" ").toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [incidents, statusFilter, startDate, endDate, normalizedQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pagedIncidents = filtered.slice(pageStart, pageStart + PAGE_SIZE);

  useEffect(() => {
    if (safePage !== currentPage) {
      updateQuery({ page: String(safePage) });
    }
  }, [safePage, currentPage]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{pluralLabel}</h1>
          <p className="text-xs text-slate-500 mt-1">
            {filtered.length} result{filtered.length === 1 ? "" : "s"}
            {normalizedQuery ? ` for "${searchTerm}"` : ""}
            {startDate || endDate ? " in selected date range" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void downloadCsv(`/api/incidents/export?category=${category}`, `${isRequestView ? "requests" : "incidents"}-${new Date().toISOString().split("T")[0]}.csv`)}
            className="flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 ring-1 ring-slate-700/70 transition-colors hover:bg-slate-700"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          {canRespond && <Link
            to={`${basePath}/new`}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-500"
          >
            <Plus className="w-4 h-4" />
            New {isRequestView ? "Request" : "Incident"}
          </Link>}
        </div>
      </div>

      {!isRequestView && breached.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-950/20 px-4 py-3 sm:flex-row sm:items-center">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-red-300 font-medium">
              {breached.length} unresolved incident{breached.length > 1 ? "s have" : " has"} breached the resolution SLA
            </p>
            <div className="flex flex-wrap gap-2 mt-1">
              {breached.slice(0, 8).map((incident) => (
                <span key={incident.id} className={`text-xs font-bold px-1.5 py-0.5 rounded ${SEV_COLORS[incident.severity]}`}>
                  {incident.severity}
                </span>
              ))}
            </div>
          </div>
          <Link
            to="/incidents?status=unresolved"
            className="text-xs font-medium text-red-300 hover:text-red-200"
          >
            View all -&gt;
          </Link>
        </div>
      )}

      {!isRequestView && approachingBreach.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 sm:flex-row sm:items-center">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-amber-300 font-medium">
              {approachingBreach.length} unresolved incident{approachingBreach.length > 1 ? "s are" : " is"} approaching SLA breach
            </p>
            <div className="flex flex-wrap gap-2 mt-1">
              {approachingBreach.slice(0, 8).map((incident) => (
                <span key={incident.id} className={`text-xs font-bold px-1.5 py-0.5 rounded ${SEV_COLORS[incident.severity]}`}>
                  {incident.severity}
                </span>
              ))}
            </div>
          </div>
          <Link to="/incidents?status=unresolved" className="text-xs font-medium text-amber-300 hover:text-amber-200">
            View all -&gt;
          </Link>
        </div>
      )}

      <div className="space-y-3 rounded-xl border border-slate-700/50 bg-slate-900/40 p-3">
        <div className="grid gap-3 lg:grid-cols-[minmax(18rem,26rem)_auto] lg:items-end">
          <label className="text-xs font-medium text-slate-400">
            Search
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") submitSearch();
                }}
                placeholder="Type, then press Enter"
                className="w-full rounded-lg border border-slate-700/50 bg-slate-800/60 py-2 pl-10 pr-4 text-sm text-slate-200 placeholder-slate-500 outline-none focus:border-blue-500/50"
              />
            </div>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-400">
              Start
              <input
                type="date"
                value={startDate}
                onChange={(event) => updateQuery({ start: event.target.value || null, page: "1" })}
                className="mt-1 w-full rounded-lg border border-slate-700/50 bg-slate-800/60 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500/50"
              />
            </label>
            <label className="text-xs font-medium text-slate-400">
              End
              <input
                type="date"
                value={endDate}
                onChange={(event) => updateQuery({ end: event.target.value || null, page: "1" })}
                className="mt-1 w-full rounded-lg border border-slate-700/50 bg-slate-800/60 px-3 py-2 text-sm text-slate-200 outline-none focus:border-blue-500/50"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {["", "unresolved", "open", "resolved", "escalated"].map((status) => (
            <button
              key={status}
              onClick={() => updateQuery({ status: status || null, page: "1" })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === status
                  ? "border-blue-500/30 bg-blue-600/20 text-blue-300"
                  : "border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
              }`}
            >
              {status ? status[0].toUpperCase() + status.slice(1) : "All"}
            </button>
          ))}
          {(statusFilter || searchTerm || startDate || endDate) && (
            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800/60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
          {isBusy && (
            <span className="inline-flex items-center gap-2 px-2 text-xs text-blue-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Updating results
            </span>
          )}
        </div>
      </div>

      {isBusy ? (
        <div className="flex min-h-64 items-center justify-center rounded-xl border border-slate-700/50 bg-slate-900/30">
          <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-700/50 bg-slate-900/30 py-16 text-center text-slate-500">
          <p>No {pluralLabel.toLowerCase()} found.</p>
          {canRespond && <Link to={`${basePath}/new`} className="text-blue-400 hover:underline mt-2 inline-block">Create the first one</Link>}
        </div>
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {pagedIncidents.map((incident) => (
              <div key={incident.id} className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3 shadow-lg shadow-slate-950/20 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`${basePath}/${incident.id}`} className="block truncate text-sm font-medium text-slate-100 hover:text-white">
                      {incident.description}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {categoryLabel(incident.category)} - {incident.module || "-"} - {incident.owner || "-"}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-bold ${SEV_COLORS[incident.severity]}`}>
                    {incident.severity}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <TypeBadge category={incident.category} />
                  <span className={`rounded-full border px-2 py-0.5 text-xs ${STATUS_COLORS[incident.status] || STATUS_COLORS.open}`}>
                    {incident.status}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  {isRequestView
                    ? <span className="text-xs text-slate-500">{incident.status === "resolved" ? "Completed" : "Elapsed"} · {formatDuration(incident.status === "resolved" ? incident.resolution_time : incident.elapsed_time)}</span>
                    : <SlaStatusBadge incident={incident} />}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">{incident.date}</span>
                  {isAdmin && (confirmDelete === incident.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleDelete(incident.id)}
                        disabled={deleting}
                        className="rounded bg-red-600 px-2 py-1 text-xs text-white transition-colors hover:bg-red-500"
                      >
                        {deleting ? "..." : "Yes"}
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="rounded bg-slate-600 px-2 py-1 text-xs text-white transition-colors hover:bg-slate-500"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDelete(incident.id)}
                      className="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-700/50 hover:text-red-400"
                      title={`Delete ${singularLabel}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-700/50 bg-slate-900/20">
            <table className="w-full min-w-[820px]">
              <thead className="bg-slate-950/40">
                <tr className="border-b border-slate-700/50">
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-slate-400">Sev</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-slate-400">Description</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-slate-400">Type</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-slate-400">Module</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-slate-400">Owner</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-slate-400">Date</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-slate-400">Status</th>
                  <th className="px-3 py-3 text-left text-xs font-semibold uppercase text-slate-400">{isRequestView ? "Duration" : "MTTR"}</th>
                  <th className="px-3 py-3 text-right text-xs font-semibold uppercase text-slate-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/30">
                {pagedIncidents.map((incident) => (
                  <tr key={incident.id} className="transition-colors hover:bg-slate-800/40">
                    <td className="px-3 py-3">
                      <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${SEV_COLORS[incident.severity]}`}>
                        {incident.severity}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <Link to={`${basePath}/${incident.id}`} className="text-sm text-slate-200 transition-colors hover:text-white">
                        {incident.description}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-sm text-slate-300"><TypeBadge category={incident.category} /></td>
                    <td className="px-3 py-3 text-sm text-slate-400">{incident.module || "-"}</td>
                    <td className="px-3 py-3 text-sm text-slate-400">{incident.owner || "-"}</td>
                    <td className="px-3 py-3 text-sm text-slate-400">{incident.date}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${STATUS_COLORS[incident.status] || STATUS_COLORS.open}`}>
                        {incident.status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {isRequestView
                        ? <span className="text-xs text-slate-400">{formatDuration(incident.status === "resolved" ? incident.resolution_time : incident.elapsed_time)}</span>
                        : <SlaStatusBadge incident={incident} />}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {isAdmin && (confirmDelete === incident.id ? (
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-xs text-slate-400">Delete?</span>
                          <button
                            onClick={() => handleDelete(incident.id)}
                            disabled={deleting}
                            className="rounded bg-red-600 px-2 py-1 text-xs text-white transition-colors hover:bg-red-500"
                          >
                            {deleting ? "..." : "Yes"}
                          </button>
                          <button
                            onClick={() => setConfirmDelete(null)}
                            className="rounded bg-slate-600 px-2 py-1 text-xs text-white transition-colors hover:bg-slate-500"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDelete(incident.id)}
                          className="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-700/50 hover:text-red-400"
                          title={`Delete ${singularLabel}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Showing {pageStart + 1}-{Math.min(pageStart + PAGE_SIZE, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => updateQuery({ page: String(Math.max(1, safePage - 1)) })}
                disabled={safePage === 1 || isBusy}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800/60 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <span className="px-2 text-xs text-slate-400">
                Page {safePage} / {totalPages}
              </span>
              <button
                onClick={() => updateQuery({ page: String(Math.min(totalPages, safePage + 1)) })}
                disabled={safePage === totalPages || isBusy}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800/60 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
