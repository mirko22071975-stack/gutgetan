import { useTheme } from '../theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, Section } from '../components/ui';
import { buildReport } from '../report';
import { shareReport } from '../backup';
import { addDays, dateKey, sum, waterTotal } from '../calc';
import { Diary, Logs, ObsModule, Plan } from '../types';
import { WeeklyReview } from '../components/WeeklyReview';
import { SleepHistory } from '../components/SleepHistory';
import { weekStart, weekSummary } from '../insights';
import { locale, t, tk } from '../i18n';
import { useTabSpace } from '../tabSpace';

const WD = [tk("So"), tk("Mo"), tk("Di"), tk("Mi"), tk("Do"), tk("Fr"), tk("Sa")];
const CHART_H = 160;

export function HistoryScreen({
  diary,
  logs,
  goal,
  waterGoal,
  plans,
  modules,
  footer,
}: {
  diary: Diary;
  logs: Logs;
  goal: number;
  waterGoal: number;
  plans: Plan[];
  modules: ObsModule[];
  footer?: React.ReactNode;
}) {
  const { colors, styles, fs, quiet } = useTheme();
  const tabSpace = useTabSpace();
  const [reviewWeek, setReviewWeek] = useState<'diese' | 'letzte'>('diese');
  const days = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      const entries = diary[dateKey(d)] ?? [];
      return { d, kcal: Math.round(sum(entries).kcal), logged: entries.length > 0 };
    });
  }, [diary]);

  const pacing = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 14 }, (_, i) => {
      const d = addDays(today, i - 13);
      const l = logs[dateKey(d)] ?? {};
      const strainVals = [l.strainPhysical, l.strainCognitive, l.strainEmotional].filter((v) => v !== undefined) as number[];
      return {
        d,
        energy: l.energy,
        strain: strainVals.length ? strainVals.reduce((a, b) => a + b, 0) : undefined, // 0–6
        pem: !!l.pem,
        special: !!l.special?.length,
        water: waterTotal(l, diary[dateKey(d)]),
        steps: l.health?.steps,
        restingHr: l.health?.restingHr,
      };
    });
  }, [logs, diary]);

  const share = () => shareReport(buildReport(diary, logs, 7, modules.includes('koffein')));

  const hasHealth = pacing.some((x) => x.steps || x.restingHr);
  const maxSteps = Math.max(1, ...pacing.map((x) => x.steps ?? 0));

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
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 + tabSpace }}>
      <Text style={[styles.h1, { marginBottom: 4 }]}>{t("Verlauf")}</Text>
      <Section title={t("Rückblick")} />
      <View style={[styles.chips, { marginBottom: 8 }]}>
        {(['diese', 'letzte'] as const).map((w) => {
          const active = reviewWeek === w;
          return (
            <Pressable
              key={w}
              onPress={() => setReviewWeek(w)}
              accessibilityState={{ selected: active }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && { color: colors.onPrimary }]}>
                {w === 'diese' ? t("Diese Woche") : t("Letzte Woche")}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <WeeklyReview
        summary={weekSummary(logs, reviewWeek === 'diese' ? weekStart(new Date()) : addDays(weekStart(new Date()), -7), plans)}
        title={reviewWeek === 'diese' ? t("Diese Woche bisher") : t("Letzte Woche")}
      />
      <Section title={t("Pacing")} />
      <Card title={t("Energie & Belastung – 14 Tage")} icon="flash" accent="gold">
        <View style={[styles.row, { flexWrap: 'wrap', gap: 12, marginBottom: 12 }]}>
          <View style={[styles.row, { gap: 5 }]}>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: colors.energy }} />
            <Text style={styles.muted}>{t("Energie (0–10)")}</Text>
          </View>
          <View style={[styles.row, { gap: 5 }]}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.over }} />
            <Text style={styles.muted}>{t("Belastung")}</Text>
          </View>
          <View style={[styles.row, { gap: 3 }]}>
            <Ionicons name="flash" size={12} color={colors.over} />
            <Text style={styles.muted}>{t("PEM")}</Text>
          </View>
        </View>
        <View style={{ height: 120, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
          {pacing.map((x) => (
            <View key={x.d.toISOString()} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
              {x.strain !== undefined && (
                <View
                  style={{
                    position: 'absolute',
                    bottom: (x.strain / 6) * 100 - 4,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: colors.over,
                    zIndex: 1,
                  }}
                />
              )}
              <View
                style={{
                  width: '80%',
                  height: x.energy === undefined ? 0 : Math.max(3, (x.energy / 10) * 100),
                  borderRadius: 4,
                  backgroundColor: colors.energy,
                }}
              />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
          {pacing.map((x) => (
            <View key={x.d.toISOString()} style={{ flex: 1, alignItems: 'center' }}>
              <View style={{ height: 16, justifyContent: 'center' }}>
                {x.pem ? <Ionicons name="flash" size={12} color={colors.over} /> : x.special ? <Ionicons name="bandage" size={12} color={colors.accent} /> : null}
              </View>
              <Text style={[styles.muted, { fontSize: fs(10) }]}>{x.d.getDate()}.</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.muted, { marginTop: 10 }]}>
          {t("Achte auf Muster: Folgt auf Tage mit hoher Belastung ein Energieeinbruch oder PEM? Das kann eine Grundlage für das nächste Pacing-Gespräch sein.")}
        </Text>
        {pacing.some((x) => x.special) && (
          <View style={[styles.row, { gap: 6, marginTop: 6 }]}>
            <Ionicons name="bandage" size={14} color={colors.accent} />
            <Text style={[styles.muted, { flex: 1 }]}>{t("= besonderer Tag (z. B. akut krank, Krankenhaus)")}</Text>
          </View>
        )}
      </Card>

      <SleepHistory logs={logs} diary={diary} modules={modules} />

      {hasHealth && (
        <Card title={t("Schritte & Ruhepuls – 14 Tage")} icon="heart">
          <Text style={[styles.muted, { marginBottom: 12 }]}>{t("Aus der Gesundheits-App des Handys")}</Text>
          <View style={{ height: 80, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
            {pacing.map((x) => (
              <View key={x.d.toISOString()} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
                <View
                  style={{
                    width: '80%',
                    height: x.steps ? Math.max(3, (x.steps / maxSteps) * 80) : 0,
                    borderRadius: 4,
                    backgroundColor: colors.primary,
                  }}
                />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
            {pacing.map((x) => (
              <View key={x.d.toISOString()} style={{ flex: 1, alignItems: 'center' }}>
                <Text style={[styles.muted, { fontSize: fs(10) }]}>{x.d.getDate()}.</Text>
                <Text style={{ fontSize: fs(10), color: colors.over, fontWeight: '600' }}>{x.restingHr ?? ''}</Text>
              </View>
            ))}
          </View>
          <View style={[styles.row, { flexWrap: 'wrap', gap: 12, marginTop: 10 }]}>
            <View style={[styles.row, { gap: 5 }]}>
              <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: colors.primary }} />
              <Text style={styles.muted}>{t("Schritte (max. {0})", maxSteps.toLocaleString(locale()))}</Text>
            </View>
            <View style={[styles.row, { gap: 5 }]}>
              <Ionicons name="heart" size={11} color={colors.over} />
              <Text style={styles.muted}>{t("Ruhepuls /min")}</Text>
            </View>
          </View>
          <Text style={[styles.muted, { marginTop: 10 }]}>
            {t("Vergleiche mit Energie und PEM oben: Zeigen sich Crashs nach schrittreichen Tagen oder bei erhöhtem Ruhepuls? Die Werte sind Orientierung – keine Diagnose.")}
          </Text>
        </Card>
      )}

      <View style={{ marginBottom: 4 }}>
        <Button title={t("Wochenbericht teilen")} onPress={share} />
      </View>

      <Section title={t("Essen & Trinken")} />
      <Card title={t("Trinken – 7 Tage")} icon="water">
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {pacing.slice(-7).map((x) => (
            <View key={x.d.toISOString()} style={{ flex: 1, alignItems: 'center' }}>
              <View style={{ height: 60, width: '70%', justifyContent: 'flex-end', backgroundColor: colors.waterSoft, borderRadius: 6, overflow: 'hidden' }}>
                <View style={{ height: `${Math.min(1, x.water / waterGoal) * 100}%`, backgroundColor: colors.water }} />
              </View>
              <Text style={[styles.muted, { fontSize: fs(11), marginTop: 4 }]}>{t(WD[x.d.getDay()])}</Text>
              <Text style={[styles.muted, { fontSize: fs(10) }]}>{x.water ? (x.water / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 }) : '–'}</Text>
            </View>
          ))}
        </View>
      </Card>

      {!quiet && (<>
      <Card title={t("Kalorien – 7 Tage")} icon="pie-chart">
        <Text style={[styles.muted, { marginBottom: 16 }]}>
          {logged.length
            ? t("Ø {0} kcal an {1} erfassten {2} · Ziel {3} kcal", avg, logged.length, logged.length === 1 ? t("Tag") : t("Tagen"), goal)
            : t("Noch keine Einträge in dieser Woche.")}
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
              <Text style={styles.muted}>{t(WD[x.d.getDay()])}</Text>
              <Text style={[styles.muted, { fontSize: fs(11) }]}>{x.logged ? x.kcal : '–'}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card title={t("Alle erfassten Tage")} icon="calendar">
        {recent.length === 0 && <Text style={styles.muted}>{t("Noch nichts erfasst.")}</Text>}
        {recent.map(({ k, t: it }) => {
          const [y, m, d] = k.split('-');
          return (
            <View
              key={k}
              style={[styles.row, { justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }]}
            >
              <Text style={styles.text}>{`${d}.${m}.${y}`}</Text>
              <Text style={styles.muted}>
                {t("E {0} · KH {1} · F {2} g", it.protein.toFixed(0), it.carbs.toFixed(0), it.fat.toFixed(0))}
              </Text>
              <Text style={[styles.text, { fontWeight: '600' }]}>{t("{0} kcal", Math.round(it.kcal))}</Text>
            </View>
          );
        })}
      </Card>
      </>)}
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        {t("Schwankungen von Tag zu Tag sind normal – aussagekräftiger ist der Wochenschnitt.")}
      </Text>
      {footer}
    </ScrollView>
  );
}
