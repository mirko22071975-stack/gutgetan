import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { useTheme } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * Karte. Mit `title` bekommt sie eine dezent getönte Kopfzeile mit Symbol.
 * `accent="gold"` nur für die Gutgetan-Blöcke (Energie, Gutgetan, Tagesziel).
 */
export function Card({
  children,
  style,
  title,
  icon,
  accent = 'navy',
  tint,
  right,
  onHeadPress,
  headLabel,
  expanded,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  title?: string;
  icon?: IconName;
  accent?: 'navy' | 'gold';
  /** eigene Farbe für das Symbol (überschreibt accent) */
  tint?: string;
  right?: React.ReactNode;
  /** Kopfzeile antippbar machen (z. B. zum Auf- und Zuklappen) */
  onHeadPress?: () => void;
  headLabel?: string;
  expanded?: boolean;
}) {
  const { styles, colors } = useTheme();
  if (!title) return <View style={[styles.card, style]}>{children}</View>;
  const gold = accent === 'gold';
  return (
    <View style={[styles.card, { padding: 0, overflow: 'hidden' }, style]}>
      <Pressable
        onPress={onHeadPress}
        disabled={!onHeadPress}
        accessibilityRole={onHeadPress ? 'button' : undefined}
        accessibilityLabel={headLabel}
        accessibilityState={onHeadPress ? { expanded } : undefined}
        style={({ pressed }) => [styles.cardHead, { opacity: pressed ? 0.7 : 1 }]}
      >
        {icon && (
          <View style={[styles.cardIcon, { backgroundColor: tint ? tint + '2E' : gold ? colors.goldSoft : colors.accentSoft }]}>
            <Ionicons name={icon} size={16} color={tint ?? (gold ? colors.gold : colors.accent)} />
          </View>
        )}
        <Text style={styles.cardTitle} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </Pressable>
      {children ? <View style={{ padding: 16 }}>{children}</View> : null}
    </View>
  );
}

/** Zwischenüberschrift, die mehrere Karten zu einem Abschnitt bündelt. */
export function Section({ title }: { title: string }) {
  const { styles } = useTheme();
  return <Text style={styles.section}>{title}</Text>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
}) {
  const { colors, styles } = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        primary ? styles.btnPrimary : styles.btnSecondary,
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      <Text style={[styles.btnText, { color: primary ? colors.onPrimary : colors.primary }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { colors, styles, dark } = useTheme();
  return (
    <View style={{ marginBottom: 12, flex: 1 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} keyboardAppearance={dark ? 'dark' : 'light'} style={styles.input} {...props} />
    </View>
  );
}

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; disabled?: boolean }[];
  value: T | undefined;
  onChange: (v: T) => void;
}) {
  const { colors, styles } = useTheme();
  return (
    <View style={styles.chips}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            disabled={o.disabled}
            accessibilityState={{ disabled: !!o.disabled, selected: active }}
            style={[styles.chip, active && styles.chipActive, o.disabled && { opacity: 0.4 }]}
          >
            <Text style={[styles.chipText, active && { color: colors.onPrimary }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const { styles } = useTheme();
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: color }]} />
    </View>
  );
}
