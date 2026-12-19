"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as repo from "@/lib/repo";
import { isPlatformId } from "@/lib/platforms/catalog";
import { limitsEnforced, planOf } from "@/lib/plans";

function readProject(form: FormData): repo.ProjectInput {
  const s = (k: string, max = 2000) => String(form.get(k) ?? "").trim().slice(0, max);
  const color = (k: string, d: string) => (/^#[0-9a-f]{6}$/i.test(s(k)) ? s(k) : d);
  const urls = (k: string) => repo.splitList(s(k, 5000)).filter((u) => /^https?:\/\//i.test(u));
  return {
    name: s("name", 120) || "Neues Projekt",
    description: s("description"),
    audience: s("audience"),
    color_primary: color("color_primary", "#0f4c5c"),
    color_accent: color("color_accent", "#2dd4bf"),
    writing_style: s("writing_style"),
    preferred_terms: repo.splitList(s("preferred_terms")),
    avoided_terms: repo.splitList(s("avoided_terms")),
    hashtags: repo.splitList(s("hashtags")).map((h) => h.replace(/^#+/, "").replace(/\s+/g, "")).filter(Boolean),
    signature: s("signature", 500),
    website_links: urls("website_links"),
    affiliate_links: urls("affiliate_links"),
    partners: s("partners"),
    expert_sources: s("expert_sources", 5000),
    recurring_topics: repo.splitList(s("recurring_topics")),
    default_platforms: form.getAll("default_platforms").map(String).filter(isPlatformId),
  };
}

export async function createProjectAction(form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  if (limitsEnforced()) {
    const n = (await repo.listProjects(db, user.id)).length;
    if (n >= planOf(user.plan).projects) redirect("/projects?limit=1");
  }
  const p = await repo.createProject(db, user.id, readProject(form));
  // Schreibstil und Themen als nachvollziehbare Gedächtnis-Einträge übernehmen
  if (p.writing_style) await repo.addMemory(db, user.id, p.id, { kind: "style", content: p.writing_style, source_type: "user_input", source_ref: "Projektanlage" });
  redirect(`/projects/${p.id}?created=1`);
}

export async function updateProjectAction(id: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  await repo.updateProject(db, user.id, id, readProject(form));
  revalidatePath(`/projects/${id}`);
  redirect(`/projects/${id}?saved=1`);
}

export async function deleteProjectAction(id: string, form: FormData) {
  const user = await requireUser();
  if (form.get("confirm") !== "LÖSCHEN") redirect(`/projects/${id}?deleteError=1`);
  const db = await getDb();
  await repo.deleteProject(db, user.id, id);
  redirect("/projects");
}

const KINDS = ["style", "topic", "fact", "recipe", "source", "brand", "phrase", "published"];

export async function addMemoryAction(projectId: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const kind = String(form.get("kind"));
  await repo.addMemory(db, user.id, projectId, {
    kind: KINDS.includes(kind) ? kind : "fact",
    content: String(form.get("content") ?? "").slice(0, 5000),
    source_type: "user_input",
    source_ref: String(form.get("source_ref") ?? "").slice(0, 300) || "Manuelle Eingabe",
  });
  revalidatePath(`/projects/${projectId}`);
}

export async function updateMemoryAction(projectId: string, id: string, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const kind = String(form.get("kind"));
  await repo.updateMemory(db, user.id, id, String(form.get("content") ?? "").slice(0, 5000), KINDS.includes(kind) ? kind : "fact");
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteMemoryAction(projectId: string, id: string) {
  const user = await requireUser();
  const db = await getDb();
  await repo.deleteMemory(db, user.id, id);
  revalidatePath(`/projects/${projectId}`);
}

export async function clearMemoryAction(projectId: string) {
  const user = await requireUser();
  const db = await getDb();
  await repo.deleteAllMemory(db, user.id, projectId);
  revalidatePath(`/projects/${projectId}`);
}
