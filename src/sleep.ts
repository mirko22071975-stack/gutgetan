import { addDays, dateKey } from './calc';
import type { Entry, Logs } from './types';
import { locale, t } from './i18n';

/** Minuten ab Mitternacht als „23:15“ */
export const hhmm = (m: number) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
};

/** Zeit im Bett in Minuten (Zubettgehen am Vorabend bis Aufstehen). */
export function timeInBed(bed?: number, wake?: number): number | undefined {
  if (bed === undefined || wake === undefined) return undefined;
  const d = (wake - bed + 1440) % 1440;
  return d === 0 ? undefined : d;
}

export const durationText = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h`;

/** Zubettgehzeit auf eine fortlaufende Skala (Nach Mitternacht = > 24 Uhr), damit Mittelwerte stimmen. */
export const bedScale = (m: number) => (m < 12 * 60 ? m + 1440 : m);

/** Übliche Zubettgehzeit aus den letzten 14 Tagen (Median), sonst 22:30. */
export function usualBedTime(logs: Logs, day: Date): number {
  const vals: number[] = [];
  for (let i = 0; i < 14; i++) {
    const b = logs[dateKey(addDays(day, -i))]?.bedTime;
    if (b !== undefined) vals.push(bedScale(b));
  }
  if (!vals.length) return 22 * 60 + 30;
  vals.sort((a, b) => a - b);
  return vals[Math.floor(vals.length / 2)] % 1440;
}

/** Spannweite (max − min) einer Liste von Uhrzeiten in Minuten. */
export function spread(times: number[], isBed = false): number | undefined {
  if (times.length < 3) return undefined;
  const v = times.map((t) => (isBed ? bedScale(t) : t));
  return Math.max(...v) - Math.min(...v);
}

// ── Koffein ──────────────────────────────────────────────

const CAFFEINE = /kaffee|espresso|cappuccino|\blatte\b|macchiato|flat white|americano|\bcola|schwarze?r? ?tee|grüne?r? ?tee|schwarztee|grüntee|matcha|\bmate\b|club-?mate|energy ?drink|energydrink|eistee/i;
const NO_CAFFEINE = /entkoffein|koffeinfrei|decaf|kräuter|früchte|rooibos/i;

export function isCaffeinated(name: string): boolean {
  return CAFFEINE.test(name) && !NO_CAFFEINE.test(name);
}

/** Grenze für Koffein: etwa 6 Stunden vor der üblichen Schlafenszeit, frühestens 13 Uhr. */
export function caffeineCutoff(logs: Logs, day: Date): number {
  const bed = bedScale(usualBedTime(logs, day));
  return Math.max(13 * 60, Math.min(bed - 6 * 60, 20 * 60));
}

const minutesOf = (ts: number) => {
  const d = new Date(ts);
  return d.getHours() * 60 + d.getMinutes();
};

/** Koffeinhaltige Einträge nach der Grenze (Zeitpunkt = wann eingetragen). */
export function lateCaffeine(entries: Entry[], cutoff: number, day: Date): { name: string; time: number }[] {
  const k = dateKey(day);
  return entries
    // nur Einträge, die am selben Tag erfasst wurden – sonst sagt die Uhrzeit nichts
    .filter((e) => dateKey(new Date(e.createdAt)) === k && isCaffeinated(e.name) && minutesOf(e.createdAt) >= cutoff)
    .map((e) => ({ name: e.name, time: minutesOf(e.createdAt) }))
    .sort((a, b) => a.time - b.time);
}

// ── Rückblick ────────────────────────────────────────────

const avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const de1 = (n: number) => n.toLocaleString(locale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** Vergleich: Schlafbewertung der Folgenacht bei zwei Gruppen von Tagen (je mind. 3 Tage). */
function compareNextSleep(
  logs: Logs,
  days: Date[],
  inGroup: (d: Date) => boolean | undefined,
): { yes: number; no: number; nYes: number; nNo: number } | undefined {
  const yes: number[] = [];
  const no: number[] = [];
  for (const d of days) {
    const g = inGroup(d);
    const s = logs[dateKey(addDays(d, 1))]?.sleep;
    if (g === undefined || s === undefined) continue;
    (g ? yes : no).push(s);
  }
  if (yes.length < 3 || no.length < 3) return undefined;
  return { yes: avg(yes), no: avg(no), nYes: yes.length, nNo: no.length };
}

/**
 * Vorsichtige Beobachtungen aus den letzten 4 Wochen – nur, wenn genug Daten da sind.
 * Bewusst als Beobachtung formuliert, nicht als Ursache.
 */
export function sleepInsights(logs: Logs, diary: Record<string, Entry[]>, today = new Date(), caffeine = true): string[] {
  const days = Array.from({ length: 28 }, (_, i) => addDays(today, -i - 1)); // ohne heute (Folgenacht fehlt)
  const out: string[] = [];

  const caf = caffeine && compareNextSleep(logs, days, (d) => {
    const e = diary[dateKey(d)];
    if (!e?.length) return undefined; // kein Tagebuch → keine Aussage
    return lateCaffeine(e, caffeineCutoff(logs, d), d).length > 0;
  });
  if (caf) {
    out.push(
      t("Nach Tagen mit spätem Koffein ({0}×) hast du deinen Schlaf im Schnitt mit {1} von 5 bewertet, an anderen Tagen ({2}×) mit {3}.", caf.nYes, de1(caf.yes), caf.nNo, de1(caf.no)),
    );
  }

  const first = days.filter((d) => logs[dateKey(d)]?.routine?.length).pop();
  if (first) {
    const r = compareNextSleep(logs, days.filter((d) => d >= first), (d) => !!logs[dateKey(d)]?.routine?.length);
    if (r) {
      out.push(
        t("Nach Abenden mit Abendroutine ({0}×) lag deine Schlafbewertung bei {1} von 5, ohne ({2}×) bei {3}.", r.nYes, de1(r.yes), r.nNo, de1(r.no)),
      );
    }
  }

  const wakes = Array.from({ length: 7 }, (_, i) => logs[dateKey(addDays(today, -i))]?.wakeTime).filter(
    (x): x is number => x !== undefined,
  );
  const sp = spread(wakes);
  if (sp !== undefined) {
    out.push(
      sp <= 60
        ? t("Deine Aufstehzeiten der letzten 7 Tage lagen nah beieinander (höchstens {0} Unterschied).", durationText(sp))
        : t("Deine Aufstehzeiten der letzten 7 Tage lagen bis zu {0} auseinander.", durationText(sp)),
    );
  }
  return out;
}
