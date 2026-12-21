import type { Diary, Entry, QuickItem } from './types';

/** Eindeutiger Schlüssel einer Vorlage: gleicher Name, gleiche Menge, gleiche kcal. */
export const quickKey = (q: QuickItem) => `${q.name}|${q.grams}|${q.kcal}`;

export function toQuick(e: Entry): QuickItem {
  const { id, meal, createdAt, ...rest } = e;
  return rest;
}

/** Die zuletzt eingetragenen, unterschiedlichen Dinge – neueste zuerst; mit `meal` nur die aus dieser Mahlzeit. */
export function recentItems(diary: Diary, max = 8, meal?: Entry['meal']): QuickItem[] {
  const all = Object.values(diary)
    .flat()
    .filter((e) => !meal || e.meal === meal)
    .sort((a, b) => b.createdAt - a.createdAt);
  const seen = new Set<string>();
  const out: QuickItem[] = [];
  for (const e of all) {
    const q = toQuick(e);
    const k = quickKey(q);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(q);
    if (out.length >= max) break;
  }
  return out;
}
