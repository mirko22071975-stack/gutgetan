import { useTheme } from '../theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WelcomeScreen } from './WelcomeScreen';
import { Button, Card, Chips, Field } from '../components/ui';
import { bmr, dailyGoal, DEFAULT_WATER_GOAL, num, suggestedGoal, tdee } from '../calc';
import { confirmDelete } from '../dialog';
import { health, healthUnavailableReason } from '../health';
import { Activity, Diary, GoalMode, Profile, Sex } from '../types';

const ACTIVITY: { value: Activity; label: string; hint: string }[] = [
  { value: 1.2, label: 'Kaum aktiv', hint: 'überwiegend sitzend/liegend, wenig Bewegung' },
  { value: 1.375, label: 'Leicht aktiv', hint: 'Alltagsbewegung, gelegentlich Spaziergänge' },
  { value: 1.55, label: 'Mäßig aktiv', hint: 'regelmäßig Bewegung oder stehende Tätigkeit' },
  { value: 1.725, label: 'Sehr aktiv', hint: 'körperliche Arbeit oder viel Sport' },
];

export function ProfileScreen({
  profile,
  setProfile,
  setDiary,
  onHealthConnect,
  onHealthClear,
}: {
  profile: Profile;
  setProfile: (fn: (p: Profile) => Profile) => void;
  setDiary: (fn: (d: Diary) => Diary) => void;
  onHealthConnect: () => void;
  onHealthClear: () => void;
}) {
  const { colors, styles } = useTheme();
  const [age, setAge] = useState(profile.age?.toString() ?? '');
  const [height, setHeight] = useState(profile.heightCm?.toString() ?? '');
  const [weight, setWeight] = useState(profile.weightKg?.toString() ?? '');
  const [manual, setManual] = useState(profile.manualGoal?.toString() ?? '');
  const [water, setWater] = useState(profile.waterGoal?.toString() ?? '');
  const [showAbout, setShowAbout] = useState(false);

  useEffect(() => {
    setAge(profile.age?.toString() ?? '');
    setHeight(profile.heightCm?.toString() ?? '');
    setWeight(profile.weightKg?.toString() ?? '');
    setManual(profile.manualGoal?.toString() ?? '');
    // nur beim ersten Laden aus dem Speicher übernehmen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (patch: Partial<Profile>) => setProfile((p) => ({ ...p, ...patch }));

  const b = bmr(profile);
  const t = tdee(profile);
  const s = suggestedGoal(profile);
  const activityHint = ACTIVITY.find((a) => a.value === profile.activity)?.hint;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <Text style={[styles.h1, { marginBottom: 12 }]}>Profil & Ziel</Text>

      <Pressable
        onPress={() => setShowAbout(true)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.card, styles.row, { gap: 12, opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="information-circle-outline" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.text, { fontWeight: '700' }]}>Über Gutgetan</Text>
          <Text style={styles.muted}>Was die App kann und wer dahintersteht</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </Pressable>

      <Modal visible={showAbout} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAbout(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
          <WelcomeScreen onDone={() => setShowAbout(false)} doneLabel="Schließen" />
        </SafeAreaView>
      </Modal>

      <Card>
        <Text style={[styles.h2, { marginBottom: 10 }]}>Darstellung</Text>
        <Chips<'system' | 'light' | 'dark'>
          options={[
            { value: 'system', label: 'Wie iPhone/Android' },
            { value: 'light', label: 'Hell' },
            { value: 'dark', label: 'Dunkel' },
          ]}
          value={profile.themeMode ?? 'system'}
          onChange={(themeMode) => update({ themeMode })}
        />
        <Text style={[styles.muted, { marginTop: -4 }]}>
          Der dunkle Modus ist angenehmer bei Lichtempfindlichkeit und abends.
        </Text>
      </Card>

      <Card>
        <Text style={[styles.h2, { marginBottom: 6 }]}>Gesundheitsdaten</Text>
        {!health ? (
          <Text style={styles.muted}>{healthUnavailableReason}</Text>
        ) : profile.healthEnabled ? (
          <>
            <Text style={[styles.muted, { marginBottom: 12 }]}>
              Verbunden mit {health.sourceName}. Gelesen werden Schritte, Puls, Ruhepuls und Schlafdauer der letzten 14
              Tage – nichts wird zurückgeschrieben. Welche Werte erlaubt sind, legst du in {health.sourceName} fest.
            </Text>
            {health.openSettings && (
              <View style={{ marginBottom: 8 }}>
                <Button title={`${health.sourceName} öffnen`} variant="secondary" onPress={() => health!.openSettings!()} />
              </View>
            )}
            <Button
              title="Verbindung trennen"
              variant="secondary"
              onPress={() =>
                confirmDelete(
                  'Verbindung trennen?',
                  'Gutgetan liest dann keine Gesundheitsdaten mehr. Die bereits übernommenen Werte werden aus der App gelöscht.',
                  () => {
                    setProfile((p) => ({ ...p, healthEnabled: false }));
                    onHealthClear();
                  },
                )
              }
            />
          </>
        ) : (
          <>
            <Text style={[styles.muted, { marginBottom: 12 }]}>
              Optional: Schritte, Puls, Ruhepuls und Schlafdauer aus {health.sourceName} im Befinden und Verlauf anzeigen.
              Nur lesend, die Daten bleiben auf diesem Gerät.
            </Text>
            <Button title={`Mit ${health.sourceName} verbinden`} onPress={onHealthConnect} />
          </>
        )}
      </Card>

      <Card>
        <Text style={[styles.h2, { marginBottom: 12 }]}>Angaben</Text>
        <Text style={styles.label}>Geschlecht (für die Formel)</Text>
        <Chips<Sex>
          options={[
            { value: 'w', label: 'weiblich' },
            { value: 'm', label: 'männlich' },
            { value: 'd', label: 'divers / k. A.' },
          ]}
          value={profile.sex}
          onChange={(sex) => update({ sex })}
        />
        <View style={[styles.row, { gap: 8 }]}>
          <Field label="Alter" keyboardType="number-pad" value={age} onChangeText={(v) => { setAge(v); update({ age: num(v) }); }} />
          <Field label="Größe (cm)" keyboardType="number-pad" value={height} onChangeText={(v) => { setHeight(v); update({ heightCm: num(v) }); }} />
          <Field label="Gewicht (kg)" keyboardType="decimal-pad" value={weight} onChangeText={(v) => { setWeight(v); update({ weightKg: num(v) }); }} />
        </View>
        <Text style={styles.label}>Aktivität im Alltag</Text>
        <Chips<Activity>
          options={ACTIVITY.map((a) => ({ value: a.value, label: a.label }))}
          value={profile.activity}
          onChange={(activity) => update({ activity })}
        />
        {activityHint && <Text style={[styles.muted, { marginTop: -4, marginBottom: 12 }]}>{activityHint}</Text>}
        <Text style={styles.label}>Ziel</Text>
        <Chips<GoalMode>
          options={[
            { value: 'halten', label: 'Gewicht halten' },
            { value: 'reduzieren', label: 'Sanft reduzieren' },
            { value: 'aufbauen', label: 'Sanft aufbauen' },
          ]}
          value={profile.goalMode}
          onChange={(goalMode) => update({ goalMode })}
        />
      </Card>

      <Card style={{ backgroundColor: colors.primarySoft, borderColor: colors.primarySoft }}>
        <Text style={styles.h2}>Dein Tagesziel: {dailyGoal(profile)} kcal</Text>
        {b !== undefined && t !== undefined ? (
          <Text style={[styles.muted, { marginTop: 6 }]}>
            Grundumsatz ca. {Math.round(b)} kcal · Gesamtumsatz ca. {Math.round(t)} kcal
            {'\n'}Vorschlag: {s} kcal{profile.manualGoal ? ' (manuelles Ziel aktiv)' : ''}
          </Text>
        ) : (
          <Text style={[styles.muted, { marginTop: 6 }]}>
            Trage Alter, Größe, Gewicht und Geschlecht ein, um einen Vorschlag zu erhalten. Bis dahin gilt 2000 kcal.
          </Text>
        )}
        <Text style={[styles.muted, { marginTop: 8 }]}>
          Berechnung nach Mifflin-St Jeor – eine Schätzung, kein Messwert. Der Vorschlag liegt nie unter dem Grundumsatz.
        </Text>
      </Card>

      <Card>
        <Text style={[styles.h2, { marginBottom: 8 }]}>Eigenes Ziel (optional)</Text>
        <Text style={[styles.muted, { marginBottom: 10 }]}>
          Z. B. wenn du mit Ärztin, Arzt oder Ernährungsberatung einen Wert vereinbart hast.
        </Text>
        <Field
          label="kcal pro Tag"
          keyboardType="number-pad"
          value={manual}
          placeholder={s ? String(s) : '2000'}
          onChangeText={(v) => {
            setManual(v);
            const n = num(v);
            update({ manualGoal: n && n > 0 ? Math.round(n) : undefined });
          }}
        />
      </Card>

      <Card>
        <Text style={[styles.h2, { marginBottom: 8 }]}>Trinkziel</Text>
        <Text style={[styles.muted, { marginBottom: 10 }]}>
          Als Orientierung gelten für Erwachsene etwa 1,5 Liter Getränke pro Tag; bei Hitze, Fieber oder Bewegung mehr.
          Bei Herz- oder Nierenerkrankungen – oder wenn ärztlich mehr Flüssigkeit empfohlen wurde (z. B. bei
          Kreislaufproblemen) – den Wert bitte ärztlich abstimmen.
        </Text>
        <Field
          label="ml pro Tag"
          keyboardType="number-pad"
          value={water}
          placeholder={String(DEFAULT_WATER_GOAL)}
          onChangeText={(v) => {
            setWater(v);
            const n = num(v);
            update({ waterGoal: n && n > 0 ? Math.round(n) : undefined });
          }}
        />
      </Card>

      <Card>
        <Text style={[styles.h2, { marginBottom: 6 }]}>Gut zu wissen</Text>
        <Text style={[styles.muted, { lineHeight: 19 }]}>
          Die App hilft beim Beobachten und Reflektieren – sie ersetzt keine ärztliche oder ernährungstherapeutische
          Beratung. Bei chronischen Erkrankungen (z. B. Long COVID, ME/CFS), in Schwangerschaft und Stillzeit, bei
          Essstörungen oder Untergewicht bitte Zielwerte fachlich abstimmen. Bei Fatigue und PEM schwankt der
          Energiebedarf; starke Kaloriendefizite können zusätzlich belasten.
        </Text>
      </Card>

      <Button
        title="Alle Mahlzeiten-Einträge löschen"
        variant="secondary"
        onPress={() =>
          confirmDelete(
            'Wirklich alles löschen?',
            'Alle erfassten Mahlzeiten werden entfernt. Das lässt sich nicht rückgängig machen.',
            () => setDiary(() => ({})),
          )
        }
      />
      <Text style={[styles.muted, { textAlign: 'center', marginTop: 12 }]}>
        Alle Daten bleiben nur auf diesem Gerät gespeichert.
      </Text>
    </ScrollView>
  );
}
