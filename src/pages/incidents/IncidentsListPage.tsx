import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus, Search, Download, Trash2, AlertTriangle, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { apiUrl } from "@/lib/api";

interface Incident {
  id: string;
  date: string;
  description: string;
  severity: string;
  module: string;
  impact: string;
  owner: string;
  status: string;
  sla_met: string;
  created_at: string;
  response_time: number;
  resolution_time: number;
}

const SLA = {
  P1: { maxResolution: 240 },
  P2: { maxResolution: 480 },
  P3: { maxResolution: 4320 },
  P4: { maxResolution: 10080 },
};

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

function getMttrWarning(incident: Incident): { warning: string; pct: number; severity: string } | null {
  if (incident.status === "resolved") return null;
  const sev = SLA[incident.severity as keyof typeof SLA];
  if (!sev) return null;
  const maxRes = sev.maxResolution;
  const elapsed = incident.resolution_time > 0 ? incident.resolution_time : 0;
  const pct = maxRes > 0 ? (elapsed / maxRes) * 100 : 0;
  if (pct >= 80) {
    const mins = elapsed;
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return {
      warning: mins > 0 ? `${hrs}h ${rem}m elapsed` : "Overdue",
      pct: Math.min(pct, 100),
      severity: incident.severity,
    };
  }
  return null;
}

function MttrWarningBadge({ incident }: { incident: Incident }) {
  const w = getMttrWarning(incident);
  if (!w) return null;
  const colorMap: Record<string, string> = {
    P1: "bg-red-500/20 text-red-400 border-red-500/40",
    P2: "bg-amber-500/20 text-amber-400 border-amber-500/40",
    P3: "bg-yellow-500/20 text-yellow-400 border-yellow-500/40",
    P4: "bg-green-500/20 text-green-400 border-green-500/40",
  };
  return (
    <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded border ${colorMap[w.severity]}`}>
      <AlertTriangle className="w-3 h-3" />
      {w.warning}
    </span>
  );
}

export default function IncidentsListPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const PAGE_SIZE = 8;
  const statusFilter = searchParams.get("status") || "";
  const searchTerm = searchParams.get("q") || "";
  const currentPage = Math.max(1, Number(searchParams.get("page") || "1"));

  useEffect(() => {
    fetchIncidents();
  }, []);

  function updateQuery(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (!value) next.delete(key);
      else next.set(key, value);
    });
    setSearchParams(next);
  }

  function fetchIncidents() {
    setLoading(true);
    fetch(apiUrl("/api/incidents"))
      .then(r => r.json())
      .then(d => { setIncidents(d.incidents || []); setLoading(false); })
      .catch(() => setLoading(false));
  }

  async function handleDelete(id: string) {
    setDeleting(true);
    await fetch(apiUrl(`/api/incidents/${id}`), { method: "DELETE" });
    setDeleting(false);
    setConfirmDelete(null);
    fetchIncidents();
  }

  function clearFilters() {
    setSearchParams({});
  }

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const openIncidents = incidents.filter(i => i.status === "open" || i.status === "escalated");
  const atRisk = openIncidents.filter(i => getMttrWarning(i) !== null);

  const filtered = incidents.filter((incident) => {
    const statusOk = statusFilter ? incident.status === statusFilter : true;
    if (!statusOk) return false;
    if (!normalizedQuery) return true;

    const haystack = [
      incident.id,
      incident.description,
      incident.module,
      incident.owner,
      incident.severity,
      incident.status,
      incident.date,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });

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
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Incidents</h1>
          <p className="text-xs text-slate-500 mt-1">
            {filtered.length} result{filtered.length === 1 ? "" : "s"}{normalizedQuery ? ` for "${searchTerm}"` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={apiUrl("/api/incidents/export")}
            className="flex items-center gap-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </a>
          <Link
            to="/incidents/new"
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Incident
          </Link>
        </div>
      </div>

      {atRisk.length > 0 && (
        <div className="bg-red-900/20 border border-red-500/30 rounded-xl px-4 py-3 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <div className="flex-1">
            <p className="text-sm text-red-300 font-medium">
              {atRisk.length} open incident{atRisk.length > 1 ? "s" : ""} approaching SLA breach
            </p>
            <div className="flex gap-2 mt-1">
              {atRisk.map(i => (
                <span key={i.id} className={`text-xs font-bold px-1.5 py-0.5 rounded ${SEV_COLORS[i.severity]}`}>
                  {i.severity}
                </span>
              ))}
            </div>
          </div>
          <Link
            to="/incidents?status=open"
            className="text-xs text-red-400 hover:text-red-300 font-medium shrink-0"
          >
            {"View ->"}
          </Link>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => updateQuery({ q: e.target.value || null, page: "1" })}
            placeholder="Search by id, owner, module, severity..."
            className="w-full pl-10 pr-4 py-2 bg-slate-800/60 border border-slate-700/50 rounded-lg text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500/50"
          />
        </div>
        <div className="flex items-center gap-1">
          {["", "open", "resolved", "escalated"].map(status => (
            <button
              key={status}
              onClick={() => updateQuery({ status: status || null, page: "1" })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === status
                  ? "bg-blue-600/20 text-blue-400 border border-blue-500/30"
                  : "text-slate-400 hover:text-slate-200 border border-transparent hover:bg-slate-800/50"
              }`}
            >
              {status || "All"}
            </button>
          ))}
        </div>
        {(statusFilter || searchTerm) && (
          <button
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-700 text-slate-300 hover:bg-slate-800/60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="h-14 bg-slate-800/40 rounded-lg animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-500">
          <p>No incidents found.</p>
          <Link to="/incidents/new" className="text-blue-400 hover:underline mt-2 inline-block">Create the first one</Link>
        </div>
      ) : (
        <>
          <div className="md:hidden space-y-3">
            {pagedIncidents.map((incident) => (
              <div key={incident.id} className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/incidents/${incident.id}`} className="text-sm font-medium text-slate-100 hover:text-white block truncate">
                      {incident.description}
                    </Link>
                    <p className="text-xs text-slate-500 mt-1">
                      {incident.module || "-"} - {incident.owner || "-"}
                    </p>
                  </div>
                  <span className={`text-xs font-bold px-1.5 py-0.5 rounded shrink-0 ${SEV_COLORS[incident.severity]}`}>
                    {incident.severity}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[incident.status] || STATUS_COLORS.open}`}>
                    {incident.status}
                  </span>
                  <MttrWarningBadge incident={incident} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">{incident.date}</span>
                  {confirmDelete === incident.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleDelete(incident.id)}
                        disabled={deleting}
                        className="text-xs px-2 py-1 bg-red-600 hover:bg-red-500 text-white rounded transition-colors"
                      >
                        {deleting ? "..." : "Yes"}
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="text-xs px-2 py-1 bg-slate-600 hover:bg-slate-500 text-white rounded transition-colors"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDelete(incident.id)}
                      className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-700/50 rounded transition-colors"
                      title="Delete incident"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto -mx-4 sm:mx-0">
            <div className="min-w-[640px] sm:min-w-0">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-700/50">
                    <th className="text-left px-3 py-3 text-xs font-semibold text-slate-400 uppercase">Sev</th>
                    <th className="text-left px-3 py-3 text-xs font-semibold text-slate-400 uppercase">Description</th>
                    <th className="text-left px-3 py-3 text-xs font-semibold text-slate-400 uppercase hidden sm:table-cell">Module</th>
                    <th className="text-left px-3 py-3 text-xs font-semibold text-slate-400 uppercase hidden md:table-cell">Owner</th>
                    <th className="text-left px-3 py-3 text-xs font-semibold text-slate-400 uppercase hidden sm:table-cell">Date</th>
                    <th className="text-left px-3 py-3 text-xs font-semibold text-slate-400 uppercase">Status</th>
                    <th className="text-left px-3 py-3 text-xs font-semibold text-slate-400 uppercase hidden sm:table-cell">MTTR</th>
                    <th className="text-right px-3 py-3 text-xs font-semibold text-slate-400 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/30">
                  {pagedIncidents.map(incident => (
                    <tr key={incident.id} className="hover:bg-slate-700/20 transition-colors">
                      <td className="px-3 py-3">
                        <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${SEV_COLORS[incident.severity]}`}>
                          {incident.severity}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <Link to={`/incidents/${incident.id}`} className="text-sm text-slate-200 hover:text-white transition-colors">
                          {incident.description}
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-sm text-slate-400 hidden sm:table-cell">{incident.module || "-"}</td>
                      <td className="px-3 py-3 text-sm text-slate-400 hidden md:table-cell">{incident.owner || "-"}</td>
                      <td className="px-3 py-3 text-sm text-slate-400 hidden sm:table-cell">{incident.date}</td>
                      <td className="px-3 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[incident.status] || STATUS_COLORS.open}`}>
                          {incident.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 hidden sm:table-cell">
                        <MttrWarningBadge incident={incident} />
                      </td>
                      <td className="px-3 py-3 text-right">
                        {confirmDelete === incident.id ? (
                          <div className="flex items-center justify-end gap-2">
                            <span className="text-xs text-slate-400">Delete?</span>
                            <button
                              onClick={() => handleDelete(incident.id)}
                              disabled={deleting}
                              className="text-xs px-2 py-1 bg-red-600 hover:bg-red-500 text-white rounded transition-colors"
                            >
                              {deleting ? "..." : "Yes"}
                            </button>
                            <button
                              onClick={() => setConfirmDelete(null)}
                              className="text-xs px-2 py-1 bg-slate-600 hover:bg-slate-500 text-white rounded transition-colors"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDelete(incident.id)}
                            className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-700/50 rounded transition-colors"
                            title="Delete incident"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Showing {pageStart + 1}-{Math.min(pageStart + PAGE_SIZE, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => updateQuery({ page: String(Math.max(1, safePage - 1)) })}
                disabled={safePage === 1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-700 text-slate-300 hover:bg-slate-800/60 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <span className="text-xs text-slate-400 px-2">
                Page {safePage} / {totalPages}
              </span>
              <button
                onClick={() => updateQuery({ page: String(Math.min(totalPages, safePage + 1)) })}
                disabled={safePage === totalPages}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border border-slate-700 text-slate-300 hover:bg-slate-800/60 disabled:opacity-40 disabled:hover:bg-transparent"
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
