// Delivers stored briefs to the Flow app (the company's internal app) over a signed HTTPS webhook.
//
// Outbox pattern: POST /api/submissions saves the row with sync_status = 'pending' and calls kick().
// The worker sends pending rows one at a time, retries with backoff, and records the doc/task links
// the Flow app returns. The visitor's request never waits for, or fails because of, the Flow app.
//
// Naming: in this repo "flow" means a brief form (flows table, flow_id). The internal app is the
// "Flow app", and its columns are sync_*.
//
// Env (runtime only, never VITE_):
//   FLOW_INTAKE_URL     full endpoint URL, e.g. https://flow.example.com/api/integrations/brandestiny/brief
//   FLOW_INTAKE_SECRET  shared HMAC secret (BRANDESTINY_INTAKE_SECRET in the Flow app)
//   PUBLIC_SITE_URL     e.g. https://brandestiny.co, used for the admin link in the payload

import crypto from "node:crypto";
import { formatValue, visibleFieldIds } from "./schema.mjs";

const TICK_MS = 30_000;
const REQUEST_TIMEOUT_MS = 15_000;
const BATCH_SIZE = 5;
const MAX_ATTEMPTS = 12;
const BACKOFF_MINUTES = [1, 5, 15, 60, 180, 360]; // after try 1, 2, 3, 4, 5, then 6 h
const MAX_ERROR_LENGTH = 500;

const config = () => ({
  url: process.env.FLOW_INTAKE_URL || "",
  secret: process.env.FLOW_INTAKE_SECRET || "",
  publicSiteUrl: process.env.PUBLIC_SITE_URL || "",
});

export const isFlowAppSyncEnabled = () => {
  const { url, secret } = config();
  return Boolean(url && secret);
};

// ---------------------------------------------------------------------------
// Payload (contract version 1)
// ---------------------------------------------------------------------------

/** Pure: turns a `submissions` row into the contract body. Uses the form snapshot, never the live form. */
export const buildPayload = (row, { publicSiteUrl = "" } = {}) => {
  const snapshot = JSON.parse(row.flow_snapshot);
  const answers = JSON.parse(row.answers);
  const visible = visibleFieldIds(snapshot, answers);

  const sections = snapshot.steps
    .map((step) => {
      const items = step.fields
        .filter((field) => field.type !== "info" && visible.has(field.id))
        .map((field) => ({
          id: field.id,
          label: field.label,
          type: field.type,
          value: formatValue(field, answers, { colorHex: true }),
        }))
        .filter((item) => item.value);
      const section = { title: step.title };
      if (step.description) section.description = step.description;
      section.items = items;
      return section;
    })
    .filter((section) => section.items.length > 0);

  const submission = {
    id: row.id,
    reference: row.reference,
    submittedAt: row.created_at,
    durationSeconds: row.duration_seconds ?? null,
  };
  const site = publicSiteUrl.replace(/\/+$/, "");
  if (site) submission.adminUrl = `${site}/admin/submissions/${row.id}`;

  return {
    version: 1,
    source: "brandestiny",
    submission,
    form: { id: row.flow_id, title: snapshot.title ?? row.flow_title, category: snapshot.category ?? "Other" },
    client: {
      name: row.client_name,
      email: row.client_email,
      company: row.client_company ?? "",
      phone: row.client_phone ?? "",
    },
    sections,
    notes: row.notes ?? "",
  };
};

/** Headers for one delivery. `body` must be the exact string that is sent. */
export const signRequest = (secret, body, nowSeconds = Math.floor(Date.now() / 1000)) => {
  const timestamp = String(nowSeconds);
  const signature = crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return {
    "Content-Type": "application/json",
    "X-Brandestiny-Timestamp": timestamp,
    "X-Brandestiny-Signature": `sha256=${signature}`,
  };
};

// ---------------------------------------------------------------------------
// Worker
// ---------------------------------------------------------------------------

let db = null;
let timer = null;
let kickTimer = null;
let running = false;
let rerun = false;

export const backoffMs = (attempt) => BACKOFF_MINUTES[Math.min(attempt, BACKOFF_MINUTES.length) - 1] * 60_000;

const clip = (text) => String(text || "").slice(0, MAX_ERROR_LENGTH);

/** Starts the delivery worker. Does nothing (one warning) when FLOW_INTAKE_URL / FLOW_INTAKE_SECRET are unset. */
export const startFlowAppSync = (database) => {
  db = database;
  if (!isFlowAppSyncEnabled()) {
    console.warn("[flow-sync] FLOW_INTAKE_URL / FLOW_INTAKE_SECRET not set: briefs are not sent to the Flow app.");
    return;
  }
  if (!timer) {
    timer = setInterval(() => void tick(), TICK_MS);
    timer.unref();
  }
  kick();
};

export const stopFlowAppSync = () => {
  if (timer) clearInterval(timer);
  if (kickTimer) clearTimeout(kickTimer);
  timer = null;
  kickTimer = null;
};

/** Runs the worker soon. Debounced: several kicks in a row lead to one run. */
export const kick = () => {
  if (!db || !isFlowAppSyncEnabled() || kickTimer) return;
  kickTimer = setTimeout(() => {
    kickTimer = null;
    void tick();
  }, 200);
  kickTimer.unref();
};

/** Sends up to BATCH_SIZE due rows, one at a time. Never overlaps with itself. */
export const tick = async () => {
  if (!db || !isFlowAppSyncEnabled()) return;
  if (running) {
    rerun = true;
    return;
  }
  running = true;
  try {
    const due = db
      .prepare(
        `SELECT * FROM submissions
         WHERE sync_status = 'pending' AND (sync_next_at IS NULL OR sync_next_at <= ?)
         ORDER BY created_at LIMIT ?`,
      )
      .all(new Date().toISOString(), BATCH_SIZE);
    for (const row of due) {
      try {
        await deliver(row);
      } catch (error) {
        console.error(`[flow-sync] ${row.reference} unexpected error`, error);
      }
    }
  } finally {
    running = false;
    if (rerun) {
      rerun = false;
      kick();
    }
  }
};

const deliver = async (row) => {
  const { url, secret, publicSiteUrl } = config();
  const attempt = row.sync_attempts + 1;
  const body = JSON.stringify(buildPayload(row, { publicSiteUrl }));
  const headers = { ...signRequest(secret, body), "X-Brandestiny-Delivery": row.id };

  let status = 0;
  let data = null;
  let networkError = "";
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    status = res.status;
    const text = await res.text();
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
  } catch (error) {
    networkError = error?.name === "TimeoutError" ? "Timed out waiting for the Flow app" : `Network error: ${error?.message || error}`;
  }

  console.log(`[flow-sync] ${row.reference} attempt ${attempt} -> ${status || (networkError.startsWith("Timed") ? "timeout" : "network error")}`);

  const now = new Date().toISOString();
  const update = (sql, ...args) => db.prepare(`UPDATE submissions SET ${sql} WHERE id = ? AND sync_status = 'pending'`).run(...args, row.id);

  if (status >= 200 && status < 300 && data?.ok !== false) {
    update(
      "sync_status = 'sent', sync_attempts = ?, sync_next_at = NULL, sync_error = '', sync_doc_url = ?, sync_task_url = ?, synced_at = ?",
      attempt,
      typeof data?.docUrl === "string" ? data.docUrl : "",
      typeof data?.taskUrl === "string" ? data.taskUrl : "",
      now,
    );
    return;
  }

  const error = clip(networkError || data?.error || `The Flow app answered HTTP ${status}`);
  const retryable = !status || status === 408 || status === 429 || status >= 500 || (status >= 200 && status < 300);

  if (!retryable || attempt >= MAX_ATTEMPTS) {
    update("sync_status = 'failed', sync_attempts = ?, sync_next_at = NULL, sync_error = ?", attempt, error);
    return;
  }
  update(
    "sync_attempts = ?, sync_next_at = ?, sync_error = ?",
    attempt,
    new Date(Date.now() + backoffMs(attempt)).toISOString(),
    error,
  );
};
