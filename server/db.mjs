import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { SEED_FLOWS } from "./flows.seed.mjs";
import { normalizeFlow } from "./schema.mjs";

export const openDatabase = (dataDir) => {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, "briefs.sqlite"));

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flows (
      id TEXT PRIMARY KEY,
      definition TEXT NOT NULL,
      published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Seed IDs that were ever inserted, so deleted defaults are not re-created on boot.
    CREATE TABLE IF NOT EXISTS seeded_flows (
      id TEXT PRIMARY KEY
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      flow_id TEXT NOT NULL,
      flow_title TEXT NOT NULL,
      flow_snapshot TEXT NOT NULL,
      client_name TEXT NOT NULL,
      client_email TEXT NOT NULL,
      client_company TEXT NOT NULL DEFAULT '',
      client_phone TEXT NOT NULL DEFAULT '',
      answers TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      internal_notes TEXT NOT NULL DEFAULT '',
      duration_seconds INTEGER,
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS submissions_created ON submissions (created_at DESC);
    CREATE INDEX IF NOT EXISTS submissions_flow ON submissions (flow_id);
    CREATE INDEX IF NOT EXISTS submissions_status ON submissions (status);
  `);

  migrateSubmissions(db);
  seedFlows(db);
  return db;
};

// Columns added after the first release. Each is added only when missing, so this is safe on every boot.
const SUBMISSION_COLUMNS = [
  ["sync_status", "TEXT NOT NULL DEFAULT ''"], // '' never queued, 'pending', 'sent', 'failed' (Flow app delivery)
  ["sync_attempts", "INTEGER NOT NULL DEFAULT 0"],
  ["sync_next_at", "TEXT"],
  ["sync_error", "TEXT NOT NULL DEFAULT ''"],
  ["sync_doc_url", "TEXT NOT NULL DEFAULT ''"],
  ["sync_task_url", "TEXT NOT NULL DEFAULT ''"],
  ["synced_at", "TEXT"],
];

const migrateSubmissions = (db) => {
  const existing = new Set(db.prepare("PRAGMA table_info(submissions)").all().map((column) => column.name));
  for (const [name, definition] of SUBMISSION_COLUMNS) {
    if (!existing.has(name)) db.exec(`ALTER TABLE submissions ADD COLUMN ${name} ${definition}`);
  }
  db.exec("CREATE INDEX IF NOT EXISTS submissions_sync ON submissions (sync_status, sync_next_at)");
};

const seedFlows = (db) => {
  const isSeeded = db.prepare("SELECT 1 FROM seeded_flows WHERE id = ?");
  const exists = db.prepare("SELECT 1 FROM flows WHERE id = ?");
  const maxOrder = db.prepare("SELECT COALESCE(MAX(sort_order), -1) AS max FROM flows");
  const insert = db.prepare(
    "INSERT INTO flows (id, definition, published, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const markSeeded = db.prepare("INSERT OR IGNORE INTO seeded_flows (id) VALUES (?)");
  const now = new Date().toISOString();

  for (const seed of SEED_FLOWS) {
    if (isSeeded.get(seed.id)) continue;
    if (!exists.get(seed.id)) {
      const flow = normalizeFlow(seed);
      insert.run(flow.id, JSON.stringify(flow), flow.published ? 1 : 0, maxOrder.get().max + 1, now, now);
    }
    markSeeded.run(seed.id);
  }
};

export const getSeedFlow = (id) => {
  const seed = SEED_FLOWS.find((flow) => flow.id === id);
  return seed ? normalizeFlow(seed) : null;
};

export const getSetting = (db, key, create) => {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key);
  if (row) return row.value;
  const value = create();
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(key, value);
  return value;
};

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");
