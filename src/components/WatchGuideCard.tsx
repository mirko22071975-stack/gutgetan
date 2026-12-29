import React, { useState } from 'react';
import { Text } from 'react-native';
import { useTheme } from '../theme';
import { Card, Chips } from './ui';
import { t, tk } from '../i18n';

/** Wege, wie die Begleit-App der jeweiligen Uhr Benachrichtigungen von Gutgetan durchlässt. */
const WATCHES = [
  { value: 'samsung', label: 'Samsung', steps: tk("App „Galaxy Wearable“ öffnen → Uhreinstellungen → Benachrichtigungen → Gutgetan einschalten.") },
  { value: 'wearos', label: 'Pixel / Wear OS', steps: tk("App „Pixel Watch“ bzw. „Wear OS“ öffnen → Benachrichtigungen → Gutgetan erlauben.") },
  { value: 'garmin', label: 'Garmin', steps: tk("App „Garmin Connect“ öffnen → Geräte → deine Uhr → Benachrichtigungen → Apps → Gutgetan einschalten.") },
  { value: 'fitbit', label: 'Fitbit', steps: tk("App „Fitbit“ öffnen → dein Gerät → Benachrichtigungen → App-Benachrichtigungen → Gutgetan einschalten.") },
  { value: 'huawei', label: 'Huawei', steps: tk("App „Huawei Health“ öffnen → Geräte → deine Uhr → Benachrichtigungen → Gutgetan einschalten.") },
  { value: 'amazfit', label: 'Amazfit', steps: tk("App „Zepp“ öffnen → Profil → deine Uhr → App-Benachrichtigungen → Gutgetan einschalten.") },
  { value: 'apple', label: 'Apple Watch', steps: tk("Auf dem iPhone die App „Watch“ öffnen → Mitteilungen → Gutgetan einschalten.") },
];

/** Kurze Anleitung: Erinnerungen und Tageszusammenfassung auch auf der Smartwatch bekommen. */
export function WatchGuideCard() {
  const { styles } = useTheme();
  const [watch, setWatch] = useState('samsung');
  const steps = WATCHES.find((w) => w.value === watch)!.steps;
  return (
    <Card title={t("Auf deiner Smartwatch")} icon="watch-outline">
      <Text style={[styles.muted, { marginBottom: 10 }]}>
        {t("Die meisten Uhren zeigen die Erinnerungen von Gutgetan mit an – du musst sie nur einmal in der App deiner Uhr erlauben.")}
      </Text>
      <Chips<string> options={WATCHES.map((w) => ({ value: w.value, label: w.label }))} value={watch} onChange={setWatch} />
      <Text style={[styles.text, { marginTop: 2 }]}>{t(steps)}</Text>
      <Text style={[styles.muted, { marginTop: 8 }]}>
        {t("Die Menüs können je nach Modell etwas anders heißen. Wichtig ist außerdem, dass Benachrichtigungen für Gutgetan auf dem Handy erlaubt sind.")}
      </Text>
    </Card>
  );
}
