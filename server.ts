import { serveStatic } from "hono/bun";
import type { ViteDevServer } from "vite";
import { createServer as createViteServer } from "vite";
import { Hono } from "hono";
import { Database } from "bun:sqlite";

type Mode = "development" | "production";
const app = new Hono();

const mode: Mode =
  process.env.NODE_ENV === "production" ? "production" : "development";

// ─── Database ───────────────────────────────────────────────
const DB_PATH = "/home/workspace/nexxa_incidents.db";

function getDb() {
  return new Database(DB_PATH, { create: true });
}

function initDb() {
  const db = getDb();
  db.run(`
    CREATE TABLE IF NOT EXISTS incidents (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      date         TEXT,
      description  TEXT,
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
  return db;
}

try { initDb(); } catch {}

// ─── Helpers ────────────────────────────────────────────────
function parseIncident(row: any) {
  return {
    id: row.id,
    date: row.date || "",
    description: row.description || "",
    severity: row.severity || "P3",
    module: row.module || "",
    impact: row.impact || "",
    owner: row.owner || "",
    response_time: row.response_time || 0,
    resolution_time: row.resolution_time || 0,
    sla_met: row.sla_met || "",
    escalation_summary: row.escalation_summary || "",
    notes: row.notes || "",
    status: row.status || "open",
    client_notified: row.client_notified ?? 0,
    created_at: row.created_at || "",
    last_escalation: row.last_escalation || "",
    resolved_at: row.resolved_at || "",
  };
}

const SLA = {
  P1: { targetResponse: 15, maxResponse: 30, targetResolution: 120, maxResolution: 240 },
  P2: { targetResponse: 60, maxResponse: 120, targetResolution: 240, maxResolution: 480 },
  P3: { targetResponse: 240, maxResponse: 480, targetResolution: 1440, maxResolution: 4320 },
  P4: { targetResponse: 2880, maxResponse: 5760, targetResolution: 4320, maxResolution: 10080 },
};

function checkSLA(sev: string, respTime: number, resTime: number) {
  const s = SLA[sev as keyof typeof SLA] || SLA.P3;
  if (resTime > s.maxResolution) return "missed";
  if (resTime <= s.targetResolution) return "met";
  return "at_risk";
}

// ─── API Routes ─────────────────────────────────────────────

// GET /api/incidents
app.get("/api/incidents", (c) => {
  const db = getDb();
  const rows = db.query("SELECT * FROM incidents ORDER BY id DESC LIMIT 100").all();
  return c.json({ incidents: rows.map(parseIncident) });
});

// GET /api/incidents/:id
app.get("/api/incidents/:id", (c) => {
  const id = c.req.param("id");
  const db = getDb();
  const row = db.query("SELECT * FROM incidents WHERE id = ?").get(id);
  if (!row) return c.json({ error: "Not found" }, 404);
  return c.json({ incident: parseIncident(row) });
});

// POST /api/incidents
app.post("/api/incidents", async (c) => {
  const body = await c.req.json();
  const db = getDb();
  const now = new Date().toISOString().split("T")[0];
  const stmt = db.prepare(`
    INSERT INTO incidents (date, description, severity, module, impact, owner, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'open', datetime('now'))
  `);
  const result = stmt.run(
    body.date || now,
    body.description || "",
    body.severity || "P3",
    body.module || "",
    body.impact || "",
    body.owner || ""
  );
  const incident = db.query("SELECT * FROM incidents WHERE id = ?").get(result.lastInsertRowid);
  return c.json({ incident: parseIncident(incident) }, 201);
});

// PATCH /api/incidents/:id/escalate
app.patch("/api/incidents/:id/escalate", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const db = getDb();
  const existing = db.query("SELECT * FROM incidents WHERE id = ?").get(id) as any;
  if (!existing) return c.json({ error: "Not found" }, 404);

  const escalationNote = body.note || "";
  const timestamp = new Date().toISOString();
  const prevSummary = existing.escalation_summary || "";

  db.prepare(`UPDATE incidents SET status = 'escalated', last_escalation = ?, escalation_summary = ? WHERE id = ?`)
    .run(timestamp, prevSummary + (prevSummary ? " | " : "") + `[${timestamp.split("T")[0]}] ${escalationNote}`, id);

  const updated = db.query("SELECT * FROM incidents WHERE id = ?").get(id);
  return c.json({ incident: parseIncident(updated) });
});

// PATCH /api/incidents/:id
app.patch("/api/incidents/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const db = getDb();
  const existing = db.query("SELECT * FROM incidents WHERE id = ?").get(id) as any;
  if (!existing) return c.json({ error: "Not found" }, 404);

  const resolved_at = body.status === "resolved" && existing.status !== "resolved"
    ? new Date().toISOString()
    : existing.resolved_at;

  const now = Date.now();
  const created = new Date(existing.created_at).getTime();
  const response_time = body.response_time != null
    ? body.response_time
    : (existing.response_time || Math.round((now - created) / 60000));

  const resolution_time = body.resolution_time != null
    ? body.resolution_time
    : (existing.resolution_time || 0);

  const sla_met = checkSLA(
    body.severity || existing.severity,
    response_time,
    body.status === "resolved" ? resolution_time : 0
  );

  db.prepare(`
    UPDATE incidents SET
      description = ?, severity = ?, module = ?, impact = ?, owner = ?,
      response_time = ?, resolution_time = ?, sla_met = ?,
      status = ?, notes = ?, escalation_summary = ?,
      resolved_at = ?, last_escalation = ?, client_notified = ?
    WHERE id = ?
  `).run(
    body.description ?? existing.description,
    body.severity ?? existing.severity,
    body.module ?? existing.module,
    body.impact ?? existing.impact,
    body.owner ?? existing.owner,
    response_time,
    resolution_time,
    sla_met,
    body.status ?? existing.status,
    body.notes ?? existing.notes,
    body.escalation_summary ?? existing.escalation_summary,
    resolved_at,
    body.last_escalation ?? existing.last_escalation,
    body.client_notified ?? existing.client_notified,
    id
  );

  const updated = db.query("SELECT * FROM incidents WHERE id = ?").get(id);
  return c.json({ incident: parseIncident(updated) });
});

// DELETE /api/incidents/:id
app.delete("/api/incidents/:id", (c) => {
  const id = c.req.param("id");
  const db = getDb();
  db.prepare("DELETE FROM incidents WHERE id = ?").run(id);
  return c.json({ ok: true });
});

// GET /api/analytics/summary
app.get("/api/analytics/summary", (c) => {
  const db = getDb();
  const incidents = db.query("SELECT * FROM incidents ORDER BY id DESC").all() as any[];

  const total = incidents.length;
  const open = incidents.filter(i => i.status === "open").length;
  const resolved = incidents.filter(i => i.status === "resolved").length;
  const escalated = incidents.filter(i => i.status === "escalated").length;

  const slaMet = incidents.filter(i => i.sla_met === "met").length;
  const slaMissed = incidents.filter(i => i.sla_met === "missed").length;
  const slaAtRisk = incidents.filter(i => i.sla_met === "at_risk").length;

  const severityCounts = { P1: 0, P2: 0, P3: 0, P4: 0 };
  incidents.forEach(i => {
    if (severityCounts[i.severity as keyof typeof severityCounts] !== undefined)
      severityCounts[i.severity as keyof typeof severityCounts]++;
  });

  const resolvedIncidents = incidents.filter(i => i.status === "resolved" && i.resolution_time > 0);
  const avgMTTR = resolvedIncidents.length > 0
    ? Math.round(resolvedIncidents.reduce((s, i) => s + (i.resolution_time || 0), 0) / resolvedIncidents.length)
    : 0;

  const today = new Date().toISOString().split("T")[0];
  const createdToday = incidents.filter(i => i.date === today).length;

  const recentActivity = incidents.slice(0, 5).map(i => ({
    id: i.id,
    description: i.description,
    severity: i.severity,
    status: i.status,
    date: i.date,
  }));

  return c.json({
    total, open, resolved, escalated,
    sla_met: { met: slaMet, missed: slaMissed, at_risk: slaAtRisk },
    severity_counts: severityCounts,
    avg_mttr_minutes: avgMTTR,
    created_today: createdToday,
    recent_activity: recentActivity,
  });
});

// GET /api/analytics/mttr
app.get("/api/analytics/mttr", (c) => {
  const db = getDb();
  const days = parseInt(c.req.query("days") || "30");
  const since = new Date(Date.now() - days * 86400000).toISOString().split("T")[0];

  const rows = db.query(`
    SELECT id, date, severity, resolution_time, status
    FROM incidents
    WHERE status = 'resolved' AND resolution_time > 0 AND date >= ?
    ORDER BY date ASC
  `).all(since) as any[];

  const byDay: Record<string, number[]> = {};
  rows.forEach(r => {
    if (!byDay[r.date]) byDay[r.date] = [];
    byDay[r.date].push(r.resolution_time);
  });

  const trend = Object.entries(byDay).map(([date, times]) => ({
    date,
    avg_mttr: Math.round(times.reduce((a, b) => a + b, 0) / times.length),
    count: times.length,
  }));

  const bySeverity: Record<string, { count: number; total: number }> = {};
  rows.forEach(r => {
    if (!bySeverity[r.severity]) bySeverity[r.severity] = { count: 0, total: 0 };
    bySeverity[r.severity].count++;
    bySeverity[r.severity].total += r.resolution_time;
  });

  const mttrBySeverity = Object.entries(bySeverity).map(([sev, data]) => ({
    severity: sev,
    avg_mttr: Math.round(data.total / data.count),
    count: data.count,
  }));

  return c.json({ trend, by_severity: mttrBySeverity });
});

// GET /api/analytics/sla
app.get("/api/analytics/sla", (c) => {
  const db = getDb();
  const rows = db.query("SELECT * FROM incidents ORDER BY id DESC LIMIT 100").all() as any[];

  const total = rows.length;
  const met = rows.filter(r => r.sla_met === "met").length;
  const missed = rows.filter(r => r.sla_met === "missed").length;
  const at_risk = rows.filter(r => r.sla_met === "at_risk").length;
  const pending = rows.filter(r => !r.sla_met || r.status !== "resolved").length;

  const bySeverity: Record<string, { met: number; missed: number; at_risk: number; total: number }> = {};
  rows.forEach(r => {
    if (!bySeverity[r.severity]) bySeverity[r.severity] = { met: 0, missed: 0, at_risk: 0, total: 0 };
    bySeverity[r.severity].total++;
    if (r.sla_met === "met") bySeverity[r.severity].met++;
    else if (r.sla_met === "missed") bySeverity[r.severity].missed++;
    else if (r.sla_met === "at_risk") bySeverity[r.severity].at_risk++;
  });

  const compliance_rate = (total - pending) > 0 ? Math.round((met / (total - pending)) * 100) : 0;

  return c.json({
    overall: { total, met, missed, at_risk, pending, compliance_rate },
    by_severity: bySeverity,
    sla_windows: SLA,
  });
});

// GET /api/incidents/export — CSV export
app.get("/api/incidents/export", (c) => {
  const db = getDb();
  const rows = db.query("SELECT * FROM incidents ORDER BY id DESC").all() as any[];

  const headers = ["ID", "Date", "Description", "Severity", "Module", "Impact", "Owner", "Status", "Response Time (min)", "Resolution Time (min)", "SLA Met", "Client Notified", "Created At", "Resolved At", "Last Escalation"];
  const escape = (v: string) => `"${(v ?? "").toString().replace(/"/g, '""')}"`;
  const row = (r: any) =>
    [r.id, r.date, r.description, r.severity, r.module, r.impact, r.owner, r.status, r.response_time, r.resolution_time, r.sla_met, r.client_notified ? "Yes" : "No", r.created_at, r.resolved_at, r.last_escalation]
      .map(v => escape(String(v)))
      .join(",");

  const csv = [headers.join(","), ...rows.map(row)].join("\n");

  return c.newResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="incidents-${new Date().toISOString().split("T")[0]}.csv"`,
    },
  });
});

// POST /api/incidents/:id/notify — notify client via email (uses Zo Gmail tool via Ask API)
app.post("/api/incidents/:id/notify", async (c) => {
  const id = c.req.param("id");
  const db = getDb();
  const incident = db.query("SELECT * FROM incidents WHERE id = ?").get(id) as any;
  if (!incident) return c.json({ error: "Not found" }, 404);

  const body = await c.req.json().catch(() => ({}));
  const toEmail = body.to || "fadipemoyinoluwa2016@gmail.com";
  const subject = body.subject || `Incident Update: ${incident.severity} - ${incident.description}`;
  const message = body.message || `Incident ${incident.severity} (${incident.module || "No module"}) has been logged and is being worked on. Owner: ${incident.owner || "Unassigned"}. Status: ${incident.status}.`;

  const htmlBody = `<p>${message.replace(/\n/g, "<br>")}</p><p style="color:#64748b;font-size:12px">Nexxa Ops — Incident #${incident.id}</p>`;

  try {
    const zoToken = process.env.ZO_CLIENT_IDENTITY_TOKEN || process.env.ZO_API_KEY;
    if (!zoToken) throw new Error("No Zo API token available");

    const askRes = await fetch("https://api.zo.computer/zo/ask", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${zoToken}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        input: `Send an email with the following details using the Gmail tool:

- To: ${toEmail}
- Subject: ${subject}
- Body (HTML): ${htmlBody}

Use the gmail-send-email tool to send this email. Return a brief confirmation message saying "Email sent successfully" or describe any error that occurred.`,
        model_name: "vercel:minimax/minimax-m2.7",
      }),
    });

    const askData = await askRes.json() as any;
    if (!askRes.ok) {
      throw new Error((askData?.error) || `Zo API error: ${askRes.status}`);
    }

    // Mark client as notified
    db.prepare("UPDATE incidents SET client_notified = 1 WHERE id = ?").run(id);

    return c.json({ ok: true, notified: true, zo_response: askData?.output });
  } catch (err: any) {
    console.error("Notify error:", err.message);
    return c.json({ ok: false, error: "Failed to send email", detail: err.message }, 500);
  }
});

// ─── Mode Setup ─────────────────────────────────────────────
if (mode === "production") {
  configureProduction(app);
} else {
  await configureDevelopment(app);
}

const port = process.env.PORT
  ? parseInt(process.env.PORT, 10)
  : mode === "production"
    ? 3000
    : 3000;

export default { fetch: app.fetch, port, idleTimeout: 255 };

// ─── Production ─────────────────────────────────────────────
function configureProduction(app: Hono) {
  app.use("/assets/*", serveStatic({ root: "./dist" }));
  app.get("/favicon.ico", (c) => c.redirect("/favicon.svg", 302));
  app.use(async (c, next) => {
    if (c.req.method !== "GET") return next();
    const path = c.req.path;
    if (path.startsWith("/api/") || path.startsWith("/assets/")) return next();
    const file = Bun.file(`./dist${path}`);
    if (await file.exists()) {
      const stat = await file.stat();
      if (stat && !stat.isDirectory()) return new Response(file);
    }
    return serveStatic({ path: "./dist/index.html" })(c, next);
  });
}

// ─── Development ────────────────────────────────────────────
async function configureDevelopment(app: Hono): Promise<ViteDevServer> {
  const vite = await createViteServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });

  app.use("*", async (c, next) => {
    if (c.req.path.startsWith("/api/")) return next();
    if (c.req.path === "/favicon.ico") return c.redirect("/favicon.svg", 302);

    const url = c.req.path;
    try {
      if (url === "/" || url === "/index.html") {
        let template = await Bun.file("./index.html").text();
        template = await vite.transformIndexHtml(url, template);
        return c.html(template, { headers: { "Cache-Control": "no-store" } });
      }
      const publicFile = Bun.file(`./public${url}`);
      if (await publicFile.exists()) {
        const stat = await publicFile.stat();
        if (stat && !stat.isDirectory()) {
          return new Response(publicFile, { headers: { "Cache-Control": "no-store" } });
        }
      }
      const result = await vite.transformRequest(url).catch(() => null);
      if (result) {
        return new Response(result.code, {
          headers: { "Content-Type": "application/javascript", "Cache-Control": "no-store" },
        });
      }
      let template = await Bun.file("./index.html").text();
      template = await vite.transformIndexHtml("/", template);
      return c.html(template, { headers: { "Cache-Control": "no-store" } });
    } catch (err) {
      vite.ssrFixStacktrace(err as Error);
      console.error(err);
      return c.text("Internal Server Error", 500);
    }
  });

  return vite;
}
