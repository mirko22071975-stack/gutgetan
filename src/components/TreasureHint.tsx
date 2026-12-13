import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Text, View } from 'react-native';
import { isHardDay, pickTreasure } from '../insights';
import { useTheme } from '../theme';
import type { DayLog, Logs } from '../types';
import { monthInDate } from '../calc';
import { t, tk } from '../i18n';


/** An schweren Tagen: eine Erinnerung aus der Gutgetan-Schatzkiste. */
export function TreasureHint({ logs, day, log }: { logs: Logs; day: Date; log: DayLog }) {
  const { colors, styles } = useTheme();
  if (!isHardDay(log)) return null;
  const it = pickTreasure(logs, day);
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
        {it ? (
          <>
            <Text style={[styles.text, { fontWeight: '700', marginBottom: 2 }]}>{t("Aus deiner Schatzkiste")}</Text>
            <Text style={styles.text}>
              {t("Am {0}. {1} hat dir gutgetan: „{2}“", it.date.getDate(), monthInDate(it.date.getMonth()), it.text)}
            </Text>
            <Text style={[styles.muted, { marginTop: 4 }]}>
              {t("Vielleicht ist heute etwas Ähnliches möglich – in deinem Tempo. Und wenn nicht, ist Ruhe genau richtig.")}
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.text, { fontWeight: '700', marginBottom: 2 }]}>{t("Ein schwerer Tag")}</Text>
            <Text style={styles.muted}>
              {t("Solche Tage gehören dazu. Sei freundlich mit dir – Ruhe ist heute kein Rückschritt, sondern Pacing.")}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}
