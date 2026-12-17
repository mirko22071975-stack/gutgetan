import { Platform, Share } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Diary, Food, Logs, Profile, QuickItem } from './types';
import { t } from './i18n';
import { notify } from './dialog';

/**
 * Datensicherung: alle Einträge als eine JSON-Datei – zum Aufbewahren oder für ein neues Handy.
 * Die Datei verlässt das Gerät nur, wenn die Person sie selbst teilt oder speichert.
 */
export interface BackupData {
  diary: Diary;
  profile: Profile;
  customFoods: Food[];
  logs: Logs;
  favorites: QuickItem[];
}

interface BackupFile {
  app: 'Gutgetan';
  version: 1;
  exportedAt: string;
  data: BackupData;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function backupFileName(d = new Date()) {
  return `gutgetan-sicherung-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

export function buildBackup(data: BackupData): string {
  const file: BackupFile = { app: 'Gutgetan', version: 1, exportedAt: new Date().toISOString(), data };
  return JSON.stringify(file, null, 1);
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Prüft eine Sicherungsdatei. Wirft einen Fehler mit verständlichem Text, wenn sie nicht passt. */
export function parseBackup(text: string): { data: BackupData; exportedAt: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(t("Die Datei konnte nicht gelesen werden. Ist es eine Gutgetan-Sicherung (.json)?"));
  }
  if (!isObj(raw) || raw.app !== 'Gutgetan' || !isObj(raw.data)) {
    throw new Error(t("Das ist keine Gutgetan-Sicherung."));
  }
  if (raw.version !== 1) throw new Error(t("Diese Sicherung stammt aus einer neueren App-Version. Bitte die App aktualisieren."));
  const d = raw.data;
  if (!isObj(d.diary) || !isObj(d.profile) || !isObj(d.logs) || !Array.isArray(d.customFoods) || !Array.isArray(d.favorites)) {
    throw new Error(t("Die Sicherung ist unvollständig oder beschädigt."));
  }
  return { data: d as unknown as BackupData, exportedAt: String(raw.exportedAt ?? '') };
}

/** Speichert bzw. teilt die Sicherung. Gibt false zurück, wenn Teilen auf dem Gerät nicht geht. */
export async function exportBackup(text: string): Promise<boolean> {
  const name = backupFileName();
  if (Platform.OS === 'web') {
    downloadText(name, text, 'application/json');
    return true;
  }
  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: t("Gutgetan-Sicherung speichern"), UTI: 'public.json' });
  return true;
}

/** Lässt eine Sicherungsdatei auswählen und gibt ihren Text zurück (null bei Abbruch). */
export async function pickBackupText(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  if (Platform.OS === 'web' && asset.file) return asset.file.text();
  const { File } = require('expo-file-system') as typeof import('expo-file-system');
  return new File(asset.uri).text();
}

/** Web: Text als Datei herunterladen. */
function downloadText(name: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Teilt einen Text (z. B. den Wochenbericht). Im Browser: Teilen-Menü, sonst Zwischenablage,
 * sonst Download. Gibt zurück, was passiert ist.
 */
export async function shareText(text: string, fileName: string): Promise<'shared' | 'copied' | 'downloaded' | 'cancelled'> {
  if (Platform.OS !== 'web') {
    const r = await Share.share({ message: text });
    return r.action === Share.dismissedAction ? 'cancelled' : 'shared';
  }
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav?.share) {
    try {
      await nav.share({ text });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'cancelled';
    }
  }
  if (nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(text);
      return 'copied';
    } catch {
      /* weiter zum Download */
    }
  }
  downloadText(fileName, text, 'text/plain');
  return 'downloaded';
}

/** Wochenbericht teilen – überall gleich (Verlauf und Menü), mit Rückmeldung, was passiert ist. */
export async function shareReport(text: string) {
  try {
    const r = await shareText(text, 'gutgetan-wochenbericht.txt');
    if (r === 'copied') notify(t('Kopiert'), t('Der Wochenbericht ist in der Zwischenablage – du kannst ihn z. B. in eine Mail einfügen.'));
    if (r === 'downloaded') notify(t('Gespeichert'), t('Der Wochenbericht wurde als Textdatei heruntergeladen.'));
  } catch {
    notify(t('Teilen nicht möglich'), t('Der Bericht konnte nicht geteilt werden.'));
  }
}

/**
 * HTML als PDF teilen (Handy) bzw. Druckdialog öffnen – dort „Als PDF speichern“ (Browser).
 * Gibt false zurück, wenn Teilen auf dem Gerät nicht geht.
 */
export async function exportPdf(html: string, fileName: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
    document.body.appendChild(frame);
    const doc = frame.contentWindow?.document;
    if (!doc || !frame.contentWindow) {
      frame.remove();
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();
    const win = frame.contentWindow;
    setTimeout(() => {
      win.focus();
      win.print();
      setTimeout(() => frame.remove(), 60000);
    }, 250);
    return true;
  }
  const Print = require('expo-print') as typeof import('expo-print');
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  const { uri } = await Print.printToFileAsync({ html });
  let shareUri = uri;
  try {
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const dest = new File(Paths.cache, fileName);
    if (dest.exists) dest.delete();
    await new File(uri).copy(dest);
    shareUri = dest.uri;
  } catch {
    /* dann eben mit dem vorläufigen Dateinamen */
  }
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(shareUri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: fileName });
  return true;
}
