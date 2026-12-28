export function Notice({ text, tone = "info" }: { text?: string | null; tone?: "info" | "ok" | "warn" }) {
  if (!text) return null;
  const cls = tone === "ok" ? "bg-ok-bg text-ok" : tone === "warn" ? "bg-warn-bg text-warn" : "bg-surface-2 text-text";
  return <div role="status" className={`whitespace-pre-line rounded-xl p-3 text-sm font-semibold ${cls}`}>{text}</div>;
}
