"use client";
import { useRef, useState } from "react";
import { Icon } from "./Icon";

export interface UploadedMedia { id: string; kind: string; original_name: string; mime_type: string; width: number | null; height: number | null; duration_sec: number | null }

/** Lädt Dateien einzeln als Datenstrom hoch (mit Fortschrittsanzeige). */
export function uploadFile(file: File, opts: { projectId?: string; role?: string; onProgress?: (p: number) => void }): Promise<{ media: UploadedMedia; duplicate: boolean }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media/upload");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("X-File-Name", encodeURIComponent(file.name));
    if (opts.projectId) xhr.setRequestHeader("X-Project-Id", opts.projectId);
    if (opts.role) xhr.setRequestHeader("X-Role", opts.role);
    xhr.upload.onprogress = (e) => e.lengthComputable && opts.onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      let body: { error?: string; media?: UploadedMedia; duplicate?: boolean } = {};
      try { body = JSON.parse(xhr.responseText); } catch { /* leer */ }
      if (xhr.status >= 200 && xhr.status < 300 && body.media) resolve({ media: body.media, duplicate: Boolean(body.duplicate) });
      else reject(new Error(body.error ?? `Upload fehlgeschlagen (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Netzwerkfehler beim Upload"));
    xhr.send(file);
  });
}

export function Uploader({ projectId, accept, multiple = true, onUploaded, label = "Dateien auswählen" }: { projectId?: string; accept?: string; multiple?: boolean; onUploaded?: (m: UploadedMedia[]) => void; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<{ name: string; progress: number; error?: string; note?: string }[]>([]);
  const [busy, setBusy] = useState(false);

  async function handle(files: FileList | File[]) {
    const list = Array.from(files);
    if (!list.length) return;
    setBusy(true);
    setItems(list.map((f) => ({ name: f.name, progress: 0 })));
    const done: UploadedMedia[] = [];
    for (let i = 0; i < list.length; i++) {
      try {
        const r = await uploadFile(list[i], { projectId, onProgress: (p) => setItems((s) => s.map((x, j) => (j === i ? { ...x, progress: p } : x))) });
        done.push(r.media);
        setItems((s) => s.map((x, j) => (j === i ? { ...x, progress: 1, note: r.duplicate ? "Bereits in der Bibliothek – wiederverwendet" : "Fertig" } : x)));
      } catch (e) {
        setItems((s) => s.map((x, j) => (j === i ? { ...x, error: e instanceof Error ? e.message : "Fehler" } : x)));
      }
    }
    setBusy(false);
    onUploaded?.(done);
  }

  return (
    <div>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); handle(e.dataTransfer.files); }}
        className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border-2 border-dashed border-border bg-surface p-6 text-center"
      >
        <Icon name="upload" size={32} className="text-accent" />
        <p className="text-muted">Hierher ziehen oder</p>
        <button type="button" className="btn btn-primary" onClick={() => input.current?.click()} disabled={busy}>{label}</button>
        <input ref={input} type="file" accept={accept} multiple={multiple} className="sr-only" onChange={(e) => e.target.files && handle(e.target.files)} />
        <p className="text-xs text-muted">Die Originaldatei bleibt unverändert erhalten.</p>
      </div>
      {items.length > 0 && (
        <ul className="mt-3 space-y-2" aria-live="polite">
          {items.map((it, i) => (
            <li key={i} className="rounded-xl border border-border bg-surface p-3 text-sm">
              <div className="flex justify-between gap-2"><span className="truncate font-semibold">{it.name}</span><span className={it.error ? "text-bad" : "text-muted"}>{it.error ?? it.note ?? `${Math.round(it.progress * 100)} %`}</span></div>
              {!it.error && <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-accent transition-all" style={{ width: `${it.progress * 100}%` }} /></div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
