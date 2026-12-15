import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { t } from '../i18n';

type MciName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Gedämpfte Skala von „schwer“ (1) bis „gut“ (5). */
export function useScale() {
  const { dark, fs } = useTheme();
  return dark
    ? ['#E58C8A', '#E3A27F', '#E8C062', '#A9CF8E', '#86CDB0']
    : ['#C2514E', '#C0673F', '#B8860B', '#5E9A3A', '#2E8B6A'];
}

/** Erneutes Antippen der aktiven Auswahl hebt sie wieder auf. */
const toggle = <T,>(current: T | undefined, v: T) => (current === v ? undefined : v);

/** Fünf Kacheln mit Symbol und Wort (Befinden, Schlaf). */
export function IconScale({
  value,
  onChange,
  icons,
  labels,
  label,
}: {
  value?: number;
  onChange: (v: number | undefined) => void;
  icons: MciName[];
  labels: readonly string[];
  label: string;
}) {
  const { colors, fs } = useTheme();
  const scale = useScale();
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {icons.map((icon, i) => {
        const v = i + 1;
        const active = value === v;
        const c = scale[i];
        return (
          <Pressable
            key={v}
            onPress={() => onChange(toggle(value, v))}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={labels[i]}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: 'center',
              paddingVertical: 10,
              borderRadius: 14,
              borderWidth: 1.5,
              borderColor: active ? c : 'transparent',
              backgroundColor: active ? c + '2E' : colors.border + '66',
              transform: [{ scale: pressed ? 0.94 : active ? 1.03 : 1 }],
            })}
          >
            <MaterialCommunityIcons name={icon} size={28} color={active ? c : colors.muted} />
            <Text
              numberOfLines={2}
              style={{ marginTop: 4, fontSize: fs(11), lineHeight: fs(13), textAlign: 'center', fontWeight: active ? '700' : '500', color: active ? colors.text : colors.muted }}
            >
              {labels[i]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const MOOD_ICONS: MciName[] = [
  'emoticon-cry-outline',
  'emoticon-sad-outline',
  'emoticon-neutral-outline',
  'emoticon-happy-outline',
  'emoticon-excited-outline',
];

export const ENERGY_WORD = (e: number) =>
  e <= 1 ? t("kaum Energie") : e <= 3 ? t("wenig Energie") : e <= 6 ? t("mittlere Energie") : e <= 8 ? t("gute Energie") : t("viel Energie");

/** Energie 0–10 als ansteigende Balken – Antippen wählt den Wert. */
export function EnergyMeter({
  value,
  onChange,
  compact,
}: {
  value?: number;
  onChange: (v: number | undefined) => void;
  /** kleinere Variante für den Kurz-Check-in */
  compact?: boolean;
}) {
  const H = compact ? 48 : 74;
  const { colors, styles, fs } = useTheme();
  const scale = useScale();
  const colorFor = (e: number) => scale[Math.min(4, Math.floor(e / 2.2))];
  const c = value !== undefined ? colorFor(value) : colors.muted;
  return (
    <View>
      <View style={[styles.row, { alignItems: 'baseline', gap: 8, marginBottom: 10 }]}>
        <Text style={{ fontSize: compact ? 26 : 34, fontWeight: '800', color: value !== undefined ? c : colors.border }}>
          {value ?? '–'}
        </Text>
        <Text style={[styles.muted, { fontSize: fs(15) }]}>/ 10</Text>
        <Text style={[styles.text, { marginLeft: 6, fontWeight: '600', color: value !== undefined ? colors.text : colors.muted }]}>
          {value !== undefined ? ENERGY_WORD(value) : t("Tippe auf einen Balken")}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: H }} accessibilityRole="adjustable" accessibilityLabel={t("Energie von 0 bis 10")}>
        {Array.from({ length: 11 }, (_, i) => {
          const on = value !== undefined && i <= value;
          return (
            <Pressable
              key={i}
              onPress={() => onChange(toggle(value, i))}
              accessibilityRole="button"
              accessibilityLabel={t("Energie {0}", i)}
              accessibilityState={{ selected: value === i }}
              hitSlop={{ top: 20 }}
              style={({ pressed }) => ({
                flex: 1,
                height: (compact ? 12 : 18) + i * (compact ? 3.6 : 5.6),
                borderRadius: 6,
                backgroundColor: on ? c : colors.border,
                opacity: pressed ? 0.7 : on ? 1 : 0.8,
                borderWidth: value === i ? 2 : 0,
                borderColor: colors.text + '55',
              })}
            />
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
        {Array.from({ length: 11 }, (_, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', fontSize: fs(11), color: value === i ? colors.text : colors.muted, fontWeight: value === i ? '800' : '500' }}>
            {i}
          </Text>
        ))}
      </View>
      <EnergyHint compact={compact} />
    </View>
  );
}

/** Erklärung zur Skala: Die 10 ist die volle Energie, die mit der Erkrankung jetzt möglich ist – nicht die von früher. */
function EnergyHint({ compact }: { compact?: boolean }) {
  const { colors, styles, fs } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginTop: 10 }}>
      {!compact && (
        <Text style={[styles.muted, { marginBottom: 4 }]}>
          {t("Deine 10 ist die volle Energie, die dir mit deiner Erkrankung im Moment zur Verfügung steht – nicht die Energie von früher.")}
        </Text>
      )}
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4, opacity: pressed ? 0.6 : 1 }]}
      >
        <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
        <Text style={{ color: colors.primary, fontWeight: '600', fontSize: fs(14) }}>
          {compact ? t("Was bedeutet 10?") : open ? t("Beispiel ausblenden") : t("Beispiel zeigen")}
        </Text>
      </Pressable>
      {open && (
        <View style={{ marginTop: 6, padding: 12, borderRadius: 12, backgroundColor: colors.energySoft }}>
          {compact && (
            <Text style={[styles.text, { marginBottom: 6 }]}>
              {t("Deine 10 ist die volle Energie, die dir mit deiner Erkrankung im Moment zur Verfügung steht – nicht die Energie von früher.")}
            </Text>
          )}
          <Text style={styles.text}>
            {t("Beispiel: Hast du heute nur noch etwa die Hälfte der Kraft von vor deiner Erkrankung, dann ist diese Hälfte jetzt deine 10.")}
          </Text>
          <Text style={[styles.muted, { marginTop: 6 }]}>
            {t("So zeigt die Skala, wie es dir im Rahmen deiner jetzigen Möglichkeiten geht – ohne ständigen Vergleich mit früher.")}
          </Text>
        </View>
      )}
    </View>
  );
}

/** Belastung gering / mittel / hoch als dreiteiliger Regler mit Symbol. */
export function LevelRow<T extends number>({
  icon,
  title,
  hint,
  value,
  onChange,
  labels,
}: {
  icon: MciName;
  title: string;
  hint: string;
  value?: T;
  onChange: (v: T | undefined) => void;
  labels: readonly string[];
}) {
  const { colors, styles, fs } = useTheme();
  const scale = useScale();
  const tone = [scale[4], scale[2], scale[0]];
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={[styles.row, { gap: 8, marginBottom: 6 }]}>
        <MaterialCommunityIcons name={icon} size={20} color={colors.accent} />
        <Text style={[styles.text, { fontWeight: '700' }]}>{title}</Text>
        <Text style={[styles.muted, { flex: 1 }]} numberOfLines={1}>
          {hint}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', borderRadius: 12, backgroundColor: colors.border + '66', padding: 3, gap: 3 }} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {labels.map((l, i) => {
          const active = value === i;
          return (
            <Pressable
              key={l}
              onPress={() => onChange(toggle(value, i as T))}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${title}: ${l}`}
              style={({ pressed }) => ({
                flex: 1,
                paddingVertical: 9,
                borderRadius: 9,
                alignItems: 'center',
                backgroundColor: active ? tone[i] + '33' : 'transparent',
                borderWidth: active ? 1.5 : 0,
                borderColor: tone[i],
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text style={{ fontSize: fs(14), fontWeight: active ? '800' : '600', color: active ? colors.text : colors.muted }}>{l}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Zwei große Knöpfe für Ja/Nein-Fragen. */
export function YesNo({
  value,
  onChange,
  yes,
  no,
}: {
  value?: boolean;
  onChange: (v: boolean | undefined) => void;
  yes: string;
  no: string;
}) {
  const { colors, fs } = useTheme();
  const scale = useScale();
  const btn = (v: boolean, text: string, icon: React.ComponentProps<typeof Ionicons>['name'], c: string) => {
    const active = value === v;
    return (
      <Pressable
        onPress={() => onChange(value === v ? undefined : v)}
        accessibilityRole="radio"
        accessibilityState={{ selected: active }}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: 12,
          borderRadius: 14,
          borderWidth: 1.5,
          borderColor: active ? c : 'transparent',
          backgroundColor: active ? c + '2E' : colors.border + '66',
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Ionicons name={icon} size={20} color={active ? c : colors.muted} />
        <Text style={{ fontSize: fs(15), fontWeight: active ? '800' : '600', color: active ? colors.text : colors.muted }}>{text}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {btn(false, no, 'checkmark-circle', scale[4])}
      {btn(true, yes, 'alert-circle', scale[0])}
    </View>
  );
}
