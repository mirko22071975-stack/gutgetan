import fs from "node:fs";
import path from "node:path";
import { env } from "./env";

/**
 * Minimale Datenbankschicht: PostgreSQL (pg) in Produktion, PGlite (eingebettetes Postgres)
 * für lokale Entwicklung und Tests. Beide sprechen dasselbe SQL mit $1-Parametern.
 */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  close(): Promise<void>;
}

type GlobalWithDb = typeof globalThis & { __ppDb?: Promise<Db> };
const g = globalThis as GlobalWithDb;

export async function createDb(opts: { url?: string; pgliteDir?: string; memory?: boolean } = {}): Promise<Db> {
  const url = opts.url ?? env.databaseUrl;
  if (url && !opts.memory) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 10 });
    return {
      async query<T>(sql: string, params: unknown[] = []) {
        const res = await pool.query(sql, params as unknown[]);
        return res.rows as T[];
      },
      close: () => pool.end(),
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  let pg;
  if (opts.memory) {
    pg = new PGlite();
  } else {
    const dir = path.resolve(/* turbopackIgnore: true */ opts.pgliteDir ?? env.pgliteDir);
    fs.mkdirSync(dir, { recursive: true });
    pg = new PGlite(dir);
  }
  // PGlite verarbeitet Anfragen nacheinander; eine einfache Warteschlange verhindert Überschneidungen.
  let chain: Promise<unknown> = Promise.resolve();
  return {
    query<T>(sql: string, params: unknown[] = []) {
      const run = chain.then(() => pg.query(sql, params as unknown[]));
      chain = run.catch(() => undefined);
      return run.then((r) => r.rows as T[]);
    },
    close: () => pg.close(),
  };
}

export async function migrate(db: Db): Promise<string[]> {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const dir = path.join(/* turbopackIgnore: true */ process.cwd(), "db", "migrations");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const done = new Set((await db.query<{ name: string }>(`SELECT name FROM schema_migrations`)).map((r) => r.name));
  const applied: string[] = [];
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(dir, f), "utf8");
    // Statements einzeln ausführen (pg und PGlite akzeptieren mit Parametern nur ein Statement).
    for (const stmt of splitSql(sql)) await db.query(stmt);
    await db.query(`INSERT INTO schema_migrations(name) VALUES ($1)`, [f]);
    applied.push(f);
  }
  return applied;
}

export function splitSql(sql: string): string[] {
  return sql
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Gemeinsame Instanz für die App. Migrationen laufen beim ersten Zugriff automatisch. */
export function getDb(): Promise<Db> {
  if (!g.__ppDb) {
    g.__ppDb = (async () => {
      const db = await createDb();
      await migrate(db);
      return db;
    })();
    g.__ppDb.catch(() => { g.__ppDb = undefined; });
  }
  return g.__ppDb;
}

/** Nur für Tests: eigene Datenbank setzen. */
export function setDbForTests(db: Db) {
  g.__ppDb = Promise.resolve(db);
}
