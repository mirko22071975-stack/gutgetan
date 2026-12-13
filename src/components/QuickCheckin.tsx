import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { MOOD_LABEL } from '../calc';
import { useTheme } from '../theme';
import type { DayLog } from '../types';
import { Card } from './ui';

const toggle = <T,>(cur: T | undefined, v: T) => (cur === v ? undefined : v);

/** 10-Sekunden-Check-in: nur Energie und Befinden. */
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
  const done = log.energy !== undefined && log.mood !== undefined;

  const more = (
    <Text onPress={onMore} accessibilityRole="button" style={{ color: colors.primary, fontWeight: '600' }}>
      Mehr eintragen
    </Text>
  );

  if (done) {
    return (
      <Card title="Kurz-Check-in" icon="checkmark-circle" accent="gold" right={more}>
        <Text style={styles.text}>
          Energie <Text style={{ fontWeight: '700' }}>{log.energy}/10</Text> · Befinden{' '}
          <Text style={{ fontWeight: '700' }}>{MOOD_LABEL[log.mood!]}</Text>
        </Text>
        <Text style={[styles.muted, { marginTop: 4 }]}>Danke, dass du dir den Moment genommen hast.</Text>
      </Card>
    );
  }

  return (
    <Card title="Kurz-Check-in" icon="flash" accent="gold" right={more}>
      <Text style={styles.label}>Energie (0 = keine · 10 = volle)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 12 }}>
        {Array.from({ length: 11 }, (_, i) => {
          const active = log.energy === i;
          return (
            <Pressable
              key={i}
              onPress={() => updateLog({ energy: toggle(log.energy, i) })}
              accessibilityRole="button"
              accessibilityLabel={`Energie ${i}`}
              accessibilityState={{ selected: active }}
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? colors.energy : colors.energySoft,
              }}
            >
              <Text style={{ fontWeight: '700', fontSize: 13, color: active ? colors.onPrimary : colors.energyText }}>
                {i}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.label}>Wie geht es dir?</Text>
      <View style={[styles.chips, { marginBottom: 0 }]}>
        {[1, 2, 3, 4, 5].map((v) => {
          const active = log.mood === v;
          return (
            <Pressable
              key={v}
              onPress={() => updateLog({ mood: toggle(log.mood, v) })}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.chip, { paddingVertical: 6 }, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, { fontSize: 13 }, active && { color: colors.onPrimary }]}>{MOOD_LABEL[v]}</Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
