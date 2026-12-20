import { useTheme } from '../theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, Section } from '../components/ui';
import { buildReport } from '../report';
import { shareReport } from '../backup';
import { addDays, dateKey, sum, waterTotal } from '../calc';
import { Diary, Logs, ObsModule, Plan } from '../types';
import { WeeklyReview } from '../components/WeeklyReview';
import { SleepHistory } from '../components/SleepHistory';
import { PacingChart, SymptomSummary, growHeight, useGrow } from '../components/PacingChart';
import { weekStart, weekSummary } from '../insights';
import { locale, t, tk } from '../i18n';
import { useTabSpace } from '../tabSpace';

const WD = [tk("So"), tk("Mo"), tk("Di"), tk("Mi"), tk("Do"), tk("Fr"), tk("Sa")];
const CHART_H = 160;
const WATER_H = 90;

export function HistoryScreen({
  diary,
  logs,
  goal,
  waterGoal,
  plans,
  modules,
  footer,
  onOpenDay,
  onOpenDoctor,
}: {
  diary: Diary;
  logs: Logs;
  goal: number;
  waterGoal: number;
  plans: Plan[];
  modules: ObsModule[];
  footer?: React.ReactNode;
  /** öffnet einen Tag im Tagebuch */
  onOpenDay?: (d: Date) => void;
  /** öffnet „Arztgespräch vorbereiten“ */
  onOpenDoctor?: () => void;
}) {
  const { colors, styles, fs, quiet } = useTheme();
  const tabSpace = useTabSpace();
  const [reviewWeek, setReviewWeek] = useState<'diese' | 'letzte'>('diese');
  const [range, setRange] = useState<14 | 30>(14);
  const grow = useGrow('7');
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

  const hasWeek = Array.from({ length: 7 }, (_, i) => dateKey(addDays(new Date(), -i))).some((k) => (logs[k] && Object.keys(logs[k]).length > 0) || (diary[k]?.length ?? 0) > 0);
  const share = () => shareReport(buildReport(diary, logs, 7, modules.includes('koffein')));

  const week = pacing.slice(-7);
  const waterMax = Math.max(waterGoal * 1.25, ...week.map((x) => x.water));
  const hasHealth = pacing.some((x) => x.steps || x.restingHr);
  const maxSteps = Math.max(1, ...pacing.map((x) => x.steps ?? 0));

  const logged = days.filter((x) => x.logged);
  const avg = logged.length ? Math.round(logged.reduce((a, x) => a + x.kcal, 0) / logged.length) : 0;
  const max = Math.max(goal * 1.25, ...days.map((x) => x.kcal));
  const goalY = (goal / max) * CHART_H;

  const [showAllDays, setShowAllDays] = useState(false);
  const recent = useMemo(
    () =>
      Object.keys(diary)
        .sort()
        .reverse()
        .filter((k) => (diary[k] ?? []).length > 0)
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
      <View style={{ marginBottom: 4 }}>
        <Button title={t("Wochenbericht teilen")} onPress={share} disabled={!hasWeek} />
      </View>
      <Text style={[styles.muted, { textAlign: 'center', marginBottom: 12, fontSize: fs(13) }]}>
        {hasWeek ? t("Die letzten 7 Tage als Text zum Teilen") : t("Möglich, sobald du in den letzten 7 Tagen etwas eingetragen hast")}
      </Text>
      {onOpenDoctor && (
        <>
          <Pressable
            onPress={onOpenDoctor}
            accessibilityRole="button"
            accessibilityLabel={t("Arztgespräch vorbereiten")}
            style={({ pressed }) => [styles.card, styles.row, { gap: 12, opacity: pressed ? 0.75 : 1 }]}
          >
            <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="medkit-outline" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.text, { fontWeight: '700' }]}>{t("Arztgespräch vorbereiten")}</Text>
              <Text style={[styles.muted, { marginTop: 2 }]}>{t("Überblick über 14, 30 oder 90 Tage mit deinen Fragen – als PDF zum Mitnehmen")}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Pressable>
        </>
      )}
      <Section title={t("Pacing")} />
      <PacingChart logs={logs} range={range} setRange={setRange} />
      <SymptomSummary logs={logs} range={range} />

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


      <Section title={t("Essen & Trinken")} />
      <Card title={t("Trinken – 7 Tage")} icon="water">
        <Text style={[styles.muted, { marginBottom: 12 }]}>
          {t("Ziel {0} l pro Tag", (waterGoal / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 }))}
          {week.some((x) => x.water) ? '' : ' · ' + t("Noch nichts getrunken eingetragen.")}
        </Text>
        <View style={{ height: WATER_H, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: (waterGoal / waterMax) * WATER_H, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.muted }} />
          {week.map((x, i) => (
            <View key={x.d.toISOString()} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              <Animated.View
                style={{
                  width: '70%',
                  height: x.water ? growHeight(grow, Math.max(4, (x.water / waterMax) * WATER_H), i, 7) : 0,
                  borderRadius: 6,
                  backgroundColor: colors.water,
                  opacity: x.water >= waterGoal ? 1 : 0.75,
                }}
              />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          {week.map((x) => (
            <View key={x.d.toISOString()} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={[styles.muted, { fontSize: fs(11) }]}>{t(WD[x.d.getDay()])}</Text>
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
          {days.map((x, i) => (
            <View key={x.d.toISOString()} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              <Animated.View
                style={{
                  width: '70%',
                  height: growHeight(grow, Math.max(x.logged ? 4 : 0, (x.kcal / max) * CHART_H), i, 7),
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

      <Card title={t("Tage mit Mahlzeiten")} icon="calendar">
        {recent.length === 0 && <Text style={styles.muted}>{t("Noch keine Mahlzeiten eingetragen.")}</Text>}
        {recent.slice(0, showAllDays ? recent.length : 7).map(({ k, t: it }, i, arr) => {
          const [y, m, d] = k.split('-');
          const date = new Date(Number(y), Number(m) - 1, Number(d));
          const label =
            k === dateKey(new Date())
              ? t("Heute")
              : k === dateKey(addDays(new Date(), -1))
                ? t("Gestern")
                : date.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
          const share = goal > 0 ? Math.min(1, it.kcal / goal) : 0;
          return (
            <Pressable
              key={k}
              onPress={onOpenDay ? () => onOpenDay(date) : undefined}
              disabled={!onOpenDay}
              accessibilityRole="button"
              accessibilityLabel={`${t("{0} im Tagebuch öffnen", label)}, ${t("{0} kcal", Math.round(it.kcal))}`}
              style={({ pressed }) => [
                { paddingVertical: 10, gap: 6, borderBottomWidth: i === arr.length - 1 ? 0 : 1, borderBottomColor: colors.border, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <View style={[styles.row, { gap: 8 }]}>
                <Text style={[styles.text, { fontWeight: '600', flex: 1 }]}>{label}</Text>
                <Text style={[styles.text, { fontWeight: '700' }]}>{t("{0} kcal", Math.round(it.kcal))}</Text>
                {onOpenDay && <Ionicons name="chevron-forward" size={16} color={colors.muted} />}
              </View>
              {/* dünner Balken: Anteil am Tagesziel */}
              <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}>
                <View style={{ width: `${share * 100}%`, height: 6, borderRadius: 3, backgroundColor: it.kcal > goal ? colors.over : colors.primary }} />
              </View>
              <Text style={styles.muted}>{t("Eiweiß {0} g · Kohlenhydrate {1} g · Fett {2} g", it.protein.toFixed(0), it.carbs.toFixed(0), it.fat.toFixed(0))}</Text>
            </Pressable>
          );
        })}
        {recent.length > 7 && (
          <Pressable onPress={() => setShowAllDays((v) => !v)} accessibilityRole="button" style={{ paddingTop: 10, alignItems: 'center' }}>
            <Text style={[styles.text, { color: colors.accent, fontWeight: '600' }]}>
              {showAllDays ? t("Weniger anzeigen") : t("Alle {0} Tage anzeigen", recent.length)}
            </Text>
          </Pressable>
        )}
        {recent.length > 0 && goal > 0 && <Text style={[styles.muted, { marginTop: 8 }]}>{t("Der Balken zeigt den Anteil an deinem Tagesziel von {0} kcal.", goal)}</Text>}
      </Card>
      </>)}
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        {t("Schwankungen von Tag zu Tag sind normal – aussagekräftiger ist der Wochenschnitt.")}
      </Text>
      {footer}
    </ScrollView>
  );
}
