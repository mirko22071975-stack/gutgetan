"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { uploadFile, type UploadedMedia } from "./Uploader";
import { Icon } from "./Icon";
import { quickCreateAction } from "@/app/actions/content";

interface P { id: string; name: string; default_platforms: string[] }
interface Pl { id: string; name: string; color: string; publishing: "api" | "manual"; connected: boolean }

/**
 * Schnellmodus: 1. Medien → 2. Projekt → 3. optional Text/Sprachnachricht → 4. Plattformen → Beiträge erstellen.
 * Danach folgen Vorschau, Content-Check und Bestätigung auf der Veröffentlichungsseite.
 */
export function QuickMode({ projects, platforms, aiAvailable, aiConsent }: { projects: P[]; platforms: Pl[]; aiAvailable: boolean; aiConsent: boolean }) {
  const router = useRouter();
  const [media, setMedia] = useState<UploadedMedia[]>([]);
  const [uploads, setUploads] = useState<{ name: string; p: number; err?: string }[]>([]);
  const [projectId, setProjectId] = useState(() => (typeof window !== "undefined" && localStorage.getItem("pp:lastProject")) || projects[0]?.id || "");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [useAi, setUseAi] = useState(aiAvailable && aiConsent);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const project = projects.find((p) => p.id === projectId);
  useEffect(() => {
    if (project) setSelected(project.default_platforms.length ? project.default_platforms : platforms.filter((p) => p.connected).map((p) => p.id));
    if (projectId) localStorage.setItem("pp:lastProject", projectId);
  }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Über die Teilen-Funktion (Android) empfangene Dateien aus dem Service-Worker-Cache übernehmen
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("shared") || !("caches" in window)) return;
    (async () => {
      const cache = await caches.open("pp-share-target");
      const keys = await cache.keys();
      const files: File[] = [];
      for (const k of keys) {
        const r = await cache.match(k);
        if (!r) continue;
        if (k.url.endsWith("/text")) setText(await r.text());
        else {
          const blob = await r.blob();
          files.push(new File([blob], decodeURIComponent(r.headers.get("x-file-name") ?? "geteilt"), { type: blob.type }));
        }
        await cache.delete(k);
      }
      if (files.length) handleFiles(files);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleFiles(list: FileList | File[]) {
    const files = Array.from(list);
    const offset = uploads.length;
    setUploads((u) => [...u, ...files.map((f) => ({ name: f.name, p: 0 }))]);
    for (let i = 0; i < files.length; i++) {
      try {
        const r = await uploadFile(files[i], { projectId: projectId || undefined, onProgress: (p) => setUploads((u) => u.map((x, j) => (j === offset + i ? { ...x, p } : x))) });
        setMedia((m) => (m.some((x) => x.id === r.media.id) ? m : [...m, r.media]));
        setUploads((u) => u.map((x, j) => (j === offset + i ? { ...x, p: 1 } : x)));
      } catch (e) {
        setUploads((u) => u.map((x, j) => (j === offset + i ? { ...x, err: e instanceof Error ? e.message : "Fehler" } : x)));
      }
    }
  }

  async function toggleRecording() {
    if (recording) { recorder.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const type = rec.mimeType.split(";")[0] || "audio/webm";
        handleFiles([new File([new Blob(chunks, { type })], `Sprachnachricht-${new Date().toISOString().slice(0, 16)}.${type.includes("mp4") ? "m4a" : "webm"}`, { type })]);
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setError("Kein Zugriff auf das Mikrofon. Bitte im Browser erlauben.");
    }
  }

  const uploading = uploads.some((u) => u.p < 1 && !u.err);
  const visual = media.filter((m) => m.kind === "video" || m.kind === "image");
  const hasAudioOnly = media.some((m) => m.kind === "audio");
  const canGo = projectId && selected.length > 0 && !uploading && (visual.length > 0 || text.trim().length > 0);

  function submit() {
    setError(null);
    start(async () => {
      const r = await quickCreateAction({ projectId, mediaIds: media.map((m) => m.id), text, platforms: selected, useAi, style: "project" });
      if (r.error) { setError(r.error); return; }
      const note = r.notes?.length ? `&note=${encodeURIComponent(r.notes.join("\n").slice(0, 1500))}` : "";
      router.push(`/content/${r.id}/publish?quick=1${note}`);
    });
  }

  if (projects.length === 0) {
    return <div className="card"><p className="font-semibold">Bitte zuerst ein Projekt anlegen.</p><a className="btn btn-primary mt-3" href="/projects/new">Projekt anlegen</a></div>;
  }

  return (
    <div className="space-y-5">
      <Step n={1} title="Fertiges Video oder Bilder auswählen">
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={() => fileInput.current?.click()}><Icon name="upload" />Medien auswählen</button>
          <input ref={fileInput} type="file" accept="video/*,image/*" multiple className="sr-only" onChange={(e) => e.target.files && handleFiles(e.target.files)} />
        </div>
        {uploads.length > 0 && (
          <ul className="mt-3 space-y-2" aria-live="polite">
            {uploads.map((u, i) => (
              <li key={i} className="text-sm">
                <div className="flex justify-between"><span className="truncate">{u.name}</span><span className={u.err ? "text-bad" : "text-muted"}>{u.err ?? (u.p >= 1 ? "✓" : `${Math.round(u.p * 100)} %`)}</span></div>
                {!u.err && <div className="mt-1 h-1.5 rounded-full bg-surface-2"><div className="h-full rounded-full bg-accent" style={{ width: `${u.p * 100}%` }} /></div>}
              </li>
            ))}
          </ul>
        )}
        {visual.length > 0 && (
          <ul className="mt-3 flex gap-2 overflow-x-auto">
            {visual.map((m) => (
              <li key={m.id} className="size-24 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                {m.kind === "image" ? <img src={`/api/media/${m.id}`} alt={m.original_name} className="h-full w-full object-cover" /> : <video src={`/api/media/${m.id}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full object-cover" />}
              </li>
            ))}
          </ul>
        )}
      </Step>

      <Step n={2} title="Projekt auswählen">
        <select className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="Projekt">
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Step>

      <Step n={3} title="Optional: kurzer Text oder Sprachnachricht">
        <textarea className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Worum geht es? Ein, zwei Sätze reichen. Die App erfindet keine Details dazu." aria-label="Kurzer Text" />
        <button type="button" onClick={toggleRecording} className={`btn btn-small mt-2 ${recording ? "btn-danger" : ""}`}><Icon name="mic" size={18} />{recording ? "Aufnahme beenden" : "Sprachnachricht aufnehmen"}</button>
        {hasAudioOnly && <p className="hint">Die Sprachnachricht wird gespeichert. Eine automatische Transkription ist noch nicht angebunden – bitte die Kernaussage kurz als Text ergänzen.</p>}
      </Step>

      <Step n={4} title="Plattformen auswählen">
        <div className="flex flex-wrap gap-2">
          {platforms.map((p) => (
            <label key={p.id} className="chip">
              <input type="checkbox" className="size-4" checked={selected.includes(p.id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, p.id] : s.filter((x) => x !== p.id)))} />
              <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: p.color }} />
              {p.name}
              <span className="text-xs font-normal text-muted">{p.publishing === "manual" ? "manuell" : p.connected ? "verbunden" : "nicht verbunden"}</span>
            </label>
          ))}
        </div>
        <label className="mt-4 flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-5" checked={useAi} disabled={!aiAvailable || !aiConsent} onChange={(e) => setUseAi(e.target.checked)} />
          <span>
            Texte mit KI formulieren
            <span className="block text-muted">{!aiAvailable ? "KI ist nicht eingerichtet – es wird eine Vorlage ohne KI verwendet." : !aiConsent ? "Dafür ist deine Einwilligung nötig (Einstellungen)." : "Inhalte werden dafür an den KI-Anbieter übermittelt."}</span>
          </span>
        </label>
      </Step>

      {error && <p role="alert" className="rounded-xl bg-bad-bg p-3 font-semibold text-bad">{error}</p>}
      <button className="btn btn-primary w-full text-lg" disabled={!canGo || pending} onClick={submit}>
        <Icon name="sparkle" />{pending ? "Beiträge werden erstellt …" : "Beiträge erstellen & Vorschau ansehen"}
      </button>
      <p className="text-center text-sm text-muted">Es wird noch nichts veröffentlicht. Du prüfst und bestätigst im nächsten Schritt.</p>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="mb-3 flex items-center gap-3 text-lg font-semibold"><span className="flex size-8 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-contrast">{n}</span>{title}</h2>
      {children}
    </section>
  );
}
