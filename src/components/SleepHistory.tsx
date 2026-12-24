import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Animated, Text, View } from 'react-native';
import { addDays, dateKey } from '../calc';
import { bedScale, caffeineCutoff, hhmm, lateCaffeine, sleepInsights } from '../sleep';
import { useTheme } from '../theme';
import { Diary, Logs, ObsModule } from '../types';
import { useGrow } from './PacingChart';
import { Card } from './ui';
import { locale, t, tk } from '../i18n';

const WD = [tk("So"), tk("Mo"), tk("Di"), tk("Mi"), tk("Do"), tk("Fr"), tk("Sa")];

type Cell = { on: boolean; text?: string; icon?: keyof typeof MaterialCommunityIcons.glyphMap; a11y: string };
type Strip = { key: string; label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; tint: string; cells: Cell[]; summary: string };

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const dec = (n: number) => n.toLocaleString(locale(), { maximumFractionDigits: 1 });
const days = (n: number) => t("an {0} von 7 Tagen", n);

/**
 * Verlauf: Abendroutine, Pausen, Schlafzeiten und spätes Koffein der letzten 7 Tage –
 * je Beobachtung eine Wochenleiste (7 Kästchen) mit einem kurzen Satz darunter.
 * Eine Leiste erscheint nur, wenn es in den 7 Tagen Einträge dazu gibt
 * (spätes Koffein: wenn der Koffein-Hinweis gewählt ist).
 */
export function SleepHistory({ logs, diary, modules }: { logs: Logs; diary: Diary; modules: ObsModule[] }) {
  const { colors, styles, fs } = useTheme();
  const today = new Date();
  const caffeine = modules.includes('koffein');
  const rows = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    const k = dateKey(d);
    const l = logs[k] ?? {};
    const late = caffeine ? lateCaffeine(diary[k] ?? [], caffeineCutoff(logs, d), d) : [];
    return { d, l, late };
  });
  const dayName = (d: Date) => `${t(WD[d.getDay()])} ${d.getDate()}.`;

  const strips: Strip[] = [];

  // Abendroutine – was am häufigsten gemacht wurde
  const routineDays = rows.filter(({ l }) => !!l.routine?.length);
  if (routineDays.length) {
    const count = new Map<string, number>();
    routineDays.forEach(({ l }) => l.routine!.forEach((x) => count.set(x, (count.get(x) ?? 0) + 1)));
    const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
    strips.push({
      key: 'routine',
      label: t("Abendroutine"),
      icon: 'spa-outline',
      tint: colors.protein,
      cells: rows.map(({ d, l }) => ({
        on: !!l.routine?.length,
        icon: l.routine?.length ? 'check-bold' : undefined,
        a11y: l.routine?.length ? `${dayName(d)}: ${l.routine.map((x) => t(x)).join(', ')}` : `${dayName(d)}: ${t("keine Angabe")}`,
      })),
      summary: `${days(routineDays.length)} · ${t("meist: {0}", t(top))}`,
    });
  }

  // Pausen – Anzahl je Tag
  const pauseDays = rows.filter(({ l }) => !!l.pauses);
  if (pauseDays.length) {
    strips.push({
      key: 'pauses',
      label: t("Pausen"),
      icon: 'timer-sand',
      tint: colors.water,
      cells: rows.map(({ d, l }) => ({
        on: !!l.pauses,
        text: l.pauses ? String(l.pauses) : undefined,
        a11y: `${dayName(d)}: ${l.pauses ? t("{0} Pausen", l.pauses) : t("keine Angabe")}`,
      })),
      summary: `${days(pauseDays.length)} · ${t("Ø {0} pro Tag mit Eintrag", dec(avg(pauseDays.map(({ l }) => l.pauses!))))}`,
    });
  }

  // Schlafzeiten – Ø Zubettgehen und Aufstehen
  const beds = rows.map(({ l }) => l.bedTime).filter((x): x is number => x !== undefined);
  const wakes = rows.map(({ l }) => l.wakeTime).filter((x): x is number => x !== undefined);
  if (beds.length || wakes.length) {
    const parts: string[] = [];
    if (beds.length) parts.push(t("Ø ins Bett {0}", hhmm(avg(beds.map(bedScale)))));
    if (wakes.length) parts.push(t("Ø auf {0}", hhmm(avg(wakes))));
    strips.push({
      key: 'sleep',
      label: t("Schlafzeiten"),
      icon: 'bed-outline',
      tint: colors.fat,
      cells: rows.map(({ d, l }) => {
        const has = l.bedTime !== undefined || l.wakeTime !== undefined;
        const shown = l.bedTime ?? l.wakeTime;
        return {
          on: has,
          text: shown !== undefined ? hhmm(shown) : undefined,
          a11y: has
            ? `${dayName(d)}: ${l.bedTime !== undefined ? hhmm(l.bedTime) : '?'} – ${l.wakeTime !== undefined ? hhmm(l.wakeTime) : '?'}`
            : `${dayName(d)}: ${t("keine Angabe")}`,
        };
      }),
      summary: parts.join(' · '),
    });
  }

  // Spätes Koffein – aus dem Tagebuch abgeleitet
  if (caffeine) {
    const n = rows.filter(({ late }) => late.length > 0).length;
    strips.push({
      key: 'caffeine',
      label: t("Koffein spät am Tag"),
      icon: 'coffee-outline',
      tint: colors.gold,
      cells: rows.map(({ d, late }) => ({
        on: late.length > 0,
        icon: late.length ? 'coffee' : undefined,
        a11y: `${dayName(d)}: ${late.length ? late.map((x) => `${x.name} ${hhmm(x.time)}`).join(', ') : t("nichts spät am Tag")}`,
      })),
      summary: n ? days(n) : t("an keinem Tag"),
    });
  }

  const grow = useGrow(strips.map((s) => s.key).join());
  if (!strips.length) return null;
  const insights = sleepInsights(logs, diary, today, caffeine);

  return (
    <Card title={t("Meine Beobachtungen – 7 Tage")} icon="moon">
      {/* Wochentage einmal oben, passend zu den Kästchen darunter */}
      <View style={{ flexDirection: 'row', gap: 4, marginBottom: 2 }}>
        {rows.map(({ d }, i) => (
          <Text key={i} style={[styles.muted, { flex: 1, textAlign: 'center', fontWeight: i === 6 ? '700' : '400' }]}>
            {i === 6 ? t("Heute") : t(WD[d.getDay()])}
          </Text>
        ))}
      </View>
      {strips.map((s, si) => (
        <View key={s.key} style={{ marginTop: si ? 14 : 6 }}>
          <View style={[styles.row, { gap: 6, marginBottom: 6 }]}>
            <MaterialCommunityIcons name={s.icon} size={18} color={s.tint} />
            <Text style={[styles.text, { fontWeight: '600' }]}>{s.label}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {s.cells.map((c, i) => {
              const start = Math.min(0.6, (si * 7 + i) * 0.025);
              return (
                <Animated.View
                  key={i}
                  accessible
                  accessibilityLabel={`${s.label}, ${c.a11y}`}
                  style={{
                    flex: 1,
                    height: fs(26),
                    borderRadius: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: c.on ? s.tint : colors.border,
                    opacity: grow.interpolate({ inputRange: [start, start + 0.4], outputRange: [0, c.on ? 1 : 0.5], extrapolate: 'clamp' }),
                  }}
                >
                  {c.text ? (
                    <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.onPrimary, fontWeight: '700', fontSize: fs(c.text.length > 3 ? 11 : 13), paddingHorizontal: 2 }}>
                      {c.text}
                    </Text>
                  ) : c.icon ? (
                    <MaterialCommunityIcons name={c.icon} size={fs(15)} color={colors.onPrimary} />
                  ) : null}
                </Animated.View>
              );
            })}
          </View>
          <Text style={[styles.muted, { marginTop: 5, lineHeight: fs(18) }]}>{s.summary}</Text>
        </View>
      ))}
      <Text style={[styles.muted, { marginTop: 12, fontSize: fs(13), lineHeight: fs(18) }]}>
        {t("Farbig = an diesem Tag eingetragen. Die Farben bewerten nichts.")}
      </Text>
      {insights.length > 0 && (
        <View style={{ marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: colors.primarySoft, gap: 6 }}>
          {insights.map((x) => (
            <Text key={x} style={[styles.text, { lineHeight: fs(20) }]}>
              {x}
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
