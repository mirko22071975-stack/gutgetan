import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { AddFoodModal } from '../components/AddFoodModal';
import { Card, ProgressBar, styles } from '../components/ui';
import { addDays, dateKey, formatDay, sum } from '../calc';
import { colors } from '../theme';
import { Diary, Entry, Food, Meal, MEALS } from '../types';

export function TodayScreen({
  diary,
  setDiary,
  goal,
  customFoods,
  setCustomFoods,
}: {
  diary: Diary;
  setDiary: (fn: (d: Diary) => Diary) => void;
  goal: number;
  customFoods: Food[];
  setCustomFoods: (fn: (f: Food[]) => Food[]) => void;
}) {
  const [day, setDay] = useState(() => new Date());
  const [modalMeal, setModalMeal] = useState<Meal | null>(null);
  const key = dateKey(day);
  const entries = diary[key] ?? [];
  const total = sum(entries);
  const remaining = goal - total.kcal;
  const isToday = key === dateKey(new Date());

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
    Alert.alert('Eintrag löschen?', `${e.name} (${e.kcal} kcal)`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: () => removeEntry(e.id) },
    ]);

  // Makro-Orientierung: Anteil an der Energie (4/4/9 kcal pro g)
  const macroKcal = total.protein * 4 + total.carbs * 4 + total.fat * 9;
  const share = (kcal: number) => (macroKcal > 0 ? Math.round((kcal / macroKcal) * 100) : 0);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 12 }]}>
          <Pressable onPress={() => setDay((d) => addDays(d, -1))} hitSlop={12} accessibilityLabel="Vorheriger Tag">
            <Text style={{ fontSize: 28, color: colors.primary }}>‹</Text>
          </Pressable>
          <Pressable onPress={() => setDay(new Date())}>
            <Text style={styles.h1}>{formatDay(day)}</Text>
          </Pressable>
          <Pressable
            onPress={() => !isToday && setDay((d) => addDays(d, 1))}
            hitSlop={12}
            accessibilityLabel="Nächster Tag"
            disabled={isToday}
          >
            <Text style={{ fontSize: 28, color: isToday ? colors.border : colors.primary }}>›</Text>
          </Pressable>
        </View>

        <Card>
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

        {MEALS.map((m) => {
          const list = entries.filter((e) => e.meal === m.key);
          const kcal = sum(list).kcal;
          return (
            <Card key={m.key}>
              <View style={[styles.row, { justifyContent: 'space-between' }]}>
                <Text style={styles.h2}>{m.label}</Text>
                <Text style={styles.muted}>{Math.round(kcal)} kcal</Text>
              </View>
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
                  <View style={[styles.row, { justifyContent: 'space-between' }]}>
                    <Text style={[styles.text, { flex: 1 }]}>{e.name}</Text>
                    <Text style={styles.text}>{e.kcal} kcal</Text>
                  </View>
                  {e.grams > 0 && <Text style={styles.muted}>{e.grams} g</Text>}
                </Pressable>
              ))}
              <Pressable onPress={() => setModalMeal(m.key)} style={{ paddingTop: 10 }} hitSlop={6}>
                <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 15 }}>+ Hinzufügen</Text>
              </Pressable>
            </Card>
          );
        })}
        {entries.length > 0 && (
          <Text style={[styles.muted, { textAlign: 'center' }]}>Tipp: Eintrag lange drücken, um ihn zu löschen.</Text>
        )}
      </ScrollView>

      <AddFoodModal
        visible={modalMeal !== null}
        initialMeal={modalMeal ?? 'fruehstueck'}
        customFoods={customFoods}
        onClose={() => setModalMeal(null)}
        onAdd={addEntry}
        onSaveFood={(f) => setCustomFoods((list) => [f, ...list])}
        onDeleteFood={(id) => setCustomFoods((list) => list.filter((f) => f.id !== id))}
      />
    </View>
  );
}

function Macro({ label, grams, pct, color }: { label: string; grams: number; pct: number; color: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginBottom: 4 }} />
      <Text style={styles.text}>{grams.toFixed(0)} g</Text>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.muted}>{pct} % der kcal</Text>
    </View>
  );
}
