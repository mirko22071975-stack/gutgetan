"use server";
import { redirect } from "next/navigation";
import { requireUser, destroySession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as repo from "@/lib/repo";
import { verifyPassword } from "@/lib/crypto";
import { disconnectAccount } from "@/lib/publish/accounts";
import { deleteUserFiles } from "@/lib/media/storage";
import { audit } from "@/lib/audit";

export async function saveProfileAction(form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const locale = form.get("locale") === "en" ? "en" : "de";
  const theme = ["light", "dark"].includes(String(form.get("theme"))) ? String(form.get("theme")) : "system";
  await db.query(`UPDATE users SET display_name = $2, locale = $3, theme = $4, updated_at = now() WHERE id = $1`, [user.id, String(form.get("display_name") ?? "").slice(0, 80), locale, theme]);
  redirect("/settings?note=Gespeichert.");
}

export async function saveConsentsAction(form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  for (const kind of ["ai_processing", "model_training", "content_memory"]) {
    await repo.setConsent(db, user.id, kind, form.get(kind) === "on");
  }
  await audit(db, user.id, "consents_updated");
  redirect("/settings?note=Einwilligungen gespeichert.#einwilligungen");
}

export async function disconnectAccountAction(accountId: string) {
  const user = await requireUser();
  const db = await getDb();
  await disconnectAccount(db, user.id, accountId);
  await audit(db, user.id, "account_disconnected");
  redirect("/settings?note=Verbindung getrennt und Zugangstoken gelöscht.#konten");
}

export async function setDefaultBoardAction(accountId: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const acc = await repo.getAccount(db, user.id, accountId);
  const board = String(form.get("board") ?? "");
  const boards = (acc?.settings.boards as { id: string }[] | undefined) ?? [];
  if (acc && boards.some((b) => b.id === board)) {
    await db.query(`UPDATE social_accounts SET settings = settings || $3::jsonb WHERE user_id = $1 AND id = $2`, [user.id, accountId, JSON.stringify({ default_board_id: board })]);
  }
  redirect("/settings#konten");
}

export async function deleteAllMemoryAction() {
  const user = await requireUser();
  const db = await getDb();
  await repo.deleteAllMemory(db, user.id);
  await audit(db, user.id, "memory_deleted");
  redirect("/settings?note=Alle Gedächtnis-Inhalte wurden gelöscht.#daten");
}

export async function deleteAccountAction(form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const row = (await db.query<{ password_hash: string }>(`SELECT password_hash FROM users WHERE id = $1`, [user.id]))[0];
  if (form.get("confirm") !== "KONTO LÖSCHEN" || !row || !(await verifyPassword(String(form.get("password") ?? ""), row.password_hash))) {
    redirect("/settings?note=Löschen nicht bestätigt: Passwort und Bestätigungstext prüfen.#daten");
  }
  for (const a of await repo.listAccounts(db, user.id)) await disconnectAccount(db, user.id, a.id);
  deleteUserFiles(user.id);
  await db.query(`DELETE FROM users WHERE id = $1`, [user.id]); // kaskadiert auf alle Tabellen
  await audit(db, null, "account_deleted");
  await destroySession();
  redirect("/login");
}
