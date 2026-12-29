import React, { useEffect, useState } from 'react';
import { AppState, Switch, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { Button, Card, Chips } from './ui';
import { t } from '../i18n';
import { notify } from '../dialog';
import { requestReminderPermission } from '../reminders';
import type { Profile } from '../types';
import { DEFAULT_WIDGET_PAUSE, widget } from '../widget';

/** Einstellungen für das Android-Widget: Pausenlänge, Mitteilung und pünktliches Pausenende. */
export function WidgetCard({ profile, onChange }: { profile: Profile; onChange: (patch: Partial<Profile>) => void }) {
  const { colors, styles } = useTheme();
  const [exact, setExact] = useState(() => widget?.canExact() ?? true);

  // nach der Rückkehr aus den Handy-Einstellungen neu prüfen
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setExact(widget?.canExact() ?? true));
    return () => sub.remove();
  }, []);

  if (!widget) return null;
  return (
    <Card title={t("Widget")} icon="apps-outline">
      <Text style={styles.label}>{t("Pause im Widget dauert")}</Text>
      <Chips<number>
        options={[5, 10, 15, 20, 30].map((m) => ({ value: m, label: t("{0} Min.", m) }))}
        value={profile.widgetPause ?? DEFAULT_WIDGET_PAUSE}
        onChange={(widgetPause) => onChange({ widgetPause })}
      />
      <View style={[styles.row, { gap: 12 }]}>
        <Text style={[styles.text, { flex: 1 }]}>{t("Mitteilung am Ende der Pause")}</Text>
        <Switch
          value={!!profile.widgetNotify}
          onValueChange={async (on) => {
            if (on && !(await requestReminderPermission())) {
              notify(
                t("Benachrichtigungen nicht erlaubt"),
                t("Bitte erlaube Benachrichtigungen für Gutgetan in den Einstellungen des Handys und versuche es dann erneut."),
              );
              return;
            }
            onChange({ widgetNotify: on });
          }}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={profile.widgetNotify ? colors.onPrimary : colors.card}
          accessibilityLabel={t("Mitteilung am Ende der Pause")}
        />
      </View>
      <Text style={[styles.muted, { marginTop: 4, marginBottom: 12 }]}>
        {t("Ohne Ton. Viele Smartwatches zeigen sie auch am Handgelenk an.")}
      </Text>
      {!exact && (
        <>
          <Text style={[styles.muted, { marginBottom: 10 }]}>
            {t("Damit die Vibration am Ende der Pause pünktlich kommt, braucht Gutgetan einmal deine Erlaubnis. Ohne sie kommt sie etwas später.")}
          </Text>
          <Button title={t("Erlaubnis öffnen")} variant="secondary" onPress={() => widget?.openExactSettings()} />
        </>
      )}
    </Card>
  );
}
