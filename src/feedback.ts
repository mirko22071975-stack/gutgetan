import { Linking, Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import appJson from '../app.json';
import { LANGUAGES, getLang, t } from './i18n';

/** Adresse für Rückmeldungen (dieselbe wie in der Datenschutzerklärung). */
export const FEEDBACK_EMAIL = 'gesundmitmirko@gmx.de';

const PLATFORM: Record<string, string> = { ios: 'iPhone', android: 'Android', web: 'Web' };

export type MailKind = 'feedback' | 'join';

/** Betreff und vorbereiteter Text – Version, Gerät und Sprache stehen schon drin. */
export function mailContent(kind: MailKind): { subject: string; body: string } {
  const lang = LANGUAGES.find((l) => l.value === getLang())?.label ?? getLang();
  const footer = ['---', `Gutgetan ${appJson.expo.version} · ${PLATFORM[Platform.OS] ?? Platform.OS} · ${lang}`];
  if (kind === 'join') {
    return {
      subject: t('Ich teste Gutgetan mit'),
      body: [t('Hallo Mirko, ich teste Gutgetan mit.'), '', t('Mein Gerät (z. B. iPhone, Android, Computer):'), '', '', ...footer].join('\n'),
    };
  }
  return {
    subject: t('Rückmeldung zu Gutgetan'),
    body: [
      t('Was hat dir gefallen oder gutgetan?'),
      '',
      '',
      t('Was hat dich gestört oder war unklar?'),
      '',
      '',
      t('Wie viel Kraft hat dich das Eintragen gekostet?'),
      '',
      '',
      ...footer,
    ].join('\n'),
  };
}

/** Öffnet das Mailprogramm. Gibt false zurück, wenn das nicht ging. */
export async function openMail(kind: MailKind): Promise<boolean> {
  const { subject, body } = mailContent(kind);
  const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  try {
    if (Platform.OS === 'web') {
      window.location.href = url;
      return true;
    }
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/** Text in die Zwischenablage – im Browser und auf dem Handy. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}
