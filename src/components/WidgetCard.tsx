import React, { useEffect, useState } from 'react';
import { AppState, Text } from 'react-native';
import { useTheme } from '../theme';
import { Button, Card, Chips } from './ui';
import { t } from '../i18n';
import { DEFAULT_WIDGET_PAUSE, widget } from '../widget';

/** Einstellungen für das Android-Widget: Pausenlänge und pünktliches Pausenende. */
export function WidgetCard({ minutes, onChange }: { minutes?: number; onChange: (m: number) => void }) {
  const { styles } = useTheme();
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
        value={minutes ?? DEFAULT_WIDGET_PAUSE}
        onChange={onChange}
      />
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
