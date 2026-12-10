// Run with: node --test server/
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { openDatabase } from "./db.mjs";
import { buildPayload, signRequest, startFlowAppSync, stopFlowAppSync, tick } from "./flowAppSync.mjs";

const snapshot = {
  id: "website-design",
  title: "Website Design & Development",
  category: "Development",
  steps: [
    {
      id: "business",
      title: "About your business",
      description: "Help us understand who you are.",
      fields: [
        { id: "intro", type: "info", label: "A few quick questions" },
        { id: "industry", type: "choice", label: "What industry are you in?", options: [{ label: "Retail" }, { label: "Other" }] },
        {
          id: "goals",
          type: "multi",
          label: "Main goals for the site",
          options: [{ label: "Sell online" }, { label: "Other" }],
          allowOther: true,
        },
        {
          id: "shopPlatform",
          type: "text",
          label: "Which shop platform?",
          showIf: { field: "industry", op: "equals", value: "Hospitality" },
        },
        { id: "competitors", type: "list", label: "Competitors you like", columns: ["Site", "Why"] },
        {
          id: "palette",
          type: "colors",
          label: "Preferred colours",
          options: [
            { label: "Ocean", color: "#0E4D64" },
            { label: "Sand", color: "#E8D8C4" },
          ],
        },
        { id: "budget", type: "text", label: "Budget" },
      ],
    },
    {
      id: "extra",
      title: "Extras",
      fields: [{ id: "launch", type: "date", label: "Launch date" }],
    },
  ],
};

const answers = {
  industry: "Retail",
  goals: ["Sell online", "Other"],
  goals__other: "Book appointments",
  shopPlatform: "Shopify", // hidden by its condition
  competitors: [
    ["nike.com", "clean layout"],
    ["allbirds.com", "story"],
  ],
  palette: ["Ocean", "Sand"],
  budget: "",
};

const makeRow = (overrides = {}) => ({
  id: "6f1c9a2e-4b7d-4a0e-9c55-1d2b3c4d5e6f",
  reference: "BD-WD-7K3QX",
  flow_id: "website-design",
  flow_title: "Website Design & Development",
  flow_snapshot: JSON.stringify(snapshot),
  client_name: "Sara Khan",
  client_email: "sara@acme.com",
  client_company: "Acme Ltd",
  client_phone: "",
  answers: JSON.stringify(answers),
  notes: "We'd like to launch before March.",
  duration_seconds: 412,
  created_at: "2026-12-08T17:05:11.000Z",
  ...overrides,
});

test("buildPayload builds the contract body from the snapshot", () => {
  const payload = buildPayload(makeRow(), { publicSiteUrl: "https://brandestiny.co/" });
  assert.deepEqual(payload, {
    version: 1,
    source: "brandestiny",
    submission: {
      id: "6f1c9a2e-4b7d-4a0e-9c55-1d2b3c4d5e6f",
      reference: "BD-WD-7K3QX",
      submittedAt: "2026-12-08T17:05:11.000Z",
      durationSeconds: 412,
      adminUrl: "https://brandestiny.co/admin/submissions/6f1c9a2e-4b7d-4a0e-9c55-1d2b3c4d5e6f",
    },
    form: { id: "website-design", title: "Website Design & Development", category: "Development" },
    client: { name: "Sara Khan", email: "sara@acme.com", company: "Acme Ltd", phone: "" },
    sections: [
      {
        title: "About your business",
        description: "Help us understand who you are.",
        items: [
          { id: "industry", label: "What industry are you in?", type: "choice", value: "Retail" },
          { id: "goals", label: "Main goals for the site", type: "multi", value: "Sell online, Other: Book appointments" },
          { id: "competitors", label: "Competitors you like", type: "list", value: "nike.com — clean layout; allbirds.com — story" },
          { id: "palette", label: "Preferred colours", type: "colors", value: "Ocean (#0E4D64), Sand (#E8D8C4)" },
        ],
      },
    ],
    notes: "We'd like to launch before March.",
  });
});

test("buildPayload leaves out adminUrl without PUBLIC_SITE_URL and keeps a null duration", () => {
  const payload = buildPayload(makeRow({ duration_seconds: null }));
  assert.equal("adminUrl" in payload.submission, false);
  assert.equal(payload.submission.durationSeconds, null);
});

test("signRequest signs timestamp.body with HMAC-SHA256", () => {
  const body = JSON.stringify({ hello: "world" });
  const headers = signRequest("s3cret", body, 1765213511);
  assert.equal(headers["Content-Type"], "application/json");
  assert.equal(headers["X-Brandestiny-Timestamp"], "1765213511");
  const expected = crypto.createHmac("sha256", "s3cret").update(`1765213511.${body}`).digest("hex");
  assert.equal(headers["X-Brandestiny-Signature"], `sha256=${expected}`);
});

// ---------------------------------------------------------------------------
// Delivery and retries against a local stub of the Flow app
// ---------------------------------------------------------------------------

let dataDir;
let db;
let server;
let reply = { status: 200, body: {} };
let received = [];

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "bd-flow-sync-"));
  db = openDatabase(dataDir);
  server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      received.push({ headers: req.headers, body: Buffer.concat(chunks).toString("utf8") });
      res.writeHead(reply.status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(reply.body));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  process.env.FLOW_INTAKE_URL = `http://127.0.0.1:${server.address().port}/api/integrations/brandestiny/brief`;
  process.env.FLOW_INTAKE_SECRET = "test-secret";
  delete process.env.PUBLIC_SITE_URL;
  startFlowAppSync(db);
  stopFlowAppSync(); // tests drive tick() directly
});

after(async () => {
  stopFlowAppSync();
  await new Promise((resolve) => server.close(resolve));
  db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

beforeEach(() => {
  received = [];
  db.exec("DELETE FROM submissions");
  const row = makeRow();
  db.prepare(
    `INSERT INTO submissions (id, reference, flow_id, flow_title, flow_snapshot, client_name, client_email,
       client_company, client_phone, answers, notes, duration_seconds, created_at, updated_at, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
  ).run(
    row.id,
    row.reference,
    row.flow_id,
    row.flow_title,
    row.flow_snapshot,
    row.client_name,
    row.client_email,
    row.client_company,
    row.client_phone,
    row.answers,
    row.notes,
    row.duration_seconds,
    row.created_at,
    row.created_at,
  );
});

const current = () => db.prepare("SELECT * FROM submissions").get();

test("200 marks the brief sent and stores the links", async () => {
  reply = {
    status: 200,
    body: { ok: true, duplicate: false, briefId: "b1", docUrl: "https://flow.test/doc/1", taskUrl: "https://flow.test/task/1" },
  };
  await tick();
  const row = current();
  assert.equal(row.sync_status, "sent");
  assert.equal(row.sync_attempts, 1);
  assert.equal(row.sync_doc_url, "https://flow.test/doc/1");
  assert.equal(row.sync_task_url, "https://flow.test/task/1");
  assert.equal(row.sync_error, "");
  assert.ok(row.synced_at);

  assert.equal(received.length, 1);
  const { headers, body } = received[0];
  assert.equal(headers["x-brandestiny-delivery"], row.id);
  const expected = crypto
    .createHmac("sha256", "test-secret")
    .update(`${headers["x-brandestiny-timestamp"]}.${body}`)
    .digest("hex");
  assert.equal(headers["x-brandestiny-signature"], `sha256=${expected}`);
  assert.equal(JSON.parse(body).submission.reference, "BD-WD-7K3QX");
});

test("500 keeps the brief pending and retries in about a minute", async () => {
  reply = { status: 500, body: { ok: false, error: "boom" } };
  const before = Date.now();
  await tick();
  const row = current();
  assert.equal(row.sync_status, "pending");
  assert.equal(row.sync_attempts, 1);
  assert.equal(row.sync_error, "boom");
  const delay = new Date(row.sync_next_at).getTime() - before;
  assert.ok(delay >= 55_000 && delay <= 65_000, `next try in ${delay} ms`);

  // Not due yet: another tick sends nothing.
  await tick();
  assert.equal(received.length, 1);
});

test("401 marks the brief failed with no retry", async () => {
  reply = { status: 401, body: { ok: false, error: "Invalid signature" } };
  await tick();
  const row = current();
  assert.equal(row.sync_status, "failed");
  assert.equal(row.sync_error, "Invalid signature");
  assert.equal(row.sync_next_at, null);
  await tick();
  assert.equal(received.length, 1);
});

test("gives up after 12 attempts", async () => {
  reply = { status: 503, body: {} };
  db.prepare("UPDATE submissions SET sync_attempts = 11").run();
  await tick();
  const row = current();
  assert.equal(row.sync_status, "failed");
  assert.equal(row.sync_attempts, 12);
  assert.match(row.sync_error, /503/);
});
