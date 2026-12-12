import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { dailyGoal, dateKey, DEFAULT_WATER_GOAL } from './src/calc';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { WellbeingScreen } from './src/screens/WellbeingScreen';
import { useAppData } from './src/storage';
import { ThemeProvider, useTheme } from './src/theme';
import { DayLog } from './src/types';

type Tab = 'heute' | 'befinden' | 'verlauf' | 'profil';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'heute', label: 'Tagebuch', icon: '🍽️' },
  { key: 'befinden', label: 'Befinden', icon: '🌤️' },
  { key: 'verlauf', label: 'Verlauf', icon: '📊' },
  { key: 'profil', label: 'Profil', icon: '⚙️' },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

function Root() {
  const data = useAppData();
  return (
    <ThemeProvider mode={data.profile.themeMode ?? 'system'}>
      <Main data={data} />
    </ThemeProvider>
  );
}

function Main({ data }: { data: ReturnType<typeof useAppData> }) {
  const { colors, dark } = useTheme();
  const [tab, setTab] = useState<Tab>('heute');
  const [day, setDay] = useState(() => new Date());
  const goal = dailyGoal(data.profile);
  const waterGoal = data.profile.waterGoal ?? DEFAULT_WATER_GOAL;
  const key = dateKey(day);
  const log = data.logs[key] ?? {};
  const { setLogs } = data;

  const updateLog = useCallback(
    (patch: Partial<DayLog>) => setLogs((l) => ({ ...l, [key]: { ...(l[key] ?? {}), ...patch } })),
    [key, setLogs],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {!data.loaded ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {tab === 'heute' && (
            <TodayScreen
              day={day}
              setDay={setDay}
              log={log}
              updateLog={updateLog}
              waterGoal={waterGoal}
              diary={data.diary}
              setDiary={data.setDiary}
              goal={goal}
              customFoods={data.customFoods}
              setCustomFoods={data.setCustomFoods}
            />
          )}
          {tab === 'befinden' && <WellbeingScreen day={day} setDay={setDay} log={log} updateLog={updateLog} />}
          {tab === 'verlauf' && (
            <HistoryScreen diary={data.diary} logs={data.logs} goal={goal} waterGoal={waterGoal} />
          )}
          {tab === 'profil' && (
            <ProfileScreen profile={data.profile} setProfile={data.setProfile} setDiary={data.setDiary} />
          )}
        </View>
      )}
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card }}>
        {TABS.map((t) => {
          const active = t.key === tab;
          return (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 10 }}
            >
              <Text style={{ fontSize: 20, opacity: active ? 1 : 0.5 }}>{t.icon}</Text>
              <Text style={{ fontSize: 12, color: active ? colors.primary : colors.muted, fontWeight: active ? '700' : '400' }}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}
