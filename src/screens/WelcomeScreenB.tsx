import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { Button } from '../components/ui';
import { ABOUT_ME, APP, PRINCIPLES } from '../content/about';
import { useTheme } from '../theme';
import { LANGUAGES, Lang, getLang, t } from '../i18n';
import { copyJoin, sendJoin } from '../feedback';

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
  const [langOpen, setLangOpen] = useState(false);

  // Kompass dreht sich beim Öffnen einmal sanft ein (nicht bei „Bewegungen reduzieren“)
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let off = false;
    (AccessibilityInfo.isReduceMotionEnabled?.() ?? Promise.resolve(false))
      .catch(() => false)
      .then((c) => {
        if (off) return;
        if (c) turn.setValue(1);
        // Nadel schwingt beim Öffnen ein und bleibt schräg stehen
        else Animated.timing(turn, { toValue: 1, duration: 1400, easing: Easing.out(Easing.back(2.2)), useNativeDriver: true }).start();
      });
    return () => {
      off = true;
    };
  }, [turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['-80deg', '40deg'] });

  const heading = (text: string) => (
    <Text style={[styles.label, { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 6, marginBottom: 10 }]}>
      {text}
    </Text>
  );

  // Kompass: App-Symbol in der Mitte, vier Bereiche als Himmelsrichtungen
  const R = 128;
  const S = R * 2 + 52;
  const LOGO = 122;
  const NEEDLE = 110;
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
        <View style={{ alignItems: 'flex-end' }}>
          <Pressable
            onPress={() => setLangOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityState={{ expanded: langOpen }}
            accessibilityLabel={t("Sprache wählen") + ' / Language'}
            style={({ pressed }) => [
              styles.row,
              {
                gap: 6,
                paddingVertical: 8,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: colors.primarySoft,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Ionicons name="globe-outline" size={18} color={colors.primary} />
            <Text style={{ fontSize: fs(14), fontWeight: '700', color: colors.primary }}>
              {LANGUAGES.find((l) => l.value === getLang())?.label}
            </Text>
            <Text style={{ fontSize: fs(14), color: colors.muted }}>· Language</Text>
            <Ionicons name={langOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
          </Pressable>
          {langOpen && (
            <View style={[styles.card, { marginTop: 8, marginBottom: 0, paddingVertical: 4, paddingHorizontal: 4, minWidth: 200 }]} accessibilityRole="radiogroup">
              {LANGUAGES.map((l) => {
                const active = getLang() === l.value;
                return (
                  <Pressable
                    key={l.value}
                    onPress={() => {
                      onLanguage(l.value);
                      setLangOpen(false);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    style={({ pressed }) => [
                      styles.row,
                      { gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, opacity: pressed ? 0.6 : 1 },
                      active && { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Text style={[styles.text, { flex: 1, fontWeight: active ? '700' : '400' }]}>{l.label}</Text>
                    {active && <Ionicons name="checkmark" size={18} color={colors.primary} />}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      )}

      {/* Kompass */}
      <View style={{ alignItems: 'center', marginTop: 16 }} accessible accessibilityLabel={t(APP.tagline)}>
        <View style={{ width: S, height: S, alignItems: 'center', justifyContent: 'center' }}>
          {/* Ring */}
          <View style={{ position: 'absolute', width: R * 2, height: R * 2, borderRadius: R, borderWidth: 3, borderColor: colors.primary, backgroundColor: colors.card }} />
          <View style={{ position: 'absolute', width: R * 2 - 34, height: R * 2 - 34, borderRadius: R - 17, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.energySoft }} />
          {/* Skala */}
          {Array.from({ length: 48 }, (_, i) => {
            const major = i % 12 === 0;
            const mid = i % 4 === 0;
            return (
              <View key={i} pointerEvents="none" style={{ position: 'absolute', width: S, height: S, transform: [{ rotate: `${i * 7.5}deg` }] }}>
                <View
                  style={{
                    position: 'absolute',
                    top: S / 2 - R + 5,
                    left: S / 2 - (major ? 1.5 : 0.75),
                    width: major ? 3 : 1.5,
                    height: major ? 0 : mid ? 9 : 5,
                    backgroundColor: mid ? colors.primary : colors.muted,
                    opacity: mid ? 0.8 : 0.45,
                  }}
                />
              </View>
            );
          })}
          {/* Nadel */}
          <Animated.View pointerEvents="none" style={{ position: 'absolute', width: S, height: S, alignItems: 'center', justifyContent: 'center', transform: [{ rotate }] }}>
            <View style={{ width: 0, height: 0, borderLeftWidth: 17, borderRightWidth: 17, borderBottomWidth: NEEDLE, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: colors.energy, marginBottom: 0 }} />
            <View style={{ width: 0, height: 0, borderLeftWidth: 17, borderRightWidth: 17, borderTopWidth: NEEDLE, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: colors.muted, opacity: 0.55 }} />
          </Animated.View>
          {/* Himmelsrichtungen = Bereiche */}
          {points.map(([icon, label, tint, x, y]) => (
            <View
              key={label}
              style={{
                position: 'absolute',
                left: S / 2 + x * R - 25,
                top: S / 2 + y * R - 25,
                width: 50,
                height: 50,
                borderRadius: 25,
                backgroundColor: colors.card,
                borderWidth: 2.5,
                borderColor: tint,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={icon} size={22} color={tint} />
            </View>
          ))}
          <Image
            source={require('../../assets/icon.png')}
            style={{ width: LOGO, height: LOGO, borderRadius: LOGO * 0.24, borderWidth: 3, borderColor: colors.card }}
            accessibilityIgnoresInvertColors
          />
        </View>
        <Text style={[styles.h1, { fontSize: fs(32), marginTop: 4 }]}>{APP.name}</Text>
        <Text style={{ fontSize: fs(17), color: colors.energyText, fontWeight: '700', marginTop: 2 }}>{t(APP.tagline)}</Text>
        <Text style={[styles.text, { textAlign: 'center', marginTop: 12, lineHeight: fs(22), color: colors.muted, paddingHorizontal: 6 }]}>
          {t(APP.intro)}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 14 }}>
          {([
            ['gift-outline', t("Kostenlos")],
            ['person-remove-outline', t("Ohne Konto")],
            ['eye-off-outline', t("Ohne Werbung")],
          ] as [IconName, string][]).map(([icon, label]) => (
            <View
              key={label}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.primarySoft }}
            >
              <Ionicons name={icon} size={15} color={colors.primary} />
              <Text style={{ fontSize: fs(13), fontWeight: '700', color: colors.primary }}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Wer dahintersteht */}
      {heading(t("Wer dahintersteht"))}
      <View style={styles.card}>
        <View style={[styles.row, { gap: 14, marginBottom: 14 }]}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: colors.onPrimary, fontSize: fs(20), fontWeight: '700' }}>{ABOUT_ME.initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.h2}>{ABOUT_ME.name}</Text>
            <Text style={[styles.muted, { marginTop: 2 }]}>{t(ABOUT_ME.title)}</Text>
          </View>
        </View>
        <Text
          style={[
            styles.text,
            { lineHeight: fs(22), fontStyle: 'italic', borderLeftWidth: 3, borderLeftColor: colors.energy, paddingLeft: 12, marginBottom: 12 },
          ]}
        >
          „{t("Mit Gutgetan möchte ich einen einfachen, freundlichen Begleiter für den Alltag anbieten – realistisch, alltagstauglich und in kleinen Schritten.")}“
        </Text>
        {ABOUT_ME.story.map((p) => (
          <Text key={p.slice(0, 24)} style={[styles.text, { lineHeight: fs(22), marginBottom: 10 }]}>
            {t(p)}
          </Text>
        ))}
        <View style={[styles.chips, { marginTop: 2, marginBottom: 0 }]}>
          {ABOUT_ME.values.map((v) => (
            <View key={v} style={[styles.chip, { paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
              <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
              <Text style={[styles.chipText, { fontSize: fs(13) }]}>{t(v)}</Text>
            </View>
          ))}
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


      {/* Mitmachen beim Testen */}
      <Pressable
        onPress={sendJoin}
        accessibilityRole="button"
        accessibilityLabel={t("Ich teste mit")}
        style={({ pressed }) => [
          styles.row,
          { gap: 12, marginBottom: 16, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="hand-right-outline" size={21} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.text, { fontWeight: '700' }]}>{t("Ich teste mit")}</Text>
          <Text style={[styles.muted, { lineHeight: fs(19), marginTop: 2 }]}>
            {t("Du testest Gutgetan? Sag mir mit einer kurzen Mail Bescheid – so weiß ich, wer dabei ist.")}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </Pressable>
      <Pressable
        onPress={copyJoin}
        accessibilityRole="button"
        hitSlop={8}
        style={({ pressed }) => ({ alignSelf: 'flex-start', paddingVertical: 10, marginTop: -6, marginBottom: 10, opacity: pressed ? 0.6 : 1 })}
      >
        <Text style={[styles.muted, { textDecorationLine: 'underline' }]}>{t("Mail klappt nicht? Text zum Kopieren")}</Text>
      </Pressable>
      <Button title={doneLabel} onPress={onDone} />
    </ScrollView>
  );
}
