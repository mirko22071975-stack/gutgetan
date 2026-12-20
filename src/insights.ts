import { addDays, dateKey, parseKey } from './calc';
import type { DayLog, Logs, Plan, SpecialDay } from './types';

/** Montag der Woche, in der d liegt. */
export function weekStart(d: Date): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const offset = (s.getDay() + 6) % 7; // Mo = 0
  return addDays(s, -offset);
}

export interface TreasureItem {
  key: string;
  date: Date;
  text: string;
}

/** Alle „Was hat mir gutgetan?“-Einträge, neueste zuerst. */
export function treasures(logs: Logs): TreasureItem[] {
  return Object.entries(logs)
    .filter(([, l]) => l.good?.trim())
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([key, l]) => ({ key, date: parseKey(key), text: l.good!.trim() }));
}

/** Ein schwerer Tag: wenig Energie, schlechtes Befinden oder PEM. */
export function isHardDay(l: DayLog): boolean {
  return (l.energy !== undefined && l.energy <= 3) || (l.mood !== undefined && l.mood <= 2) || !!l.pem;
}

/** Wählt für einen Tag stabil einen früheren Gutgetan-Eintrag aus (nicht vom selben Tag). */
export function pickTreasure(logs: Logs, day: Date): TreasureItem | undefined {
  const k = dateKey(day);
  const list = treasures(logs).filter((t) => t.key < k);
  if (!list.length) return undefined;
  let h = 0;
  for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

export interface WeekSummary {
  start: Date;
  end: Date;
  daysWithEntries: number;
  goodDays: number;
  pemDays: number;
  /** markierte besondere Tage (akut krank, Krankenhaus …) */
  specialDays: number;
  /** die besonderen Tage mit ihrer Art */
  specials: { date: Date; kinds: SpecialDay[] }[];
  avgEnergy?: number;
  goods: string[];
  plans: { plan: Plan; done: number }[];
}

/** Zusammenfassung von Montag bis Sonntag ab `start`. */
export function weekSummary(logs: Logs, start: Date, plans: Plan[] = []): WeekSummary {
  const energies: number[] = [];
  let daysWithEntries = 0;
  let goodDays = 0;
  let pemDays = 0;
  let specialDays = 0;
  const specials: { date: Date; kinds: SpecialDay[] }[] = [];
  const goods: string[] = [];
  const done: Record<string, number> = {};
  for (let i = 0; i < 7; i++) {
    const l = logs[dateKey(addDays(start, i))];
    if (!l) continue;
    const has =
      l.energy !== undefined || l.mood !== undefined || l.pem !== undefined || !!l.good?.trim() || !!l.symptoms?.length || !!l.special?.length;
    if (has) daysWithEntries++;
    if (l.energy !== undefined) energies.push(l.energy);
    if ((l.energy !== undefined && l.energy >= 6) || (l.mood !== undefined && l.mood >= 4)) goodDays++;
    if (l.pem) pemDays++;
    if (l.special?.length) {
      specialDays++;
      specials.push({ date: addDays(start, i), kinds: l.special });
    }
    // mehrere Schätze eines Tages sind mit „ · “ verbunden
    l.good
      ?.split(' · ')
      .map((g) => g.trim())
      .filter((g) => g && !goods.includes(g))
      .forEach((g) => goods.push(g));
    l.plansDone?.forEach((id) => (done[id] = (done[id] ?? 0) + 1));
  }
  return {
    start,
    end: addDays(start, 6),
    daysWithEntries,
    goodDays,
    pemDays,
    specialDays,
    specials,
    avgEnergy: energies.length ? energies.reduce((a, b) => a + b, 0) / energies.length : undefined,
    goods,
    plans: plans.map((plan) => ({ plan, done: done[plan.id] ?? 0 })),
  };
}

/** Tage zwischen zwei Datumsschlüsseln. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86400000);
}
