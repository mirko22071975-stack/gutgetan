import { Platform } from 'react-native';
import type { DrinkReminder, EveningReminder, PauseTimer } from './types';
import { t, tk } from './i18n';

/**
 * Lokale Trink-Erinnerungen: Das Handy plant sie selbst, ganz ohne Server.
 * Auf iPhone und Android verfügbar (auch in Expo Go), nicht in der Web-Version.
 */
export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';

type N = typeof import('expo-notifications');
let N: N | null = null;
if (remindersSupported) {
  try {
    N = require('expo-notifications');
    N!.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    N = null;
  }
}

export const DEFAULT_REMINDER: DrinkReminder = { enabled: false, from: 9, to: 20, every: 120 };
export const DEFAULT_EVENING: EveningReminder = { enabled: false, hour: 20 };
export const DEFAULT_PAUSE: DrinkReminder = { enabled: false, from: 10, to: 17, every: 180 };

const PAUSE_CHANNEL = 'pausen';
const PAUSE_MESSAGES = [
  tk("Zeit für eine kurze Pause – hinlegen, Augen zu, durchatmen."),
  tk("Pause machen, bevor du sie brauchst. Magst du dir ein paar Minuten Ruhe gönnen?"),
  tk("Kurz innehalten: Wie geht es deinem Körper gerade?"),
];

/** Tätigkeiten für den Pausen-Timer */
export const TIMER_ACTIVITIES = [
  { value: 'bildschirm', label: tk("Bildschirmarbeit") },
  { value: 'lesen', label: tk("Lesen") },
  { value: 'haushalt', label: tk("Haushalt") },
  { value: 'andere', label: tk("Andere Tätigkeit") },
];
const TIMER_MESSAGES: Record<string, string> = {
  bildschirm: tk("Pause vom Bildschirm: Blick in die Ferne, Augen schließen, kurz durchatmen."),
  lesen: tk("Kurze Lesepause: Augen schließen und ein paar ruhige Atemzüge nehmen."),
  haushalt: tk("Kurz hinsetzen oder hinlegen – der Rest darf ein paar Minuten warten."),
  andere: tk("Zeit für deine geplante Pause – ein paar Minuten nur für dich."),
};

/** Zeitpunkte (ms) der Pausen eines Timers, die noch in der Zukunft liegen. */
export function timerSlots(timer: PauseTimer, now = Date.now()): number[] {
  const out: number[] = [];
  for (let at = timer.start + timer.every * 60000; at < timer.until && out.length < 48; at += timer.every * 60000) {
    if (at > now) out.push(at);
  }
  return out;
}

const CHANNEL = 'trinken';
const EVENING_CHANNEL = 'abend';
const EVENING_MESSAGES = [
  tk("Magst du kurz festhalten, wie dein Tag war?"),
  tk("Ein kurzer Blick zurück: Was hat dir heute gutgetan?"),
  tk("Zehn Sekunden für dich: Wie war deine Energie heute?"),
];
const MESSAGES = [
  tk("Kleine Trinkpause? Ein Glas Wasser tut gut."),
  tk("Zeit für einen Schluck – magst du kurz etwas trinken?"),
  tk("Denk an dich: ein Glas Wasser oder Tee."),
  tk("Trinken nicht vergessen – in deinem Tempo."),
];

/** Uhrzeiten (Minuten seit Mitternacht) zwischen von und bis im gewählten Abstand. */
export function reminderSlots(r: DrinkReminder): number[] {
  const out: number[] = [];
  for (let m = r.from * 60; m <= r.to * 60 && out.length < 24; m += r.every) out.push(m);
  return out;
}

export const formatTime = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;

/** Fragt die Erlaubnis an. true = Benachrichtigungen erlaubt. */
export async function requestReminderPermission(): Promise<boolean> {
  if (!N) return false;
  try {
    const current = await N.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await N.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

/** Plant alle Erinnerungen neu (oder löscht sie, wenn ausgeschaltet). */
export async function applyReminders(
  r: DrinkReminder | undefined,
  evening?: EveningReminder,
  pause?: DrinkReminder,
  timer?: PauseTimer,
  /** heutige Zusammenfassung für den Abend-Check-in (nur wenn eingeschaltet) */
  todaySummary?: string,
): Promise<void> {
  if (!N) return;
  try {
    await N.cancelAllScheduledNotificationsAsync();
    if (r?.enabled) {
      if (Platform.OS === 'android') {
        await N.setNotificationChannelAsync(CHANNEL, {
          name: 'Trink-Erinnerung',
          importance: N.AndroidImportance.DEFAULT,
        });
      }
      const slots = reminderSlots(r);
      for (let i = 0; i < slots.length; i++) {
        await N.scheduleNotificationAsync({
          content: { title: t("Gutgetan"), body: t(MESSAGES[i % MESSAGES.length]), data: { screen: 'heute' } },
          trigger: {
            type: N.SchedulableTriggerInputTypes.DAILY,
            hour: Math.floor(slots[i] / 60),
            minute: slots[i] % 60,
            channelId: CHANNEL,
          },
        });
      }
    }
    if (pause?.enabled) {
      if (Platform.OS === 'android') {
        await N.setNotificationChannelAsync(PAUSE_CHANNEL, {
          name: 'Pausen-Erinnerung',
          importance: N.AndroidImportance.DEFAULT,
        });
      }
      const slots = reminderSlots(pause);
      for (let i = 0; i < slots.length; i++) {
        await N.scheduleNotificationAsync({
          content: { title: t("Gutgetan"), body: t(PAUSE_MESSAGES[i % PAUSE_MESSAGES.length]), data: { screen: 'befinden' } },
          trigger: {
            type: N.SchedulableTriggerInputTypes.DAILY,
            hour: Math.floor(slots[i] / 60),
            minute: slots[i] % 60,
            channelId: PAUSE_CHANNEL,
          },
        });
      }
    }
    if (timer && timer.until > Date.now()) {
      if (Platform.OS === 'android') {
        await N.setNotificationChannelAsync(PAUSE_CHANNEL, {
          name: 'Pausen-Erinnerung',
          importance: N.AndroidImportance.DEFAULT,
        });
      }
      const timerNote = (at: number, body: string) =>
        N!.scheduleNotificationAsync({
          content: { title: t("Gutgetan"), body, data: { screen: 'befinden' } },
          trigger: { type: N!.SchedulableTriggerInputTypes.DATE, date: at, channelId: PAUSE_CHANNEL },
        });
      for (const at of timerSlots(timer)) await timerNote(at, t(TIMER_MESSAGES[timer.activity] ?? TIMER_MESSAGES.andere));
      await timerNote(timer.until, t("Dein Pausen-Timer ist zu Ende. Wie geht es dir gerade?"));
    }
    if (evening?.enabled) {
      if (Platform.OS === 'android') {
        await N.setNotificationChannelAsync(EVENING_CHANNEL, {
          name: 'Abend-Check-in',
          importance: N.AndroidImportance.DEFAULT,
        });
      }
      // Mit Tageszusammenfassung: heute einmalig mit dem aktuellen Stand, dieser Wochentag in den
      // nächsten Wochen einzeln (allgemeiner Text) – so gibt es keine doppelte Erinnerung.
      const now = new Date();
      const todayWd = now.getDay() + 1; // 1 = Sonntag wie bei den Wochen-Erinnerungen
      const withSummary = !!evening.summary && !!todaySummary;
      if (withSummary) {
        const at = new Date(now);
        at.setHours(evening.hour, 0, 0, 0);
        if (at.getTime() > now.getTime()) {
          await N.scheduleNotificationAsync({
            content: {
              title: t("Dein Tag heute"),
              body: todaySummary + '\n' + t("Magst du noch ergänzen, wie dein Tag war?"),
              data: { screen: 'befinden' },
            },
            trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: EVENING_CHANNEL },
          });
        }
        for (let w = 1; w <= 4; w++) {
          const later = new Date(at);
          later.setDate(at.getDate() + 7 * w);
          await N.scheduleNotificationAsync({
            content: { title: t("Gutgetan"), body: t(EVENING_MESSAGES[todayWd % EVENING_MESSAGES.length]), data: { screen: 'befinden' } },
            trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: later, channelId: EVENING_CHANNEL },
          });
        }
      }
      // Wochentags-Rotation des Textes: je Wochentag eine eigene wöchentliche Erinnerung
      for (let wd = 1; wd <= 7; wd++) {
        if (withSummary && wd === todayWd) continue;
        await N.scheduleNotificationAsync({
          content: {
            title: t("Gutgetan"),
            body: t(EVENING_MESSAGES[wd % EVENING_MESSAGES.length]),
            data: { screen: 'befinden' },
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes.WEEKLY,
            weekday: wd,
            hour: evening.hour,
            minute: 0,
            channelId: EVENING_CHANNEL,
          },
        });
      }
    }
  } catch {
    // Planen fehlgeschlagen (z. B. keine Erlaubnis) – die App läuft normal weiter.
  }
}

/** Ruft `cb` mit dem Ziel-Bildschirm auf, wenn jemand auf eine Erinnerung tippt. */
export function onReminderTap(cb: (screen: string) => void): () => void {
  if (!N) return () => {};
  const handle = (resp: any) => {
    const screen = resp?.notification?.request?.content?.data?.screen;
    if (typeof screen === 'string') cb(screen);
  };
  try {
    handle(N.getLastNotificationResponse());
    const sub = N.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  } catch {
    return () => {};
  }
}
