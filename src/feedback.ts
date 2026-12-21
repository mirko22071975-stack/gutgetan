import { Linking, Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import appJson from '../app.json';
import { LANGUAGES, getLang, t } from './i18n';
import { notify } from './dialog';

/** Adresse für Rückmeldungen (dieselbe wie in der Datenschutzerklärung). */
export const FEEDBACK_EMAIL = 'gesundmitmirko@gmx.de';

const PLATFORM: Record<string, string> = { ios: 'iPhone', android: 'Android', web: 'Web' };

type Mail = { subject: string; body: string };

function footer() {
  const lang = LANGUAGES.find((l) => l.value === getLang())?.label ?? getLang();
  return `Gutgetan ${appJson.expo.version} · ${PLATFORM[Platform.OS] ?? Platform.OS} · ${lang}`;
}

function feedbackMail(): Mail {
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
      '---',
      footer(),
    ].join('\n'),
  };
}

function joinMail(): Mail {
  return {
    subject: t('Ich teste Gutgetan mit'),
    body: [t('Hallo Mirko, ich teste Gutgetan mit.'), '', t('Mein Gerät (z. B. iPhone, Android, Computer):'), '', '', '---', footer()].join('\n'),
  };
}

async function openMail({ subject, body }: Mail) {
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

/**
 * Ersatzweg, falls das Mailprogramm nicht sendet (z. B. abgelaufene Anmeldung):
 * Adresse, Betreff und Text in die Zwischenablage – dann mit jedem beliebigen Mailprogramm verschicken.
 * Ob eine Mail wirklich verschickt wurde, kann die App grundsätzlich nicht erkennen.
 */
async function copyMail({ subject, body }: Mail) {
  const text = `${t('An')}: ${FEEDBACK_EMAIL}\n${t('Betreff')}: ${subject}\n\n${body}`;
  try {
    await Clipboard.setStringAsync(text);
    notify(t('Kopiert'), t('Adresse und Text sind kopiert. Öffne ein beliebiges Mailprogramm (z. B. die Gmail-App), füge alles ein und schick es an {0}.', FEEDBACK_EMAIL));
  } catch {
    notify(t('Kopieren nicht möglich'), t('Schreib deine Rückmeldung gern direkt an {0}.', FEEDBACK_EMAIL));
  }
}

/** Öffnet das Mailprogramm mit vorbereiteter Rückmeldung – Version, Gerät und Sprache stehen schon drin. */
export const sendFeedback = () => openMail(feedbackMail());
/** „Ich teste mit": kurze Mail, damit Mirko weiß, wer dabei ist – ganz ohne Zähler oder Dritte. */
export const sendJoin = () => openMail(joinMail());
/** Gleicher Inhalt zum Kopieren, wenn das Mailprogramm streikt. */
export const copyFeedback = () => copyMail(feedbackMail());
export const copyJoin = () => copyMail(joinMail());
