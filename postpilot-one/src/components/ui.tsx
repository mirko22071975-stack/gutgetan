import { t, type Locale } from "@/lib/i18n";
import { platform } from "@/lib/platforms/catalog";
import type { Level } from "@/lib/check/contentCheck";

const JOB_BADGE: Record<string, string> = {
  ready: "badge-grey", scheduled: "badge-grey", uploading: "badge-yellow", processing: "badge-yellow", published: "badge-green",
  manual_action_required: "badge-yellow", failed: "badge-red", cancelled: "badge-grey", not_connected: "badge-grey",
};
export function JobStatus({ status, locale = "de" }: { status: string; locale?: Locale }) {
  return <span className={`badge ${JOB_BADGE[status] ?? "badge-grey"}`}>{t(locale, `status.${status}`)}</span>;
}

const CONTENT_BADGE: Record<string, string> = { draft: "badge-grey", ready: "badge-yellow", scheduled: "badge-yellow", partially_published: "badge-yellow", published: "badge-green", archived: "badge-grey" };
export function ContentStatus({ status, locale = "de" }: { status: string; locale?: Locale }) {
  return <span className={`badge ${CONTENT_BADGE[status] ?? "badge-grey"}`}>{t(locale, `content.${status}`)}</span>;
}

export function PlatformBadge({ id }: { id: string }) {
  const p = platform(id);
  return (
    <span className="badge badge-grey">
      <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: p?.color ?? "#888" }} />
      {p?.name ?? id}
    </span>
  );
}

const LEVEL_LABEL: Record<Level, string> = { green: "Grün", yellow: "Gelb", red: "Rot", grey: "Nicht geprüft" };
export function LevelDot({ level }: { level: Level }) {
  const cls = level === "green" ? "bg-ok" : level === "yellow" ? "bg-warn" : level === "red" ? "bg-bad" : "bg-muted";
  return <span className="inline-flex items-center gap-1.5"><span aria-hidden className={`inline-block size-3 rounded-full ${cls}`} /><span className="sr-only">{LEVEL_LABEL[level]}</span></span>;
}
export function LevelBadge({ level }: { level: Level }) {
  const cls = level === "green" ? "badge-green" : level === "yellow" ? "badge-yellow" : level === "red" ? "badge-red" : "badge-grey";
  const dot = level === "green" ? "bg-ok" : level === "yellow" ? "bg-warn" : level === "red" ? "bg-bad" : "bg-muted";
  return <span className={`badge ${cls}`}><span aria-hidden className={`inline-block size-2.5 rounded-full ${dot}`} />{LEVEL_LABEL[level]}</span>;
}

export function EmptyState({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-dashed border-border p-6 text-center">
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 text-sm text-muted">{text}</p>}
      {children && <div className="mt-4 flex justify-center gap-2">{children}</div>}
    </div>
  );
}

export function formatDate(d: string | Date | null, withTime = true) {
  if (!d) return "–";
  return new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", ...(withTime ? { timeStyle: "short" } : {}), timeZone: "Europe/Berlin" }).format(new Date(d));
}
export function formatBytes(n: number) {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}
export function formatDuration(s: number | null) {
  if (s == null) return "";
  const m = Math.floor(s / 60), sec = Math.round(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}
