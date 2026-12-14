/**
 * Mehrsprachigkeit: Deutsch ist die Ausgangssprache. Die deutschen Texte sind zugleich die Schlüssel;
 * fehlt eine Übersetzung, erscheint der deutsche Text.
 */
import en from './en';
import ru from './ru';
import uk from './uk';

export type Lang = 'de' | 'en' | 'uk' | 'ru';

export const LANGUAGES: { value: Lang; label: string }[] = [
  { value: 'de', label: 'Deutsch' },
  { value: 'en', label: 'English' },
  { value: 'uk', label: 'Українська' },
  { value: 'ru', label: 'Русский' },
];

const DICTS: Record<Exclude<Lang, 'de'>, Record<string, string>> = { en, uk, ru };
const LOCALES: Record<Lang, string> = { de: 'de-DE', en: 'en-GB', uk: 'uk-UA', ru: 'ru-RU' };

let current: Lang = 'de';

/** Wird beim Rendern der App gesetzt (Root), bevor die Bildschirme gezeichnet werden. */
export function setLang(l: Lang | undefined) {
  current = l && l in LOCALES ? l : 'de';
}
export const getLang = () => current;
/** Gebietsschema für Datums- und Zahlenformate */
export const locale = () => LOCALES[current];

/** Übersetzt einen deutschen Text. Platzhalter {0}, {1} … werden durch die Argumente ersetzt. */
export function t(text: string, ...args: (string | number | undefined | null)[]): string {
  const dict = current === 'de' ? undefined : DICTS[current];
  let out = dict && Object.prototype.hasOwnProperty.call(dict, text) ? dict[text] : text;
  for (let i = 0; i < args.length; i++) out = out.split(`{${i}}`).join(args[i] == null ? '' : String(args[i]));
  return out;
}

/** Markiert einen Text als übersetzbar, ohne ihn sofort zu übersetzen (für feste Listen außerhalb von Bildschirmen). */
export const tk = <T extends string>(text: T): T => text;
