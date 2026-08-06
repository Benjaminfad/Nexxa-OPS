import { getDb } from "./db";

type IncidentRow = Record<string, any>;

export type Incident = {
  id: number;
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
  sla_status: string;
  sla_percentage: number;
  sla_max_minutes: number;
  escalation_summary: string;
  notes: string;
  status: string;
  client_notified: number;
  created_at: string;
  last_escalation: string;
  resolved_at: string;
};

export const SLA = {
  P1: { targetResponse: 15, maxResponse: 30, targetResolution: 120, maxResolution: 240 },
  P2: { targetResponse: 60, maxResponse: 120, targetResolution: 240, maxResolution: 480 },
  P3: { targetResponse: 240, maxResponse: 480, targetResolution: 1440, maxResolution: 4320 },
  P4: { targetResponse: 2880, maxResponse: 5760, targetResolution: 4320, maxResolution: 10080 },
} as const;

function minutesSince(timestamp: string, nowMs = Date.now()) {
  if (!timestamp) return 0;
  const time = new Date(timestamp).getTime();
  if (Number.isNaN(time)) return 0;
  return Math.max(0, Math.round((nowMs - time) / 60000));
}

function getLiveSlaState(severity: string, elapsedMinutes: number) {
  const window = SLA[severity as keyof typeof SLA] || SLA.P3;
  const elapsed = Math.max(0, Number(elapsedMinutes) || 0);
  const percentage = window.maxResolution > 0
    ? Math.round((elapsed / window.maxResolution) * 100)
    : 0;
  return {
    status: elapsed >= window.maxResolution ? "breached" : percentage >= 80 ? "at_risk" : "healthy",
    percentage,
    max_minutes: window.maxResolution,
  };
}

function optionalText(value: unknown) {
  const text = String(value ?? "").trim();
  return ["null", "undefined"].includes(text.toLowerCase()) ? "" : text;
}

function checkSla(severity: string, resolutionTime: number) {
  const window = SLA[severity as keyof typeof SLA] || SLA.P3;
  if (resolutionTime > window.maxResolution) return "missed";
  if (resolutionTime <= window.targetResolution) return "met";
  return "at_risk";
}

function normalizeCategory(category: string) {
  const normalized = String(category || "").trim().toLowerCase();
  return normalized === "request" || normalized === "requests" ? "request" : "issue";
}

function isWithinDateRange(incident: Incident, startDate?: string, endDate?: string) {
  if (startDate && incident.date < startDate) return false;
  if (endDate && incident.date > endDate) return false;
  return true;
}

export function parseIncident(row: IncidentRow): Incident {
  const liveElapsed = minutesSince(row.created_at || "");
  const isResolved = row.status === "resolved";
  const resolutionTime = isResolved
    ? (Number(row.resolution_time) || minutesSince(row.created_at || "", new Date(row.resolved_at || Date.now()).getTime()))
    : 0;
  const liveSla = isResolved
    ? { status: row.sla_met || "unknown", percentage: 0, max_minutes: (SLA[row.severity as keyof typeof SLA] || SLA.P3).maxResolution }
    : getLiveSlaState(row.severity || "P3", liveElapsed);

  return {
    id: row.id,
    date: row.date || "",
    description: row.description || "",
    category: normalizeCategory(row.category || row.type || row.incident_type || "issue"),
    severity: row.severity || "P3",
    module: optionalText(row.module),
    impact: optionalText(row.impact),
    owner: optionalText(row.owner),
    response_time: Number(row.response_time) || 0,
    resolution_time: resolutionTime,
    elapsed_time: isResolved ? resolutionTime : liveElapsed,
    sla_met: row.sla_met || "",
    sla_status: liveSla.status,
    sla_percentage: liveSla.percentage,
    sla_max_minutes: liveSla.max_minutes,
    escalation_summary: row.escalation_summary || "",
    notes: row.notes || "",
    status: row.status || "open",
    client_notified: row.client_notified ?? 0,
    created_at: row.created_at || "",
    last_escalation: row.last_escalation || "",
    resolved_at: row.resolved_at || "",
  };
}

export function initDb() {
  const db = getDb();
  db.run(`
    CREATE TABLE IF NOT EXISTS incidents (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      date         TEXT,
      description  TEXT,
      category     TEXT DEFAULT 'issue',
      severity     TEXT,
      module       TEXT,
      impact       TEXT,
      owner        TEXT,
      response_time  INTEGER DEFAULT 0,
      resolution_time INTEGER DEFAULT 0,
      sla_met      TEXT DEFAULT '',
      escalation_summary TEXT DEFAULT '',
      notes        TEXT DEFAULT '',
      status       TEXT DEFAULT 'open',
      client_notified  INTEGER DEFAULT 0,
      created_at       TEXT DEFAULT (datetime('now')),
      last_escalation  TEXT DEFAULT '',
      resolved_at      TEXT DEFAULT ''
    )
  `);
  const columns = db.query("PRAGMA table_info(incidents)").all() as { name: string }[];
  if (!columns.some((column) => column.name === "category")) {
    db.run("ALTER TABLE incidents ADD COLUMN category TEXT DEFAULT 'issue'");
  }
  db.close();
}

export function listIncidents(limit = 100) {
  const db = getDb();
  const query = limit > 0
    ? db.query("SELECT * FROM incidents ORDER BY id DESC LIMIT ?")
    : db.query("SELECT * FROM incidents ORDER BY id DESC");
  const rows = (limit > 0 ? query.all(limit) : query.all()) as IncidentRow[];
  db.close();
  return rows.map(parseIncident);
}

export function getIncident(id: string | number) {
  const db = getDb();
  const row = db.query("SELECT * FROM incidents WHERE id = ?").get(id) as IncidentRow | null;
  db.close();
  return row ? parseIncident(row) : null;
}

export function createIncident(body: Record<string, any>) {
  const db = getDb();
  const now = new Date().toISOString().split("T")[0];
  const stmt = db.prepare(`
    INSERT INTO incidents (date, description, category, severity, module, impact, owner, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'open', datetime('now'))
  `);
  const result = stmt.run(
    body.date || now,
    body.description || "",
    normalizeCategory(body.category || body.type || body.incident_type || "issue"),
    body.severity || "P3",
    body.module || "",
    body.impact || "",
    body.owner || "",
  );
  const row = db.query("SELECT * FROM incidents WHERE id = ?").get(result.lastInsertRowid) as IncidentRow;
  db.close();
  return parseIncident(row);
}

export function escalateIncident(id: string, note: string) {
  const db = getDb();
  const existing = db.query("SELECT * FROM incidents WHERE id = ?").get(id) as IncidentRow | null;
  if (!existing) {
    db.close();
    return null;
  }

  const escalationNote = note || "Escalated to CTO";
  const timestamp = new Date().toISOString();
  const prevSummary = existing.escalation_summary || "";

  db.prepare(`
    UPDATE incidents
    SET status = 'escalated', last_escalation = ?, escalation_summary = ?
    WHERE id = ?
  `).run(
    timestamp,
    prevSummary + (prevSummary ? " | " : "") + `[${timestamp.split("T")[0]}] ${escalationNote}`,
    id,
  );

  const updated = db.query("SELECT * FROM incidents WHERE id = ?").get(id) as IncidentRow;
  db.close();
  return parseIncident(updated);
}

export function updateIncident(id: string, body: Record<string, any>) {
  const db = getDb();
  const existing = db.query("SELECT * FROM incidents WHERE id = ?").get(id) as IncidentRow | null;
  if (!existing) {
    db.close();
    return null;
  }

  const liveElapsed = minutesSince(existing.created_at || new Date().toISOString());
  const nextStatus = body.status ?? existing.status;
  const resolvedAt = nextStatus === "resolved"
    ? (existing.status === "resolved" && existing.resolved_at ? existing.resolved_at : new Date().toISOString())
    : "";

  const responseTime = body.response_time != null
    ? body.response_time
    : (existing.response_time || liveElapsed);

  const suppliedResolutionTime = Number(body.resolution_time);
  const resolutionTime = nextStatus === "resolved"
    ? (suppliedResolutionTime > 0 ? suppliedResolutionTime : Number(existing.resolution_time) || liveElapsed)
    : 0;

  const slaMet = nextStatus === "resolved"
    ? checkSla(body.severity || existing.severity, resolutionTime)
    : "";

  db.prepare(`
    UPDATE incidents SET
      description = ?, category = ?, severity = ?, module = ?, impact = ?, owner = ?,
      response_time = ?, resolution_time = ?, sla_met = ?,
      status = ?, notes = ?, escalation_summary = ?,
      resolved_at = ?, last_escalation = ?, client_notified = ?
    WHERE id = ?
  `).run(
    body.description ?? existing.description,
    normalizeCategory(body.category ?? body.type ?? body.incident_type ?? existing.category ?? "issue"),
    body.severity ?? existing.severity,
    body.module ?? existing.module,
    body.impact ?? existing.impact,
    body.owner ?? existing.owner,
    responseTime,
    resolutionTime,
    slaMet,
    nextStatus,
    body.notes ?? existing.notes,
    body.escalation_summary ?? existing.escalation_summary,
    resolvedAt,
    body.last_escalation ?? existing.last_escalation,
    body.client_notified ?? existing.client_notified,
    id,
  );

  const updated = db.query("SELECT * FROM incidents WHERE id = ?").get(id) as IncidentRow;
  db.close();
  return parseIncident(updated);
}

export function deleteIncident(id: string) {
  const db = getDb();
  db.prepare("DELETE FROM incidents WHERE id = ?").run(id);
  db.close();
}

export function getSummaryAnalytics(startDate?: string, endDate?: string) {
  const incidents = listIncidents(0).filter((incident) => isWithinDateRange(incident, startDate, endDate));
  const total = incidents.length;
  const open = incidents.filter((incident) => incident.status === "open").length;
  const resolved = incidents.filter((incident) => incident.status === "resolved").length;
  const escalated = incidents.filter((incident) => incident.status === "escalated").length;
  const active = incidents.filter((incident) => incident.status !== "resolved").length;
  const approachingBreach = incidents.filter((incident) => incident.status !== "resolved" && incident.sla_status === "at_risk").length;
  const breached = incidents.filter((incident) => incident.status !== "resolved" && incident.sla_status === "breached").length;

  const slaMet = incidents.filter((incident) => incident.sla_met === "met").length;
  const slaMissed = incidents.filter((incident) => incident.sla_met === "missed").length;
  const slaAtRisk = incidents.filter((incident) => incident.sla_met === "at_risk").length;
  const slaUnknown = incidents.filter((incident) => incident.status === "resolved" && !incident.sla_met).length;
  const classifiedResolved = slaMet + slaAtRisk + slaMissed;
  const complianceRate = classifiedResolved > 0 ? Math.round((slaMet / classifiedResolved) * 100) : 0;

  const severityCounts = { P1: 0, P2: 0, P3: 0, P4: 0 };
  incidents.forEach((incident) => {
    if (severityCounts[incident.severity as keyof typeof severityCounts] !== undefined) {
      severityCounts[incident.severity as keyof typeof severityCounts]++;
    }
  });

  const resolvedIncidents = incidents.filter((incident) =>
    incident.status === "resolved" && incident.resolution_time > 0,
  );
  const avgMttr = resolvedIncidents.length > 0
    ? Math.round(
      resolvedIncidents.reduce((sum, incident) => sum + incident.resolution_time, 0) /
      resolvedIncidents.length,
    )
    : 0;

  const today = new Date().toISOString().split("T")[0];
  const createdToday = incidents.filter((incident) => incident.date === today).length;
  const resolvedToday = incidents.filter((incident) => {
    if (incident.status !== "resolved") return false;
    const resolvedDate = incident.resolved_at ? incident.resolved_at.split("T")[0].split(" ")[0] : "";
    return resolvedDate === today || incident.date === today;
  }).length;

  const recentActivity = incidents.slice(0, 5).map((incident) => ({
    id: incident.id,
    description: incident.description,
    category: incident.category,
    severity: incident.severity,
    status: incident.status,
    date: incident.date,
  }));

  return {
    total,
    open,
    active,
    resolved,
    resolved_today: resolvedToday,
    escalated,
    approaching_breach: approachingBreach,
    breached,
    compliance_rate: complianceRate,
    sla_met: { met: slaMet, missed: slaMissed, at_risk: slaAtRisk, unknown: slaUnknown },
    severity_counts: severityCounts,
    avg_mttr_minutes: avgMttr,
    created_today: createdToday,
    recent_activity: recentActivity,
  };
}

export function getMttrAnalytics(days: number, startDate?: string, endDate?: string) {
  const since = startDate || new Date(Date.now() - days * 86400000).toISOString().split("T")[0];
  const incidents = listIncidents(0).filter((incident) =>
    incident.status === "resolved" &&
    incident.resolution_time > 0 &&
    incident.date >= since &&
    (!endDate || incident.date <= endDate)
  );

  const byDay: Record<string, number[]> = {};
  incidents.forEach((incident) => {
    if (!byDay[incident.date]) byDay[incident.date] = [];
    byDay[incident.date].push(incident.resolution_time);
  });

  const trend = Object.entries(byDay).map(([date, times]) => ({
    date,
    avg_mttr: Math.round(times.reduce((a, b) => a + b, 0) / times.length),
    count: times.length,
  }));

  const bySeverity: Record<string, { count: number; total: number }> = {};
  incidents.forEach((incident) => {
    if (!bySeverity[incident.severity]) bySeverity[incident.severity] = { count: 0, total: 0 };
    bySeverity[incident.severity].count++;
    bySeverity[incident.severity].total += incident.resolution_time;
  });

  return {
    trend,
    by_severity: Object.entries(bySeverity).map(([severity, data]) => ({
      severity,
      avg_mttr: Math.round(data.total / data.count),
      count: data.count,
    })),
  };
}

export function getSlaAnalytics(startDate?: string, endDate?: string) {
  const incidents = listIncidents(0).filter((incident) => isWithinDateRange(incident, startDate, endDate));
  const total = incidents.length;
  const resolved = incidents.filter((incident) => incident.status === "resolved").length;
  const met = incidents.filter((incident) => incident.sla_met === "met").length;
  const missed = incidents.filter((incident) => incident.sla_met === "missed").length;
  const atRisk = incidents.filter((incident) => incident.sla_met === "at_risk").length;
  const pending = incidents.filter((incident) => incident.status !== "resolved").length;
  const unknown = incidents.filter((incident) => incident.status === "resolved" && !incident.sla_met).length;

  const bySeverity: Record<string, { met: number; missed: number; at_risk: number; total: number }> = {};
  incidents.forEach((incident) => {
    if (!bySeverity[incident.severity]) {
      bySeverity[incident.severity] = { met: 0, missed: 0, at_risk: 0, total: 0 };
    }
    if (incident.status !== "resolved") return;
    bySeverity[incident.severity].total++;
    if (incident.sla_met === "met") bySeverity[incident.severity].met++;
    else if (incident.sla_met === "missed") bySeverity[incident.severity].missed++;
    else if (incident.sla_met === "at_risk") bySeverity[incident.severity].at_risk++;
  });

  const classified = met + atRisk + missed;
  const complianceRate = classified > 0 ? Math.round((met / classified) * 100) : 0;

  return {
    overall: {
      total,
      resolved,
      classified,
      met,
      missed,
      at_risk: atRisk,
      unknown,
      pending,
      compliance_rate: complianceRate,
    },
    by_severity: bySeverity,
    sla_windows: SLA,
  };
}

export function exportIncidentsCsv() {
  const incidents = listIncidents(0);
  const headers = [
    "ID",
    "Date",
    "Description",
    "Category",
    "Severity",
    "Module",
    "Impact",
    "Owner",
    "Status",
    "Response Time (min)",
    "Resolution Time (min)",
    "SLA Met",
    "Client Notified",
    "Created At",
    "Resolved At",
    "Last Escalation",
  ];
  const escape = (value: string) => `"${(value ?? "").toString().replace(/"/g, "\"\"")}"`;
  const row = (incident: Incident) =>
    [
      incident.id,
      incident.date,
      incident.description,
      incident.category,
      incident.severity,
      incident.module,
      incident.impact,
      incident.owner,
      incident.status,
      incident.response_time,
      incident.resolution_time,
      incident.sla_met,
      incident.client_notified ? "Yes" : "No",
      incident.created_at,
      incident.resolved_at,
      incident.last_escalation,
    ]
      .map((value) => escape(String(value)))
      .join(",");

  return [headers.join(","), ...incidents.map(row)].join("\n");
}
