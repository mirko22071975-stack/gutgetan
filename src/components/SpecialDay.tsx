import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { Card } from './ui';
import { DayLog, SPECIAL_DAYS, SpecialDay } from '../types';
import { t } from '../i18n';

const noSelect = Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : null;

/** Tage, an denen eine akute Erkrankung oder ein Klinikaufenthalt die Werte prägt. */
export const isSickDay = (l?: DayLog) => !!l?.special?.some((s) => s === 'akut' || s === 'klinik');

/**
 * „Besonderer Tag?“: Akut krank, Krankenhaus, Behandlung … – damit niedrige Werte
 * später richtig eingeordnet werden können (im Verlauf und im Wochenbericht markiert).
 */
export function SpecialDayCard({ log, updateLog }: { log: DayLog; updateLog: (patch: Partial<DayLog>) => void }) {
  const { colors, styles } = useTheme();
  const sel = log.special ?? [];
  const [open, setOpen] = useState(sel.length > 0);
  const toggle = (k: SpecialDay) => {
    const next = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k];
    updateLog({ special: next.length ? next : undefined });
  };
  if (!open) {
    return (
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityState={{ expanded: false }}
        style={({ pressed }) => [styles.row, { gap: 8, paddingVertical: 10, paddingHorizontal: 4, marginBottom: 4, opacity: pressed ? 0.6 : 1 }]}
      >
        <Ionicons name={sel.length ? 'bandage' : 'bandage-outline'} size={18} color={colors.primary} />
        <Text style={{ color: colors.primary, fontWeight: '600', flex: 1 }}>
          {sel.length
            ? t("Besonderer Tag: {0}", SPECIAL_DAYS.filter((s) => sel.includes(s.key)).map((s) => t(s.label)).join(', '))
            : t("Besonderer Tag? (z. B. akut krank, Krankenhaus)")}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.primary} />
      </Pressable>
    );
  }
  return (
    <Card
      title={t("Besonderer Tag?")}
      icon="bandage"
      tint={colors.accent}
      onHeadPress={() => setOpen(false)}
      headLabel={t("Besonderer Tag zuklappen")}
      expanded
      right={<Ionicons name="chevron-up" size={20} color={colors.muted} />}
    >
      <Text style={[styles.muted, { marginBottom: 10 }]}>
        {t("Markiere Tage, die aus dem Rahmen fallen. So lassen sich niedrige Werte später besser einordnen.")}
      </Text>
      <View style={[styles.chips, { marginBottom: 0 }]}>
        {SPECIAL_DAYS.map((s) => {
          const active = sel.includes(s.key);
          return (
            <Pressable
              key={s.key}
              onPress={() => toggle(s.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, noSelect, active && { color: colors.onPrimary }]}>{t(s.label)}</Text>
            </Pressable>
          );
        })}
      </View>
      {isSickDay(log) && (
        <View style={[styles.row, { gap: 8, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'flex-start' }]}>
          <Ionicons name="heart" size={18} color={colors.primary} style={{ marginTop: 1 }} />
          <Text style={[styles.text, { flex: 1 }]}>
            {t("Gute Besserung! Trag nur ein, was gerade leicht geht – Lücken sind völlig in Ordnung.")}
          </Text>
        </View>
      )}
      <Pressable
        onPress={() => setOpen(false)}
        accessibilityRole="button"
        accessibilityLabel={t("Besonderer Tag zuklappen")}
        hitSlop={8}
        style={({ pressed }) => [styles.row, { gap: 4, alignSelf: 'flex-end', marginTop: 12, opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={{ color: colors.primary, fontWeight: '600' }}>{t("Zuklappen")}</Text>
        <Ionicons name="chevron-up" size={16} color={colors.primary} />
      </Pressable>
    </Card>
  );
}

/** „Wann trage ich was ein?“ – aufklappbare Orientierung für den Tagesablauf. */
export function DayGuide() {
  const { colors, styles } = useTheme();
  const [open, setOpen] = useState(false);
  const rows: [React.ComponentProps<typeof Ionicons>['name'], string, string][] = [
    ['sunny-outline', t("Morgens"), t("Wie erholsam war der Schlaf? (und Schlafzeiten, falls gewählt)")],
    ['restaurant-outline', t("Über den Tag"), t("Mahlzeiten und Getränke im Tagebuch, Pausen – am besten gleich, wenn sie passieren")],
    ['moon-outline', t("Abends"), t("Befinden, Energie, Belastung, Crash, Beschwerden und was dir gutgetan hat – mit Blick auf den ganzen Tag")],
  ];
  return (
    <Card
      title={t("Wann trage ich was ein?")}
      icon="time"
      tint={colors.accent}
      onHeadPress={() => setOpen((v) => !v)}
      headLabel={t("Wann trage ich was ein?")}
      expanded={open}
      right={<Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />}
    >
      {open && (
        <View>
          {rows.map(([icon, when, what]) => (
            <View key={when} style={[styles.row, { gap: 10, alignItems: 'flex-start', marginBottom: 10 }]}>
              <Ionicons name={icon} size={20} color={colors.primary} style={{ marginTop: 1 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.text, { fontWeight: '700' }]}>{when}</Text>
                <Text style={styles.muted}>{what}</Text>
              </View>
            </View>
          ))}
          <Text style={styles.muted}>
            {t("Kein Muss: Du kannst auch alles abends auf einmal eintragen oder am nächsten Tag nachtragen (mit dem Pfeil oben zum Vortag).")}
          </Text>
        </View>
      )}
    </Card>
  );
}
