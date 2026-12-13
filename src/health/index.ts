// Web / Fallback: keine Gesundheitsdaten verfügbar.
import type { HealthApi } from './types';
export * from './types';

export const health: HealthApi | null = null;
export const healthUnavailableReason =
  'Gesundheitsdaten gibt es nur in der installierten App auf iPhone (Apple Health) oder Android (Health Connect) – nicht in der Web-Version und nicht in Expo Go.';
