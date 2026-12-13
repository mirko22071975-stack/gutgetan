import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Text, View } from 'react-native';
import { isHardDay, pickTreasure } from '../insights';
import { useTheme } from '../theme';
import type { DayLog, Logs } from '../types';

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** An schweren Tagen: eine Erinnerung aus der Gutgetan-Schatzkiste. */
export function TreasureHint({ logs, day, log }: { logs: Logs; day: Date; log: DayLog }) {
  const { colors, styles } = useTheme();
  if (!isHardDay(log)) return null;
  const t = pickTreasure(logs, day);
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 10,
        padding: 14,
        borderRadius: 16,
        marginBottom: 12,
        backgroundColor: colors.goldSoft,
      }}
    >
      <Ionicons name="leaf" size={20} color={colors.gold} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        {t ? (
          <>
            <Text style={[styles.text, { fontWeight: '700', marginBottom: 2 }]}>Aus deiner Schatzkiste</Text>
            <Text style={styles.text}>
              Am {t.date.getDate()}. {MONTHS[t.date.getMonth()]} hat dir gutgetan: „{t.text}“
            </Text>
            <Text style={[styles.muted, { marginTop: 4 }]}>
              Vielleicht ist heute etwas Ähnliches möglich – in deinem Tempo. Und wenn nicht, ist Ruhe genau richtig.
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.text, { fontWeight: '700', marginBottom: 2 }]}>Ein schwerer Tag</Text>
            <Text style={styles.muted}>
              Solche Tage gehören dazu. Sei freundlich mit dir – Ruhe ist heute kein Rückschritt, sondern Pacing.
            </Text>
          </>
        )}
      </View>
    </View>
  );
}
