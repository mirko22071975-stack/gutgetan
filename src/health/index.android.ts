import type { HealthApi, HealthDay } from './types';
import { dayRange, nightRange, round } from './types';
import { tk } from '../i18n';
export * from './types';

type HC = typeof import('react-native-health-connect');
/**
 * Health Connect ist in der ersten Play-Store-Version bewusst abgeschaltet: Google prüft
 * Gesundheits-Berechtigungen gesondert. Zum Einschalten: hier auf true setzen, in app.json
 * das Plugin „react-native-health-connect“ samt Berechtigungen wieder eintragen und in
 * package.json den Eintrag unter expo.autolinking.exclude entfernen.
 */
const HEALTH_CONNECT_ENABLED = false;

let hc: HC | null = null;
if (HEALTH_CONNECT_ENABLED) {
  try {
    hc = require('react-native-health-connect');
  } catch {
    hc = null;
  }
}

const PERMS = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'HeartRate' },
  { accessType: 'read', recordType: 'RestingHeartRate' },
  { accessType: 'read', recordType: 'SleepSession' },
] as const;

let initialized = false;
async function ensureInit() {
  if (!hc) return false;
  if (!initialized) initialized = await hc.initialize();
  return initialized;
}

async function safe<T>(p: () => Promise<T>): Promise<T | undefined> {
  try {
    return await p();
  } catch {
    return undefined;
  }
}

export const health: HealthApi | null = hc
  ? {
      sourceName: 'Health Connect',
      async isAvailable() {
        try {
          const status = await hc!.getSdkStatus();
          return status === hc!.SdkAvailabilityStatus.SDK_AVAILABLE;
        } catch {
          return false;
        }
      },
      async requestAccess() {
        try {
          if (!(await ensureInit())) return false;
          await hc!.requestPermission(PERMS as any);
          return true;
        } catch {
          return false;
        }
      },
      async readDay(day: Date): Promise<HealthDay> {
        if (!(await ensureInit())) return {};
        const { start, end } = dayRange(day);
        const timeRangeFilter = {
          operator: 'between' as const,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
        };
        const steps = await safe(() => hc!.aggregateRecord({ recordType: 'Steps', timeRangeFilter }));
        const hr = await safe(() => hc!.aggregateRecord({ recordType: 'HeartRate', timeRangeFilter }));
        const rest = await safe(() => hc!.aggregateRecord({ recordType: 'RestingHeartRate', timeRangeFilter }));
        const night = nightRange(day);
        const sleep = await safe(() =>
          hc!.aggregateRecord({
            recordType: 'SleepSession',
            timeRangeFilter: {
              operator: 'between',
              startTime: night.start.toISOString(),
              endTime: night.end.toISOString(),
            },
          }),
        );
        return {
          steps: round(steps?.COUNT_TOTAL),
          hrAvg: round(hr?.BPM_AVG),
          hrMin: round(hr?.BPM_MIN),
          hrMax: round(hr?.BPM_MAX),
          restingHr: round(rest?.BPM_AVG),
          sleepMin: round(sleep ? sleep.SLEEP_DURATION_TOTAL / 60 : undefined),
          fetchedAt: Date.now(),
        };
      },
      openSettings() {
        try {
          hc!.openHealthConnectSettings();
        } catch {}
      },
    }
  : null;

export const healthUnavailableReason = !HEALTH_CONNECT_ENABLED
  ? tk('Die Verknüpfung mit Health Connect folgt in einer späteren Version der App.')
  : hc
  ? ''
  : tk("Health Connect ist in dieser App-Version nicht verfügbar (z. B. in Expo Go). Dafür wird die installierte App aus einem eigenen Build benötigt.");
