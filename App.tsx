import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { dailyGoal } from './src/calc';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { useAppData } from './src/storage';
import { colors } from './src/theme';

type Tab = 'heute' | 'verlauf' | 'profil';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'heute', label: 'Tagebuch', icon: '🍽️' },
  { key: 'verlauf', label: 'Verlauf', icon: '📊' },
  { key: 'profil', label: 'Profil', icon: '⚙️' },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const data = useAppData();
  const [tab, setTab] = useState<Tab>('heute');
  const goal = dailyGoal(data.profile);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style="dark" />
      {!data.loaded ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {tab === 'heute' && (
            <TodayScreen
              diary={data.diary}
              setDiary={data.setDiary}
              goal={goal}
              customFoods={data.customFoods}
              setCustomFoods={data.setCustomFoods}
            />
          )}
          {tab === 'verlauf' && <HistoryScreen diary={data.diary} goal={goal} />}
          {tab === 'profil' && (
            <ProfileScreen profile={data.profile} setProfile={data.setProfile} setDiary={data.setDiary} />
          )}
        </View>
      )}
      <View
        style={{
          flexDirection: 'row',
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.card,
        }}
      >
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
