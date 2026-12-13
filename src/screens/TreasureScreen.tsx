import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { treasures } from '../insights';
import { useTheme } from '../theme';
import type { Logs } from '../types';
import { t, tk } from '../i18n';

const WD = [tk("So"), tk("Mo"), tk("Di"), tk("Mi"), tk("Do"), tk("Fr"), tk("Sa")];
const MONTHS = [tk("Januar"), tk("Februar"), tk("März"), tk("April"), tk("Mai"), tk("Juni"), tk("Juli"), tk("August"), tk("September"), tk("Oktober"), tk("November"), tk("Dezember")];

/** Alle „Was hat mir gutgetan?“-Einträge als Ressourcen-Sammlung. */
export function TreasureScreen({ logs, onClose }: { logs: Logs; onClose: () => void }) {
  const { colors, styles, fs } = useTheme();
  const list = treasures(logs);
  let lastMonth = '';
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.row, { justifyContent: 'space-between', padding: 16, paddingBottom: 8 }]}>
        <Text style={styles.h1}>{t("Schatzkiste")}</Text>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("Schließen")}>
          <Ionicons name="close" size={28} color={colors.muted} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0, paddingBottom: 32 }}>
        <Text style={[styles.muted, { marginBottom: 12 }]}>
          {t("Alles, was dir gutgetan hat. Diese Dinge sind deine Ressourcen – schau hier hinein, wenn ein Tag schwer ist.")}
        </Text>
        {list.length === 0 && (
          <View style={[styles.card, { alignItems: 'center', paddingVertical: 28 }]}>
            <Ionicons name="leaf-outline" size={32} color={colors.gold} />
            <Text style={[styles.text, { marginTop: 10, textAlign: 'center' }]}>{t("Deine Schatzkiste ist noch leer.")}</Text>
            <Text style={[styles.muted, { marginTop: 4, textAlign: 'center' }]}>
              {t("Trag im Befinden ein, was dir heute gutgetan hat – auch Kleinigkeiten zählen.")}
            </Text>
          </View>
        )}
        {list.map((it) => {
          const month = `${t(MONTHS[it.date.getMonth()])} ${it.date.getFullYear()}`;
          const header = month !== lastMonth ? month : '';
          lastMonth = month;
          return (
            <View key={it.key}>
              {header ? <Text style={styles.section}>{header}</Text> : null}
              <View style={[styles.card, { flexDirection: 'row', gap: 12, padding: 14, marginBottom: 8 }]}>
                <View style={{ alignItems: 'center', width: 36 }}>
                  <Text style={[styles.muted, { fontSize: fs(12) }]}>{t(WD[it.date.getDay()])}</Text>
                  <Text style={[styles.text, { fontWeight: '700', fontSize: fs(18) }]}>{it.date.getDate()}.</Text>
                </View>
                <Text style={[styles.text, { flex: 1, lineHeight: fs(21) }]}>{it.text}</Text>
                <Ionicons name="leaf" size={16} color={colors.gold} />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
