import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card } from '../components/ui';
import { ABOUT_ME, APP, FEATURES, PRINCIPLES } from '../content/about';
import { useTheme } from '../theme';
import { LANGUAGES, Lang, getLang, t } from '../i18n';
import { sendJoin } from '../feedback';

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
  const { colors, styles, fs } = useTheme();

  const option = (value: boolean, icon: React.ComponentProps<typeof Ionicons>['name'], title: string, text: string) => {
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
        <Ionicons
          name={active ? 'radio-button-on' : 'radio-button-off'}
          size={22}
          color={active ? colors.primary : colors.muted}
        />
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
      {/* Kopf */}
      <View style={{ alignItems: 'center', marginTop: 12, marginBottom: 24 }}>
        <Image
          source={require('../../assets/icon.png')}
          style={{ width: 96, height: 96, borderRadius: 22, marginBottom: 16 }}
          accessibilityIgnoresInvertColors
        />
        <Text style={[styles.h1, { fontSize: fs(30) }]}>{APP.name}</Text>
        <Text style={{ fontSize: fs(17), color: colors.primary, fontWeight: '600', marginTop: 4 }}>{t(APP.tagline)}</Text>
        <Text style={[styles.text, { textAlign: 'center', marginTop: 12, lineHeight: fs(22), color: colors.muted }]}>
          {t(APP.intro)}
        </Text>
      </View>

      {/* Funktionen */}
      <Text style={[styles.label, { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 }]}>
        {t("Was dich erwartet")}
      </Text>
      <Card>
        {FEATURES.map((f, i) => (
          <View
            key={t(f.title)}
            style={[
              styles.row,
              { alignItems: 'flex-start', gap: 14, paddingVertical: 10 },
              i > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
            ]}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name={f.icon} size={21} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.text, { fontWeight: '700' }]}>{t(f.title)}</Text>
              <Text style={[styles.muted, { lineHeight: fs(19), marginTop: 2 }]}>{t(f.text)}</Text>
            </View>
          </View>
        ))}
      </Card>

      {/* Über mich */}
      <Text style={[styles.label, { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 8, marginBottom: 8 }]}>
        {t("Wer dahintersteht")}
      </Text>
      <Card>
        <View style={[styles.row, { gap: 14, marginBottom: 12 }]}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: colors.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: colors.onPrimary, fontSize: fs(20), fontWeight: '700' }}>{ABOUT_ME.initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.h2}>{ABOUT_ME.name}</Text>
            <Text style={[styles.muted, { marginTop: 2 }]}>{t(ABOUT_ME.title)}</Text>
          </View>
        </View>
        {ABOUT_ME.paragraphs.map((p) => (
          <Text key={p.slice(0, 20)} style={[styles.text, { lineHeight: fs(22), marginBottom: 10 }]}>
            {p}
          </Text>
        ))}
        <View style={[styles.chips, { marginTop: 4, marginBottom: 0 }]}>
          {ABOUT_ME.values.map((v) => (
            <View key={v} style={[styles.chip, { paddingVertical: 6 }]}>
              <Text style={[styles.chipText, { fontSize: fs(13) }]}>{v}</Text>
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

      {onQuietChange && (
        <>
          <Text style={[styles.label, { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 }]}>
            {t("Wie möchtest du starten?")}
          </Text>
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

      <Button title={doneLabel} onPress={onDone} />

      {/* Mitmachen beim Testen */}
      <Pressable
        onPress={sendJoin}
        accessibilityRole="button"
        accessibilityLabel={t("Ich teste mit")}
        style={({ pressed }) => [
          styles.row,
          {
            gap: 12,
            marginTop: 16,
            padding: 14,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.border,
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
    </ScrollView>
  );
}
