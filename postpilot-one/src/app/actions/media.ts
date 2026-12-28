"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as repo from "@/lib/repo";
import { deleteFile } from "@/lib/media/storage";

export async function updateMediaAction(id: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const pid = String(form.get("project_id") ?? "");
  const project = pid ? await repo.getProject(db, user.id, pid) : null;
  await repo.updateMediaMeta(db, user.id, id, {
    tags: repo.splitList(String(form.get("tags") ?? "")).slice(0, 30),
    project_id: project?.id ?? null,
    role: String(form.get("role") ?? "original"),
  });
  revalidatePath("/media");
}

export async function deleteMediaAction(id: string) {
  const user = await requireUser();
  const db = await getDb();
  const row = await repo.deleteMediaRow(db, user.id, id);
  if (row) deleteFile(row.storage_key);
  revalidatePath("/media");
}
