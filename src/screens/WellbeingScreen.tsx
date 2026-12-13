import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { DayHeader } from '../components/DayHeader';
import { HealthCard } from '../components/HealthCard';
import { Card, Chips, Section } from '../components/ui';
import { LEVEL_LABEL, MOOD_LABEL } from '../calc';
import { DayLog, Level, Logs, Plan, SYMPTOMS } from '../types';
import { PlansCard } from '../components/PlansCard';
import { TreasureHint } from '../components/TreasureHint';
import { treasures } from '../insights';
import { TreasureScreen } from './TreasureScreen';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Erneutes Antippen der aktiven Auswahl hebt sie wieder auf. */
function toggle<T>(current: T | undefined, v: T): T | undefined {
  return current === v ? undefined : v;
}

const LEVELS: { value: Level; label: string }[] = LEVEL_LABEL.map((l, i) => ({ value: i as Level, label: l }));

export function WellbeingScreen({
  day,
  setDay,
  log,
  updateLog,
  healthEnabled,
  healthBusy,
  onHealthConnect,
  onHealthRefresh,
  logs,
  plans,
  setPlans,
  footer,
}: {
  day: Date;
  setDay: (d: Date) => void;
  log: DayLog;
  updateLog: (patch: Partial<DayLog>) => void;
  healthEnabled: boolean;
  healthBusy: boolean;
  onHealthConnect: () => void;
  onHealthRefresh: () => void;
  logs: Logs;
  plans: Plan[];
  setPlans: (fn: (p: Plan[]) => Plan[]) => void;
  footer?: React.ReactNode;
}) {
  const { colors, styles } = useTheme();
  const symptoms = log.symptoms ?? [];
  const [showTreasure, setShowTreasure] = useState(false);
  const treasureCount = treasures(logs).length;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <DayHeader day={day} setDay={setDay} />
      <Text style={[styles.muted, { marginBottom: 4 }]}>
        Ein kurzer Check-in, am besten abends. Alles ist freiwillig – auch ein einzelner Wert hilft beim Erkennen von
        Mustern.
      </Text>

      <Section title="Wie geht es mir?" />
      <Card title="Befinden & Schlaf" icon="partly-sunny">
        <Text style={styles.label}>Wie geht es dir heute?</Text>
        <Chips<number>
          options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: MOOD_LABEL[v] }))}
          value={log.mood}
          onChange={(v) => updateLog({ mood: toggle(log.mood, v) })}
        />
        <Text style={styles.label}>Wie erholsam war der Schlaf?</Text>
        <Chips<number>
          options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: ['', 'gar nicht', 'wenig', 'mittel', 'gut', 'sehr gut'][v] }))}
          value={log.sleep}
          onChange={(v) => updateLog({ sleep: toggle(log.sleep, v) })}
        />
      </Card>

      <Card title="Energie heute" icon="flash" accent="gold">
        <Text style={[styles.muted, { marginBottom: 10 }]}>0 = keine Energie · 10 = volle Energie</Text>
        <View style={[styles.row, { gap: 6, flexWrap: 'wrap' }]}>
          {Array.from({ length: 11 }, (_, i) => {
            const active = log.energy === i;
            return (
              <Text
                key={i}
                onPress={() => updateLog({ energy: toggle(log.energy, i) })}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={{
                  width: 40,
                  height: 40,
                  lineHeight: 40,
                  textAlign: 'center',
                  borderRadius: 20,
                  overflow: 'hidden',
                  fontWeight: '700',
                  fontSize: 16,
                  backgroundColor: active ? colors.energy : colors.energySoft,
                  color: active ? colors.onPrimary : colors.energyText,
                }}
              >
                {i}
              </Text>
            );
          })}
        </View>
      </Card>

      <TreasureHint logs={logs} day={day} log={log} />

      <HealthCard
        data={log.health}
        enabled={healthEnabled}
        busy={healthBusy}
        onConnect={onHealthConnect}
        onRefresh={onHealthRefresh}
      />

      <Section title="Was war heute los?" />
      <Card title="Belastung heute" icon="trending-up">
        <Text style={[styles.muted, { marginBottom: 10 }]}>Wie viel hast du dir heute abverlangt?</Text>
        <Text style={styles.label}>Körperlich (Haushalt, Wege, Bewegung)</Text>
        <Chips<Level> options={LEVELS} value={log.strainPhysical} onChange={(v) => updateLog({ strainPhysical: toggle(log.strainPhysical, v) })} />
        <Text style={styles.label}>Geistig (Konzentration, Bildschirm, Termine)</Text>
        <Chips<Level> options={LEVELS} value={log.strainCognitive} onChange={(v) => updateLog({ strainCognitive: toggle(log.strainCognitive, v) })} />
        <Text style={styles.label}>Emotional / Reize (Stress, Gespräche, Lärm)</Text>
        <Chips<Level> options={LEVELS} value={log.strainEmotional} onChange={(v) => updateLog({ strainEmotional: toggle(log.strainEmotional, v) })} />
      </Card>

      <Card title="Verschlechterung nach Belastung?" icon="flash-off">
        <Text style={[styles.text, { fontWeight: '600', marginBottom: 2 }]}>PEM / „Crash“</Text>
        <Text style={[styles.muted, { marginBottom: 10 }]}>
          Deutliche Zunahme der Beschwerden, oft zeitverzögert nach körperlicher, geistiger oder emotionaler Anstrengung.
        </Text>
        <Chips<string>
          options={[
            { value: 'nein', label: 'nein' },
            { value: 'ja', label: 'ja' },
          ]}
          value={log.pem === undefined ? undefined : log.pem ? 'ja' : 'nein'}
          onChange={(v) => {
            const next = v === 'ja';
            updateLog({ pem: log.pem === next ? undefined : next });
          }}
        />
      </Card>

      <Card title="Beschwerden heute" icon="medkit">
        <View style={styles.chips}>
          <Pressable
            onPress={() => updateLog({ noSymptoms: log.noSymptoms ? undefined : true, symptoms: [] })}
            accessibilityRole="button"
            accessibilityState={{ selected: !!log.noSymptoms }}
            style={[styles.chip, styles.row, { gap: 5 }, log.noSymptoms && styles.chipActive]}
          >
            <Ionicons
              name="checkmark-circle"
              size={16}
              color={log.noSymptoms ? colors.onPrimary : colors.primary}
            />
            <Text style={[styles.chipText, log.noSymptoms && { color: colors.onPrimary }]}>Keine Beschwerden</Text>
          </Pressable>
          {SYMPTOMS.map((sym) => {
            const active = symptoms.includes(sym);
            return (
              <Pressable
                key={sym}
                onPress={() =>
                  updateLog({
                    symptoms: active ? symptoms.filter((x) => x !== sym) : [...symptoms, sym],
                    noSymptoms: undefined,
                  })
                }
                accessibilityState={{ selected: active }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && { color: colors.onPrimary }]}>{sym}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Section title="Für mich" />
      <PlansCard plans={plans} setPlans={setPlans} logs={logs} day={day} log={log} updateLog={updateLog} />
      <Card title="Was hat mir heute gutgetan?" icon="leaf" accent="gold">
        <Text style={[styles.muted, { marginBottom: 8 }]}>Kleine Dinge zählen – eine Pause, ein Gespräch, eine Mahlzeit.</Text>
        <TextInput
          value={log.good ?? ''}
          onChangeText={(good) => updateLog({ good })}
          multiline
          placeholder="z. B. Mittagspause im Liegen, Telefonat mit meiner Schwester"
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
        />
        <Pressable
          onPress={() => setShowTreasure(true)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.row,
            { gap: 8, marginTop: 10, padding: 12, borderRadius: 12, backgroundColor: colors.goldSoft, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons name="leaf" size={18} color={colors.gold} />
          <Text style={[styles.text, { flex: 1, fontWeight: '600' }]}>
            Meine Schatzkiste{treasureCount ? ` (${treasureCount})` : ''}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
        <Text style={[styles.label, { marginTop: 12 }]}>Notiz (optional)</Text>
        <TextInput
          value={log.note ?? ''}
          onChangeText={(note) => updateLog({ note })}
          multiline
          placeholder="Besonderheiten, Termine, Fragen für das nächste Gespräch …"
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
        />
      </Card>
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        Die Einträge dienen der Selbstbeobachtung und können im Verlauf als Wochenbericht geteilt werden.
      </Text>
      <Modal
        visible={showTreasure}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowTreasure(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
          <TreasureScreen logs={logs} onClose={() => setShowTreasure(false)} />
        </SafeAreaView>
      </Modal>
      {footer}
    </ScrollView>
  );
}
