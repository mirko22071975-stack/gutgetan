import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

/**
 * Kleine, einmalige Rückmelde-Animationen beim Antippen.
 * Grundsatz: kurz und sanft, nichts blinkt dauerhaft – und gar keine Bewegung,
 * wenn am Gerät „Bewegungen reduzieren“ eingestellt ist (Reizempfindlichkeit).
 */
export function useCalm() {
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then(setCalm).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setCalm);
    return () => sub?.remove?.();
  }, []);
  return calm;
}

/** Wert 0 → 1 → 0, der bei jedem neuen `trigger` einmal abgespielt wird. */
export function usePop(trigger: number, calm: boolean, kind: 'bounce' | 'soft' = 'soft') {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!trigger || calm) return;
    v.setValue(0);
    if (kind === 'bounce') {
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(v, { toValue: 0, friction: 3.5, tension: 120, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]).start();
    }
  }, [trigger, calm, kind, v]);
  return v;
}

/** Vier kleine goldene Funken, die einmal kurz auseinanderfliegen. */
export function Sparkles({ trigger, calm, color, size = 12 }: { trigger: number; calm: boolean; color: string; size?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!trigger || calm) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [trigger, calm, v]);
  if (calm) return null;
  const dirs: [number, number][] = [
    [-16, -14],
    [16, -14],
    [-14, 14],
    [15, 13],
  ];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      {dirs.map(([dx, dy], i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            opacity: v.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
              { scale: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.3, 1, 0.6] }) },
            ],
          }}
        >
          <Ionicons name="sparkles" size={size} color={color} />
        </Animated.View>
      ))}
    </View>
  );
}
