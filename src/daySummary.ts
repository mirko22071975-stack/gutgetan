import { de, MOOD_LABEL, waterTotal } from './calc';
import { t } from './i18n';
import type { DayLog, Entry } from './types';

/**
 * Kurze, wertfreie Zusammenfassung des Tages für den Abend-Check-in (Handy und Smartwatch).
 * undefined, wenn heute noch nichts festgehalten ist.
 */
export function daySummary(log: DayLog | undefined, entries: Entry[] = []): string | undefined {
  const parts: string[] = [];
  if (log?.mood) parts.push(t("Befinden {0}", t(MOOD_LABEL[log.mood])));
  if (log?.energy !== undefined) parts.push(t("Energie {0}/10", log.energy));
  const ml = waterTotal(log, entries);
  if (ml > 0) parts.push(t("{0} l getrunken", de(ml / 1000, 2)));
  if (log?.pauses) parts.push(log.pauses === 1 ? t("1 Pause") : t("{0} Pausen", log.pauses));
  const good = log?.good?.trim();
  if (good) parts.push(t("Hat gutgetan: {0}", good.length > 40 ? good.slice(0, 39) + '…' : good));
  return parts.length ? parts.join(' · ') : undefined;
}
