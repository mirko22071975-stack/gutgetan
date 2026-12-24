import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { addDays, dateKey } from '../calc';
import { useTheme } from '../theme';
import { DayLog, Logs, SYMPTOMS } from '../types';
import { Card } from './ui';
import { useScale } from './Scales';
import { useCalm } from './motion';
import { t } from '../i18n';

const BAR_H = 110;

/** Belastung (Summe der drei Bereiche, 0–6) → 0 gering · 1 mittel · 2 hoch */
const strainLevel = (l: DayLog) => {
  const v = [l.strainPhysical, l.strainCognitive, l.strainEmotional].filter((x) => x !== undefined) as number[];
  if (!v.length) return undefined;
  const s = v.reduce((a, b) => a + b, 0);
  return s <= 1 ? 0 : s <= 3 ? 1 : 2;
};

/**
 * Fortschritt 0 → 1 beim ersten Anzeigen und bei jedem Wechsel von `key`:
 * Balken wachsen einmal sanft von links nach rechts hoch (aus bei „Bewegungen reduzieren“).
 */
export function useGrow(key: string | number) {
  const calm = useCalm();
  const v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) {
      v.setValue(1);
      return;
    }
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [key, calm, v]);
  return v;
}

/** Höhe eines Balkens: wächst zeitversetzt (Balken i von n) bis `h`. */
export const growHeight = (p: Animated.Value, h: number, i: number, n: number) => {
  const start = (i / Math.max(1, n)) * 0.45;
  return p.interpolate({ inputRange: [0, start, Math.min(1, start + 0.55)], outputRange: [0, 0, h], extrapolate: 'clamp' });
};

export function PacingChart({ logs, range, setRange }: { logs: Logs; range: 14 | 30; setRange: (r: 14 | 30) => void }) {
  const { colors, styles, fs } = useTheme();
  const scale = useScale();
  const grow = useGrow(range);

  const days = useMemo(() => {
    const today = new Date();
    return Array.from({ length: range }, (_, i) => {
      const d = addDays(today, i - (range - 1));
      const l = logs[dateKey(d)] ?? {};
      return { d, l, strain: strainLevel(l) };
    });
  }, [logs, range]);

  const n = days.length;
  const empty = days.every(({ l, strain }) => l.energy === undefined && strain === undefined && !l.mood && !l.sleep && l.pem === undefined && !l.special?.length);
  const gap = range === 30 ? 2 : 4;
  const strainColor = [scale[4], scale[2], scale[0]];
  const showLabel = (i: number) => range === 14 || i % 5 === (n - 1) % 5;

  const strip = (label: string, color: (x: (typeof days)[number]) => string | undefined) => (
    <View style={{ marginTop: 8 }}>
      <Text style={[styles.muted, { fontSize: fs(12), marginBottom: 3 }]}>{label}</Text>
      <View style={{ flexDirection: 'row', gap }}>
        {days.map((x, i) => {
          const c = color(x);
          return (
            <Animated.View
              key={i}
              style={{
                flex: 1,
                height: 12,
                borderRadius: 3,
                backgroundColor: c ?? colors.border,
                opacity: c ? grow.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }) : 0.35,
              }}
            />
          );
        })}
      </View>
    </View>
  );

  return (
    <Card title={t("Energie & Belastung")} icon="flash" accent="gold">
      <View style={[styles.chips, { marginBottom: 10 }]}>
        {([14, 30] as const).map((r) => {
          const active = range === r;
          return (
            <Pressable
              key={r}
              onPress={() => setRange(r)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.chip, { paddingVertical: 5 }, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, { fontSize: fs(13) }, active && { color: colors.onPrimary }]}>{t("{0} Tage", r)}</Text>
            </Pressable>
          );
        })}
      </View>

      {empty ? (
        <View style={[styles.row, { gap: 10, alignItems: 'flex-start', paddingVertical: 6 }]}>
          <Ionicons name="bar-chart-outline" size={20} color={colors.muted} style={{ marginTop: 1 }} />
          <Text style={[styles.muted, { flex: 1, lineHeight: fs(20) }]}>
            {t("Noch keine Einträge in diesem Zeitraum. Sobald du im Befinden Energie, Belastung oder Befinden einträgst, erscheinen hier deine Balken und Farbstreifen.")}
          </Text>
        </View>
      ) : (<>
      <Text style={[styles.muted, { fontSize: fs(12), marginBottom: 3 }]}>{t("Energie (0–10)")}</Text>
      <View style={{ height: BAR_H, flexDirection: 'row', alignItems: 'flex-end', gap }}>
        {days.map((x, i) => (
          <View key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
            <Animated.View
              style={{
                width: range === 30 ? '100%' : '80%',
                height: x.l.energy === undefined ? 0 : growHeight(grow, Math.max(3, (x.l.energy / 10) * BAR_H), i, n),
                borderRadius: range === 30 ? 2 : 4,
                backgroundColor: colors.energy,
              }}
            />
          </View>
        ))}
      </View>
      {/* PEM / besonderer Tag */}
      <View style={{ flexDirection: 'row', gap, marginTop: 3 }}>
        {days.map((x, i) => (
          <View key={i} style={{ flex: 1, height: 14, alignItems: 'center', justifyContent: 'center' }}>
            {x.l.pem ? (
              <Ionicons name="flash" size={range === 30 ? 9 : 12} color={colors.over} />
            ) : x.l.special?.length ? (
              <Ionicons name="bandage" size={range === 30 ? 9 : 12} color={colors.accent} />
            ) : null}
          </View>
        ))}
      </View>

      {strip(t("Belastung"), (x) => (x.strain !== undefined ? strainColor[x.strain] : undefined))}
      {strip(t("Befinden"), (x) => (x.l.mood ? scale[x.l.mood - 1] : undefined))}
      {strip(t("Schlaf erholsam"), (x) => (x.l.sleep ? scale[x.l.sleep - 1] : undefined))}

      <View style={{ flexDirection: 'row', gap, marginTop: 5 }}>
        {days.map((x, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', overflow: 'visible' }}>
            {showLabel(i) && (
              <Text numberOfLines={1} style={[styles.muted, { fontSize: fs(10), width: 30, textAlign: 'center' }]}>
                {x.d.getDate()}.
              </Text>
            )}
          </View>
        ))}
      </View>

      {/* Legende */}
      <View style={[styles.row, { flexWrap: 'wrap', gap: 12, marginTop: 10 }]}>
        <View style={[styles.row, { gap: 4 }]}>
          {[0, 1, 2].map((k) => (
            <View key={k} style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: scale[k * 2] }} />
          ))}
          <Text style={styles.muted}>{t("schwer → gut")}</Text>
        </View>
        <View style={[styles.row, { gap: 3 }]}>
          <Ionicons name="flash" size={12} color={colors.over} />
          <Text style={styles.muted}>{t("PEM")}</Text>
        </View>
        <View style={[styles.row, { gap: 3 }]}>
          <Ionicons name="bandage" size={12} color={colors.accent} />
          <Text style={styles.muted}>{t("besonderer Tag")}</Text>
        </View>
      </View>
      <Text style={[styles.muted, { marginTop: 6, fontSize: fs(12), lineHeight: fs(17) }]}>
        {t("Farben: Grün ist gut (wenig Belastung, gutes Befinden, erholsamer Schlaf), Rot ist schwer.")}
      </Text>
      <Text style={[styles.muted, { marginTop: 8 }]}>
        {t("Achte auf Muster: Folgt auf Tage mit hoher Belastung ein Energieeinbruch oder PEM? Das kann eine Grundlage für das nächste Pacing-Gespräch sein.")}
      </Text>
      </>)}
    </Card>
  );
}

/** Häufigkeit der Beschwerden im gewählten Zeitraum – hilfreich für das Arztgespräch. */
export function SymptomSummary({ logs, range }: { logs: Logs; range: 14 | 30 }) {
  const { colors, styles, fs } = useTheme();
  const grow = useGrow(range);
  const { rows, noneDays, entered } = useMemo(() => {
    const today = new Date();
    const counts = new Map<string, number>();
    let noneDays = 0;
    let entered = 0;
    for (let i = 0; i < range; i++) {
      const l = logs[dateKey(addDays(today, -i))];
      if (!l) continue;
      if (l.noSymptoms) {
        noneDays++;
        entered++;
      } else if (l.symptoms?.length) {
        entered++;
        for (const s of new Set(l.symptoms)) counts.set(s, (counts.get(s) ?? 0) + 1);
      }
    }
    const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    return { rows, noneDays, entered };
  }, [logs, range]);
  if (!entered) return null;
  const fixed = SYMPTOMS as readonly string[];
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <Card title={t("Beschwerden – {0} Tage", range)} icon="medkit">
      <Text style={[styles.muted, { marginBottom: 10 }]}>
        {t("An {0} von {1} Tagen eingetragen", entered, range)}
      </Text>
      {rows.map(([s, c], i) => (
        <View key={s} style={{ marginBottom: 8 }}>
          <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 3 }]}>
            <Text style={[styles.text, { flex: 1 }]}>{fixed.includes(s) ? t(s) : s}</Text>
            <Text style={[styles.muted, { fontSize: fs(13) }]}>{c === 1 ? t("an 1 Tag") : t("an {0} Tagen", c)}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' }}>
            <Animated.View
              style={{
                height: '100%',
                borderRadius: 4,
                backgroundColor: colors.muted,
                opacity: 0.8,
                width: grow.interpolate({
                  inputRange: [0, Math.min(0.5, i * 0.08), 1],
                  outputRange: ['0%', '0%', `${(c / max) * 100}%`],
                  extrapolate: 'clamp',
                }),
              }}
            />
          </View>
        </View>
      ))}
      {noneDays > 0 && (
        <View style={[styles.row, { gap: 6, marginTop: rows.length ? 4 : 0 }]}>
          <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
          <Text style={styles.text}>{noneDays === 1 ? t("1 Tag ohne Beschwerden") : t("{0} Tage ohne Beschwerden", noneDays)}</Text>
        </View>
      )}
      <Text style={[styles.muted, { marginTop: 10, fontSize: fs(12), lineHeight: fs(17) }]}>
        {t("Gezählt werden die Tage, an denen du die Beschwerde eingetragen hast – Tage ohne Eintrag zählen nicht mit.")}
      </Text>
    </Card>
  );
}

