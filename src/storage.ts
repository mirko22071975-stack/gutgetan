import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { notify } from './dialog';
import { t } from './i18n';
import { Diary, Food, Logs, Profile, QuickItem } from './types';

const KEYS = {
  diary: 'kalorien.diary.v1',
  profile: 'kalorien.profile.v1',
  foods: 'kalorien.customFoods.v1',
  logs: 'kalorien.daylogs.v1',
  favorites: 'kalorien.favorites.v1',
};

const DEFAULT_PROFILE: Profile = { activity: 1.375, goalMode: 'halten' };

/** Unlesbare Daten werden unter diesem Schlüssel aufgehoben, bevor neu gespeichert wird. */
const rescueKey = (key: string) => `${key}.unlesbar`;

// Jeder Hinweis erscheint höchstens einmal pro Start der App.
const shown = new Set<'corrupt' | 'readError' | 'writeError'>();
function tell(kind: 'corrupt' | 'readError' | 'writeError') {
  if (shown.has(kind)) return;
  shown.add(kind);
  const msg = {
    corrupt: t("Ein Teil deiner gespeicherten Daten ließ sich nicht lesen. Damit nichts verloren geht, hat Gutgetan eine Kopie davon sicher aufgehoben. Neue Einträge werden wie gewohnt gespeichert. Wenn du magst, melde dich über „Feedback geben“."),
    readError: t("Deine gespeicherten Daten ließen sich gerade nicht öffnen. Damit nichts überschrieben wird, speichert Gutgetan neue Eingaben vorerst nicht. Bitte schließe die App einmal ganz und öffne sie dann neu."),
    writeError: t("Deine letzte Eingabe konnte nicht gespeichert werden – vielleicht ist der Speicher deines Geräts voll. Bitte prüfe das und erstelle eine Sicherung, sobald es wieder klappt."),
  }[kind];
  // nach dem Zeichnen zeigen, nicht mitten im Laden
  setTimeout(() => notify(t("Hinweis zu deinen Daten"), msg), 300);
}

function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  // Schreiben erst, wenn das Laden (und ggf. das Aufheben unlesbarer Daten) abgeschlossen ist
  const ready = useRef<{ promise: Promise<void>; done: () => void } | null>(null);
  if (!ready.current) {
    let done = () => {};
    const promise = new Promise<void>((r) => (done = r));
    ready.current = { promise, done };
  }
  // Lesen ist fehlgeschlagen: nichts überschreiben
  const blocked = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(key)
      .then(
        async (raw) => {
          if (!raw) return;
          try {
            setValue(JSON.parse(raw) as T);
          } catch {
            // unlesbar: Rohtext aufheben, eine schon vorhandene Kopie aber nicht überschreiben
            try {
              if ((await AsyncStorage.getItem(rescueKey(key))) == null) await AsyncStorage.setItem(rescueKey(key), raw);
            } catch {
              blocked.current = true; // Kopie nicht sicher – dann lieber nichts überschreiben
              tell('readError');
              return;
            }
            tell('corrupt');
          }
        },
        () => {
          blocked.current = true;
          tell('readError');
        },
      )
      .finally(() => {
        ready.current!.done();
        setLoaded(true);
      });
  }, [key]);

  const update = useCallback(
    (fn: (prev: T) => T) => {
      setValue((prev) => {
        const next = fn(prev);
        const json = JSON.stringify(next);
        ready.current!.promise.then(() => {
          if (blocked.current) return;
          AsyncStorage.setItem(key, json).catch(() => tell('writeError'));
        });
        return next;
      });
    },
    [key],
  );

  return [value, update, loaded] as const;
}

/** Für „Alle Daten löschen“: auch aufgehobene Kopien unlesbarer Daten entfernen. */
export function removeRescuedData(): Promise<void> {
  return AsyncStorage.multiRemove(Object.values(KEYS).map(rescueKey)).catch(() => {});
}

export function useAppData() {
  const [diary, setDiary, l1] = usePersisted<Diary>(KEYS.diary, {});
  const [profile, setProfile, l2] = usePersisted<Profile>(KEYS.profile, DEFAULT_PROFILE);
  const [customFoods, setCustomFoods, l3] = usePersisted<Food[]>(KEYS.foods, []);
  const [logs, setLogs, l4] = usePersisted<Logs>(KEYS.logs, {});
  const [favorites, setFavorites, l5] = usePersisted<QuickItem[]>(KEYS.favorites, []);
  return {
    diary, setDiary, profile, setProfile, customFoods, setCustomFoods, logs, setLogs, favorites, setFavorites,
    loaded: l1 && l2 && l3 && l4 && l5,
  };
}
