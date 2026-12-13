import { useTheme } from '../theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WelcomeScreen } from './WelcomeScreen';
import { APP } from '../content/about';
import appJson from '../../app.json';
import { PrivacyScreen } from './PrivacyScreen';
import { BackupData, buildBackup, exportBackup, parseBackup, pickBackupText, shareText } from '../backup';
import { Button, Card, Chips, Field, Section } from '../components/ui';
import { de, dayTitle, bmr, dailyGoal, DEFAULT_WATER_GOAL, num, suggestedGoal, tdee } from '../calc';
import { confirmDelete, notify } from '../dialog';
import { health, healthUnavailableReason } from '../health';
import {
  DEFAULT_EVENING,
  DEFAULT_PAUSE,
  DEFAULT_REMINDER,
  formatTime,
  reminderSlots,
  remindersSupported,
  requestReminderPermission,
} from '../reminders';
import { Activity, Diary, DrinkReminder, EveningReminder, GoalMode, Profile, Sex } from '../types';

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
  footer,
  top,
  part = 'start',
  onOpenMenu,
  getBackup,
  onRestore,
  getReport,
}: {
  profile: Profile;
  setProfile: (fn: (p: Profile) => Profile) => void;
  setDiary: (fn: (d: Diary) => Diary) => void;
  onHealthConnect: () => void;
  onHealthClear: () => void;
  footer?: React.ReactNode;
  top?: React.ReactNode;
  /** 'start': Startseite mit Zielen · 'menu': Einstellungen und Infos im Menü */
  part?: 'start' | 'menu';
  onOpenMenu?: () => void;
  getBackup?: () => BackupData;
  onRestore?: (d: BackupData) => void;
  getReport?: () => string;
}) {
  const isMenu = part === 'menu';
  const { colors, styles, fs, quiet } = useTheme();
  const [age, setAge] = useState(profile.age?.toString() ?? '');
  const [height, setHeight] = useState(profile.heightCm?.toString() ?? '');
  const [weight, setWeight] = useState(profile.weightKg?.toString() ?? '');
  const [manual, setManual] = useState(profile.manualGoal?.toString() ?? '');
  const [water, setWater] = useState(profile.waterGoal?.toString() ?? '');
  const [showAbout, setShowAbout] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  const shareReport = async () => {
    if (!getReport) return;
    try {
      const r = await shareText(getReport(), 'gutgetan-wochenbericht.txt');
      if (r === 'copied') notify('Kopiert', 'Der Wochenbericht ist in der Zwischenablage – du kannst ihn z. B. in eine Mail einfügen.');
      if (r === 'downloaded') notify('Gespeichert', 'Der Wochenbericht wurde als Textdatei heruntergeladen.');
    } catch {
      notify('Teilen nicht möglich', 'Der Bericht konnte nicht geteilt werden.');
    }
  };

  const makeBackup = async () => {
    if (!getBackup) return;
    try {
      const ok = await exportBackup(buildBackup(getBackup()));
      if (!ok) notify('Teilen nicht möglich', 'Auf diesem Gerät kann die Sicherungsdatei nicht geteilt werden.');
    } catch {
      notify('Sicherung fehlgeschlagen', 'Die Sicherungsdatei konnte nicht erstellt werden.');
    }
  };

  const restoreBackup = async () => {
    if (!onRestore) return;
    try {
      const text = await pickBackupText();
      if (text === null) return;
      const { data, exportedAt } = parseBackup(text);
      const days = Object.keys(data.logs).length + Object.keys(data.diary).length;
      const when = exportedAt ? new Date(exportedAt).toLocaleDateString('de-DE') : 'unbekannt';
      confirmDelete(
        'Sicherung einlesen?',
        `Sicherung vom ${when}. Alle aktuellen Einträge und Einstellungen auf diesem Gerät werden dadurch ersetzt.`,
        () => {
          onRestore(data);
          notify('Fertig', days ? 'Deine Daten wurden wiederhergestellt.' : 'Die Sicherung wurde eingelesen (sie enthielt keine Tageseinträge).');
        },
        'Ersetzen',
      );
    } catch (e) {
      notify('Einlesen nicht möglich', e instanceof Error ? e.message : 'Die Datei konnte nicht gelesen werden.');
    }
  };

  const menuRow = (icon: React.ComponentProps<typeof Ionicons>['name'], title: string, sub: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.card, styles.row, { gap: 12, opacity: pressed ? 0.7 : 1 }]}
    >
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.text, { fontWeight: '700' }]}>{title}</Text>
        <Text style={styles.muted}>{sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
  const reminder: DrinkReminder = { ...DEFAULT_REMINDER, ...profile.drinkReminder };
  const slots = reminderSlots(reminder);
  const evening: EveningReminder = { ...DEFAULT_EVENING, ...profile.eveningReminder };
  const setEvening = (patch: Partial<EveningReminder>) =>
    setProfile((p) => ({ ...p, eveningReminder: { ...DEFAULT_EVENING, ...p.eveningReminder, ...patch } }));
  const pause: DrinkReminder = { ...DEFAULT_PAUSE, ...profile.pauseReminder };
  const pauseSlots = reminderSlots(pause);
  const setPause = (patch: Partial<DrinkReminder>) =>
    setProfile((p) => ({ ...p, pauseReminder: { ...DEFAULT_PAUSE, ...p.pauseReminder, ...patch } }));
  const setReminder = (patch: Partial<DrinkReminder>) =>
    setProfile((p) => ({ ...p, drinkReminder: { ...DEFAULT_REMINDER, ...p.drinkReminder, ...patch } }));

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
  const bmi =
    profile.heightCm && profile.weightKg && profile.heightCm > 100 && profile.weightKg > 25
      ? profile.weightKg / (profile.heightCm / 100) ** 2
      : undefined;
  // Einteilung der WHO für Erwachsene
  const bmiInfo =
    bmi === undefined || (profile.age ?? 30) < 18
      ? undefined
      : bmi < 18.5
        ? { label: 'unter 18,5 (WHO: Untergewicht)' }
        : bmi < 25
          ? { label: '18,5–24,9 (WHO: Normalgewicht)' }
          : bmi < 30
            ? { label: '25–29,9 (WHO: Übergewicht)' }
            : { label: 'ab 30 (WHO: Adipositas)' };
  const activityHint = ACTIVITY.find((a) => a.value === profile.activity)?.hint;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      {!isMenu && (
        <>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={[styles.row, { gap: 12, flex: 1 }]}>
          <Image
            source={require('../../assets/icon.png')}
            style={{ width: 48, height: 48, borderRadius: 12 }}
            accessibilityIgnoresInvertColors
            accessible={false}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.h1, { marginBottom: 0 }]} accessibilityRole="header">{APP.name}</Text>
            <Text style={{ color: colors.primary, fontWeight: '600', fontSize: fs(14) }}>{APP.tagline}</Text>
          </View>
        </View>
        {onOpenMenu && (
          <Pressable
            onPress={onOpenMenu}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Menü: Darstellung, Erinnerungen und mehr"
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Ionicons name="menu" size={24} color={colors.text} />
          </Pressable>
        )}
      </View>
      <Text style={[styles.muted, { marginTop: 10, marginBottom: 4 }]}>{dayTitle(new Date()).subtitle}</Text>

      {top && (
        <>
          <Section title="Heute" />
          {top}
        </>
      )}
      <Section title="Ziele" />
      <Card title="Angaben" icon="person">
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
        {bmi !== undefined && (
          <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.accentSoft, marginBottom: 12 }}>
            <View style={[styles.row, { alignItems: 'baseline', gap: 8 }]}>
              <Text style={[styles.muted, { fontWeight: '700' }]}>BMI</Text>
              <Text style={{ fontSize: fs(24), fontWeight: '800', color: colors.text }}>{de(bmi, 1)}</Text>
              {bmiInfo && <Text style={[styles.text, { flex: 1 }]}>{bmiInfo.label}</Text>}
            </View>
            {/* Skala 15–40 mit den WHO-Grenzen 18,5 · 25 · 30 – bewusst ohne Ampelfarben */}
            <View style={{ marginTop: 10, height: 8, borderRadius: 4, flexDirection: 'row', overflow: 'hidden', gap: 2 }}>
              {[
                [15, 18.5],
                [18.5, 25],
                [25, 30],
                [30, 40],
              ].map(([a, b2], i) => (
                <View key={i} style={{ flex: b2 - a, backgroundColor: colors.accent, opacity: 0.25 + i * 0.12 }} />
              ))}
            </View>
            <View style={{ height: 14 }}>
              <View
                style={{
                  position: 'absolute',
                  left: `${Math.max(0, Math.min(100, ((bmi - 15) / 25) * 100))}%`,
                  marginLeft: -6,
                  top: -11,
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: colors.text,
                  borderWidth: 2,
                  borderColor: colors.card,
                }}
              />
            </View>
            <Text style={[styles.muted, { lineHeight: fs(18) }]}>
              {(profile.age ?? 30) < 18
                ? 'Für Kinder und Jugendliche gilt der BMI so nicht – dort werden Alters-Perzentilen verwendet.'
                : 'Der BMI ist nur ein grober Richtwert: Er unterscheidet nicht zwischen Muskeln und Fett und sagt nichts über die Gesundheit eines einzelnen Menschen. Bei älteren Menschen und chronischen Erkrankungen bitte fachlich einordnen.'}
            </Text>
          </View>
        )}
        <Text style={styles.label}>Aktivität im Alltag</Text>
        <Chips<Activity>
          options={ACTIVITY.map((a) => ({ value: a.value, label: a.label }))}
          value={profile.activity}
          onChange={(activity) => update({ activity })}
        />
        {activityHint && <Text style={[styles.muted, { marginTop: -4, marginBottom: 12 }]}>{activityHint}</Text>}
        {!quiet && (
          <>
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
          </>
        )}
      </Card>

      {!quiet && (
        <>
      <Card title="Dein Tagesziel" icon="flag" accent="gold">
        <Text style={styles.h2}>{dailyGoal(profile)} kcal</Text>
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

      <Card title="Eigenes Ziel (optional)" icon="create">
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
        </>
      )}

      <Card title="Trinkziel" icon="water">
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
          {footer}
        </>
      )}

      {isMenu && (
        <>
      <Section title="Allgemein" />
      <Card title="Darstellung" icon="contrast">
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

      <Card title="Schriftgröße" icon="text">
        <Chips<1 | 1.15 | 1.3>
          options={[
            { value: 1, label: 'Normal' },
            { value: 1.15, label: 'Groß' },
            { value: 1.3, label: 'Sehr groß' },
          ]}
          value={profile.fontScale ?? 1}
          onChange={(fontScale) => update({ fontScale })}
        />
        <Text style={[styles.muted, { marginTop: -4 }]}>
          Größere Schrift kann bei Brain Fog und müden Augen entlasten. Zusätzlich gilt die Textgröße deines Handys.
        </Text>
      </Card>

      <Card
        title="Ruhiger Modus"
        icon="leaf"
        right={
          <Switch
            value={!!profile.quiet}
            onValueChange={(quiet) => update({ quiet })}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={Platform.OS !== 'ios' ? (profile.quiet ? colors.onPrimary : colors.card) : undefined}
            ios_backgroundColor={colors.border}
            accessibilityLabel="Ruhiger Modus"
          />
        }
      >
        <Text style={styles.muted}>
          {profile.quiet
            ? 'Kalorienzahlen und Kalorienziele sind ausgeblendet. Mahlzeiten, Trinken, Befinden und Pacing bleiben wie gewohnt.'
            : 'Blendet Kalorienzahlen und Kalorienziele aus – für alle, die vor allem Befinden, Energie und Pacing festhalten möchten oder sich von Zahlen unter Druck gesetzt fühlen.'}
        </Text>
      </Card>


      <Card
        title="Gesundheitsdaten"
        icon="heart"
        right={
          health ? (
            <Switch
              value={!!profile.healthEnabled}
              onValueChange={(on) => {
                if (on) onHealthConnect();
                else
                  confirmDelete(
                    'Verknüpfung ausschalten?',
                    'Gutgetan liest dann keine Gesundheitsdaten mehr. Die bereits übernommenen Werte werden aus der App gelöscht. Deine Einträge zu Energie, Befinden und Mahlzeiten bleiben erhalten.',
                    () => {
                      setProfile((p) => ({ ...p, healthEnabled: false }));
                      onHealthClear();
                    },
                  );
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={Platform.OS !== 'ios' ? (profile.healthEnabled ? colors.onPrimary : colors.card) : undefined}
              ios_backgroundColor={colors.border}
              accessibilityLabel="Gesundheitsdaten verknüpfen"
            />
          ) : undefined
        }
      >
        {health && (
          <Text style={[styles.text, { fontWeight: '600' }]}>
            {profile.healthEnabled ? `Verbunden mit ${health.sourceName}` : `Mit ${health.sourceName} verknüpfen`}
          </Text>
        )}
        {!health ? (
          <Text style={styles.muted}>{healthUnavailableReason}</Text>
        ) : (
          <>
            <Text style={[styles.muted, { marginTop: 10, lineHeight: fs(19) }]}>
              Freiwillig und nur lesend: Schritte, Puls, Ruhepuls und Schlafdauer der letzten 14 Tage. Die Daten bleiben
              auf diesem Gerät. Welche Werte erlaubt sind, entscheidest du bei der Abfrage des Handys.
            </Text>
            <View
              style={{
                flexDirection: 'row',
                gap: 8,
                marginTop: 12,
                padding: 12,
                borderRadius: 10,
                backgroundColor: colors.primarySoft,
              }}
            >
              <Ionicons name="information-circle-outline" size={18} color={colors.primary} style={{ marginTop: 1 }} />
              <Text style={[styles.muted, { flex: 1, lineHeight: fs(19) }]}>
                Ausschalten stoppt das Lesen in Gutgetan. Die Freigabe im Handy entziehst du zusätzlich hier:{'\n'}
                {Platform.OS === 'ios'
                  ? 'Einstellungen › Apps › Health › Datenzugriff & Geräte › Gutgetan (je nach iOS-Version leicht anders benannt).'
                  : 'Health Connect öffnen › App-Berechtigungen › Gutgetan.'}
              </Text>
            </View>
            {health.openSettings && (
              <Text
                onPress={() => health!.openSettings!()}
                accessibilityRole="button"
                style={{ color: colors.primary, fontWeight: '600', marginTop: 10 }}
              >
                {health.sourceName} öffnen
              </Text>
            )}
          </>
        )}
      </Card>

      <Section title="Erinnerungen" />
      <Card
        title="Trink-Erinnerung"
        icon="notifications"
        right={
          remindersSupported ? (
            <Switch
              value={!!reminder.enabled}
              onValueChange={async (on) => {
                if (on && !(await requestReminderPermission())) {
                  notify(
                    'Benachrichtigungen nicht erlaubt',
                    'Bitte erlaube Benachrichtigungen für Gutgetan in den Einstellungen des Handys und versuche es dann erneut.',
                  );
                  return;
                }
                setReminder({ enabled: on });
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={Platform.OS !== 'ios' ? (reminder.enabled ? colors.onPrimary : colors.card) : undefined}
              ios_backgroundColor={colors.border}
              accessibilityLabel="Trink-Erinnerung"
            />
          ) : undefined
        }
      >
        {!remindersSupported ? (
          <Text style={styles.muted}>
            Erinnerungen gibt es nur in der App auf iPhone oder Android – nicht in der Web-Version.
          </Text>
        ) : !reminder.enabled ? (
          <Text style={styles.muted}>
            Eine sanfte Benachrichtigung erinnert dich tagsüber ans Trinken. Uhrzeit und Abstand stellst du selbst ein.
          </Text>
        ) : (
          <>
            <Text style={styles.label}>Erinnern alle</Text>
            <Chips<number>
              options={[
                { value: 60, label: '1 Std.' },
                { value: 90, label: '1,5 Std.' },
                { value: 120, label: '2 Std.' },
                { value: 180, label: '3 Std.' },
              ]}
              value={reminder.every}
              onChange={(every) => setReminder({ every })}
            />
            <Text style={styles.label}>Ab</Text>
            <Chips<number>
              options={[7, 8, 9, 10, 11].map((h) => ({ value: h, label: `${h} Uhr` }))}
              value={reminder.from}
              onChange={(from) => setReminder({ from })}
            />
            <Text style={styles.label}>Bis</Text>
            <Chips<number>
              options={[17, 18, 19, 20, 21].map((h) => ({ value: h, label: `${h} Uhr` }))}
              value={reminder.to}
              onChange={(to) => setReminder({ to })}
            />
            <Text style={[styles.text, { fontWeight: '600' }]}>
              {slots.length} {slots.length === 1 ? 'Erinnerung' : 'Erinnerungen'} täglich: {slots.map(formatTime).join(' · ')} Uhr
            </Text>
            <Text style={[styles.muted, { marginTop: 6 }]}>
              Tipp: Bei Reizempfindlichkeit lieber seltener erinnern lassen. Ton und Vibration stellst du in den
              Mitteilungs-Einstellungen des Handys ein.
            </Text>
          </>
        )}
      </Card>

      <Card
        title="Abend-Check-in"
        icon="moon"
        right={
          remindersSupported ? (
            <Switch
              value={!!evening.enabled}
              onValueChange={async (on) => {
                if (on && !(await requestReminderPermission())) {
                  notify(
                    'Benachrichtigungen nicht erlaubt',
                    'Bitte erlaube Benachrichtigungen für Gutgetan in den Einstellungen des Handys und versuche es dann erneut.',
                  );
                  return;
                }
                setEvening({ enabled: on });
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={Platform.OS !== 'ios' ? (evening.enabled ? colors.onPrimary : colors.card) : undefined}
              ios_backgroundColor={colors.border}
              accessibilityLabel="Abend-Check-in"
            />
          ) : undefined
        }
      >
        {!remindersSupported ? (
          <Text style={styles.muted}>
            Erinnerungen gibt es nur in der App auf iPhone oder Android – nicht in der Web-Version.
          </Text>
        ) : !evening.enabled ? (
          <Text style={styles.muted}>
            Einmal am Abend eine freundliche Erinnerung, kurz festzuhalten, wie dein Tag war. Ein Tipp darauf öffnet
            direkt das Befinden.
          </Text>
        ) : (
          <>
            <Text style={styles.label}>Uhrzeit</Text>
            <Chips<number>
              options={[18, 19, 20, 21, 22].map((h) => ({ value: h, label: `${h} Uhr` }))}
              value={evening.hour}
              onChange={(hour) => setEvening({ hour })}
            />
            <Text style={[styles.muted, { marginTop: -4 }]}>
              Täglich um {evening.hour}:00 Uhr. Wer an einem Tag keine Kraft hat, lässt es einfach – das ist völlig in
              Ordnung.
            </Text>
          </>
        )}
      </Card>

      <Card
        title="Pausen-Erinnerung"
        icon="pause-circle"
        right={
          remindersSupported ? (
            <Switch
              value={!!pause.enabled}
              onValueChange={async (on) => {
                if (on && !(await requestReminderPermission())) {
                  notify(
                    'Benachrichtigungen nicht erlaubt',
                    'Bitte erlaube Benachrichtigungen für Gutgetan in den Einstellungen des Handys und versuche es dann erneut.',
                  );
                  return;
                }
                setPause({ enabled: on });
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={Platform.OS !== 'ios' ? (pause.enabled ? colors.onPrimary : colors.card) : undefined}
              ios_backgroundColor={colors.border}
              accessibilityLabel="Pausen-Erinnerung"
            />
          ) : undefined
        }
      >
        {!remindersSupported ? (
          <Text style={styles.muted}>
            Erinnerungen gibt es nur in der App auf iPhone oder Android – nicht in der Web-Version.
          </Text>
        ) : !pause.enabled ? (
          <Text style={styles.muted}>
            Eine leise Erinnerung an bewusste Ruhepausen – damit die Pause kommt, bevor die Energie aufgebraucht ist.
          </Text>
        ) : (
          <>
            <Text style={styles.label}>Erinnern alle</Text>
            <Chips<number>
              options={[
                { value: 90, label: '1,5 Std.' },
                { value: 120, label: '2 Std.' },
                { value: 180, label: '3 Std.' },
                { value: 240, label: '4 Std.' },
              ]}
              value={pause.every}
              onChange={(every) => setPause({ every })}
            />
            <Text style={styles.label}>Ab</Text>
            <Chips<number>
              options={[8, 9, 10, 11, 12].map((h) => ({ value: h, label: `${h} Uhr` }))}
              value={pause.from}
              onChange={(from) => setPause({ from })}
            />
            <Text style={styles.label}>Bis</Text>
            <Chips<number>
              options={[15, 16, 17, 18, 19].map((h) => ({ value: h, label: `${h} Uhr` }))}
              value={pause.to}
              onChange={(to) => setPause({ to })}
            />
            <Text style={[styles.text, { fontWeight: '600' }]}>
              {pauseSlots.length} {pauseSlots.length === 1 ? 'Erinnerung' : 'Erinnerungen'} täglich: {pauseSlots.map(formatTime).join(' · ')} Uhr
            </Text>
          </>
        )}
      </Card>

      <Section title="Meine Daten" />
      {getReport && menuRow('share-outline', 'Wochenbericht teilen', 'Die letzten 7 Tage als Text – z. B. für das Arztgespräch', shareReport)}
      {getBackup && menuRow('download-outline', 'Sicherung erstellen', 'Alle Daten als Datei speichern oder auf ein neues Handy übertragen', makeBackup)}
      {onRestore && menuRow('push-outline', 'Sicherung einlesen', 'Daten aus einer Gutgetan-Sicherungsdatei wiederherstellen', restoreBackup)}
      <Text style={[styles.muted, { marginBottom: 12, lineHeight: fs(19) }]}>
        Die Sicherungsdatei enthält Gesundheitsdaten. Bewahre sie gut auf und gib sie nur an Menschen oder Dienste
        weiter, denen du vertraust.
      </Text>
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

      <Section title="Info" />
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

      <Card title="Gut zu wissen" icon="information-circle">
        <Text style={[styles.muted, { lineHeight: fs(19) }]}>
          Die App hilft beim Beobachten und Reflektieren – sie ersetzt keine ärztliche oder ernährungstherapeutische
          Beratung. Bei chronischen Erkrankungen (z. B. Long COVID, ME/CFS), in Schwangerschaft und Stillzeit, bei
          Essstörungen oder Untergewicht bitte Zielwerte fachlich abstimmen. Bei Fatigue und PEM schwankt der
          Energiebedarf; starke Kaloriendefizite können zusätzlich belasten.
        </Text>
      </Card>

      {menuRow('shield-checkmark-outline', 'Datenschutzerklärung', 'Welche Daten die App verarbeitet – und welche nicht', () => setShowPrivacy(true))}
      <Modal visible={showPrivacy} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowPrivacy(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
          <PrivacyScreen onClose={() => setShowPrivacy(false)} />
        </SafeAreaView>
      </Modal>

      <View style={{ alignItems: 'center', marginTop: 24, gap: 6 }}>
        <Image
          source={require('../../assets/icon.png')}
          style={{ width: 56, height: 56, borderRadius: 14 }}
          accessibilityIgnoresInvertColors
          accessible={false}
        />
        <Text style={[styles.text, { fontWeight: '700' }]}>
          {APP.name} · {APP.tagline}
        </Text>
        <Text style={styles.muted}>Version {appJson.expo.version}</Text>
        <Text style={[styles.muted, { textAlign: 'center' }]}>Alle Daten bleiben nur auf diesem Gerät gespeichert.</Text>
      </View>
        </>
      )}
    </ScrollView>
  );
}
