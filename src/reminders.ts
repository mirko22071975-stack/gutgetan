import { Platform } from 'react-native';
import type { DrinkReminder } from './types';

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

const CHANNEL = 'trinken';
const MESSAGES = [
  'Kleine Trinkpause? Ein Glas Wasser tut gut.',
  'Zeit für einen Schluck – magst du kurz etwas trinken?',
  'Denk an dich: ein Glas Wasser oder Tee.',
  'Trinken nicht vergessen – in deinem Tempo.',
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
export async function applyReminders(r: DrinkReminder | undefined): Promise<void> {
  if (!N) return;
  try {
    await N.cancelAllScheduledNotificationsAsync();
    if (!r?.enabled) return;
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync(CHANNEL, {
        name: 'Trink-Erinnerung',
        importance: N.AndroidImportance.DEFAULT,
      });
    }
    const slots = reminderSlots(r);
    for (let i = 0; i < slots.length; i++) {
      await N.scheduleNotificationAsync({
        content: { title: 'Gutgetan', body: MESSAGES[i % MESSAGES.length] },
        trigger: {
          type: N.SchedulableTriggerInputTypes.DAILY,
          hour: Math.floor(slots[i] / 60),
          minute: slots[i] % 60,
          channelId: CHANNEL,
        },
      });
    }
  } catch {
    // Planen fehlgeschlagen (z. B. keine Erlaubnis) – die App läuft normal weiter.
  }
}
