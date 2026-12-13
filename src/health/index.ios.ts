import { Linking } from 'react-native';
import type { HealthApi, HealthDay } from './types';
import { tk } from '../i18n';
import { dayRange, mergedMinutes, nightRange, round } from './types';
export * from './types';

type HK = typeof import('@kingstinct/react-native-healthkit');
let hk: HK | null = null;
try {
  // In Expo Go fehlt das native Modul – dann bleibt hk null.
  hk = require('@kingstinct/react-native-healthkit');
} catch {
  hk = null;
}

const READ = [
  'HKQuantityTypeIdentifierStepCount',
  'HKQuantityTypeIdentifierHeartRate',
  'HKQuantityTypeIdentifierRestingHeartRate',
  'HKCategoryTypeIdentifierSleepAnalysis',
] as const;

// asleep (1), core (3), deep (4), REM (5) – nicht „im Bett“ (0) oder „wach“ (2)
const ASLEEP = new Set([1, 3, 4, 5]);

async function safe<T>(p: () => Promise<T>): Promise<T | undefined> {
  try {
    return await p();
  } catch {
    return undefined;
  }
}

export const health: HealthApi | null = hk
  ? {
      sourceName: 'Apple Health',
      async isAvailable() {
        try {
          return hk!.isHealthDataAvailable();
        } catch {
          return false;
        }
      },
      async requestAccess() {
        try {
          await hk!.requestAuthorization({ toRead: READ as any });
          return true;
        } catch {
          return false;
        }
      },
      async readDay(day: Date): Promise<HealthDay> {
        const { start, end } = dayRange(day);
        const filter = { date: { startDate: start, endDate: end } };
        const steps = await safe(() =>
          hk!.queryStatisticsForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], {
            filter,
            unit: 'count',
          }),
        );
        const hr = await safe(() =>
          hk!.queryStatisticsForQuantity(
            'HKQuantityTypeIdentifierHeartRate',
            ['discreteAverage', 'discreteMin', 'discreteMax'],
            { filter, unit: 'count/min' },
          ),
        );
        const rest = await safe(() =>
          hk!.queryStatisticsForQuantity('HKQuantityTypeIdentifierRestingHeartRate', ['discreteAverage'], {
            filter,
            unit: 'count/min',
          }),
        );
        const night = nightRange(day);
        const sleep = await safe(() =>
          hk!.queryCategorySamples('HKCategoryTypeIdentifierSleepAnalysis', {
            limit: 0,
            filter: { date: { startDate: night.start, endDate: night.end } },
          }),
        );
        const sleepMin = sleep
          ? mergedMinutes(
              sleep
                .filter((s: any) => ASLEEP.has(Number(s.value)))
                .map((s: any) => ({
                  start: new Date(s.startDate).getTime(),
                  end: new Date(s.endDate).getTime(),
                })),
            )
          : undefined;
        return {
          steps: round(steps?.sumQuantity?.quantity),
          hrAvg: round(hr?.averageQuantity?.quantity),
          hrMin: round(hr?.minimumQuantity?.quantity),
          hrMax: round(hr?.maximumQuantity?.quantity),
          restingHr: round(rest?.averageQuantity?.quantity),
          sleepMin: sleepMin || undefined,
          fetchedAt: Date.now(),
        };
      },
      openSettings() {
        // Berechtigungen verwaltet man in iOS unter Einstellungen › Health › Datenzugriff.
        Linking.openURL('x-apple-health://').catch(() => Linking.openSettings());
      },
    }
  : null;

export const healthUnavailableReason = hk
  ? ''
  : tk('Apple Health ist in dieser App-Version nicht verfügbar (z. B. in Expo Go). Dafür wird die installierte App aus einem eigenen Build benötigt.');
