import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { Button, Card } from '../components/ui';
import { ABOUT_ME, APP, FEATURES, PRINCIPLES } from '../content/about';
import { useTheme } from '../theme';

/** Willkommensseite: stellt die App und den Entwickler vor. */
export function WelcomeScreen({ onDone, doneLabel = 'Los geht’s' }: { onDone: () => void; doneLabel?: string }) {
  const { colors, styles, fs } = useTheme();

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      {/* Kopf */}
      <View style={{ alignItems: 'center', marginTop: 12, marginBottom: 24 }}>
        <Image
          source={require('../../assets/icon.png')}
          style={{ width: 96, height: 96, borderRadius: 22, marginBottom: 16 }}
          accessibilityIgnoresInvertColors
        />
        <Text style={[styles.h1, { fontSize: fs(30) }]}>{APP.name}</Text>
        <Text style={{ fontSize: fs(17), color: colors.primary, fontWeight: '600', marginTop: 4 }}>{APP.tagline}</Text>
        <Text style={[styles.text, { textAlign: 'center', marginTop: 12, lineHeight: fs(22), color: colors.muted }]}>
          {APP.intro}
        </Text>
      </View>

      {/* Funktionen */}
      <Text style={[styles.label, { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 }]}>
        Was dich erwartet
      </Text>
      <Card>
        {FEATURES.map((f, i) => (
          <View
            key={f.title}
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
              <Text style={[styles.text, { fontWeight: '700' }]}>{f.title}</Text>
              <Text style={[styles.muted, { lineHeight: fs(19), marginTop: 2 }]}>{f.text}</Text>
            </View>
          </View>
        ))}
      </Card>

      {/* Über mich */}
      <Text style={[styles.label, { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 8, marginBottom: 8 }]}>
        Wer dahintersteht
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
            <Text style={[styles.muted, { marginTop: 2 }]}>{ABOUT_ME.title}</Text>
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
          <View key={p.text} style={[styles.row, { gap: 10, alignItems: 'flex-start' }]}>
            <Ionicons name={p.icon} size={18} color={colors.muted} style={{ marginTop: 1 }} />
            <Text style={[styles.muted, { flex: 1, lineHeight: fs(19) }]}>{p.text}</Text>
          </View>
        ))}
      </View>

      <Button title={doneLabel} onPress={onDone} />
    </ScrollView>
  );
}
