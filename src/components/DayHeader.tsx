import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { addDays, dateKey, dayTitle } from '../calc';
import { useTheme } from '../theme';
import { t } from '../i18n';

/** Kopf mit Seitenname (z. B. „Befinden“) und dem gewählten Tag darunter; Pfeile wechseln den Tag. */
export function DayHeader({ day, setDay, page }: { day: Date; setDay: (d: Date) => void; page?: string }) {
  const { colors, styles, fs } = useTheme();
  const isToday = dateKey(day) === dateKey(new Date());
  const d = dayTitle(day);
  const near = dateKey(day) === dateKey(new Date()) || dateKey(day) === dateKey(addDays(new Date(), -1));
  const title = page ?? d.title;
  const subtitle = page ? (near ? `${d.title} · ${d.subtitle}` : `${d.title}, ${d.subtitle}`) : d.subtitle;
  return (
    <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 8 }]}>
      <Pressable onPress={() => setDay(addDays(day, -1))} hitSlop={12} accessibilityLabel={t("Vorheriger Tag")}>
        <Ionicons name="chevron-back" size={26} color={colors.primary} />
      </Pressable>
      <Pressable
        onPress={() => setDay(new Date())}
        disabled={isToday}
        accessibilityLabel={isToday ? `${title}, ${subtitle}` : t("{0}, {1}. Zurück zu heute", title, subtitle)}
        style={{ alignItems: 'center', flex: 1 }}
      >
        <Text style={styles.h1}>{title}</Text>
        <Text style={[styles.muted, { fontSize: fs(14), marginTop: 2 }]}>{subtitle}</Text>
        {!isToday && (
          <Text style={{ color: colors.primary, fontSize: fs(13), fontWeight: '600', marginTop: 4 }}>{t("Zurück zu heute")}</Text>
        )}
      </Pressable>
      <Pressable
        onPress={() => !isToday && setDay(addDays(day, 1))}
        hitSlop={12}
        accessibilityLabel={t("Nächster Tag")}
        disabled={isToday}
      >
        <Ionicons name="chevron-forward" size={26} color={isToday ? colors.border : colors.primary} />
      </Pressable>
    </View>
  );
}
