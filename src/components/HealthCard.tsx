import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { health, healthUnavailableReason, HealthDay } from '../health';
import { useTheme } from '../theme';
import { Button, Card } from './ui';

export function formatSleep(min?: number) {
  if (!min) return '–';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}:${String(m).padStart(2, '0')} h`;
}

function Tile({ icon, label, value, sub }: { icon: any; label: string; value: string; sub?: string }) {
  const { colors, styles } = useTheme();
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
        <Text style={[styles.muted, { fontSize: 13 }]}>{label}</Text>
      </View>
      <Text style={[styles.text, { fontSize: 20, fontWeight: '700' }]}>{value}</Text>
      {sub ? <Text style={[styles.muted, { fontSize: 12 }]}>{sub}</Text> : null}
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
  const { colors, styles } = useTheme();

  if (!health) {
    return (
      <Card>
        <Text style={styles.h2}>Gesundheitsdaten</Text>
        <Text style={styles.muted}>{healthUnavailableReason}</Text>
      </Card>
    );
  }

  if (!enabled) {
    return (
      <Card>
        <Text style={styles.h2}>Gesundheitsdaten vom Handy</Text>
        <Text style={[styles.muted, { marginBottom: 12 }]}>
          Schritte, Puls, Ruhepuls und Schlafdauer aus {health.sourceName} hier anzeigen – nur lesend. Die Daten bleiben
          auf deinem Gerät.
        </Text>
        <Button title={`Mit ${health.sourceName} verbinden`} onPress={onConnect} />
      </Card>
    );
  }

  const d = data ?? {};
  const empty = !d.steps && !d.hrAvg && !d.restingHr && !d.sleepMin;
  return (
    <Card>
      <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 10 }]}>
        <Text style={styles.h2}>Aus {health.sourceName}</Text>
        {busy ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Text onPress={onRefresh} accessibilityRole="button" style={{ color: colors.primary, fontWeight: '600' }}>
            Aktualisieren
          </Text>
        )}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Tile icon="footsteps" label="Schritte" value={d.steps ? d.steps.toLocaleString('de-DE') : '–'} />
        <Tile icon="heart" label="Ruhepuls" value={d.restingHr ? `${d.restingHr} /min` : '–'} />
        <Tile
          icon="pulse"
          label="Puls Ø"
          value={d.hrAvg ? `${d.hrAvg} /min` : '–'}
          sub={d.hrMin && d.hrMax ? `${d.hrMin}–${d.hrMax} /min` : undefined}
        />
        <Tile icon="moon" label="Schlaf (Nacht davor)" value={formatSleep(d.sleepMin)} />
      </View>
      <Text style={[styles.muted, { marginTop: 10 }]}>
        {empty && !busy
          ? `Für diesen Tag liegen keine Werte vor – oder der Zugriff wurde nicht erlaubt. Prüfe die Freigaben in ${health.sourceName}.`
          : 'Messwerte von Handy oder Uhr sind Orientierung, keine Diagnose. Spannend ist der Vergleich mit deinem Energiegefühl.'}
      </Text>
    </Card>
  );
}
