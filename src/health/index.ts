// Web / Fallback: keine Gesundheitsdaten verfügbar.
import type { HealthApi } from './types';
import { tk } from '../i18n';
export * from './types';

export const health: HealthApi | null = null;
export const healthUnavailableReason =
  tk("Die Verknüpfung mit Apple Health oder Health Connect gibt es nur in der installierten App auf iPhone oder Android – nicht in der Web-Version.");
