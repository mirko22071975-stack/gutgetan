export interface HealthDay {
  steps?: number;
  hrAvg?: number; // Schläge/min, Tagesdurchschnitt
  hrMin?: number;
  hrMax?: number;
  restingHr?: number; // Ruhepuls
  sleepMin?: number; // Schlafdauer der Nacht, die an diesem Tag endet
  fetchedAt?: number;
}

export interface HealthApi {
  /** Plattform-Name für Hinweise, z. B. „Apple Health“. */
  sourceName: string;
  /** Kann auf diesem Gerät grundsätzlich genutzt werden? */
  isAvailable(): Promise<boolean>;
  /** Fragt die Leseberechtigung an. true = Anfrage ohne Fehler durchgelaufen. */
  requestAccess(): Promise<boolean>;
  /** Liest die Werte für einen Kalendertag (lokale Zeit). */
  readDay(day: Date): Promise<HealthDay>;
  /** Öffnet die Einstellungen der Gesundheits-App, falls möglich. */
  openSettings?(): void;
}

export function dayRange(day: Date) {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

/** Fenster für die Nacht, die am gegebenen Tag endet: Vortag 18 Uhr bis 12 Uhr. */
export function nightRange(day: Date) {
  const { start } = dayRange(day);
  const s = new Date(start);
  s.setHours(-6);
  const e = new Date(start);
  e.setHours(12);
  return { start: s, end: e };
}

/** Überlappende Intervalle zusammenführen (z. B. iPhone + Uhr), Summe in Minuten. */
export function mergedMinutes(intervals: { start: number; end: number }[]) {
  const sorted = intervals.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  let total = 0;
  let curS = -1;
  let curE = -1;
  for (const i of sorted) {
    if (i.start > curE) {
      if (curE > curS) total += curE - curS;
      curS = i.start;
      curE = i.end;
    } else if (i.end > curE) curE = i.end;
  }
  if (curE > curS) total += curE - curS;
  return Math.round(total / 60000);
}

export const round = (n: number | undefined) =>
  n == null || !isFinite(n) || n <= 0 ? undefined : Math.round(n);
