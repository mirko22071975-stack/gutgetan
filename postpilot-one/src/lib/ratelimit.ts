import type { Db } from "./db";

/** Fester Zeitfenster-Zähler in der Datenbank (funktioniert auch mit mehreren Server-Instanzen). */
export async function hitRateLimit(db: Db, key: string, limit: number, windowSec: number): Promise<boolean> {
  const rows = await db.query<{ count: number }>(
    `INSERT INTO rate_limits(key, count, window_start) VALUES ($1, 1, now())
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start < now() - ($2::int * interval '1 second') THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start < now() - ($2::int * interval '1 second') THEN now() ELSE rate_limits.window_start END
     RETURNING count`,
    [key, windowSec],
  );
  return rows[0].count > limit;
}
