import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MOOD_LABEL } from '../calc';
import { useTheme } from '../theme';
import type { DayLog } from '../types';
import { ENERGY_WORD, EnergyMeter, IconScale, MOOD_ICONS, useScale } from './Scales';
import { Card } from './ui';
import { t } from '../i18n';

/** 10-Sekunden-Check-in: nur Energie und Befinden – im gleichen Aussehen wie „Befinden“. */
export function QuickCheckin({
  log,
  updateLog,
  onMore,
}: {
  log: DayLog;
  updateLog: (patch: Partial<DayLog>) => void;
  onMore: () => void;
}) {
  const { colors, styles } = useTheme();
  const scale = useScale();
  const [editing, setEditing] = useState(false);
  const done = log.energy !== undefined && log.mood !== undefined && !editing;

  const more = (
    <Text onPress={onMore} accessibilityRole="button" style={{ color: colors.primary, fontWeight: '600' }}>
      {t("Mehr eintragen")}
    </Text>
  );

  if (done) {
    const e = log.energy!;
    const ec = scale[Math.min(4, Math.floor(e / 2.2))];
    const mc = scale[log.mood! - 1];
    return (
      <Card title={t("Kurz-Check-in")} icon="checkmark-circle" accent="gold" right={more}>
        <Pressable
          onPress={() => setEditing(true)}
          accessibilityRole="button"
          accessibilityLabel={t("Energie {0} von 10, Befinden {1}. Antippen zum Ändern", e, t(MOOD_LABEL[log.mood!]))}
          style={({ pressed }) => [styles.row, { gap: 14, opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={{ alignItems: 'center', justifyContent: 'center', width: 52, height: 52, borderRadius: 26, backgroundColor: mc + '2E' }}>
            <MaterialCommunityIcons name={MOOD_ICONS[log.mood! - 1]} size={30} color={mc} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.text}>
              <Text style={{ fontWeight: '700' }}>{t(MOOD_LABEL[log.mood!])}</Text> ·{' '}
              <Text style={{ fontWeight: '700', color: ec }}>{e}/10</Text> {ENERGY_WORD(e)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 16, marginTop: 6 }}>
              {Array.from({ length: 11 }, (_, i) => (
                <View key={i} style={{ flex: 1, maxWidth: 12, height: 5 + i, borderRadius: 2, backgroundColor: i <= e ? ec : colors.border }} />
              ))}
            </View>
          </View>
          <Text style={[styles.muted, { color: colors.primary }]}>{t("Ändern")}</Text>
        </Pressable>
        <Text style={[styles.muted, { marginTop: 10 }]}>{t("Danke, dass du dir den Moment genommen hast.")}</Text>
      </Card>
    );
  }

  return (
    <Card title={t("Kurz-Check-in")} icon="flash" accent="gold" right={more}>
      <Text style={[styles.label, { marginTop: 0 }]}>{t("Wie geht es dir?")}</Text>
      <IconScale
        label={t("Wie geht es dir?")}
        value={log.mood}
        onChange={(mood) => updateLog({ mood })}
        icons={MOOD_ICONS}
        labels={[1, 2, 3, 4, 5].map((v) => t(MOOD_LABEL[v]))}
      />
      <Text style={[styles.label, { marginTop: 8 }]}>{t("Energie")}</Text>
      <EnergyMeter compact value={log.energy} onChange={(energy) => updateLog({ energy })} />
      {editing && log.energy !== undefined && log.mood !== undefined && (
        <Pressable onPress={() => setEditing(false)} accessibilityRole="button" style={{ marginTop: 12, alignSelf: 'flex-start' }} hitSlop={8}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>{t("Fertig")}</Text>
        </Pressable>
      )}
    </Card>
  );
}
