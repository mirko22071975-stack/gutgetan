import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, type Db } from "./db";
import { randomToken, sha256 } from "./crypto";
import { env } from "./env";

export const SESSION_COOKIE = "pp_session";
const SESSION_DAYS = 30;

export interface User {
  id: string;
  email: string;
  display_name: string;
  locale: "de" | "en";
  theme: "system" | "light" | "dark";
  plan: string;
}

export async function createSession(db: Db, userId: string): Promise<string> {
  const token = randomToken();
  await db.query(
    `INSERT INTO sessions(user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '${SESSION_DAYS} days')`,
    [userId, sha256(token)],
  );
  return token;
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 3600,
  });
}

export async function userFromToken(db: Db, token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const rows = await db.query<User>(
    `SELECT u.id, u.email, u.display_name, u.locale, u.theme, u.plan
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] ?? null;
}

export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const db = await getDb();
  return userFromToken(db, jar.get(SESSION_COOKIE)?.value);
}

/** Für geschützte Seiten und Server-Aktionen: ohne Anmeldung zur Login-Seite. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.query(`DELETE FROM sessions WHERE token_hash = $1`, [sha256(token)]);
  }
  jar.delete(SESSION_COOKIE);
}

export function validatePassword(pw: string): string | null {
  if (pw.length < 10) return "Das Passwort muss mindestens 10 Zeichen lang sein.";
  if (pw.length > 200) return "Das Passwort ist zu lang.";
  return null;
}

export function normalizeEmail(e: string): string {
  return e.trim().toLowerCase();
}
