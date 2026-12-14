import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { PRIVACY, PRIVACY_UPDATED } from '../content/privacy';
import { ANALYTICS_AVAILABLE } from '../analytics';
import { useTheme } from '../theme';
import { getLang, t } from '../i18n';

export function PrivacyScreen({ onClose }: { onClose: () => void }) {
  const { colors, styles } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.row, { justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12 }]}>
        <Text style={styles.h1}>{t("Datenschutz")}</Text>
        <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("Schließen")}>
          <Ionicons name="close" size={28} color={colors.text} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={[styles.muted, { marginBottom: 8 }]}>{t("Stand: {0}", t(PRIVACY_UPDATED))}</Text>
        {getLang() !== 'de' && (
          <Text style={[styles.muted, { marginBottom: 8 }]}>{t('Übersetzung – rechtlich maßgeblich ist die deutsche Fassung.')}</Text>
        )}
        {PRIVACY.filter((s) => s.analytics === undefined || s.analytics === ANALYTICS_AVAILABLE).map((s) => (
          <View key={s.title} style={styles.card}>
            <Text style={[styles.text, { fontWeight: '700', marginBottom: 4 }]}>{t(s.title)}</Text>
            <Text style={[styles.text, { color: colors.muted }]}>{t(s.text)}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
