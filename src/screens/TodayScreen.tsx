import { BackupData } from '../backup';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { AddFoodModal } from '../components/AddFoodModal';
import { Card, ProgressBar, Section } from '../components/ui';
import { dateKey, drinkMl, sum } from '../calc';
import { TodayTop } from '../components/TodayTop';
import { confirmDelete } from '../dialog';
import { DayHeader } from '../components/DayHeader';
import { WaterCard } from '../components/WaterCard';
import { DayLog, Diary, Entry, Food, Logs, Meal, MEALS, Profile, QuickItem } from '../types';
import { quickKey, recentItems, toQuick } from '../quick';
import { t } from '../i18n';
import { useTabSpace } from '../tabSpace';

/** Gedämpfte Farbe je Mahlzeit – nur für Symbol und Balken. */
const MEAL_COLOR_LIGHT: Record<Meal, string> = {
  fruehstueck: '#B8860B',
  mittag: '#3A6EA5',
  nachmittag: '#C0673F',
  abend: '#6B5BB5',
  snack: '#2E8B6A',
};
const MEAL_COLOR_DARK: Record<Meal, string> = {
  fruehstueck: '#E8C062',
  mittag: '#8FB3D9',
  nachmittag: '#E3A27F',
  abend: '#B4A7E6',
  snack: '#86CDB0',
};

/** Welche Mahlzeit gerade „dran“ ist – nur als sanfte Orientierung. */
function mealForNow(d = new Date()): Meal | null {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h < 7) return null; // nachts nichts hervorheben
  if (h < 10.5) return 'fruehstueck';
  if (h < 14.5) return 'mittag';
  if (h < 17.5) return 'nachmittag';
  if (h < 21) return 'abend';
  return 'snack';
}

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
  onOpenReminders,
  getBackup,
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
  onOpenReminders?: () => void;
  getBackup?: () => BackupData;
}) {
  const { colors, styles, dark, fs, quiet } = useTheme();
  const tabSpace = useTabSpace();
  const isToday = dateKey(day) === dateKey(new Date());
  const nowMeal = mealForNow();
  const [modalMeal, setModalMeal] = useState<Meal | null>(null);
  // Mahlzeiten sind zugeklappt: nur Name, kcal und „+ Hinzufügen“. Antippen zeigt die Einträge.
  const [open, setOpen] = useState<Meal[]>([]);
  const toggleOpen = (m: Meal) => setOpen((l) => (l.includes(m) ? l.filter((x) => x !== m) : [...l, m]));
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
    confirmDelete(t("Eintrag löschen?"), t("{0} ({1} kcal)", e.name, e.kcal), () => removeEntry(e.id));

  // Makro-Orientierung: Anteil an der Energie (4/4/9 kcal pro g)
  const macroKcal = total.protein * 4 + total.carbs * 4 + total.fat * 9;
  const share = (kcal: number) => (macroKcal > 0 ? Math.round((kcal / macroKcal) * 100) : 0);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 + tabSpace }}>
        <DayHeader day={day} setDay={setDay} />

        <TodayTop
          day={day}
          log={log}
          updateLog={updateLog}
          logs={logs}
          profile={profile}
          setProfile={setProfile}
          onOpenBefinden={onOpenBefinden}
          welcomeBack={welcomeBack}
          onDismissWelcomeBack={onDismissWelcomeBack}
          getBackup={getBackup}
        />

        <Section title={t("Überblick")} />
        {!quiet && (
        <Card title={t("Kalorien")} icon="pie-chart">
          <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 10 }]}>
            <View>
              <Text style={styles.muted}>{t("Gegessen")}</Text>
              <Text style={styles.h1}>{Math.round(total.kcal)}</Text>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Text style={styles.muted}>{t("Ziel")}</Text>
              <Text style={[styles.h2, { marginTop: 4 }]}>{goal}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.muted}>{remaining >= 0 ? t("Übrig") : t("Über Ziel")}</Text>
              <Text style={[styles.h1, { color: remaining >= 0 ? colors.primary : colors.over }]}>
                {Math.abs(Math.round(remaining))}
              </Text>
            </View>
          </View>
          <ProgressBar value={total.kcal} max={goal} color={remaining >= 0 ? colors.primary : colors.over} />
          <View style={[styles.row, { justifyContent: 'space-between', marginTop: 14 }]}>
            <Macro label={t("Eiweiß")} grams={total.protein} pct={share(total.protein * 4)} color={colors.protein} />
            <Macro label={t("Kohlenhydrate")} grams={total.carbs} pct={share(total.carbs * 4)} color={colors.carbs} />
            <Macro label={t("Fett")} grams={total.fat} pct={share(total.fat * 9)} color={colors.fat} />
          </View>
        </Card>
        )}

        <WaterCard ml={log.water ?? 0} fromDrinks={drinkMl(entries)} goal={waterGoal} onChange={(water) => updateLog({ water })} reminderOn={!!profile.drinkReminder?.enabled} onOpenReminders={onOpenReminders} />

        <Section title={t("Mahlzeiten")} />
        {MEALS.map((m) => {
          const list = entries.filter((e) => e.meal === m.key);
          const kcal = Math.round(sum(list).kcal);
          const isOpen = open.includes(m.key) && list.length > 0;
          const isNow = isToday && m.key === nowMeal;
          const c = (dark ? MEAL_COLOR_DARK : MEAL_COLOR_LIGHT)[m.key];
          const preview = list.length
            ? `${list.length} ${list.length === 1 ? t("Eintrag") : t("Einträge")} · ${list.map((e) => e.name).join(' · ')}`
            : t("Noch nichts eingetragen");
          return (
            <View
              key={m.key}
              style={[
                styles.card,
                { padding: 0, marginBottom: 10, overflow: 'hidden' },
                isNow && { borderColor: colors.primary },
              ]}
            >
              <View style={[styles.row, { padding: 14, gap: 12 }]}>
                <Pressable
                  onPress={list.length ? () => toggleOpen(m.key) : () => setModalMeal(m.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t(m.label)}${quiet ? '' : t(", {0} kcal", kcal)}, ${preview}${list.length ? (isOpen ? t(". Einträge ausblenden") : t(". Einträge anzeigen")) : ''}`}
                  accessibilityState={list.length ? { expanded: isOpen } : undefined}
                  style={({ pressed }) => [styles.row, { flex: 1, gap: 12, opacity: pressed ? 0.7 : 1 }]}
                >
                  <View
                    style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c + '26' }}
                  >
                    <Ionicons name={MEAL_ICON[m.key]} size={19} color={c} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={[styles.row, { justifyContent: 'space-between', gap: 8 }]}>
                      <View style={[styles.row, { gap: 6, rowGap: 2, flexShrink: 1, flexWrap: 'wrap' }]}>
                        <Text style={{ fontSize: fs(17), fontWeight: '700', color: colors.text, flexShrink: 1 }} numberOfLines={1}>
                          {t(m.label)}
                        </Text>
                        {isNow && (
                          <View style={{ backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 }}>
                            <Text style={{ fontSize: fs(10), fontWeight: '800', color: colors.onPrimary, letterSpacing: 0.5 }}>{t("JETZT")}</Text>
                          </View>
                        )}
                      </View>
                      <View style={[styles.row, { gap: 4 }]}>
                        {!quiet && <Text style={{ fontSize: fs(15), color: kcal ? colors.text : colors.muted }}>{t("{0} kcal", kcal)}</Text>}
                        {list.length > 0 && (
                          <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
                        )}
                      </View>
                    </View>
                    <Text style={[styles.muted, { marginTop: 1 }]} numberOfLines={1}>
                      {preview}
                    </Text>
                    {!quiet && <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: 7, overflow: 'hidden' }}>
                      <View style={{ height: 4, borderRadius: 2, width: `${Math.min(100, goal > 0 ? (kcal / goal) * 100 : 0)}%`, backgroundColor: c }} />
                    </View>}
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => setModalMeal(m.key)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={t("Zu {0} hinzufügen", t(m.label))}
                  style={({ pressed }) => ({
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isNow ? colors.primary : 'transparent',
                    borderWidth: isNow ? 0 : 1.5,
                    borderColor: colors.border,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Ionicons name="add" size={24} color={isNow ? colors.onPrimary : colors.primary} />
                </Pressable>
              </View>

              {isOpen && (
                <View style={{ paddingHorizontal: 16, paddingBottom: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                  {list.map((e, i) => (
                    <Pressable
                      key={e.id}
                      onLongPress={() => askRemove(e)}
                      style={({ pressed }) => ({
                        paddingVertical: 9,
                        borderBottomWidth: i < list.length - 1 ? 1 : 0,
                        borderBottomColor: colors.border,
                        opacity: pressed ? 0.6 : 1,
                      })}
                    >
                      <View style={[styles.row, { justifyContent: 'space-between', gap: 10 }]}>
                        <Text style={[styles.text, { flex: 1 }]}>{e.name}</Text>
                        {!quiet && <Text style={styles.text}>{t("{0} kcal", e.kcal)}</Text>}
                        <Pressable
                          onPress={() => toggleFavorite(toQuick(e))}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={favKeys.has(quickKey(toQuick(e))) ? t("Aus Favoriten entfernen") : t("Als Favorit merken")}
                        >
                          <Ionicons
                            name={favKeys.has(quickKey(toQuick(e))) ? 'star' : 'star-outline'}
                            size={18}
                            color={favKeys.has(quickKey(toQuick(e))) ? colors.gold : colors.muted}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => askRemove(e)}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={t("{0} löschen", e.name)}
                        >
                          <Ionicons name="trash-outline" size={18} color={colors.muted} />
                        </Pressable>
                      </View>
                      {e.grams > 0 && (
                        <Text style={styles.muted}>
                          {e.amountLabel ? `${e.amountLabel} · ` : ''}
                          {e.drinkMl ? t("{0} ml · Getränk", e.grams) : `${e.grams} g`}
                        </Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          );
        })}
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
  const { styles, fs } = useTheme();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginBottom: 4 }} />
      <Text style={styles.text}>{grams.toFixed(0)} g</Text>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.muted}>{t("{0} % der kcal", pct)}</Text>
    </View>
  );
}
