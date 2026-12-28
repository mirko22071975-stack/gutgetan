"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { getDb } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { createSession, destroySession, normalizeEmail, setSessionCookie, validatePassword } from "@/lib/auth";
import { hitRateLimit } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";
import { env } from "@/lib/env";

export type FormState = { error?: string; ok?: string } | undefined;

async function clientKey() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  if (!env.allowRegistration) return { error: "Die Registrierung ist derzeit geschlossen." };
  const db = await getDb();
  if (await hitRateLimit(db, `register:${await clientKey()}`, 10, 3600)) return { error: "Zu viele Versuche. Bitte später erneut versuchen." };
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Bitte eine gültige E-Mail-Adresse eingeben." };
  const pwErr = validatePassword(password);
  if (pwErr) return { error: pwErr };
  if (form.get("privacy") !== "on") return { error: "Bitte die Datenschutzinformationen bestätigen." };
  const exists = await db.query(`SELECT 1 FROM users WHERE email = $1`, [email]);
  if (exists.length) return { error: "Für diese E-Mail-Adresse besteht bereits ein Konto." };
  const user = (await db.query<{ id: string }>(
    `INSERT INTO users(email, password_hash, display_name) VALUES ($1,$2,$3) RETURNING id`, [email, await hashPassword(password), name],
  ))[0];
  // Einwilligungen sind standardmäßig NICHT erteilt.
  for (const kind of ["ai_processing", "model_training", "content_memory"]) {
    await db.query(`INSERT INTO user_consents(user_id, kind, granted) VALUES ($1,$2,false)`, [user.id, kind]);
  }
  await audit(db, user.id, "register");
  await setSessionCookie(await createSession(db, user.id));
  redirect("/projects/new?welcome=1");
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const db = await getDb();
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  if (await hitRateLimit(db, `login:${await clientKey()}:${email}`, 8, 900)) return { error: "Zu viele Anmeldeversuche. Bitte in 15 Minuten erneut versuchen." };
  const rows = await db.query<{ id: string; password_hash: string }>(`SELECT id, password_hash FROM users WHERE email = $1`, [email]);
  // Immer hashen, damit die Antwortzeit nicht verrät, ob ein Konto existiert.
  const ok = rows[0] ? await verifyPassword(password, rows[0].password_hash) : (await hashPassword(password), false);
  if (!ok || !rows[0]) {
    await audit(db, rows[0]?.id ?? null, "login_failed");
    return { error: "E-Mail-Adresse oder Passwort ist falsch." };
  }
  await audit(db, rows[0].id, "login");
  await setSessionCookie(await createSession(db, rows[0].id));
  redirect("/");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
