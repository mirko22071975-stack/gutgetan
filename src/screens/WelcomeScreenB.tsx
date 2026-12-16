import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { Button } from '../components/ui';
import { ABOUT_ME, APP, PRINCIPLES } from '../content/about';
import { useTheme } from '../theme';
import { LANGUAGES, Lang, getLang, t } from '../i18n';
import { sendJoin } from '../feedback';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * Variante B der Willkommensseite: hell, ruhig und persönlich.
 * Kompass-Bild statt Kopfkasten, kurze Kacheln statt Liste.
 */
export function WelcomeScreenB({
  onDone,
  doneLabel = t("Los geht’s"),
  quiet,
  onQuietChange,
  onLanguage,
}: {
  onDone: () => void;
  doneLabel?: string;
  quiet?: boolean;
  onQuietChange?: (quiet: boolean) => void;
  onLanguage?: (l: Lang) => void;
}) {
  const { colors, styles, fs } = useTheme();

  // Kompass dreht sich beim Öffnen einmal sanft ein (nicht bei „Bewegungen reduzieren“)
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let off = false;
    (AccessibilityInfo.isReduceMotionEnabled?.() ?? Promise.resolve(false))
      .catch(() => false)
      .then((c) => {
        if (off) return;
        if (c) turn.setValue(1);
        else Animated.timing(turn, { toValue: 1, duration: 1100, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
      });
    return () => {
      off = true;
    };
  }, [turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] });

  const heading = (text: string) => (
    <Text style={[styles.label, { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 6, marginBottom: 10 }]}>
      {text}
    </Text>
  );

  // Kompass: App-Symbol in der Mitte, vier Bereiche als Himmelsrichtungen
  const R = 112;
  const points: [IconName, string, string, number, number][] = [
    ['restaurant-outline', t("Essen"), colors.protein, 0, -1],
    ['flash-outline', t("Energie"), colors.energy, 1, 0],
    ['water-outline', t("Trinken"), colors.water, 0, 1],
    ['heart-outline', t("Guttun"), colors.gold, -1, 0],
  ];

  const tiles: [IconName, string, string, string][] = [
    ['restaurant-outline', t("Essen & Trinken"), t("In Sekunden eingetragen, auch per Barcode."), colors.protein],
    ['partly-sunny-outline', t("Energie & Befinden"), t("Ein kurzer Check-in am Abend."), colors.energy],
    ['stats-chart-outline', t("Muster erkennen"), t("Belastung und Energie im Zusammenhang."), colors.accent],
    ['heart-outline', t("Was dir guttut"), t("Ressourcen statt Defizite."), colors.gold],
  ];

  const option = (value: boolean, icon: IconName, title: string, text: string) => {
    const active = !!quiet === value;
    return (
      <Pressable
        key={String(value)}
        onPress={() => onQuietChange?.(value)}
        accessibilityRole="radio"
        accessibilityState={{ checked: active }}
        accessibilityLabel={title}
        style={({ pressed }) => ({
          flex: 1,
          padding: 14,
          borderRadius: 16,
          borderWidth: 2,
          borderColor: active ? colors.primary : colors.border,
          backgroundColor: active ? colors.primarySoft : colors.card,
          opacity: pressed ? 0.75 : 1,
          gap: 6,
        })}
      >
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Ionicons name={icon} size={24} color={active ? colors.primary : colors.muted} />
          <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={20} color={active ? colors.primary : colors.muted} />
        </View>
        <Text style={[styles.text, { fontWeight: '700' }]}>{title}</Text>
        <Text style={[styles.muted, { fontSize: fs(13), lineHeight: fs(18) }]}>{text}</Text>
      </Pressable>
    );
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      {onLanguage && (
        <View style={[styles.chips, { justifyContent: 'center', marginBottom: 0 }]} accessibilityRole="radiogroup" accessibilityLabel="Sprache / Language">
          {LANGUAGES.map((l) => {
            const active = getLang() === l.value;
            return (
              <Pressable
                key={l.value}
                onPress={() => onLanguage(l.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={[styles.chip, { paddingVertical: 6 }, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, { fontSize: fs(13) }, active && { color: colors.onPrimary }]}>{l.label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Kompass */}
      <View style={{ alignItems: 'center', marginTop: 20 }} accessible accessibilityLabel={t(APP.tagline)}>
        <View style={{ width: R * 2 + 56, height: R * 2 + 56, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: R * 2, height: R * 2, borderRadius: R, borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed' }} />
          <View style={{ position: 'absolute', width: R * 1.3, height: R * 1.3, borderRadius: R * 0.65, backgroundColor: colors.energySoft }} />
          <Animated.View style={{ position: 'absolute', width: R * 2 + 56, height: R * 2 + 56, transform: [{ rotate }] }}>
            {points.map(([icon, label, tint, x, y]) => (
              <View
                key={label}
                style={{ position: 'absolute', left: R + 28 + x * R - 26, top: R + 28 + y * R - 26, width: 52, alignItems: 'center' }}
              >
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 26,
                    backgroundColor: colors.card,
                    borderWidth: 2,
                    borderColor: tint,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={icon} size={22} color={tint} />
                </View>
              </View>
            ))}
          </Animated.View>
          <Image
            source={require('../../assets/icon.png')}
            style={{ width: 96, height: 96, borderRadius: 24 }}
            accessibilityIgnoresInvertColors
          />
        </View>
        <Text style={[styles.h1, { fontSize: fs(32), marginTop: 4 }]}>{APP.name}</Text>
        <Text style={{ fontSize: fs(17), color: colors.energyText, fontWeight: '700', marginTop: 2 }}>{t(APP.tagline)}</Text>
        <Text style={[styles.text, { textAlign: 'center', marginTop: 12, lineHeight: fs(22), color: colors.muted, paddingHorizontal: 6 }]}>
          {t(APP.intro)}
        </Text>
      </View>

      {/* Persönlicher Gruß */}
      <View style={[styles.card, { marginTop: 22, flexDirection: 'row', gap: 12, alignItems: 'flex-start' }]}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.onPrimary, fontSize: fs(16), fontWeight: '700' }}>{ABOUT_ME.initials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.text, { lineHeight: fs(22), fontStyle: 'italic' }]}>
            „{t("Mit Gutgetan möchte ich einen einfachen, freundlichen Begleiter für den Alltag anbieten – realistisch, alltagstauglich und in kleinen Schritten.")}“
          </Text>
          <Text style={[styles.text, { fontWeight: '700', marginTop: 8 }]}>{ABOUT_ME.name}</Text>
          <Text style={[styles.muted, { fontSize: fs(13) }]}>{t(ABOUT_ME.title)}</Text>
        </View>
      </View>

      {/* Kacheln */}
      {heading(t("Was dich erwartet"))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map(([icon, title, text, tint]) => (
          <View
            key={title}
            style={{ width: '48.4%', flexGrow: 1, padding: 14, borderRadius: 16, backgroundColor: tint + '1C', gap: 6 }}
          >
            <Ionicons name={icon} size={24} color={tint} />
            <Text style={[styles.text, { fontWeight: '700' }]}>{title}</Text>
            <Text style={[styles.muted, { fontSize: fs(13), lineHeight: fs(18) }]}>{text}</Text>
          </View>
        ))}
      </View>

      {/* Highlight: Erinnerungen */}
      <View
        style={{
          marginTop: 10,
          padding: 14,
          borderRadius: 16,
          backgroundColor: colors.waterSoft,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.water, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="notifications" size={22} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.text, { fontWeight: '700' }]}>{t("Sanfte Erinnerungen")}</Text>
          <Text style={[styles.muted, { fontSize: fs(13), lineHeight: fs(18), marginTop: 2 }]}>
            {t("Ans Trinken, an Pausen und an den Abend-Check-in – zu deinen Zeiten. In der Handy-App.")}
          </Text>
        </View>
      </View>

      {/* Grundsätze kompakt */}
      <View style={{ marginTop: 18, marginBottom: 18, gap: 10 }}>
        {PRINCIPLES.map((p) => (
          <View key={t(p.text)} style={[styles.row, { gap: 10, alignItems: 'flex-start' }]}>
            <Ionicons name={p.icon} size={18} color={colors.muted} style={{ marginTop: 1 }} />
            <Text style={[styles.muted, { flex: 1, lineHeight: fs(19) }]}>{t(p.text)}</Text>
          </View>
        ))}
      </View>

      {onQuietChange && (
        <>
          {heading(t("Wie möchtest du starten?"))}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
            {option(false, 'restaurant-outline', t("Mit Kalorien"), t("kcal, Tagesziel und Nährwerte."))}
            {option(true, 'leaf-outline', t("Ruhiger Modus"), t("Ganz ohne Zahlen."))}
          </View>
          <Text style={[styles.muted, { lineHeight: fs(19), marginBottom: 18, fontSize: fs(13) }]}>
            {t("Der ruhige Modus kann gut passen, wenn Zahlen dich unter Druck setzen oder wenn es dir vor allem um Energie und Pacing geht. Wenn du gerade wegen Essstörungen oder Untergewicht begleitet wirst, sprich die Nutzung am besten mit deiner Behandlerin oder deinem Behandler ab. Du kannst die Einstellung jederzeit im Menü ☰ auf „Start“ ändern.")}
          </Text>
        </>
      )}

      <Pressable
        onPress={sendJoin}
        accessibilityRole="button"
        accessibilityLabel={t("Ich teste mit")}
        style={({ pressed }) => [styles.row, { justifyContent: 'center', gap: 8, marginBottom: 6, paddingVertical: 10, opacity: pressed ? 0.6 : 1 }]}
      >
        <Ionicons name="hand-right-outline" size={18} color={colors.primary} />
        <Text style={{ fontSize: fs(15), color: colors.primary, fontWeight: '700' }}>{t("Ich teste mit – kurz Bescheid sagen")}</Text>
      </Pressable>
      <Button title={doneLabel} onPress={onDone} />
    </ScrollView>
  );
}
