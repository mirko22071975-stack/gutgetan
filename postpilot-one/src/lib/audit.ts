import type { Db } from "./db";

/** Protokolliert sicherheitsrelevante Aktionen – niemals Inhalte, Passwörter oder Token. */
export async function audit(db: Db, userId: string | null, action: string, target = "") {
  await db.query(`INSERT INTO audit_log(user_id, action, target) VALUES ($1, $2, $3)`, [userId, action, target.slice(0, 200)]);
}
