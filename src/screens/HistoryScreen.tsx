import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Card, styles } from '../components/ui';
import { addDays, dateKey, sum } from '../calc';
import { colors } from '../theme';
import { Diary } from '../types';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const CHART_H = 160;

export function HistoryScreen({ diary, goal }: { diary: Diary; goal: number }) {
  const days = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      const entries = diary[dateKey(d)] ?? [];
      return { d, kcal: Math.round(sum(entries).kcal), logged: entries.length > 0 };
    });
  }, [diary]);

  const logged = days.filter((x) => x.logged);
  const avg = logged.length ? Math.round(logged.reduce((a, x) => a + x.kcal, 0) / logged.length) : 0;
  const max = Math.max(goal * 1.25, ...days.map((x) => x.kcal));
  const goalY = (goal / max) * CHART_H;

  const recent = useMemo(
    () =>
      Object.keys(diary)
        .sort()
        .reverse()
        .slice(0, 30)
        .map((k) => ({ k, t: sum(diary[k]) })),
    [diary],
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <Text style={[styles.h1, { marginBottom: 12 }]}>Verlauf</Text>
      <Card>
        <Text style={styles.h2}>Letzte 7 Tage</Text>
        <Text style={[styles.muted, { marginBottom: 16 }]}>
          {logged.length
            ? `Ø ${avg} kcal an ${logged.length} erfassten ${logged.length === 1 ? 'Tag' : 'Tagen'} · Ziel ${goal} kcal`
            : 'Noch keine Einträge in dieser Woche.'}
        </Text>
        <View style={{ height: CHART_H, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: goalY,
              borderTopWidth: 1,
              borderStyle: 'dashed',
              borderColor: colors.muted,
            }}
          />
          {days.map((x) => (
            <View key={x.d.toISOString()} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              <View
                style={{
                  width: '70%',
                  height: Math.max(x.logged ? 4 : 0, (x.kcal / max) * CHART_H),
                  borderRadius: 6,
                  backgroundColor: x.kcal > goal ? colors.over : colors.primary,
                }}
              />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          {days.map((x) => (
            <View key={x.d.toISOString()} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.muted}>{WD[x.d.getDay()]}</Text>
              <Text style={[styles.muted, { fontSize: 11 }]}>{x.logged ? x.kcal : '–'}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={[styles.h2, { marginBottom: 8 }]}>Alle erfassten Tage</Text>
        {recent.length === 0 && <Text style={styles.muted}>Noch nichts erfasst.</Text>}
        {recent.map(({ k, t }) => {
          const [y, m, d] = k.split('-');
          return (
            <View
              key={k}
              style={[styles.row, { justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }]}
            >
              <Text style={styles.text}>{`${d}.${m}.${y}`}</Text>
              <Text style={styles.muted}>
                E {t.protein.toFixed(0)} · KH {t.carbs.toFixed(0)} · F {t.fat.toFixed(0)} g
              </Text>
              <Text style={[styles.text, { fontWeight: '600' }]}>{Math.round(t.kcal)} kcal</Text>
            </View>
          );
        })}
      </Card>
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        Schwankungen von Tag zu Tag sind normal – aussagekräftiger ist der Wochenschnitt.
      </Text>
    </ScrollView>
  );
}
