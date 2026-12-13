import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { Diary, Food, Logs, Profile, QuickItem } from './types';

const KEYS = {
  diary: 'kalorien.diary.v1',
  profile: 'kalorien.profile.v1',
  foods: 'kalorien.customFoods.v1',
  logs: 'kalorien.daylogs.v1',
  favorites: 'kalorien.favorites.v1',
};

const DEFAULT_PROFILE: Profile = { activity: 1.375, goalMode: 'halten' };

function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (raw) setValue(JSON.parse(raw) as T);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [key]);

  const update = useCallback(
    (fn: (prev: T) => T) => {
      setValue((prev) => {
        const next = fn(prev);
        AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [key],
  );

  return [value, update, loaded] as const;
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
