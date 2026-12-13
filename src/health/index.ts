// Web / Fallback: keine Gesundheitsdaten verfügbar.
import type { HealthApi } from './types';
import { tk } from '../i18n';
export * from './types';

export const health: HealthApi | null = null;
export const healthUnavailableReason =
  tk("Gesundheitsdaten gibt es nur in der installierten App auf iPhone (Apple Health) oder Android (Health Connect) – nicht in der Web-Version und nicht in Expo Go.");
