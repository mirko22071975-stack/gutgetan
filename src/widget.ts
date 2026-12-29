import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { Lang } from './i18n';
import type { DayLog, Logs, Profile, WidgetEntry } from './types';

/**
 * Android-Startbildschirm-Widget (Kotlin-Teil: modules/gutgetan-widget).
 * Das Widget sammelt Tipps in einem eigenen Eingangskorb. Hier werden sie beim Öffnen der App
 * ins Tagesprotokoll übernommen – jeder genau einmal, erkennbar an seiner ID.
 */
interface NativeWidget {
  getEvents(): string;
  removeEvents(ids: string[]): void;
  clear(): void;
  setSettings(pauseMinutes: number, notifyPauseEnd: boolean, lang: string): void;
  canExact(): boolean;
  openExactSettings(): void;
}

export interface WidgetEvent extends WidgetEntry {
  /** Kalendertag beim Tippen (YYYY-MM-DD) */
  day: string;
  /** im Widget wieder zurückgenommen */
  undone: boolean;
}

/** null in der Web-Version, auf dem iPhone und in Expo Go */
export const widget = Platform.OS === 'android' ? requireOptionalNativeModule<NativeWidget>('GutgetanWidget') : null;

export const DEFAULT_WIDGET_PAUSE = 15;
const GLASS_ML = 250;
const ENERGY: Record<string, number> = { gut: 8, mittel: 5, wenig: 2 };

const inLog = (logs: Logs, e: WidgetEvent) => !!logs[e.day]?.widget?.some((x) => x.id === e.id);

/** Energie des Tages aus den Widget-Tipps; ein in der App eingetragener Wert bleibt unberührt. */
function withEnergy(log: DayLog): DayLog {
  if (log.energy !== undefined && !log.energyFromWidget) return log;
  const last = (log.widget ?? []).filter((x) => x.kind === 'energie').pop();
  return { ...log, energy: last && ENERGY[last.value!], energyFromWidget: last ? true : undefined };
}

/** Übernimmt neue Einträge und nimmt zurückgenommene wieder heraus. Mehrfach ausführen ändert nichts. */
export function mergeWidgetEvents(logs: Logs, events: WidgetEvent[]): Logs {
  let out = logs;
  for (const e of events) {
    if (inLog(out, e) !== e.undone) continue;
    const { day, undone, ...entry } = e;
    const log = { ...out[day] };
    const sign = undone ? -1 : 1;
    log.widget = undone ? log.widget!.filter((x) => x.id !== e.id) : [...(log.widget ?? []), entry];
    if (e.kind === 'glas') log.water = Math.max(0, (log.water ?? 0) + sign * GLASS_ML);
    if (e.kind === 'pause') log.pauses = Math.max(0, (log.pauses ?? 0) + sign) || undefined;
    out = { ...out, [day]: e.kind === 'energie' ? withEnergy(log) : log };
  }
  return out;
}

/**
 * Einträge, die das Widget nicht mehr braucht. `saved` muss frisch vom Speicher gelesen sein, damit nur
 * verschwindet, was die App sicher hat. Der heutige Tag und die letzte Energie-Auswahl bleiben im Widget sichtbar.
 */
export function finishedWidgetEvents(saved: Logs, events: WidgetEvent[], today: string, now: number): string[] {
  const lastEnergy = events.filter((e) => e.kind === 'energie' && !e.undone).pop();
  return events
    .filter((e) => (e.undone ? !inLog(saved, e) : inLog(saved, e) && e.day < today && now - e.at > 3600000 && e !== lastEnergy))
    .map((e) => e.id);
}

export function readWidgetEvents(): WidgetEvent[] {
  return widget ? JSON.parse(widget.getEvents()) : [];
}

export function applyWidgetSettings(profile: Profile, lang: Lang) {
  widget?.setSettings(profile.widgetPause ?? DEFAULT_WIDGET_PAUSE, !!profile.widgetNotify, lang);
}
