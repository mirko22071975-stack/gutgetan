import { DayLog, Entry, Profile } from './types';

export const DEFAULT_GOAL = 2000;

/** Grundumsatz nach Mifflin-St Jeor (kcal/Tag). */
export function bmr(p: Profile): number | undefined {
  if (!p.age || !p.heightCm || !p.weightKg || !p.sex) return undefined;
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  const offset = p.sex === 'm' ? 5 : p.sex === 'w' ? -161 : -78;
  return base + offset;
}

/** Geschätzter Gesamtumsatz = Grundumsatz × Aktivitätsfaktor (PAL). */
export function tdee(p: Profile): number | undefined {
  const b = bmr(p);
  return b === undefined ? undefined : b * p.activity;
}

/** Vorgeschlagenes Tagesziel; bewusst moderat und nie unter dem Grundumsatz. */
export function suggestedGoal(p: Profile): number | undefined {
  const t = tdee(p);
  const b = bmr(p);
  if (t === undefined || b === undefined) return undefined;
  const delta = p.goalMode === 'reduzieren' ? -300 : p.goalMode === 'aufbauen' ? 300 : 0;
  return Math.round(Math.max(b, t + delta) / 10) * 10;
}

export function dailyGoal(p: Profile): number {
  return p.manualGoal ?? suggestedGoal(p) ?? DEFAULT_GOAL;
}

export function sum(entries: Entry[]) {
  return entries.reduce(
    (a, e) => ({
      kcal: a.kcal + e.kcal,
      protein: a.protein + e.protein,
      carbs: a.carbs + e.carbs,
      fat: a.fat + e.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

export function formatDay(d: Date): string {
  const today = dateKey(new Date());
  const k = dateKey(d);
  if (k === today) return 'Heute';
  if (k === dateKey(addDays(new Date(), -1))) return 'Gestern';
  const wd = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()];
  return `${wd}, ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** Überschrift und Datumszeile für die Tagesansicht, z. B. „Heute“ / „Sonntag, 13. Dezember 2026“. */
export function dayTitle(d: Date): { title: string; subtitle: string } {
  const k = dateKey(d);
  const full = `${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  const wd = WEEKDAYS[d.getDay()];
  if (k === dateKey(new Date())) return { title: 'Heute', subtitle: `${wd}, ${full}` };
  if (k === dateKey(addDays(new Date(), -1))) return { title: 'Gestern', subtitle: `${wd}, ${full}` };
  return { title: wd, subtitle: full };
}

/** Parst deutsche Zahleneingaben ("12,5"). */
export function num(s: string): number | undefined {
  const v = parseFloat(s.replace(',', '.'));
  return Number.isFinite(v) ? v : undefined;
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export const DEFAULT_WATER_GOAL = 1500;

export function parseKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const LEVEL_LABEL = ['gering', 'mittel', 'hoch'] as const;
export const MOOD_LABEL = ['', 'sehr schlecht', 'eher schlecht', 'mittel', 'eher gut', 'sehr gut'] as const;

/** Zahl im deutschen Format, max. eine Nachkommastelle. */
export function de(n: number, digits = 1): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: digits });
}

/** Getränke-ml aus dem Tagebuch */
export function drinkMl(entries: Entry[] = []): number {
  return entries.reduce((a, e) => a + (e.drinkMl ?? 0), 0);
}

/** Trinkmenge gesamt = manuelle Eingabe + Getränke aus dem Tagebuch */
export function waterTotal(log: DayLog | undefined, entries: Entry[] = []): number {
  return (log?.water ?? 0) + drinkMl(entries);
}
