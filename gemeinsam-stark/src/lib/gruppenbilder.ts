import { useEffect, useState } from 'react';
import { supabase } from './supabase';

/**
 * Gruppenbilder: Entweder ein mitgeliefertes Bild der App ("app:gruppenbilder/…")
 * oder ein von der Verwaltung hochgeladenes Logo im privaten Speicher "gruppenlogos".
 * Hochgeladene Logos sind nur für freigeschaltete Mitglieder lesbar (kurzlebige Links).
 */
export { MITGELIEFERT } from './gruppenbilder-liste';

const zwischenspeicher = new Map<string, { url: string; bis: number }>();
const GUELTIG_S = 3600;

function sofort(pfad: string): string | null {
  if (pfad.startsWith('app:')) return `${import.meta.env.BASE_URL}${pfad.slice(4)}`;
  const z = zwischenspeicher.get(pfad);
  return z && z.bis > Date.now() ? z.url : null;
}

/** Liefert für eine Liste von logo_path-Werten die anzeigbaren Adressen. */
export function useGruppenbilder(pfade: (string | null | undefined)[]): Record<string, string> {
  const schluessel = [...new Set(pfade.filter((p): p is string => !!p))].sort().join('|');
  const [, neuZeichnen] = useState(0);
  useEffect(() => {
    const fehlend = schluessel.split('|').filter((p) => p && !sofort(p));
    if (fehlend.length === 0) return;
    let aktiv = true;
    supabase.storage.from('gruppenlogos').createSignedUrls(fehlend, GUELTIG_S).then(({ data }) => {
      (data ?? []).forEach((d) => {
        if (d.path && d.signedUrl) zwischenspeicher.set(d.path, { url: d.signedUrl, bis: Date.now() + (GUELTIG_S - 300) * 1000 });
      });
      if (aktiv) neuZeichnen((n) => n + 1);
    });
    return () => { aktiv = false; };
  }, [schluessel]);
  const ergebnis: Record<string, string> = {};
  schluessel.split('|').forEach((p) => { const u = p && sofort(p); if (u) ergebnis[p] = u; });
  return ergebnis;
}

/**
 * Verkleinert ein Bild vor dem Hochladen (Handyfotos sind oft mehrere MB groß).
 * Ergebnis: quadratisch zugeschnitten, 512 × 512 Pixel, WebP (sonst PNG).
 */
export async function bildVerkleinern(datei: File, kante = 512): Promise<Blob> {
  const bild = await createImageBitmap(datei);
  const s = Math.min(bild.width, bild.height);
  const leinwand = document.createElement('canvas');
  leinwand.width = kante; leinwand.height = kante;
  leinwand.getContext('2d')!.drawImage(bild, (bild.width - s) / 2, (bild.height - s) / 2, s, s, 0, 0, kante, kante);
  bild.close();
  const blob = await new Promise<Blob | null>((ok) => leinwand.toBlob(ok, 'image/webp', 0.85));
  if (blob && blob.type === 'image/webp') return blob;
  return await new Promise<Blob>((ok, fehler) => leinwand.toBlob((b) => (b ? ok(b) : fehler(new Error('bild'))), 'image/png'));
}
