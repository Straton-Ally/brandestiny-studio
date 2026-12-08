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

  seedFlows(db);
  return db;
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
