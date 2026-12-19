import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Text, View } from 'react-native';
import { addDays, dateKey } from '../calc';
import { caffeineCutoff, hhmm, lateCaffeine, sleepInsights } from '../sleep';
import { useTheme } from '../theme';
import { Diary, Logs, ObsModule } from '../types';
import { Card } from './ui';
import { t, tk } from '../i18n';

const WD = [tk("So"), tk("Mo"), tk("Di"), tk("Mi"), tk("Do"), tk("Fr"), tk("Sa")];

/**
 * Verlauf: Schlafzeiten, Pausen, Abendroutine und spätes Koffein der letzten 7 Tage.
 * Eine Spalte erscheint nur, wenn der Baustein gewählt ist oder es in den 7 Tagen Einträge dazu gibt.
 * Spätes Koffein wird aus dem Tagebuch abgeleitet – deshalb nur bei gewähltem Koffein-Hinweis.
 */
export function SleepHistory({ logs, diary, modules }: { logs: Logs; diary: Diary; modules: ObsModule[] }) {
  const { colors, styles, fs } = useTheme();
  const today = new Date();
  const caffeine = modules.includes('koffein');
  const rows = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    const k = dateKey(d);
    const l = logs[k] ?? {};
    const late = caffeine && lateCaffeine(diary[k] ?? [], caffeineCutoff(logs, d), d).length > 0;
    return { d, l, late };
  });
  // Spalten nur mit Einträgen – sonst stünden dort nur Striche
  const showBed = rows.some(({ l }) => l.bedTime !== undefined || l.wakeTime !== undefined);
  const showPauses = rows.some(({ l }) => !!l.pauses);
  const showRoutine = rows.some(({ l }) => !!l.routine?.length);
  const showEvening = showRoutine || caffeine;
  if (!showBed && !showPauses && !showEvening) return null;
  const insights = sleepInsights(logs, diary, today, caffeine);
  const title = showBed && showPauses ? t("Schlaf & Pausen – 7 Tage") : showBed ? t("Schlafzeiten – 7 Tage") : showPauses ? t("Pausen – 7 Tage") : t("Meine Beobachtungen – 7 Tage");

  return (
    <Card title={title} icon="moon">
      <View style={[styles.row, { paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.border }]}>
        <Text style={[styles.muted, { width: 52 }]}>{t("Tag")}</Text>
        {showBed ? <Text style={[styles.muted, { flex: 1 }]}>{t("Bett (Nacht davor)")}</Text> : <View style={{ flex: 1 }} />}
        {showPauses && <Text style={[styles.muted, { width: 64, textAlign: 'center' }]}>{t("Pausen")}</Text>}
        {showEvening && <Text style={[styles.muted, { width: 56, textAlign: 'right' }]}>{t("Abend")}</Text>}
      </View>
      {rows.map(({ d, l, late }) => (
        <View key={d.toISOString()} style={[styles.row, { paddingVertical: 7 }]}>
          <Text style={[styles.text, { width: 52, fontWeight: '600' }]}>
            {t(WD[d.getDay()])} {d.getDate()}.
          </Text>
          {showBed ? (
            <Text style={[styles.text, { flex: 1 }]}>
              {l.bedTime !== undefined || l.wakeTime !== undefined
                ? `${l.bedTime !== undefined ? hhmm(l.bedTime) : '?'} – ${l.wakeTime !== undefined ? hhmm(l.wakeTime) : '?'}`
                : '–'}
            </Text>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {showPauses && <Text style={[styles.text, { width: 64, textAlign: 'center' }]}>{l.pauses ? l.pauses : '–'}</Text>}
          {showEvening && (
            <View style={[styles.row, { width: 56, justifyContent: 'flex-end', gap: 4 }]}>
              {showRoutine && !!l.routine?.length && (
                <MaterialCommunityIcons name="spa-outline" size={18} color={colors.accent} accessibilityLabel={t("Abendroutine: {0}", l.routine.map((x) => t(x)).join(', '))} />
              )}
              {late && <MaterialCommunityIcons name="coffee-outline" size={18} color={colors.gold} accessibilityLabel={t("spätes Koffein")} />}
            </View>
          )}
        </View>
      ))}
      {showEvening && (
        <View style={[styles.row, { gap: 14, marginTop: 6, flexWrap: 'wrap' }]}>
          {showRoutine && (
            <View style={[styles.row, { gap: 4 }]}>
              <MaterialCommunityIcons name="spa-outline" size={14} color={colors.accent} />
              <Text style={styles.muted}>{t("Abendroutine")}</Text>
            </View>
          )}
          {caffeine && (
            <View style={[styles.row, { gap: 4 }]}>
              <MaterialCommunityIcons name="coffee-outline" size={14} color={colors.gold} />
              <Text style={styles.muted}>{t("spätes Koffein")}</Text>
            </View>
          )}
        </View>
      )}
      {insights.length > 0 && (
        <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: colors.primarySoft, gap: 6 }}>
          {insights.map((t) => (
            <Text key={t} style={[styles.text, { lineHeight: fs(20) }]}>
              {t}
            </Text>
          ))}
          <Text style={[styles.muted, { lineHeight: fs(18) }]}>
            {t("Das sind Beobachtungen aus deinen Einträgen, kein Beweis – vieles spielt zusammen. Ein guter Stoff für das nächste Gespräch.")}
          </Text>
        </View>
      )}
    </Card>
  );
}
