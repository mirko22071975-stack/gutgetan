import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { health, healthUnavailableReason, HealthDay } from '../health';
import { useTheme } from '../theme';
import { Button, Card } from './ui';
import { locale, t } from '../i18n';

export function formatSleep(min?: number) {
  if (!min) return '–';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}:${String(m).padStart(2, '0')} h`;
}

function Tile({ icon, label, value, sub }: { icon: any; label: string; value: string; sub?: string }) {
  const { colors, styles, fs } = useTheme();
  return (
    <View
      style={{
        flexBasis: '47%',
        flexGrow: 1,
        backgroundColor: colors.primarySoft,
        borderRadius: 12,
        padding: 12,
      }}
    >
      <View style={[styles.row, { gap: 6, marginBottom: 4 }]}>
        <Ionicons name={icon} size={16} color={colors.primary} />
        <Text style={[styles.muted, { fontSize: fs(13) }]}>{label}</Text>
      </View>
      <Text style={[styles.text, { fontSize: fs(20), fontWeight: '700' }]}>{value}</Text>
      {sub ? <Text style={[styles.muted, { fontSize: fs(12) }]}>{sub}</Text> : null}
    </View>
  );
}

export function HealthCard({
  data,
  enabled,
  busy,
  onConnect,
  onRefresh,
}: {
  data?: HealthDay;
  enabled: boolean;
  busy: boolean;
  onConnect: () => void;
  onRefresh: () => void;
}) {
  const { colors, styles, fs } = useTheme();

  if (!health) {
    return (
      <Card title={t("Gesundheitsdaten")} icon="heart">
        <Text style={styles.muted}>{t(healthUnavailableReason)}</Text>
      </Card>
    );
  }

  if (!enabled) {
    return (
      <Card title={t("Gesundheitsdaten vom Handy")} icon="heart">
        <Text style={[styles.muted, { marginBottom: 12 }]}>
          {t("Schritte, Puls, Ruhepuls und Schlafdauer aus {0} hier anzeigen – nur lesend. Die Daten bleiben auf deinem Gerät.", health.sourceName)}
        </Text>
        <Button title={t("Mit {0} verbinden", health.sourceName)} onPress={onConnect} />
      </Card>
    );
  }

  const d = data ?? {};
  const empty = !d.steps && !d.hrAvg && !d.restingHr && !d.sleepMin;
  return (
    <Card
      title={t("Aus {0}", health.sourceName)}
      icon="heart"
      right={
        busy ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Text onPress={onRefresh} accessibilityRole="button" style={{ color: colors.primary, fontWeight: '600' }}>
            {t("Aktualisieren")}
          </Text>
        )
      }
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Tile icon="footsteps" label={t("Schritte")} value={d.steps ? d.steps.toLocaleString(locale()) : '–'} />
        <Tile icon="heart" label={t("Ruhepuls")} value={d.restingHr ? `${d.restingHr} /min` : '–'} />
        <Tile
          icon="pulse"
          label={t("Puls Ø")}
          value={d.hrAvg ? `${d.hrAvg} /min` : '–'}
          sub={d.hrMin && d.hrMax ? t("{0}–{1} /min", d.hrMin, d.hrMax) : undefined}
        />
        <Tile icon="moon" label={t("Schlaf (Nacht davor)")} value={formatSleep(d.sleepMin)} />
      </View>
      <Text style={[styles.muted, { marginTop: 10 }]}>
        {empty && !busy
          ? t("Für diesen Tag liegen keine Werte vor – oder der Zugriff wurde nicht erlaubt. Prüfe die Freigaben in {0}.", health.sourceName)
          : t("Messwerte von Handy oder Uhr sind Orientierung, keine Diagnose. Spannend ist der Vergleich mit deinem Energiegefühl.")}
      </Text>
    </Card>
  );
}
