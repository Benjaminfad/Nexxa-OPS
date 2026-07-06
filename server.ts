import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import type { ViteDevServer } from "vite";
import { createServer as createViteServer } from "vite";
import {
  createIncident,
  deleteIncident,
  escalateIncident,
  exportIncidentsCsv,
  getIncident,
  getMttrAnalytics,
  getSlaAnalytics,
  getSummaryAnalytics,
  initDb,
  listIncidents,
  updateIncident,
} from "./backend-lib/incidents-service";

type Mode = "development" | "production";

const app = new Hono();
const mode: Mode =
  process.env.NODE_ENV === "production" ? "production" : "development";

try {
  initDb();
} catch (error) {
  console.error("Failed to initialise database:", error);
}

app.get("/api/incidents", (c) => {
  return c.json({ incidents: listIncidents() });
});

app.get("/api/incidents/:id", (c) => {
  const incident = getIncident(c.req.param("id"));
  if (!incident) return c.json({ error: "Not found" }, 404);
  return c.json({ incident });
});

app.post("/api/incidents", async (c) => {
  const body = await c.req.json();
  const incident = createIncident(body);
  return c.json({ incident }, 201);
});

app.patch("/api/incidents/:id/escalate", async (c) => {
  const incident = escalateIncident(c.req.param("id"), (await c.req.json()).note || "");
  if (!incident) return c.json({ error: "Not found" }, 404);
  return c.json({ incident });
});

app.patch("/api/incidents/:id", async (c) => {
  const incident = updateIncident(c.req.param("id"), await c.req.json());
  if (!incident) return c.json({ error: "Not found" }, 404);
  return c.json({ incident });
});

app.delete("/api/incidents/:id", (c) => {
  deleteIncident(c.req.param("id"));
  return c.json({ ok: true });
});

app.get("/api/analytics/summary", (c) => {
  return c.json(getSummaryAnalytics(c.req.query("start"), c.req.query("end")));
});

app.get("/api/analytics/mttr", (c) => {
  const days = parseInt(c.req.query("days") || "30", 10);
  return c.json(getMttrAnalytics(days, c.req.query("start"), c.req.query("end")));
});

app.get("/api/analytics/sla", (c) => {
  return c.json(getSlaAnalytics(c.req.query("start"), c.req.query("end")));
});

app.get("/api/incidents/export", (c) => {
  const csv = exportIncidentsCsv();

  return c.newResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="incidents-${new Date().toISOString().split("T")[0]}.csv"`,
    },
  });
});

app.post("/api/incidents/:id/notify", async (c) => {
  const incident = getIncident(c.req.param("id"));
  if (!incident) return c.json({ error: "Not found" }, 404);

  const body = await c.req.json().catch(() => ({}));
  const toEmail = body.to || "fadipemoyinoluwa2016@gmail.com";
  const subject = body.subject || `Incident Update: ${incident.category} ${incident.severity} - ${incident.description}`;
  const message = body.message ||
    `${incident.category === "requests" ? "Request" : "Issue"} ${incident.severity} (${incident.module || "No module"}) has been logged and is being worked on. Owner: ${incident.owner || "Unassigned"}. Status: ${incident.status}.`;
  const htmlBody = `<p>${message.replace(/\n/g, "<br>")}</p><p style="color:#64748b;font-size:12px">Nexxa Ops - Incident #${incident.id}</p>`;

  try {
    const zoToken = process.env.ZO_CLIENT_IDENTITY_TOKEN || process.env.ZO_API_KEY;
    if (!zoToken) {
      return c.json({
        ok: false,
        error: "Client notification is disabled locally until ZO_CLIENT_IDENTITY_TOKEN is configured",
      }, 503);
    }

    const askRes = await fetch("https://api.zo.computer/zo/ask", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${zoToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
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
      throw new Error(askData?.error || `Zo API error: ${askRes.status}`);
    }

    updateIncident(String(incident.id), { client_notified: 1 });
    return c.json({ ok: true, notified: true, zo_response: askData?.output });
  } catch (error: any) {
    console.error("Notify error:", error.message);
    return c.json({ ok: false, error: "Failed to send email", detail: error.message }, 500);
  }
});

if (mode === "production") {
  configureProduction(app);
} else {
  await configureDevelopment(app);
}

const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

export default { fetch: app.fetch, port, idleTimeout: 255 };

function configureProduction(app: Hono) {
  app.use("/assets/*", serveStatic({ root: "./dist" }));
  app.get("/favicon.ico", (c) => c.redirect("/favicon.svg", 302));
  app.use(async (c, next) => {
    if (c.req.method !== "GET") return next();
    const requestPath = c.req.path;
    if (requestPath.startsWith("/api/") || requestPath.startsWith("/assets/")) return next();

    const file = Bun.file(`./dist${requestPath}`);
    if (await file.exists()) {
      const stat = await file.stat();
      if (stat && !stat.isDirectory()) return new Response(file);
    }

    return serveStatic({ path: "./dist/index.html" })(c, next);
  });
}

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
          headers: {
            "Content-Type": "application/javascript",
            "Cache-Control": "no-store",
          },
        });
      }

      let template = await Bun.file("./index.html").text();
      template = await vite.transformIndexHtml("/", template);
      return c.html(template, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      vite.ssrFixStacktrace(error as Error);
      console.error(error);
      return c.text("Internal Server Error", 500);
    }
  });

  return vite;
}
