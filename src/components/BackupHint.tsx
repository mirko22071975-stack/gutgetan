import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { BackupData, buildBackup, exportBackup } from '../backup';
import { addDays, dateKey } from '../calc';
import { notify } from '../dialog';
import { t } from '../i18n';
import { useTheme } from '../theme';
import { Profile } from '../types';

/** Ab so vielen Tagen mit Einträgen lohnt sich eine Sicherung */
const MIN_DAYS = 7;
/** so lange nach der letzten Sicherung kommt die nächste Erinnerung */
const EVERY_DAYS = 30;
/** „Später“ blendet den Hinweis so lange aus */
const SNOOZE_DAYS = 14;

/** Soll die sanfte Sicherungs-Erinnerung erscheinen? */
export function backupDue(profile: Profile, daysWithEntries: number, today = new Date()): boolean {
  if (daysWithEntries < MIN_DAYS) return false;
  const now = dateKey(today);
  if (profile.backupSnooze && profile.backupSnooze > now) return false;
  if (!profile.lastBackup) return true;
  return profile.lastBackup <= dateKey(addDays(today, -EVERY_DAYS));
}

/** Gemeinsame Sicherungs-Aktion: Datei erstellen und das Datum merken. */
export async function runBackup(getBackup: () => BackupData, setProfile: (fn: (p: Profile) => Profile) => void) {
  try {
    const ok = await exportBackup(buildBackup(getBackup()));
    if (!ok) {
      notify(t("Teilen nicht möglich"), t("Auf diesem Gerät kann die Sicherungsdatei nicht geteilt werden."));
      return;
    }
    setProfile((p) => ({ ...p, lastBackup: dateKey(new Date()), backupSnooze: undefined }));
  } catch {
    notify(t("Sicherung fehlgeschlagen"), t("Die Sicherungsdatei konnte nicht erstellt werden."));
  }
}

/** Sanfter Hinweis: Daten liegen nur auf diesem Gerät – ab und zu eine Sicherung anlegen. */
export function BackupHint({
  profile,
  setProfile,
  getBackup,
}: {
  profile: Profile;
  setProfile: (fn: (p: Profile) => Profile) => void;
  getBackup: () => BackupData;
}) {
  const { colors, styles, fs } = useTheme();
  const later = () => setProfile((p) => ({ ...p, backupSnooze: dateKey(addDays(new Date(), SNOOZE_DAYS)) }));
  return (
    <View style={{ padding: 14, borderRadius: 16, marginBottom: 12, backgroundColor: colors.primarySoft }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} style={{ marginTop: 1 }} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.text, { fontWeight: '700' }]}>
            {profile.lastBackup ? t("Zeit für eine neue Sicherung?") : t("Magst du eine Sicherung anlegen?")}
          </Text>
          <Text style={[styles.muted, { marginTop: 2, lineHeight: fs(19) }]}>
            {t("Deine Einträge liegen nur auf diesem Gerät. Mit einer Sicherungsdatei bleiben sie erhalten – auch bei einem neuen oder verlorenen Handy.")}
          </Text>
        </View>
        <Pressable onPress={later} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Hinweis schließen")}>
          <Ionicons name="close" size={20} color={colors.muted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, marginLeft: 30 }}>
        <Pressable
          onPress={() => runBackup(getBackup, setProfile)}
          accessibilityRole="button"
          style={({ pressed }) => ({ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 })}
        >
          <Text style={{ color: colors.onPrimary, fontWeight: '700', fontSize: fs(14) }}>{t("Jetzt sichern")}</Text>
        </Pressable>
        <Pressable onPress={later} accessibilityRole="button" style={{ paddingVertical: 9, paddingHorizontal: 6 }}>
          <Text style={{ color: colors.primary, fontWeight: '600', fontSize: fs(14) }}>{t("Später")}</Text>
        </Pressable>
      </View>
    </View>
  );
}
