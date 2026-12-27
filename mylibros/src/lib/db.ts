// Server-only: PostgreSQL access + schema bootstrap.
// Reads connection details from env vars, or from the Home Assistant add-on
// options file (/data/options.json) when running as an HA add-on.
import { Client, Pool, type QueryResult, type QueryResultRow } from "pg";
import { existsSync, readFileSync } from "node:fs";

type AddonOptions = {
  db_host?: string;
  db_port?: number | string;
  db_user?: string;
  db_password?: string;
  db_name?: string;
  session_secret?: string;
};

let cachedOptions: AddonOptions | null | undefined;

export function readAddonOptions(): AddonOptions {
  if (cachedOptions !== undefined) return cachedOptions ?? {};
  try {
    if (existsSync("/data/options.json")) {
      cachedOptions = JSON.parse(readFileSync("/data/options.json", "utf8")) as AddonOptions;
    } else {
      cachedOptions = null;
    }
  } catch {
    cachedOptions = null;
  }
  return cachedOptions ?? {};
}

function pick(envValue: string | undefined, optValue: unknown, fallback: string): string {
  if (envValue != null && envValue !== "") return envValue;
  if (optValue != null && String(optValue) !== "") return String(optValue);
  return fallback;
}

function dbConfig() {
  const o = readAddonOptions();
  return {
    host: pick(process.env["DB_HOST"], o.db_host, "localhost"),
    port: Number(pick(process.env["DB_PORT"], o.db_port, "5432")),
    user: pick(process.env["DB_USER"], o.db_user, "postgres"),
    password: pick(process.env["DB_PASSWORD"], o.db_password, ""),
    database: pick(process.env["DB_NAME"], o.db_name, "mylibros"),
    // Reasonable pool for a single-user self-hosted app.
    max: 5,
    idleTimeoutMillis: 30_000,
  };
}

let pool: Pool | undefined;

export function getPool(): Pool {
  if (!pool) pool = new Pool(dbConfig());
  return pool;
}

/**
 * Ensures the target database exists. Connects to the "postgres" maintenance
 * database with the same credentials and creates it if missing, so the add-on
 * is self-contained and needs no manual DB creation. No-op if the connecting
 * role cannot create databases but the target already exists.
 */
async function ensureDatabase(): Promise<void> {
  const cfg = dbConfig();
  const name = cfg.database;
  // Only auto-create when the name is a safe identifier; CREATE DATABASE
  // cannot be parameterized, so we validate strictly before interpolating.
  if (!/^[A-Za-z0-9_]+$/.test(name) || name === "postgres") return;

  const admin = new Client({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: "postgres",
  });
  try {
    await admin.connect();
    const existing = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (existing.rowCount === 0) {
      try {
        await admin.query(`CREATE DATABASE "${name}"`);
      } catch (err: unknown) {
        // 42P04 = duplicate_database (race with another instance): fine.
        if ((err as { code?: string }).code !== "42P04") throw err;
      }
    }
  } finally {
    await admin.end().catch(() => {});
  }
}

let schemaReady: Promise<void> | undefined;

async function bootstrapSchema(): Promise<void> {
  const p = getPool();
  await p.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            BIGSERIAL PRIMARY KEY,
      username      TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
  await p.query(`
    CREATE TABLE IF NOT EXISTS books (
      user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id             TEXT NOT NULL,
      title          TEXT NOT NULL,
      authors        JSONB NOT NULL DEFAULT '[]'::jsonb,
      thumbnail      TEXT,
      page_count     INTEGER,
      total_chapters INTEGER,
      chapters_read  INTEGER NOT NULL DEFAULT 0,
      status         TEXT NOT NULL,
      added_at       BIGINT NOT NULL,
      finished_at    BIGINT,
      PRIMARY KEY (user_id, id)
    );
  `);
}

/** Ensures tables exist exactly once per process (retries if it fails). */
export async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = ensureDatabase()
      .then(() => bootstrapSchema())
      .catch((err) => {
        schemaReady = undefined;
        throw err;
      });
  }
  return schemaReady;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<QueryResult<T>> {
  await ensureSchema();
  return getPool().query<T>(text, params as never);
}
