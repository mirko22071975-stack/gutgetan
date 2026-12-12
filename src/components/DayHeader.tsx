import { useTheme } from '../theme';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { addDays, dateKey, formatDay } from '../calc';

export function DayHeader({ day, setDay }: { day: Date; setDay: (d: Date) => void }) {
  const { colors, styles } = useTheme();
  const isToday = dateKey(day) === dateKey(new Date());
  return (
    <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 12 }]}>
      <Pressable onPress={() => setDay(addDays(day, -1))} hitSlop={12} accessibilityLabel="Vorheriger Tag">
        <Text style={{ fontSize: 28, color: colors.primary }}>‹</Text>
      </Pressable>
      <Pressable onPress={() => setDay(new Date())}>
        <Text style={styles.h1}>{formatDay(day)}</Text>
      </Pressable>
      <Pressable
        onPress={() => !isToday && setDay(addDays(day, 1))}
        hitSlop={12}
        accessibilityLabel="Nächster Tag"
        disabled={isToday}
      >
        <Text style={{ fontSize: 28, color: isToday ? colors.border : colors.primary }}>›</Text>
      </Pressable>
    </View>
  );
}
