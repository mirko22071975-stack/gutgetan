import { useCallback, useEffect, useRef, useState } from 'react';
import { addDays, dateKey } from '../calc';
import type { Logs } from '../types';
import { health } from './index';

const SYNC_DAYS = 14;

/**
 * Liest Gesundheitsdaten der letzten 14 Tage ein, solange die Verbindung aktiv ist.
 * Bereits gelesene ältere Tage werden nicht erneut abgefragt; heute und gestern schon,
 * weil dort oft noch Daten (z. B. von der Uhr) nachkommen.
 */
export function useHealthSync(
  enabled: boolean,
  loaded: boolean,
  logs: Logs,
  setLogs: (fn: (l: Logs) => Logs) => void,
) {
  const [busy, setBusy] = useState(false);
  const logsRef = useRef(logs);
  logsRef.current = logs;

  const syncDays = useCallback(
    async (days: Date[]) => {
      if (!health) return;
      setBusy(true);
      try {
        for (const d of days) {
          const data = await health.readDay(d);
          const k = dateKey(d);
          setLogs((l) => ({ ...l, [k]: { ...(l[k] ?? {}), health: data } }));
        }
      } finally {
        setBusy(false);
      }
    },
    [setLogs],
  );

  useEffect(() => {
    if (!enabled || !loaded || !health) return;
    const today = new Date();
    const due: Date[] = [];
    for (let i = 0; i < SYNC_DAYS; i++) {
      const d = addDays(today, -i);
      if (i < 2 || !logsRef.current[dateKey(d)]?.health?.fetchedAt) due.push(d);
    }
    syncDays(due).catch(() => {});
  }, [enabled, loaded, syncDays]);

  return { busy, syncDays };
}
