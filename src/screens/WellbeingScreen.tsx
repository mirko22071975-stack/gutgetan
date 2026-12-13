import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../theme';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, ScrollViewInstance, Text, TextInput, View } from 'react-native';
import { DayHeader } from '../components/DayHeader';
import { HealthCard } from '../components/HealthCard';
import { Card, Section } from '../components/ui';
import { EnergyMeter, IconScale, LevelRow, YesNo, useScale } from '../components/Scales';
import { LEVEL_LABEL, MOOD_LABEL } from '../calc';
import { DayLog, Entry, Level, Logs, ObsModule, Plan, SYMPTOMS } from '../types';
import { Observations } from '../components/Observations';
import { PlansCard } from '../components/PlansCard';
import { TreasureHint } from '../components/TreasureHint';
import { treasures } from '../insights';
import { TreasureScreen } from './TreasureScreen';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n';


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
  modules,
  setModules,
  entries,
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
  modules: ObsModule[];
  setModules: (m: ObsModule[]) => void;
  entries: Entry[];
  footer?: React.ReactNode;
}) {
  const { colors, styles, fs } = useTheme();
  const scale = useScale();
  const symptoms = log.symptoms ?? [];
  const [showTreasure, setShowTreasure] = useState(false);
  const treasureCount = treasures(logs).length;
  // An Crash-Tagen nur das Nötigste zeigen – der Rest ist eingeklappt
  const crash = log.pem === true;
  const [showAll, setShowAll] = useState(false);
  useEffect(() => setShowAll(false), [day]);
  // Bei „Ja, Crash“ baut sich die Seite um – dann nach oben, damit man nicht mitten in der Seite landet
  const scrollRef = useRef<ScrollViewInstance>(null);
  const prev = useRef({ crash, day: day.getTime() });
  useEffect(() => {
    const sameDay = prev.current.day === day.getTime();
    if (sameDay && crash && !prev.current.crash) scrollRef.current?.scrollTo({ y: 0, animated: false });
    prev.current = { crash, day: day.getTime() };
  }, [crash, day]);

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <DayHeader day={day} setDay={setDay} />
      {crash ? (
        <View style={[styles.row, { gap: 10, padding: 14, borderRadius: 16, marginBottom: 4, backgroundColor: scale[0] + '26', alignItems: 'flex-start' }]}>
          <Ionicons name="bed" size={20} color={scale[0]} style={{ marginTop: 1 }} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.text, { fontWeight: '700' }]}>{t("Crash-Tag – nur das Nötigste")}</Text>
            <Text style={[styles.muted, { marginTop: 2 }]}>
              {t("Trag nur ein, was gerade leicht geht. Alles andere kann warten – Ruhe hat heute Vorrang.")}
            </Text>
          </View>
        </View>
      ) : (
      <Text style={[styles.muted, { marginBottom: 4 }]}>
        {t("Ein kurzer Check-in, am besten abends. Alles ist freiwillig – auch ein einzelner Wert hilft beim Erkennen von Mustern.")}
      </Text>
      )}

      {crash ? (
        <>
          <Section title={t("Das Nötigste")} />
      <Card title={t("Verschlechterung nach Belastung?")} icon="flash-off" tint={scale[0]}>
        <Text style={[styles.text, { fontWeight: '600', marginBottom: 2 }]}>{t("PEM / „Crash“")}</Text>
        <Text style={[styles.muted, { marginBottom: 10 }]}>
          {t("Deutliche Zunahme der Beschwerden, oft zeitverzögert nach körperlicher, geistiger oder emotionaler Anstrengung.")}
        </Text>
        <YesNo value={log.pem} onChange={(pem) => updateLog({ pem })} no={t("Nein")} yes={t("Ja, Crash")} />
      </Card>

      <Card title={t("Energie heute")} icon="flash" accent="gold">
        <EnergyMeter value={log.energy} onChange={(energy) => updateLog({ energy })} />
      </Card>

      <Card title={t("Beschwerden heute")} icon="medkit" tint={scale[1]}>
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
            <Text style={[styles.chipText, log.noSymptoms && { color: colors.onPrimary }]}>{t("Keine Beschwerden")}</Text>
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
                <Text style={[styles.chipText, active && { color: colors.onPrimary }]}>{t(sym)}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

          <Pressable
            onPress={() => setShowAll((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showAll }}
            style={({ pressed }) => [styles.row, { gap: 8, justifyContent: 'center', paddingVertical: 12, opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={{ color: colors.primary, fontWeight: '600', fontSize: fs(15) }}>
              {showAll ? t("Weitere Angaben ausblenden") : t("Weitere Angaben (optional)")}
            </Text>
            <Ionicons name={showAll ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
          </Pressable>
          {showAll && (
            <>
      <Section title={t("Wie geht es mir?")} />
      <Card title={t("Befinden & Schlaf")} icon="partly-sunny" tint={scale[3]}>
        <Text style={[styles.label, { marginTop: 0 }]}>{t("Wie geht es dir heute?")}</Text>
        <IconScale
          label={t("Wie geht es dir heute?")}
          value={log.mood}
          onChange={(mood) => updateLog({ mood })}
          icons={['emoticon-cry-outline', 'emoticon-sad-outline', 'emoticon-neutral-outline', 'emoticon-happy-outline', 'emoticon-excited-outline']}
          labels={[1, 2, 3, 4, 5].map((v) => t(MOOD_LABEL[v]))}
        />
        <Text style={[styles.label, { marginTop: 8 }]}>{t("Wie erholsam war der Schlaf?")}</Text>
        <IconScale
          label={t("Wie erholsam war der Schlaf?")}
          value={log.sleep}
          onChange={(sleep) => updateLog({ sleep })}
          icons={['battery-10', 'battery-30', 'battery-50', 'battery-80', 'battery']}
          labels={[t("gar nicht"), t('wenig'), t('mittel'), t('gut'), t("sehr gut")]}
        />
      </Card>

      <TreasureHint logs={logs} day={day} log={log} />

      <HealthCard
        data={log.health}
        enabled={healthEnabled}
        busy={healthBusy}
        onConnect={onHealthConnect}
        onRefresh={onHealthRefresh}
      />

      <Observations modules={modules} setModules={setModules} log={log} updateLog={updateLog} logs={logs} day={day} entries={entries} />

      <Section title={t("Was war heute los?")} />
      <Card title={t("Belastung heute")} icon="trending-up" tint={colors.accent}>
        <Text style={[styles.muted, { marginBottom: 12 }]}>{t("Wie viel hast du dir heute abverlangt?")}</Text>
        <LevelRow<Level> icon="walk" title={t("Körperlich")} hint={t("Haushalt, Wege, Bewegung")} labels={LEVEL_LABEL.map((l) => t(l))} value={log.strainPhysical} onChange={(strainPhysical) => updateLog({ strainPhysical })} />
        <LevelRow<Level> icon="brain" title={t("Geistig")} hint={t("Konzentration, Bildschirm, Termine")} labels={LEVEL_LABEL.map((l) => t(l))} value={log.strainCognitive} onChange={(strainCognitive) => updateLog({ strainCognitive })} />
        <LevelRow<Level> icon="account-heart-outline" title={t("Emotional")} hint={t("Stress, Gespräche, Lärm")} labels={LEVEL_LABEL.map((l) => t(l))} value={log.strainEmotional} onChange={(strainEmotional) => updateLog({ strainEmotional })} />
      </Card>

      <Section title={t("Für mich")} />
      <PlansCard plans={plans} setPlans={setPlans} logs={logs} day={day} log={log} updateLog={updateLog} />
      <Card title={t("Was hat mir heute gutgetan?")} icon="leaf" accent="gold">
        <Text style={[styles.muted, { marginBottom: 8 }]}>{t("Kleine Dinge zählen – eine Pause, ein Gespräch, eine Mahlzeit.")}</Text>
        <TextInput
          value={log.good ?? ''}
          onChangeText={(good) => updateLog({ good })}
          multiline
          placeholder={t("z. B. Mittagspause im Liegen, Telefonat mit meiner Schwester")}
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
            {t("Meine Schatzkiste{0}", treasureCount ? ` (${treasureCount})` : '')}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
        <Text style={[styles.label, { marginTop: 12 }]}>{t("Notiz (optional)")}</Text>
        <TextInput
          value={log.note ?? ''}
          onChangeText={(note) => updateLog({ note })}
          multiline
          placeholder={t("Besonderheiten, Termine, Fragen für das nächste Gespräch …")}
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
        />
      </Card>
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        {t("Die Einträge dienen der Selbstbeobachtung und können im Verlauf als Wochenbericht geteilt werden.")}
      </Text>
            </>
          )}
        </>
      ) : (
        <>
      <Section title={t("Wie geht es mir?")} />
      <Card title={t("Befinden & Schlaf")} icon="partly-sunny" tint={scale[3]}>
        <Text style={[styles.label, { marginTop: 0 }]}>{t("Wie geht es dir heute?")}</Text>
        <IconScale
          label={t("Wie geht es dir heute?")}
          value={log.mood}
          onChange={(mood) => updateLog({ mood })}
          icons={['emoticon-cry-outline', 'emoticon-sad-outline', 'emoticon-neutral-outline', 'emoticon-happy-outline', 'emoticon-excited-outline']}
          labels={[1, 2, 3, 4, 5].map((v) => t(MOOD_LABEL[v]))}
        />
        <Text style={[styles.label, { marginTop: 8 }]}>{t("Wie erholsam war der Schlaf?")}</Text>
        <IconScale
          label={t("Wie erholsam war der Schlaf?")}
          value={log.sleep}
          onChange={(sleep) => updateLog({ sleep })}
          icons={['battery-10', 'battery-30', 'battery-50', 'battery-80', 'battery']}
          labels={[t("gar nicht"), t('wenig'), t('mittel'), t('gut'), t("sehr gut")]}
        />
      </Card>

      <Card title={t("Energie heute")} icon="flash" accent="gold">
        <EnergyMeter value={log.energy} onChange={(energy) => updateLog({ energy })} />
      </Card>

      <TreasureHint logs={logs} day={day} log={log} />

      <HealthCard
        data={log.health}
        enabled={healthEnabled}
        busy={healthBusy}
        onConnect={onHealthConnect}
        onRefresh={onHealthRefresh}
      />

      <Observations modules={modules} setModules={setModules} log={log} updateLog={updateLog} logs={logs} day={day} entries={entries} />

      <Section title={t("Was war heute los?")} />
      <Card title={t("Belastung heute")} icon="trending-up" tint={colors.accent}>
        <Text style={[styles.muted, { marginBottom: 12 }]}>{t("Wie viel hast du dir heute abverlangt?")}</Text>
        <LevelRow<Level> icon="walk" title={t("Körperlich")} hint={t("Haushalt, Wege, Bewegung")} labels={LEVEL_LABEL.map((l) => t(l))} value={log.strainPhysical} onChange={(strainPhysical) => updateLog({ strainPhysical })} />
        <LevelRow<Level> icon="brain" title={t("Geistig")} hint={t("Konzentration, Bildschirm, Termine")} labels={LEVEL_LABEL.map((l) => t(l))} value={log.strainCognitive} onChange={(strainCognitive) => updateLog({ strainCognitive })} />
        <LevelRow<Level> icon="account-heart-outline" title={t("Emotional")} hint={t("Stress, Gespräche, Lärm")} labels={LEVEL_LABEL.map((l) => t(l))} value={log.strainEmotional} onChange={(strainEmotional) => updateLog({ strainEmotional })} />
      </Card>

      <Card title={t("Verschlechterung nach Belastung?")} icon="flash-off" tint={scale[0]}>
        <Text style={[styles.text, { fontWeight: '600', marginBottom: 2 }]}>{t("PEM / „Crash“")}</Text>
        <Text style={[styles.muted, { marginBottom: 10 }]}>
          {t("Deutliche Zunahme der Beschwerden, oft zeitverzögert nach körperlicher, geistiger oder emotionaler Anstrengung.")}
        </Text>
        <YesNo value={log.pem} onChange={(pem) => updateLog({ pem })} no={t("Nein")} yes={t("Ja, Crash")} />
      </Card>

      <Card title={t("Beschwerden heute")} icon="medkit" tint={scale[1]}>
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
            <Text style={[styles.chipText, log.noSymptoms && { color: colors.onPrimary }]}>{t("Keine Beschwerden")}</Text>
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
                <Text style={[styles.chipText, active && { color: colors.onPrimary }]}>{t(sym)}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Section title={t("Für mich")} />
      <PlansCard plans={plans} setPlans={setPlans} logs={logs} day={day} log={log} updateLog={updateLog} />
      <Card title={t("Was hat mir heute gutgetan?")} icon="leaf" accent="gold">
        <Text style={[styles.muted, { marginBottom: 8 }]}>{t("Kleine Dinge zählen – eine Pause, ein Gespräch, eine Mahlzeit.")}</Text>
        <TextInput
          value={log.good ?? ''}
          onChangeText={(good) => updateLog({ good })}
          multiline
          placeholder={t("z. B. Mittagspause im Liegen, Telefonat mit meiner Schwester")}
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
            {t("Meine Schatzkiste{0}", treasureCount ? ` (${treasureCount})` : '')}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
        <Text style={[styles.label, { marginTop: 12 }]}>{t("Notiz (optional)")}</Text>
        <TextInput
          value={log.note ?? ''}
          onChangeText={(note) => updateLog({ note })}
          multiline
          placeholder={t("Besonderheiten, Termine, Fragen für das nächste Gespräch …")}
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
        />
      </Card>
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        {t("Die Einträge dienen der Selbstbeobachtung und können im Verlauf als Wochenbericht geteilt werden.")}
      </Text>
        </>
      )}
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
