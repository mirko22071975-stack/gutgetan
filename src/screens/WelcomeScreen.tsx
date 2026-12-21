import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card } from '../components/ui';
import { ABOUT_ME, APP, FEATURES, PRINCIPLES } from '../content/about';
import { useTheme } from '../theme';
import { LANGUAGES, Lang, getLang, t } from '../i18n';
import { copyJoin, sendJoin } from '../feedback';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Beispielwoche für die kleine Vorschau (Energie 0–10, ein Ruhetag nach einem vollen Tag) */
const SAMPLE_WEEK = [5, 6, 4, 7, 3, 4, 6];

/** Abschnitt, der beim Öffnen sanft eingeblendet wird (nicht bei „Bewegungen reduzieren“). */
function FadeIn({ index, calm, children }: { index: number; calm: boolean; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) {
      v.setValue(1);
      return;
    }
    Animated.timing(v, {
      toValue: 1,
      duration: 450,
      delay: 90 * index,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [calm, index, v]);
  return (
    <Animated.View
      style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}
    >
      {children}
    </Animated.View>
  );
}

/** Willkommensseite: stellt die App und den Entwickler vor. */
export function WelcomeScreen({
  onDone,
  doneLabel = t("Los geht’s"),
  quiet,
  onQuietChange,
  onLanguage,
}: {
  onDone: () => void;
  doneLabel?: string;
  /** nur beim ersten Start: Auswahl, ob Kalorienzahlen angezeigt werden */
  quiet?: boolean;
  onQuietChange?: (quiet: boolean) => void;
  /** nur beim ersten Start: Sprache wählen */
  onLanguage?: (l: Lang) => void;
}) {
  const { colors, styles, fs, dark } = useTheme();

  const [calm, setCalm] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then(setCalm).catch(() => {});
  }, []);

  const heading = (text: string, top = 8) => (
    <Text style={[styles.label, { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: top, marginBottom: 8 }]}>
      {text}
    </Text>
  );

  const option = (value: boolean, icon: IconName, title: string, text: string) => {
    const active = !!quiet === value;
    return (
      <Pressable
        onPress={() => onQuietChange?.(value)}
        accessibilityRole="radio"
        accessibilityState={{ checked: active }}
        accessibilityLabel={title}
        style={({ pressed }) => ({
          flexDirection: 'row',
          gap: 12,
          alignItems: 'flex-start',
          padding: 14,
          borderRadius: 14,
          borderWidth: 2,
          borderColor: active ? colors.primary : colors.border,
          backgroundColor: active ? colors.primarySoft : colors.card,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <Ionicons name={icon} size={22} color={active ? colors.primary : colors.muted} style={{ marginTop: 1 }} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.text, { fontWeight: '700' }]}>{title}</Text>
          <Text style={[styles.muted, { lineHeight: fs(19), marginTop: 2 }]}>{text}</Text>
        </View>
        <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={22} color={active ? colors.primary : colors.muted} />
      </Pressable>
    );
  };

  const steps: [IconName, string, string, string][] = [
    ['sunny-outline', t("Morgens"), t("Kurz festhalten, wie erholsam die Nacht war."), colors.energy],
    ['restaurant-outline', t("Über den Tag"), t("Essen, Trinken und Pausen mit wenigen Fingertipps."), colors.water],
    ['moon-outline', t("Abends"), t("Energie, Belastung und was dir gutgetan hat."), colors.accent],
  ];

  const maxBar = 64;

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

      {/* Kopf */}
      <FadeIn index={0} calm={calm}>
        <View
          style={{
            alignItems: 'center',
            marginTop: 14,
            marginBottom: 22,
            paddingTop: 26,
            paddingBottom: 22,
            paddingHorizontal: 18,
            borderRadius: 24,
            backgroundColor: dark ? colors.headBg : colors.primary,
            overflow: 'hidden',
          }}
        >
          {/* sanfte Lichtkreise im Hintergrund */}
          <View pointerEvents="none" style={{ position: 'absolute', top: -70, right: -70, width: 170, height: 170, borderRadius: 85, backgroundColor: dark ? colors.energy : '#FFFFFF', opacity: dark ? 0.08 : 0.08 }} />
          <View pointerEvents="none" style={{ position: 'absolute', bottom: -80, left: -60, width: 170, height: 170, borderRadius: 85, backgroundColor: colors.water, opacity: dark ? 0.12 : 0.3 }} />
          <Image
            source={require('../../assets/icon.png')}
            style={{ width: 92, height: 92, borderRadius: 22, marginBottom: 14, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' }}
            accessibilityIgnoresInvertColors
          />
          <Text style={{ fontSize: fs(32), fontWeight: '800', color: dark ? colors.text : '#FFFFFF' }}>{APP.name}</Text>
          <Text style={{ fontSize: fs(17), color: dark ? colors.primary : '#F2D384', fontWeight: '700', marginTop: 2 }}>{t(APP.tagline)}</Text>
          <Text
            style={{
              fontSize: fs(15),
              textAlign: 'center',
              marginTop: 12,
              lineHeight: fs(22),
              color: dark ? colors.muted : 'rgba(255,255,255,0.86)',
            }}
          >
            {t(APP.intro)}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 16 }}>
            {[
              ['gift-outline', t("Kostenlos")],
              ['person-remove-outline', t("Ohne Konto")],
              ['eye-off-outline', t("Ohne Werbung")],
            ].map(([icon, label]) => (
              <View
                key={label}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  paddingVertical: 5,
                  paddingHorizontal: 10,
                  borderRadius: 999,
                  backgroundColor: dark ? colors.primarySoft : 'rgba(255,255,255,0.14)',
                }}
              >
                <Ionicons name={icon as IconName} size={14} color={dark ? colors.primary : '#FFFFFF'} />
                <Text style={{ fontSize: fs(13), fontWeight: '600', color: dark ? colors.text : '#FFFFFF' }}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
      </FadeIn>

      {/* Dein Tag in drei Schritten */}
      <FadeIn index={1} calm={calm}>
        {heading(t("Dein Tag in drei kleinen Schritten"), 0)}
        <View style={[styles.card, { marginBottom: 20, paddingVertical: 12 }]}>
          {steps.map(([icon, title, text, tint], i) => (
            <View key={title} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ alignItems: 'center', width: 34 }}>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: tint + '26', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={icon} size={18} color={tint} />
                </View>
                {i < steps.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 10, backgroundColor: colors.border, marginVertical: 3 }} />}
              </View>
              <View style={{ flex: 1, paddingTop: 6, paddingBottom: i < steps.length - 1 ? 12 : 2 }}>
                <Text style={[styles.text, { fontWeight: '700' }]}>{title}</Text>
                <Text style={[styles.muted, { lineHeight: fs(19), marginTop: 1 }]}>{text}</Text>
              </View>
            </View>
          ))}
        </View>
      </FadeIn>

      {/* Funktionen */}
      <FadeIn index={2} calm={calm}>
        {heading(t("Was dich erwartet"), 0)}
        <Card>
          {FEATURES.map((f, i) => {
            const tint = colors[f.color];
            return (
              <View
                key={t(f.title)}
                style={[
                  styles.row,
                  { alignItems: 'flex-start', gap: 14, paddingVertical: 10 },
                  i > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                ]}
              >
                <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: tint + '22', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={f.icon} size={22} color={tint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.text, { fontWeight: '700' }]}>{t(f.title)}</Text>
                  <Text style={[styles.muted, { lineHeight: fs(19), marginTop: 2 }]}>{t(f.text)}</Text>
                </View>
              </View>
            );
          })}
        </Card>
      </FadeIn>

      {/* Beispiel-Vorschau */}
      <FadeIn index={3} calm={calm}>
        <View
          style={[styles.card, { backgroundColor: colors.energySoft, borderColor: colors.energySoft, marginTop: 4 }]}
          accessible
          accessibilityLabel={t("Beispiel: So kann eine Woche im Verlauf aussehen")}
        >
          <View style={[styles.row, { gap: 8, marginBottom: 12 }]}>
            <Ionicons name="trending-up-outline" size={18} color={colors.energyText} />
            <Text style={[styles.text, { fontWeight: '700', flex: 1, color: colors.energyText }]}>
              {t("Beispiel: So kann eine Woche im Verlauf aussehen")}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: maxBar + 20 }}>
            {SAMPLE_WEEK.map((e, i) => (
              <View key={i} style={{ alignItems: 'center', flex: 1 }}>
                <View
                  style={{
                    width: 22,
                    height: Math.max(6, (e / 10) * maxBar),
                    borderRadius: 7,
                    backgroundColor: colors.energy,
                    opacity: 0.55 + e / 25,
                  }}
                />
                <Text style={{ fontSize: fs(11), color: colors.energyText, marginTop: 4 }}>
                  {[t("Mo"), t("Di"), t("Mi"), t("Do"), t("Fr"), t("Sa"), t("So")][i]}
                </Text>
              </View>
            ))}
          </View>
          <Text style={[styles.text, { marginTop: 10, fontSize: fs(14), lineHeight: fs(20), color: colors.energyText }]}>
            {t("Viel geschafft am Donnerstag, am Freitag fehlt die Kraft – solche Muster werden mit der Zeit sichtbar.")}
          </Text>
        </View>
      </FadeIn>

      {/* Über mich */}
      <FadeIn index={4} calm={calm}>
        {heading(t("Wer dahintersteht"))}
        <Card>
          <View style={[styles.row, { gap: 14, marginBottom: 12 }]}>
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.onPrimary, fontSize: fs(20), fontWeight: '700' }}>{ABOUT_ME.initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.h2}>{ABOUT_ME.name}</Text>
              <Text style={[styles.muted, { marginTop: 2 }]}>{t(ABOUT_ME.title)}</Text>
            </View>
          </View>
          {ABOUT_ME.paragraphs.map((p, i) => (
            <Text
              key={p.slice(0, 20)}
              style={[
                styles.text,
                { lineHeight: fs(22), marginBottom: 10 },
                i === ABOUT_ME.paragraphs.length - 1 && {
                  fontStyle: 'italic',
                  borderLeftWidth: 3,
                  borderLeftColor: colors.energy,
                  paddingLeft: 10,
                },
              ]}
            >
              {t(p)}
            </Text>
          ))}
          <View style={[styles.chips, { marginTop: 4, marginBottom: 0 }]}>
            {ABOUT_ME.values.map((v) => (
              <View key={v} style={[styles.chip, { paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
                <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
                <Text style={[styles.chipText, { fontSize: fs(13) }]}>{t(v)}</Text>
              </View>
            ))}
          </View>
        </Card>

        {/* Grundsätze */}
        <View style={{ marginTop: 4, marginBottom: 20, gap: 10 }}>
          {PRINCIPLES.map((p) => (
            <View key={t(p.text)} style={[styles.row, { gap: 10, alignItems: 'flex-start' }]}>
              <Ionicons name={p.icon} size={18} color={colors.muted} style={{ marginTop: 1 }} />
              <Text style={[styles.muted, { flex: 1, lineHeight: fs(19) }]}>{t(p.text)}</Text>
            </View>
          ))}
        </View>
      </FadeIn>

      <FadeIn index={5} calm={calm}>
        {onQuietChange && (
          <>
            {heading(t("Wie möchtest du starten?"), 0)}
            <View style={{ gap: 10, marginBottom: 10 }}>
              {option(
                false,
                'restaurant-outline',
                t("Mit Kalorien"),
                t("Mahlzeiten mit kcal, Tagesziel und Nährwerten – dazu Befinden, Trinken und Pacing."),
              )}
              {option(
                true,
                'leaf-outline',
                t("Ruhiger Modus – ohne Zahlen"),
                t("Keine Kalorienzahlen und keine Kalorienziele. Du hältst fest, was du isst und trinkst, wie es dir geht und wie viel Energie du hast."),
              )}
            </View>
            <Text style={[styles.muted, { lineHeight: fs(19), marginBottom: 20 }]}>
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
            {
              gap: 12,
              marginBottom: 14,
              padding: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: colors.primary,
              backgroundColor: colors.card,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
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
      </FadeIn>
    </ScrollView>
  );
}
