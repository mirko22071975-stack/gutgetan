import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { AddFoodModal } from '../components/AddFoodModal';
import { Card, ProgressBar, Section } from '../components/ui';
import { addDays, dateKey, drinkMl, sum } from '../calc';
import { weekStart, weekSummary } from '../insights';
import { QuickCheckin } from '../components/QuickCheckin';
import { TreasureHint } from '../components/TreasureHint';
import { WeeklyReview } from '../components/WeeklyReview';
import { confirmDelete } from '../dialog';
import { DayHeader } from '../components/DayHeader';
import { WaterCard } from '../components/WaterCard';
import { DayLog, Diary, Entry, Food, Logs, Meal, MEALS, Profile, QuickItem } from '../types';
import { quickKey, recentItems, toQuick } from '../quick';

const MEAL_ICON: Record<Meal, React.ComponentProps<typeof Ionicons>['name']> = {
  fruehstueck: 'cafe',
  mittag: 'restaurant',
  nachmittag: 'time',
  abend: 'moon',
  snack: 'ice-cream',
};

export function TodayScreen({
  day,
  setDay,
  log,
  updateLog,
  waterGoal,
  diary,
  setDiary,
  goal,
  customFoods,
  setCustomFoods,
  logs,
  profile,
  setProfile,
  onOpenBefinden,
  welcomeBack,
  onDismissWelcomeBack,
  favorites,
  setFavorites,
  footer,
}: {
  day: Date;
  setDay: (d: Date) => void;
  log: DayLog;
  updateLog: (patch: Partial<DayLog>) => void;
  waterGoal: number;
  diary: Diary;
  setDiary: (fn: (d: Diary) => Diary) => void;
  goal: number;
  customFoods: Food[];
  setCustomFoods: (fn: (f: Food[]) => Food[]) => void;
  logs: Logs;
  profile: Profile;
  setProfile: (fn: (p: Profile) => Profile) => void;
  onOpenBefinden: () => void;
  welcomeBack: number;
  onDismissWelcomeBack: () => void;
  favorites: QuickItem[];
  setFavorites: (fn: (f: QuickItem[]) => QuickItem[]) => void;
  footer?: React.ReactNode;
}) {
  const { colors, styles } = useTheme();
  const isToday = dateKey(day) === dateKey(new Date());
  const thisWeek = weekStart(new Date());
  const thisWeekKey = dateKey(thisWeek);
  const lastWeek = weekSummary(logs, addDays(thisWeek, -7), profile.plans ?? []);
  const showReview = profile.weekReviewSeen !== thisWeekKey && lastWeek.daysWithEntries > 0;
  const [modalMeal, setModalMeal] = useState<Meal | null>(null);
  const key = dateKey(day);
  const entries = diary[key] ?? [];
  const total = sum(entries);
  const remaining = goal - total.kcal;

  const recent = recentItems(diary);
  const favKeys = new Set(favorites.map(quickKey));
  const toggleFavorite = (q: QuickItem) =>
    setFavorites((list) =>
      list.some((f) => quickKey(f) === quickKey(q)) ? list.filter((f) => quickKey(f) !== quickKey(q)) : [q, ...list],
    );
  const addEntry = (e: Entry) => setDiary((d) => ({ ...d, [key]: [...(d[key] ?? []), e] }));
  const removeEntry = (id: string) =>
    setDiary((d) => {
      const list = (d[key] ?? []).filter((e) => e.id !== id);
      const next = { ...d };
      if (list.length) next[key] = list;
      else delete next[key];
      return next;
    });

  const askRemove = (e: Entry) =>
    confirmDelete('Eintrag löschen?', `${e.name} (${e.kcal} kcal)`, () => removeEntry(e.id));

  // Makro-Orientierung: Anteil an der Energie (4/4/9 kcal pro g)
  const macroKcal = total.protein * 4 + total.carbs * 4 + total.fat * 9;
  const share = (kcal: number) => (macroKcal > 0 ? Math.round((kcal / macroKcal) * 100) : 0);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <DayHeader day={day} setDay={setDay} />

        {welcomeBack > 0 && (
          <View
            style={{
              flexDirection: 'row',
              gap: 10,
              padding: 14,
              borderRadius: 16,
              marginBottom: 12,
              backgroundColor: colors.accentSoft,
            }}
          >
            <Ionicons name="sunny" size={20} color={colors.gold} style={{ marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.text, { fontWeight: '700' }]}>Schön, dass du wieder da bist!</Text>
              <Text style={[styles.muted, { marginTop: 2 }]}>
                Lücken sind völlig in Ordnung – du musst nichts nachtragen. Fang einfach bei heute an.
              </Text>
            </View>
            <Pressable onPress={onDismissWelcomeBack} hitSlop={10} accessibilityLabel="Hinweis schließen">
              <Ionicons name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>
        )}

        {isToday && showReview && (
          <WeeklyReview
            summary={lastWeek}
            title="Dein Wochenrückblick"
            onClose={() => setProfile((p) => ({ ...p, weekReviewSeen: thisWeekKey }))}
          />
        )}

        <QuickCheckin log={log} updateLog={updateLog} onMore={onOpenBefinden} />
        <TreasureHint logs={logs} day={day} log={log} />

        <Section title="Überblick" />
        <Card title="Kalorien" icon="pie-chart">
          <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 10 }]}>
            <View>
              <Text style={styles.muted}>Gegessen</Text>
              <Text style={styles.h1}>{Math.round(total.kcal)}</Text>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.muted}>Ziel</Text>
              <Text style={[styles.h2, { marginTop: 4 }]}>{goal}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.muted}>{remaining >= 0 ? 'Übrig' : 'Über Ziel'}</Text>
              <Text style={[styles.h1, { color: remaining >= 0 ? colors.primary : colors.over }]}>
                {Math.abs(Math.round(remaining))}
              </Text>
            </View>
          </View>
          <ProgressBar value={total.kcal} max={goal} color={remaining >= 0 ? colors.primary : colors.over} />
          <View style={[styles.row, { justifyContent: 'space-between', marginTop: 14 }]}>
            <Macro label="Eiweiß" grams={total.protein} pct={share(total.protein * 4)} color={colors.protein} />
            <Macro label="Kohlenhydrate" grams={total.carbs} pct={share(total.carbs * 4)} color={colors.carbs} />
            <Macro label="Fett" grams={total.fat} pct={share(total.fat * 9)} color={colors.fat} />
          </View>
        </Card>

        <WaterCard ml={log.water ?? 0} fromDrinks={drinkMl(entries)} goal={waterGoal} onChange={(water) => updateLog({ water })} />

        <Section title="Mahlzeiten" />
        {MEALS.map((m) => {
          const list = entries.filter((e) => e.meal === m.key);
          const kcal = sum(list).kcal;
          return (
            <Card
              key={m.key}
              title={m.label}
              icon={MEAL_ICON[m.key]}
              right={<Text style={styles.muted}>{Math.round(kcal)} kcal</Text>}
              style={{ marginBottom: 10 }}
            >
              {list.map((e) => (
                <Pressable
                  key={e.id}
                  onLongPress={() => askRemove(e)}
                  style={({ pressed }) => ({
                    paddingVertical: 8,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <View style={[styles.row, { justifyContent: 'space-between', gap: 10 }]}>
                    <Text style={[styles.text, { flex: 1 }]}>{e.name}</Text>
                    <Text style={styles.text}>{e.kcal} kcal</Text>
                    <Pressable
                      onPress={() => toggleFavorite(toQuick(e))}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={favKeys.has(quickKey(toQuick(e))) ? 'Aus Favoriten entfernen' : 'Als Favorit merken'}
                    >
                      <Ionicons
                        name={favKeys.has(quickKey(toQuick(e))) ? 'star' : 'star-outline'}
                        size={18}
                        color={favKeys.has(quickKey(toQuick(e))) ? colors.gold : colors.muted}
                      />
                    </Pressable>
                  </View>
                  {e.grams > 0 && (
                    <Text style={styles.muted}>
                      {e.amountLabel ? `${e.amountLabel} · ` : ''}
                      {e.drinkMl ? `${e.grams} ml · Getränk` : `${e.grams} g`}
                    </Text>
                  )}
                </Pressable>
              ))}
              <Pressable onPress={() => setModalMeal(m.key)} style={{ paddingTop: list.length ? 10 : 0 }} hitSlop={6}>
                <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 15 }}>+ Hinzufügen</Text>
              </Pressable>
            </Card>
          );
        })}
        {entries.length > 0 && (
          <Text style={[styles.muted, { textAlign: 'center' }]}>Tipp: Eintrag lange drücken, um ihn zu löschen.</Text>
        )}
        {footer}
      </ScrollView>

      <AddFoodModal
        visible={modalMeal !== null}
        initialMeal={modalMeal ?? 'fruehstueck'}
        customFoods={customFoods}
        onClose={() => setModalMeal(null)}
        onAdd={addEntry}
        onSaveFood={(f) => setCustomFoods((list) => [f, ...list])}
        onDeleteFood={(id) => setCustomFoods((list) => list.filter((f) => f.id !== id))}
        recent={recent}
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
      />
    </View>
  );
}

function Macro({ label, grams, pct, color }: { label: string; grams: number; pct: number; color: string }) {
  const { styles } = useTheme();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginBottom: 4 }} />
      <Text style={styles.text}>{grams.toFixed(0)} g</Text>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.muted}>{pct} % der kcal</Text>
    </View>
  );
}
