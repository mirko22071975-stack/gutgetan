import { useTheme } from '../theme';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, ProgressBar } from './ui';

const STEPS = [150, 250, 330, 500];

export function WaterCard({
  ml,
  fromDrinks,
  goal,
  onChange,
}: {
  /** manuell eingetragene Menge */
  ml: number;
  /** Getränke aus dem Tagebuch */
  fromDrinks: number;
  goal: number;
  onChange: (ml: number) => void;
}) {
  const total = ml + fromDrinks;
  const { colors, styles } = useTheme();
  return (
    <Card>
      <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 8 }]}>
        <Text style={styles.h2}>Trinken</Text>
        <Text style={styles.text}>
          <Text style={{ fontWeight: '700', color: colors.water }}>{(total / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} l</Text>
          <Text style={styles.muted}> / {(goal / 1000).toLocaleString('de-DE')} l</Text>
        </Text>
      </View>
      <ProgressBar value={total} max={goal} color={colors.water} />
      <View style={[styles.row, { gap: 8, marginTop: 12, flexWrap: 'wrap' }]}>
        {STEPS.map((s) => (
          <Pressable
            key={s}
            onPress={() => onChange(ml + s)}
            style={({ pressed }) => [styles.chip, { backgroundColor: colors.waterSoft, opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[styles.chipText, { color: colors.water }]}>+{s} ml</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => onChange(Math.max(0, ml - 250))}
          disabled={ml === 0}
          style={[styles.chip, { backgroundColor: colors.border, opacity: ml === 0 ? 0.4 : 1 }]}
          accessibilityLabel="250 ml abziehen"
        >
          <Text style={[styles.chipText, { color: colors.muted }]}>−250</Text>
        </Pressable>
      </View>
      <Text style={[styles.muted, { marginTop: 8 }]}>
        {fromDrinks > 0
          ? `Davon ${fromDrinks} ml aus Getränken im Tagebuch. `
          : ''}
        Schnell-Knöpfe für Wasser & Tee – Getränke aus den Mahlzeiten zählen automatisch mit.
      </Text>
    </Card>
  );
}
