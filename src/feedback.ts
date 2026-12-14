import { Linking, Platform } from 'react-native';
import appJson from '../app.json';
import { LANGUAGES, getLang, t } from './i18n';
import { notify } from './dialog';

/** Adresse für Rückmeldungen (dieselbe wie in der Datenschutzerklärung). */
export const FEEDBACK_EMAIL = 'gesundmitmirko@gmx.de';

const PLATFORM: Record<string, string> = { ios: 'iPhone', android: 'Android', web: 'Web' };

/** Öffnet das Mailprogramm mit vorbereiteter Rückmeldung – Version, Gerät und Sprache stehen schon drin. */
export async function sendFeedback() {
  const lang = LANGUAGES.find((l) => l.value === getLang())?.label ?? getLang();
  const subject = t('Rückmeldung zu Gutgetan');
  const body = [
    t('Was hat dir gefallen oder gutgetan?'),
    '',
    '',
    t('Was hat dich gestört oder war unklar?'),
    '',
    '',
    t('Wie viel Kraft hat dich das Eintragen gekostet?'),
    '',
    '',
    '---',
    `Gutgetan ${appJson.expo.version} · ${PLATFORM[Platform.OS] ?? Platform.OS} · ${lang}`,
  ].join('\n');
  const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  try {
    if (Platform.OS === 'web') {
      window.location.href = url;
      return;
    }
    await Linking.openURL(url);
  } catch {
    notify(t('Kein Mailprogramm gefunden'), t('Schreib deine Rückmeldung gern direkt an {0}.', FEEDBACK_EMAIL));
  }
}

/** „Ich teste mit": kurze Mail, damit Mirko weiß, wer dabei ist – ganz ohne Zähler oder Dritte. */
export async function sendJoin() {
  const lang = LANGUAGES.find((l) => l.value === getLang())?.label ?? getLang();
  const subject = t('Ich teste Gutgetan mit');
  const body = [
    t('Hallo Mirko, ich teste Gutgetan mit.'),
    '',
    t('Mein Gerät (z. B. iPhone, Android, Computer):'),
    '',
    '',
    '---',
    `Gutgetan ${appJson.expo.version} · ${PLATFORM[Platform.OS] ?? Platform.OS} · ${lang}`,
  ].join('\n');
  const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  try {
    if (Platform.OS === 'web') {
      window.location.href = url;
      return;
    }
    await Linking.openURL(url);
  } catch {
    notify(t('Kein Mailprogramm gefunden'), t('Schreib deine Rückmeldung gern direkt an {0}.', FEEDBACK_EMAIL));
  }
}
