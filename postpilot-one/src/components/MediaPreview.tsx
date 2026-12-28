import { formatBytes, formatDuration } from "./ui";
import type { MediaAsset } from "@/lib/repo";

export function MediaPreview({ m, controls = false, className = "" }: { m: Pick<MediaAsset, "id" | "kind" | "original_name" | "mime_type">; controls?: boolean; className?: string }) {
  const src = `/api/media/${m.id}`;
  if (m.kind === "image") return <img src={src} alt={m.original_name} loading="lazy" className={`h-full w-full object-cover ${className}`} />;
  if (m.kind === "video") return <video src={controls ? src : `${src}#t=0.5`} controls={controls} preload="metadata" playsInline muted={!controls} className={`h-full w-full bg-black object-contain ${className}`} />;
  if (m.kind === "audio") return <audio src={src} controls className="w-full" />;
  return <div className={`flex h-full w-full items-center justify-center bg-surface-2 p-3 text-center text-sm text-muted ${className}`}>{m.mime_type === "application/pdf" ? "PDF" : "Dokument"}</div>;
}

export function MediaMeta({ m }: { m: Pick<MediaAsset, "kind" | "size_bytes" | "width" | "height" | "duration_sec" | "video_codec" | "audio_codec"> }) {
  const parts = [
    formatBytes(Number(m.size_bytes)),
    m.width && m.height ? `${m.width}×${m.height}` : null,
    m.duration_sec != null ? formatDuration(m.duration_sec) : null,
    m.video_codec, m.audio_codec,
  ].filter(Boolean);
  return <p className="text-xs text-muted">{parts.join(" · ")}</p>;
}
