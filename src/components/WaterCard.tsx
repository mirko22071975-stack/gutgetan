import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTheme } from '../theme';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from 'react-native';
import { Card } from './ui';
import { locale, t } from '../i18n';
import { remindersSupported } from '../reminders';

/** Schnell-Knöpfe: Menge und Größe des Glas-Symbols */
const STEPS: { ml: number; icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; size: number }[] = [
  { ml: 150, icon: 'cup-water', size: 18 },
  { ml: 250, icon: 'cup-water', size: 22 },
  { ml: 330, icon: 'bottle-soda-outline', size: 22 },
  { ml: 500, icon: 'bottle-soda-outline', size: 26 },
];

const BOTTLE_H = 104;

export function WaterCard({
  ml,
  fromDrinks,
  goal,
  onChange,
  reminderOn,
  onOpenReminders,
}: {
  /** manuell eingetragene Menge */
  ml: number;
  /** Getränke aus dem Tagebuch */
  fromDrinks: number;
  goal: number;
  onChange: (ml: number) => void;
  /** Trink-Erinnerung schon eingeschaltet? Dann kein Hinweis. */
  reminderOn?: boolean;
  /** öffnet das Menü mit den Erinnerungen */
  onOpenReminders?: () => void;
}) {
  const total = ml + fromDrinks;
  const share = goal > 0 ? Math.min(1, total / goal) : 0;
  const reached = goal > 0 && total >= goal;
  const { colors, styles, fs } = useTheme();

  // Bewegungen reduzieren, wenn das am Handy so eingestellt ist
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then(setCalm).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setCalm);
    return () => sub?.remove?.();
  }, []);

  // Füllstand
  const fill = useRef(new Animated.Value(share)).current;
  useEffect(() => {
    Animated.timing(fill, {
      toValue: share,
      duration: calm ? 0 : 700,
      delay: calm ? 0 : 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [share, calm, fill]);

  // Sanfte Welle an der Wasseroberfläche
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm) return;
    const loop = Animated.loop(
      Animated.timing(wave, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [calm, wave]);

  // Tropfen fällt in die Flasche
  const drop = useRef(new Animated.Value(0)).current;
  // Belohnung beim Erreichen des Ziels
  const pop = useRef(new Animated.Value(0)).current;
  const prevTotal = useRef(total);
  useEffect(() => {
    const before = prevTotal.current;
    prevTotal.current = total;
    if (calm || total <= before) return;
    drop.setValue(0);
    Animated.timing(drop, { toValue: 1, duration: 550, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
    if (goal > 0 && before < goal && total >= goal) {
      pop.setValue(0);
      Animated.sequence([
        Animated.delay(500),
        Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true }),
        Animated.delay(900),
        Animated.timing(pop, { toValue: 2, duration: 500, useNativeDriver: true }),
      ]).start();
    }
  }, [total, goal, calm, drop, pop]);

  const fillH = fill.interpolate({ inputRange: [0, 1], outputRange: [0, BOTTLE_H - 4] });
  const waveX = wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-10, 10, -10] });
  const dropY = drop.interpolate({ inputRange: [0, 1], outputRange: [-26, 40] });
  const dropO = drop.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] });
  const bottleScale = pop.interpolate({ inputRange: [0, 1, 2], outputRange: [1, 1.08, 1] });
  const burst = (dx: number, dy: number) => ({
    opacity: pop.interpolate({ inputRange: [0, 0.3, 1.4, 2], outputRange: [0, 1, 1, 0] }),
    transform: [
      { translateX: pop.interpolate({ inputRange: [0, 1, 2], outputRange: [0, dx, dx * 1.2] }) },
      { translateY: pop.interpolate({ inputRange: [0, 1, 2], outputRange: [0, dy, dy * 1.2] }) },
    ],
  });

  const liters = (v: number) => (v / 1000).toLocaleString(locale(), { maximumFractionDigits: 2 });

  return (
    <Card
      title={t("Trinken")}
      icon="water"
      right={
        <Text style={styles.text}>
          <Text style={{ fontWeight: '700', color: colors.water }}>{liters(total)} l</Text>
          <Text style={styles.muted}> / {liters(goal)} l</Text>
        </Text>
      }
    >
      <View style={[styles.row, { gap: 16, alignItems: 'center' }]}>
        {/* Flasche */}
        <View
          style={{ width: 70, alignItems: 'center', paddingTop: 30 }}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t("Trinkflasche zu {0} Prozent gefüllt", Math.round(share * 100))}
        >
          <Animated.View style={{ position: 'absolute', top: 8, zIndex: 2, opacity: dropO, transform: [{ translateY: dropY }] }}>
            <Ionicons name="water" size={16} color={colors.water} />
          </Animated.View>
          {[
            [-30, -18],
            [30, -18],
            [-26, 22],
            [26, 22],
          ].map(([dx, dy], i) => (
            <Animated.View key={i} style={[{ position: 'absolute', top: 70, zIndex: 3 }, burst(dx, dy)]}>
              <Ionicons name={i % 2 ? 'sparkles' : 'water'} size={14} color={i % 2 ? colors.gold : colors.water} />
            </Animated.View>
          ))}
          <Animated.View style={{ alignItems: 'center', transform: [{ scale: bottleScale }] }}>
            <View style={{ width: 20, height: 7, borderRadius: 3, backgroundColor: colors.water }} />
            <View style={{ width: 24, height: 9, borderLeftWidth: 2, borderRightWidth: 2, borderColor: colors.water }} />
            <View
              style={{
                width: 58,
                height: BOTTLE_H,
                borderRadius: 16,
                borderTopLeftRadius: 20,
                borderTopRightRadius: 20,
                borderWidth: 2,
                borderColor: colors.water,
                overflow: 'hidden',
                justifyContent: 'flex-end',
                backgroundColor: colors.waterSoft + '55',
              }}
            >
              <Animated.View style={{ height: fillH, backgroundColor: colors.water, opacity: 0.85 }}>
                <Animated.View
                  style={{
                    position: 'absolute',
                    top: -5,
                    left: -20,
                    width: 100,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: colors.water,
                    transform: [{ translateX: waveX }],
                  }}
                />
              </Animated.View>
              <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: fs(13), fontWeight: '800', color: share > 0.45 ? '#FFFFFF' : colors.water }}>
                  {Math.round(share * 100)} %
                </Text>
              </View>
            </View>
          </Animated.View>
        </View>

        {/* Knöpfe */}
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {STEPS.map((s) => (
            <Pressable
              key={s.ml}
              onPress={() => onChange(ml + s.ml)}
              accessibilityRole="button"
              accessibilityLabel={t("{0} Milliliter trinken", s.ml)}
              style={({ pressed }) => ({
                width: '47%',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                height: 46,
                borderRadius: 14,
                backgroundColor: colors.waterSoft,
                opacity: pressed ? 0.6 : 1,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              })}
            >
              <MaterialCommunityIcons name={s.icon} size={s.size} color={colors.water} />
              <Text style={{ fontSize: fs(15), fontWeight: '700', color: colors.water }}>{t("{0} ml", s.ml)}</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => onChange(Math.max(0, ml - 250))}
            disabled={ml === 0}
            accessibilityRole="button"
            accessibilityLabel={t("250 Milliliter abziehen")}
            style={{ paddingVertical: 4, paddingHorizontal: 2, opacity: ml === 0 ? 0.4 : 1 }}
          >
            <Text style={{ fontSize: fs(13), color: colors.muted }}>{t("− 250 ml korrigieren")}</Text>
          </Pressable>
        </View>
      </View>

      {reached ? (
        <View style={[styles.row, { gap: 8, marginTop: 12, padding: 10, borderRadius: 12, backgroundColor: colors.goldSoft }]}>
          <Ionicons name="sparkles" size={18} color={colors.gold} />
          <Text style={[styles.text, { flex: 1 }]}>
            <Text style={{ fontWeight: '700' }}>{t("Trinkziel erreicht.")}</Text>{' '}{t("Schön, dass du gut für dich sorgst.")}
          </Text>
        </View>
      ) : (
        <Text style={[styles.muted, { marginTop: 10 }]}>
          {t("{0}Noch {1} l bis zu deinem Ziel – Getränke aus den Mahlzeiten zählen automatisch mit.", fromDrinks > 0 ? t("Davon {0} ml aus Getränken im Tagebuch. ", fromDrinks) : '', liters(goal - total))}
        </Text>
      )}

      {remindersSupported && !reminderOn && onOpenReminders && (
        <Pressable
          onPress={onOpenReminders}
          accessibilityRole="button"
          accessibilityLabel={t("Trink-Erinnerung einrichten")}
          style={({ pressed }) => [styles.row, { gap: 8, marginTop: 10, opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="notifications-outline" size={17} color={colors.water} />
          <Text style={[styles.muted, { flex: 1, lineHeight: fs(19) }]}>
            {t("Lieber erinnert werden? ")}
            <Text style={{ color: colors.water, fontWeight: '700' }}>{t("Trink-Erinnerung einrichten")}</Text>
          </Text>
        </Pressable>
      )}
    </Card>
  );
}
