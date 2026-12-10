// Brandestiny client-brief API.
// Zero-dependency Node server (node:http + node:sqlite). nginx proxies /api/* here.
//
// Env:
//   BRIEFS_API_PORT (default 8787) — deliberately not PORT: hosts like Coolify set PORT for the web server
//   DATA_DIR        (default ./.data) — SQLite lives here; mount a persistent volume in production
//   ADMIN_PASSWORD  required to sign in to /admin
//   SESSION_SECRET  optional; generated and stored in the database when unset
//   COOKIE_SECURE   "1" forces the Secure cookie flag (otherwise inferred from X-Forwarded-Proto)
//   FLOW_INTAKE_URL     optional; full Flow app intake URL. With FLOW_INTAKE_SECRET, briefs are sent to the Flow app
//   FLOW_INTAKE_SECRET  optional; shared HMAC secret (same value as BRANDESTINY_INTAKE_SECRET in the Flow app)
//   PUBLIC_SITE_URL     optional; e.g. https://brandestiny.co, used for the admin link sent to the Flow app

import http from "node:http";
import crypto from "node:crypto";
import path from "node:path";
import { openDatabase, getSeedFlow, getSetting, randomToken } from "./db.mjs";
import { formatValue, normalizeFlow, normalizeSubmission, visibleFieldIds, CATEGORIES, ICONS } from "./schema.mjs";
import { isFlowAppSyncEnabled, kick as kickFlowAppSync, startFlowAppSync } from "./flowAppSync.mjs";

const PORT = Number(process.env.BRIEFS_API_PORT) || 8787;
const DATA_DIR = path.resolve(process.env.DATA_DIR || ".data");
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
const SESSION_COOKIE = "bd_admin";
const SESSION_DAYS = 7;
const MAX_BODY = 512 * 1024;
const STATUSES = ["new", "in_review", "in_progress", "done", "archived"];

const db = openDatabase(DATA_DIR);
const sessionSecret = process.env.SESSION_SECRET || getSetting(db, "session_secret", () => randomToken(48));
startFlowAppSync(db);

if (!ADMIN_PASSWORD) {
  console.warn("[briefs-api] ADMIN_PASSWORD is not set: the admin panel is locked until it is configured.");
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const send = (res, status, body, headers = {}) => {
  const payload = body === undefined ? "" : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
    ...headers,
  });
  res.end(payload);
};

const readJson = (req) =>
  new Promise((resolve, reject) => {
    const type = req.headers["content-type"] || "";
    if (!type.startsWith("application/json")) {
      reject(new HttpError(415, "Expected a JSON body"));
      return;
    }
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new HttpError(413, "Request is too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch {
        reject(new HttpError(400, "Invalid JSON"));
      }
    });
    req.on("error", reject);
  });

const clientIp = (req) =>
  String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "")
    .split(",")[0]
    .trim();

const parseCookies = (req) =>
  Object.fromEntries(
    (req.headers.cookie || "")
      .split(";")
      .map((part) => part.trim().split("="))
      .filter(([key]) => key)
      .map(([key, ...rest]) => [key, decodeURIComponent(rest.join("="))]),
  );

// Simple in-memory sliding-window rate limiter.
const buckets = new Map();
const rateLimit = (key, limit, windowMs) => {
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((time) => now - time < windowMs);
  if (hits.length >= limit) throw new HttpError(429, "Too many requests. Please try again later.");
  hits.push(now);
  buckets.set(key, hits);
};
setInterval(() => {
  const now = Date.now();
  for (const [key, hits] of buckets) {
    if (hits.every((time) => now - time > 60 * 60 * 1000)) buckets.delete(key);
  }
}, 10 * 60 * 1000).unref();

// ---------------------------------------------------------------------------
// Admin sessions (stateless HMAC-signed cookie)
// ---------------------------------------------------------------------------

const passwordFingerprint = () =>
  crypto.createHash("sha256").update(`fp:${ADMIN_PASSWORD}`).digest("base64url").slice(0, 12);

const sign = (payload) => crypto.createHmac("sha256", sessionSecret).update(payload).digest("base64url");

const createSessionToken = () => {
  const payload = Buffer.from(
    JSON.stringify({ exp: Date.now() + SESSION_DAYS * 86400000, fp: passwordFingerprint() }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
};

const isAdmin = (req) => {
  if (!ADMIN_PASSWORD) return false;
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data.exp > Date.now() && data.fp === passwordFingerprint();
  } catch {
    return false;
  }
};

const isSecureRequest = (req) =>
  process.env.COOKIE_SECURE === "1" || String(req.headers["x-forwarded-proto"] || "").includes("https");

const sessionCookie = (req, value, maxAgeSeconds) =>
  [
    `${SESSION_COOKIE}=${value}`,
    "Path=/api",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAgeSeconds}`,
    isSecureRequest(req) ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");

const passwordMatches = (candidate) => {
  const a = crypto.createHash("sha256").update(String(candidate)).digest();
  const b = crypto.createHash("sha256").update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
};

// ---------------------------------------------------------------------------
// Data helpers
// ---------------------------------------------------------------------------

const rowToFlow = (row) => ({
  ...JSON.parse(row.definition),
  published: Boolean(row.published),
  sortOrder: row.sort_order,
  updatedAt: row.updated_at,
});

const getFlowRow = (id) => db.prepare("SELECT * FROM flows WHERE id = ?").get(id);

const listFlows = ({ publishedOnly }) =>
  db
    .prepare(`SELECT * FROM flows ${publishedOnly ? "WHERE published = 1" : ""} ORDER BY sort_order, created_at`)
    .all()
    .map(rowToFlow);

const flowSummary = (flow) => ({
  id: flow.id,
  title: flow.title,
  tagline: flow.tagline,
  category: flow.category,
  icon: flow.icon,
  estimatedMinutes: flow.estimatedMinutes,
  stepCount: flow.steps.length,
  questionCount: flow.steps.reduce((sum, step) => sum + step.fields.filter((f) => f.type !== "info").length, 0),
});

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const createReference = (flowId) => {
  const parts = flowId.split("-").filter(Boolean);
  const prefix = (parts.length > 1 ? parts.map((p) => p[0]).join("") : flowId.slice(0, 3)).toUpperCase().slice(0, 4);
  const exists = db.prepare("SELECT 1 FROM submissions WHERE reference = ?");
  for (;;) {
    const bytes = crypto.randomBytes(5);
    const code = Array.from(bytes, (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("");
    const reference = `BD-${prefix}-${code}`;
    if (!exists.get(reference)) return reference;
  }
};

const syncToJson = (row) => ({
  status: row.sync_status,
  attempts: row.sync_attempts,
  error: row.sync_error,
  docUrl: row.sync_doc_url,
  taskUrl: row.sync_task_url,
  syncedAt: row.synced_at,
  nextAt: row.sync_next_at,
});

const submissionToJson = (row, { full }) => {
  const base = {
    id: row.id,
    reference: row.reference,
    flowId: row.flow_id,
    flowTitle: row.flow_title,
    status: row.status,
    client: {
      name: row.client_name,
      email: row.client_email,
      company: row.client_company,
      phone: row.client_phone,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    sync: syncToJson(row),
  };
  if (!full) return base;
  return {
    ...base,
    flow: JSON.parse(row.flow_snapshot),
    answers: JSON.parse(row.answers),
    notes: row.notes,
    internalNotes: row.internal_notes,
    durationSeconds: row.duration_seconds,
    userAgent: row.user_agent,
  };
};

const csvCell = (value) => {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text; // neutralise spreadsheet formulas
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

const routes = [];
const route = (method, pattern, handler, { admin = false } = {}) => {
  const keys = [];
  const regex = new RegExp(
    `^${pattern.replace(/:([a-zA-Z]+)/g, (_, key) => {
      keys.push(key);
      return "([^/]+)";
    })}$`,
  );
  routes.push({ method, regex, keys, handler, admin });
};

route("GET", "/api/health", () => ({ ok: true }));

// ---- Public -------------------------------------------------------------

route("GET", "/api/flows", () => ({ flows: listFlows({ publishedOnly: true }).map(flowSummary) }));

route("GET", "/api/flows/:id", ({ req, params }) => {
  const row = getFlowRow(params.id);
  if (!row) throw new HttpError(404, "This form doesn't exist");
  if (!row.published && !isAdmin(req)) throw new HttpError(404, "This form is not available");
  return { flow: rowToFlow(row), preview: !row.published };
});

route("POST", "/api/submissions", async ({ req }) => {
  const ip = clientIp(req);
  rateLimit(`submit:${ip}`, 8, 60 * 60 * 1000);
  const body = await readJson(req);

  // Honeypot: real visitors never see or fill the "website" field.
  if (typeof body.website === "string" && body.website.trim()) {
    return { ok: true, reference: "BD-THANKS" };
  }

  const row = getFlowRow(String(body.flowId || ""));
  if (!row || !row.published) throw new HttpError(404, "This form is not available");
  const flow = rowToFlow(row);
  const { contact, answers, notes } = normalizeSubmission(flow, body);

  const startedAt = Number(body.startedAt);
  const duration =
    Number.isFinite(startedAt) && startedAt > 0 ? Math.max(0, Math.round((Date.now() - startedAt) / 1000)) : null;

  const id = crypto.randomUUID();
  const reference = createReference(flow.id);
  const now = new Date().toISOString();
  const { published, sortOrder, updatedAt, ...snapshot } = flow;

  db.prepare(
    `INSERT INTO submissions (id, reference, flow_id, flow_title, flow_snapshot, client_name, client_email,
       client_company, client_phone, answers, notes, duration_seconds, user_agent, created_at, updated_at, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    reference,
    flow.id,
    flow.title,
    JSON.stringify(snapshot),
    contact.name,
    contact.email,
    contact.company,
    contact.phone,
    JSON.stringify(answers),
    notes,
    duration,
    String(req.headers["user-agent"] || "").slice(0, 300),
    now,
    now,
    isFlowAppSyncEnabled() ? "pending" : "",
  );

  // Delivery to the Flow app happens in the background; the visitor never waits for it.
  kickFlowAppSync();

  return { ok: true, id, reference };
});

// ---- Admin auth -----------------------------------------------------------

route("POST", "/api/admin/login", async ({ req, res }) => {
  if (!ADMIN_PASSWORD) throw new HttpError(503, "Admin access is not configured. Set ADMIN_PASSWORD on the server.");
  rateLimit(`login:${clientIp(req)}`, 10, 15 * 60 * 1000);
  const body = await readJson(req);
  if (!passwordMatches(body.password || "")) throw new HttpError(401, "Incorrect password");
  res.setHeader("Set-Cookie", sessionCookie(req, createSessionToken(), SESSION_DAYS * 86400));
  return { ok: true };
});

route("POST", "/api/admin/logout", ({ req, res }) => {
  res.setHeader("Set-Cookie", sessionCookie(req, "", 0));
  return { ok: true };
});

route("GET", "/api/admin/me", ({ req }) => ({ authenticated: isAdmin(req), configured: Boolean(ADMIN_PASSWORD) }));

// ---- Admin: dashboard -----------------------------------------------------

route(
  "GET",
  "/api/admin/stats",
  () => {
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const count = (sql, ...args) => db.prepare(sql).get(...args).n;
    const byFlow = db
      .prepare("SELECT flow_id AS flowId, flow_title AS flowTitle, COUNT(*) AS n FROM submissions WHERE status != 'archived' GROUP BY flow_id ORDER BY n DESC")
      .all()
      .map((row) => ({ flowId: row.flowId, flowTitle: row.flowTitle, count: row.n }));
    const recent = db
      .prepare("SELECT * FROM submissions WHERE status != 'archived' ORDER BY created_at DESC LIMIT 6")
      .all()
      .map((row) => submissionToJson(row, { full: false }));
    return {
      total: count("SELECT COUNT(*) AS n FROM submissions WHERE status != 'archived'"),
      new: count("SELECT COUNT(*) AS n FROM submissions WHERE status = 'new'"),
      inProgress: count("SELECT COUNT(*) AS n FROM submissions WHERE status IN ('in_review', 'in_progress')"),
      lastWeek: count("SELECT COUNT(*) AS n FROM submissions WHERE created_at >= ?", since),
      liveForms: count("SELECT COUNT(*) AS n FROM flows WHERE published = 1"),
      totalForms: count("SELECT COUNT(*) AS n FROM flows"),
      syncFailed: count("SELECT COUNT(*) AS n FROM submissions WHERE sync_status = 'failed'"),
      byFlow,
      recent,
    };
  },
  { admin: true },
);

// ---- Admin: submissions ---------------------------------------------------

const submissionFilters = (query) => {
  const where = [];
  const args = [];
  const flow = query.get("flow");
  const status = query.get("status");
  const q = (query.get("q") || "").trim();
  if (flow) {
    where.push("flow_id = ?");
    args.push(flow);
  }
  if (status && STATUSES.includes(status)) {
    where.push("status = ?");
    args.push(status);
  } else if (status !== "all") {
    where.push("status != 'archived'");
  }
  if (q) {
    where.push("(client_name LIKE ? OR client_email LIKE ? OR client_company LIKE ? OR reference LIKE ?)");
    const like = `%${q.replaceAll("%", "").replaceAll("_", "")}%`;
    args.push(like, like, like, like);
  }
  return { sql: where.length ? `WHERE ${where.join(" AND ")}` : "", args };
};

route(
  "GET",
  "/api/admin/submissions",
  ({ query }) => {
    const { sql, args } = submissionFilters(query);
    const pageSize = Math.min(Math.max(Number(query.get("pageSize")) || 25, 1), 100);
    const page = Math.max(Number(query.get("page")) || 1, 1);
    const total = db.prepare(`SELECT COUNT(*) AS n FROM submissions ${sql}`).get(...args).n;
    const items = db
      .prepare(`SELECT * FROM submissions ${sql} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
      .all(...args, pageSize, (page - 1) * pageSize)
      .map((row) => submissionToJson(row, { full: false }));
    const counts = Object.fromEntries(
      db
        .prepare("SELECT status, COUNT(*) AS n FROM submissions GROUP BY status")
        .all()
        .map((row) => [row.status, row.n]),
    );
    return { items, total, page, pageSize, counts };
  },
  { admin: true },
);

route(
  "GET",
  "/api/admin/submissions/export.csv",
  ({ query, res }) => {
    const { sql, args } = submissionFilters(query);
    const rows = db.prepare(`SELECT * FROM submissions ${sql} ORDER BY created_at DESC`).all(...args);
    const flowId = query.get("flow");
    const flow = flowId ? (getFlowRow(flowId) ? rowToFlow(getFlowRow(flowId)) : null) : null;
    const fields = flow ? flow.steps.flatMap((step) => step.fields.filter((f) => f.type !== "info")) : [];

    const header = ["Reference", "Submitted", "Form", "Status", "Name", "Email", "Company", "Phone"];
    if (flow) header.push(...fields.map((f) => f.label));
    else header.push("Answers");
    header.push("Additional notes", "Internal notes");

    const lines = [header.map(csvCell).join(",")];
    for (const row of rows) {
      const answers = JSON.parse(row.answers);
      const snapshot = JSON.parse(row.flow_snapshot);
      const cells = [
        row.reference,
        row.created_at,
        row.flow_title,
        row.status,
        row.client_name,
        row.client_email,
        row.client_company,
        row.client_phone,
      ];
      if (flow) {
        cells.push(...fields.map((f) => formatValue(f, answers)));
      } else {
        const visible = visibleFieldIds(snapshot, answers);
        cells.push(
          snapshot.steps
            .flatMap((step) => step.fields)
            .filter((f) => f.type !== "info" && visible.has(f.id))
            .map((f) => `${f.label}: ${formatValue(f, answers)}`)
            .filter((line) => !line.endsWith(": "))
            .join("\n"),
        );
      }
      cells.push(row.notes, row.internal_notes);
      lines.push(cells.map(csvCell).join(","));
    }

    const filename = `brandestiny-briefs${flowId ? `-${flowId}` : ""}-${new Date().toISOString().slice(0, 10)}.csv`;
    res.writeHead(200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    });
    res.end(`﻿${lines.join("\r\n")}`);
    return undefined;
  },
  { admin: true },
);

route(
  "GET",
  "/api/admin/submissions/:id",
  ({ params }) => {
    const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id);
    if (!row) throw new HttpError(404, "Submission not found");
    return { submission: submissionToJson(row, { full: true }) };
  },
  { admin: true },
);

route(
  "PATCH",
  "/api/admin/submissions/:id",
  async ({ req, params }) => {
    const body = await readJson(req);
    const row = db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id);
    if (!row) throw new HttpError(404, "Submission not found");
    const status = body.status === undefined ? row.status : String(body.status);
    if (!STATUSES.includes(status)) throw new HttpError(400, "Unknown status");
    const internalNotes =
      body.internalNotes === undefined ? row.internal_notes : String(body.internalNotes).slice(0, 20000);
    db.prepare("UPDATE submissions SET status = ?, internal_notes = ?, updated_at = ? WHERE id = ?").run(
      status,
      internalNotes,
      new Date().toISOString(),
      params.id,
    );
    const updated = db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id);
    return { submission: submissionToJson(updated, { full: true }) };
  },
  { admin: true },
);

route(
  "POST",
  "/api/admin/submissions/:id/sync",
  ({ params }) => {
    if (!isFlowAppSyncEnabled()) {
      throw new HttpError(503, "Sending to Flow is not configured. Set FLOW_INTAKE_URL and FLOW_INTAKE_SECRET on the server.");
    }
    const result = db
      .prepare(
        "UPDATE submissions SET sync_status = 'pending', sync_attempts = 0, sync_next_at = NULL, sync_error = '' WHERE id = ?",
      )
      .run(params.id);
    if (!result.changes) throw new HttpError(404, "Submission not found");
    kickFlowAppSync();
    return { sync: syncToJson(db.prepare("SELECT * FROM submissions WHERE id = ?").get(params.id)) };
  },
  { admin: true },
);

route(
  "DELETE",
  "/api/admin/submissions/:id",
  ({ params }) => {
    const result = db.prepare("DELETE FROM submissions WHERE id = ?").run(params.id);
    if (!result.changes) throw new HttpError(404, "Submission not found");
    return { ok: true };
  },
  { admin: true },
);

// ---- Admin: flows -----------------------------------------------------------

route(
  "GET",
  "/api/admin/flows",
  () => {
    const counts = Object.fromEntries(
      db
        .prepare("SELECT flow_id, COUNT(*) AS n FROM submissions GROUP BY flow_id")
        .all()
        .map((row) => [row.flow_id, row.n]),
    );
    return {
      flows: listFlows({ publishedOnly: false }).map((flow) => ({
        ...flowSummary(flow),
        published: flow.published,
        updatedAt: flow.updatedAt,
        submissions: counts[flow.id] || 0,
        isDefault: Boolean(getSeedFlow(flow.id)),
      })),
      meta: { categories: CATEGORIES, icons: ICONS },
    };
  },
  { admin: true },
);

route(
  "GET",
  "/api/admin/flows/:id",
  ({ params }) => {
    const row = getFlowRow(params.id);
    if (!row) throw new HttpError(404, "Form not found");
    return { flow: rowToFlow(row), isDefault: Boolean(getSeedFlow(params.id)), meta: { categories: CATEGORIES, icons: ICONS } };
  },
  { admin: true },
);

route(
  "POST",
  "/api/admin/flows",
  async ({ req }) => {
    const body = await readJson(req);
    const flow = normalizeFlow(body.flow);
    if (getFlowRow(flow.id)) throw new HttpError(409, `A form with the ID "${flow.id}" already exists`);
    const now = new Date().toISOString();
    const order = db.prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM flows").get().n;
    db.prepare(
      "INSERT INTO flows (id, definition, published, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(flow.id, JSON.stringify(flow), flow.published ? 1 : 0, order, now, now);
    return { flow: rowToFlow(getFlowRow(flow.id)) };
  },
  { admin: true },
);

route(
  "PUT",
  "/api/admin/flows/:id",
  async ({ req, params }) => {
    const row = getFlowRow(params.id);
    if (!row) throw new HttpError(404, "Form not found");
    const body = await readJson(req);
    const flow = normalizeFlow({ ...body.flow, id: params.id });
    db.prepare("UPDATE flows SET definition = ?, published = ?, updated_at = ? WHERE id = ?").run(
      JSON.stringify(flow),
      flow.published ? 1 : 0,
      new Date().toISOString(),
      params.id,
    );
    return { flow: rowToFlow(getFlowRow(params.id)) };
  },
  { admin: true },
);

route(
  "PATCH",
  "/api/admin/flows/:id",
  async ({ req, params }) => {
    const row = getFlowRow(params.id);
    if (!row) throw new HttpError(404, "Form not found");
    const body = await readJson(req);
    if (typeof body.published === "boolean") {
      const flow = { ...JSON.parse(row.definition), published: body.published };
      db.prepare("UPDATE flows SET definition = ?, published = ?, updated_at = ? WHERE id = ?").run(
        JSON.stringify(flow),
        body.published ? 1 : 0,
        new Date().toISOString(),
        params.id,
      );
    }
    return { flow: rowToFlow(getFlowRow(params.id)) };
  },
  { admin: true },
);

route(
  "POST",
  "/api/admin/flows/:id/reset",
  ({ params }) => {
    const seed = getSeedFlow(params.id);
    if (!seed) throw new HttpError(404, "This form has no default version");
    const row = getFlowRow(params.id);
    if (!row) throw new HttpError(404, "Form not found");
    const flow = { ...seed, published: Boolean(row.published) };
    db.prepare("UPDATE flows SET definition = ?, updated_at = ? WHERE id = ?").run(
      JSON.stringify(flow),
      new Date().toISOString(),
      params.id,
    );
    return { flow: rowToFlow(getFlowRow(params.id)) };
  },
  { admin: true },
);

route(
  "DELETE",
  "/api/admin/flows/:id",
  ({ params }) => {
    const result = db.prepare("DELETE FROM flows WHERE id = ?").run(params.id);
    if (!result.changes) throw new HttpError(404, "Form not found");
    return { ok: true };
  },
  { admin: true },
);

route(
  "POST",
  "/api/admin/flows-order",
  async ({ req }) => {
    const body = await readJson(req);
    if (!Array.isArray(body.ids)) throw new HttpError(400, "Expected a list of form IDs");
    const update = db.prepare("UPDATE flows SET sort_order = ? WHERE id = ?");
    body.ids.forEach((id, index) => update.run(index, String(id)));
    return { ok: true };
  },
  { admin: true },
);

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  const match = routes
    .map((r) => ({ r, m: r.method === req.method ? url.pathname.match(r.regex) : null }))
    .find(({ m }) => m);

  if (!match) {
    const pathExists = routes.some((r) => r.regex.test(url.pathname));
    send(res, pathExists ? 405 : 404, { error: pathExists ? "Method not allowed" : "Not found" });
    return;
  }

  const { r, m } = match;
  try {
    if (r.admin && !isAdmin(req)) throw new HttpError(401, "Please sign in");
    const params = Object.fromEntries(r.keys.map((key, i) => [key, decodeURIComponent(m[i + 1])]));
    const result = await r.handler({ req, res, params, query: url.searchParams });
    if (!res.headersSent) send(res, 200, result);
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500) console.error(`[briefs-api] ${req.method} ${url.pathname}`, error);
    if (!res.headersSent) send(res, status, { error: status >= 500 ? "Something went wrong" : error.message });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[briefs-api] listening on http://127.0.0.1:${PORT} (data: ${DATA_DIR})`);
});

const shutdown = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
