import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Text, View } from 'react-native';
import { addDays, dateKey } from '../calc';
import { caffeineCutoff, hhmm, lateCaffeine, sleepInsights } from '../sleep';
import { useTheme } from '../theme';
import { Diary, Logs } from '../types';
import { Card } from './ui';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** Verlauf: Schlafzeiten, Pausen, Abendroutine und spätes Koffein der letzten 7 Tage. */
export function SleepHistory({ logs, diary }: { logs: Logs; diary: Diary }) {
  const { colors, styles, fs } = useTheme();
  const today = new Date();
  const rows = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    const k = dateKey(d);
    const l = logs[k] ?? {};
    const late = lateCaffeine(diary[k] ?? [], caffeineCutoff(logs, d), d).length > 0;
    return { d, l, late };
  });
  const any = rows.some(({ l, late }) => l.bedTime !== undefined || l.wakeTime !== undefined || l.pauses || l.routine?.length || late);
  if (!any) return null;
  const insights = sleepInsights(logs, diary, today);

  return (
    <Card title="Schlaf & Pausen – 7 Tage" icon="moon">
      <View style={[styles.row, { paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.border }]}>
        <Text style={[styles.muted, { width: 52 }]}>Tag</Text>
        <Text style={[styles.muted, { flex: 1 }]}>Bett (Nacht davor)</Text>
        <Text style={[styles.muted, { width: 64, textAlign: 'center' }]}>Pausen</Text>
        <Text style={[styles.muted, { width: 56, textAlign: 'right' }]}>Abend</Text>
      </View>
      {rows.map(({ d, l, late }) => (
        <View key={d.toISOString()} style={[styles.row, { paddingVertical: 7 }]}>
          <Text style={[styles.text, { width: 52, fontWeight: '600' }]}>
            {WD[d.getDay()]} {d.getDate()}.
          </Text>
          <Text style={[styles.text, { flex: 1 }]}>
            {l.bedTime !== undefined || l.wakeTime !== undefined
              ? `${l.bedTime !== undefined ? hhmm(l.bedTime) : '?'} – ${l.wakeTime !== undefined ? hhmm(l.wakeTime) : '?'}`
              : '–'}
          </Text>
          <Text style={[styles.text, { width: 64, textAlign: 'center' }]}>{l.pauses ? l.pauses : '–'}</Text>
          <View style={[styles.row, { width: 56, justifyContent: 'flex-end', gap: 4 }]}>
            {!!l.routine?.length && (
              <MaterialCommunityIcons name="spa-outline" size={18} color={colors.accent} accessibilityLabel={`Abendroutine: ${l.routine.join(', ')}`} />
            )}
            {late && <MaterialCommunityIcons name="coffee-outline" size={18} color={colors.gold} accessibilityLabel="spätes Koffein" />}
          </View>
        </View>
      ))}
      <View style={[styles.row, { gap: 14, marginTop: 6, flexWrap: 'wrap' }]}>
        <View style={[styles.row, { gap: 4 }]}>
          <MaterialCommunityIcons name="spa-outline" size={14} color={colors.accent} />
          <Text style={styles.muted}>Abendroutine</Text>
        </View>
        <View style={[styles.row, { gap: 4 }]}>
          <MaterialCommunityIcons name="coffee-outline" size={14} color={colors.gold} />
          <Text style={styles.muted}>spätes Koffein</Text>
        </View>
      </View>
      {insights.length > 0 && (
        <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: colors.primarySoft, gap: 6 }}>
          {insights.map((t) => (
            <Text key={t} style={[styles.text, { lineHeight: fs(20) }]}>
              {t}
            </Text>
          ))}
          <Text style={[styles.muted, { lineHeight: fs(18) }]}>
            Das sind Beobachtungen aus deinen Einträgen, kein Beweis – vieles spielt zusammen. Ein guter Stoff für das
            nächste Gespräch.
          </Text>
        </View>
      )}
    </Card>
  );
}
