import React from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import appJson from '../app.json';
import { FEEDBACK_EMAIL } from './feedback';
import { t } from './i18n';

/**
 * Fängt Abstürze ab: statt einer leeren Seite erscheint eine Meldung mit „Neu laden“
 * und der Möglichkeit, den Fehler per Mail zu schicken. Die Daten bleiben gespeichert.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('Gutgetan-Fehler', error);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const detail = `${error.name}: ${error.message}\n${(error.stack ?? '').split('\n').slice(0, 6).join('\n')}`;
    const reload = () => {
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload();
      else this.setState({ error: undefined });
    };
    const mail = () => {
      const ua = Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.userAgent : Platform.OS;
      const body = `${t('Die App hat einen Fehler angezeigt.')}\n\n${t('Was hast du gerade gemacht?')}\n\n\n---\nGutgetan ${appJson.expo.version}\n${ua}\n${detail}`;
      const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(t('Fehler in Gutgetan'))}&body=${encodeURIComponent(body)}`;
      if (Platform.OS === 'web') window.location.href = url;
      else Linking.openURL(url).catch(() => {});
    };
    const btn = (label: string, onPress: () => void, primary: boolean) => (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={{ backgroundColor: primary ? '#24476A' : '#E4EBF3', borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 12 }}
      >
        <Text style={{ color: primary ? '#FFFFFF' : '#24476A', fontSize: 16, fontWeight: '700' }}>{label}</Text>
      </Pressable>
    );
    return (
      <ScrollView style={{ flex: 1, backgroundColor: '#F7F4EE' }} contentContainerStyle={{ padding: 24, paddingTop: 64 }}>
        <Text style={{ fontSize: 24, fontWeight: '800', color: '#1B2A3A' }}>{t('Da ist etwas schiefgelaufen')}</Text>
        <Text style={{ fontSize: 16, color: '#1B2A3A', marginTop: 10, lineHeight: 22 }}>
          {t('Deine Einträge sind weiterhin gespeichert. Bitte lade die App neu. Wenn der Fehler bleibt, schick mir die Meldung per Mail – das hilft sehr beim Beheben.')}
        </Text>
        {btn(t('Neu laden'), reload, true)}
        {btn(t('Fehler an Mirko senden'), mail, false)}
        <View style={{ marginTop: 20, padding: 12, borderRadius: 12, backgroundColor: '#FFFFFF' }}>
          <Text style={{ fontSize: 12, color: '#56657A' }} selectable>
            {detail}
          </Text>
        </View>
      </ScrollView>
    );
  }
}
