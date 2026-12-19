import "server-only";

import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

export type SqlParam = string | number | bigint | null;

export type SqlClient = {
  all<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  one<T>(sql: string, params?: SqlParam[]): Promise<T | undefined>;
  run(sql: string, params?: SqlParam[]): Promise<{ insertId: number | null; changes: number }>;
  insert(sql: string, params?: SqlParam[]): Promise<number>;
  exec(sql: string): Promise<void>;
};

type GlobalStore = {
  __otiSqlite?: Database.Database;
  __otiPool?: Pool;
};

const globalStore = globalThis as unknown as GlobalStore;

export function usingPostgres() {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function asNumber(value: unknown, fallback = 0) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function toPg(sql: string) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function isLocalHost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function postgresSsl(connectionString: string) {
  try {
    const url = new URL(connectionString);
    const mode = url.searchParams.get("sslmode");
    if (mode === "disable") return undefined;
    if (isLocalHost(url.hostname) && mode !== "require" && mode !== "verify-full" && mode !== "verify-ca") {
      return undefined;
    }
  } catch {
    // Fall through to SSL for opaque connection strings used by hosted Postgres.
  }
  return { rejectUnauthorized: false };
}

function dataDir() {
  const preferred = process.env.OTI_DATA_DIR || path.join(process.cwd(), "data");
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return preferred;
  } catch {
    const fallback = path.join("/tmp", "oti-data");
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

function sqliteDb() {
  if (globalStore.__otiSqlite) return globalStore.__otiSqlite;
  const db = new Database(path.join(dataDir(), "oti.db"));
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 3000");
  globalStore.__otiSqlite = db;
  return db;
}

function sqliteClient(db: Database.Database): SqlClient {
  return {
    async all<T>(sql: string, params: SqlParam[] = []) {
      return db.prepare(sql).all(...params) as T[];
    },
    async one<T>(sql: string, params: SqlParam[] = []) {
      return db.prepare(sql).get(...params) as T | undefined;
    },
    async run(sql: string, params: SqlParam[] = []) {
      const info = db.prepare(sql).run(...params);
      return { insertId: info.lastInsertRowid ? Number(info.lastInsertRowid) : null, changes: info.changes };
    },
    async insert(sql: string, params: SqlParam[] = []) {
      const info = db.prepare(sql).run(...params);
      return Number(info.lastInsertRowid);
    },
    async exec(sql: string) {
      db.exec(sql);
    },
  };
}

export function getPool() {
  if (globalStore.__otiPool) return globalStore.__otiPool;
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error("DATABASE_URL is not set.");
  const pool = new Pool({
    connectionString,
    max: Number(process.env.PG_POOL_MAX || 5),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
    ssl: postgresSsl(connectionString),
  });
  pool.on("error", (error) => {
    console.error("Postgres pool error", error);
  });
  globalStore.__otiPool = pool;
  return pool;
}

function postgresClient(queryable: Pool | PoolClient): SqlClient {
  return {
    async all<T>(sql: string, params: SqlParam[] = []) {
      const result = await queryable.query<QueryResultRow>(toPg(sql), params);
      return result.rows as T[];
    },
    async one<T>(sql: string, params: SqlParam[] = []) {
      const result = await queryable.query<QueryResultRow>(toPg(sql), params);
      return result.rows[0] as T | undefined;
    },
    async run(sql: string, params: SqlParam[] = []) {
      const result = await queryable.query(toPg(sql), params);
      return { insertId: null, changes: result.rowCount ?? 0 };
    },
    async insert(sql: string, params: SqlParam[] = []) {
      const withReturning = /\breturning\b/i.test(sql) ? sql : `${sql} RETURNING id`;
      const result = await queryable.query<{ id: number | string }>(toPg(withReturning), params);
      const id = result.rows[0]?.id;
      if (id == null) throw new Error("Insert did not return an id.");
      return asNumber(id);
    },
    async exec(sql: string) {
      await queryable.query(sql);
    },
  };
}

export function getSql(): SqlClient {
  if (usingPostgres()) return postgresClient(getPool());
  return sqliteClient(sqliteDb());
}

export async function withTransaction<T>(fn: (sql: SqlClient) => Promise<T>): Promise<T> {
  if (usingPostgres()) {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      const result = await fn(postgresClient(client));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // The original error is more useful than a rollback failure.
      }
      throw error;
    } finally {
      client.release();
    }
  }

  const db = sqliteDb();
  db.exec("BEGIN");
  try {
    const result = await fn(sqliteClient(db));
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Keep the original failure.
    }
    throw error;
  }
}

export function isUniqueViolation(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  const code = String((error as { code: unknown }).code);
  return code === "23505" || code.includes("SQLITE_CONSTRAINT");
}

export async function pingStore() {
  const sql = getSql();
  await sql.one("SELECT 1 AS ok");
}
