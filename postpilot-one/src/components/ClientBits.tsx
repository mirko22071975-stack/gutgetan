"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";

export function CopyButton({ text, label = "Text kopieren" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-small" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); }}>
      <Icon name={done ? "check" : "list"} size={16} />{done ? "Kopiert" : label}
    </button>
  );
}

/** Übergibt Text und Medien an die Teilen-Funktion des Geräts (z. B. an WhatsApp für den Status). */
export function ShareButton({ text, media }: { text: string; media: { id: string; name: string; type: string }[] }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(typeof navigator !== "undefined" && "share" in navigator), []);
  async function share() {
    setMsg(null);
    try {
      const files = await Promise.all(media.map(async (m) => new File([await (await fetch(`/api/media/${m.id}`)).blob()], m.name, { type: m.type })));
      const data: ShareData = { text, ...(files.length ? { files } : {}) };
      if (files.length && navigator.canShare && !navigator.canShare(data)) {
        await navigator.share({ text });
        setMsg("Dieses Gerät kann die Datei nicht teilen – bitte Medium herunterladen und in der App auswählen.");
        return;
      }
      await navigator.share(data);
      setMsg("Übergeben. Bitte den Beitrag in der Ziel-App fertigstellen und hier anschließend bestätigen.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMsg("Teilen nicht möglich. Bitte Text kopieren und Medium herunterladen.");
    }
  }
  if (!supported) return <p className="text-sm text-muted">Die Teilen-Funktion ist in diesem Browser nicht verfügbar. Bitte Text kopieren und Medium herunterladen.</p>;
  return (
    <div>
      <button type="button" className="btn btn-small btn-primary" onClick={share}><Icon name="share" size={16} />Über das Gerät teilen</button>
      {msg && <p className="hint">{msg}</p>}
    </div>
  );
}

export function AutoRefresh({ active, everyMs = 5000 }: { active: boolean; everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(t);
  }, [active, everyMs, router]);
  return null;
}

/** Datum/Uhrzeit in lokaler Zeit wählen; übermittelt wird ISO (UTC). */
export function ScheduleInput({ name }: { name: string }) {
  const [local, setLocal] = useState("");
  const iso = local ? new Date(local).toISOString() : "";
  return (
    <div>
      <input type="datetime-local" className="input" value={local} onChange={(e) => setLocal(e.target.value)} aria-label="Zeitpunkt planen (optional)" />
      <input type="hidden" name={name} value={iso} />
    </div>
  );
}
