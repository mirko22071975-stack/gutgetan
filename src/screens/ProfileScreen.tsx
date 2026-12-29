import { useTheme } from '../theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, ScrollViewInstance, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WelcomeScreenB as WelcomeScreen } from './WelcomeScreenB';
import { APP } from '../content/about';
import appJson from '../../app.json';
import { PrivacyScreen } from './PrivacyScreen';
import { FEEDBACK_EMAIL, MailKind } from '../feedback';
import { FeedbackSheet } from '../components/FeedbackSheet';
import { ANALYTICS_AVAILABLE } from '../analytics';
import { runBackup } from '../components/BackupHint';
import { CollapsibleCard } from '../components/Observations';
import { BackupData, buildBackup, exportBackup, parseBackup, pickBackupText, shareReport as shareReportText } from '../backup';
import { Button, Card, Chips, Field, Section } from '../components/ui';
import { de, dayTitle, bmi as calcBmi, bmr, dailyGoal, DEFAULT_WATER_GOAL, noDeficit, num, suggestedGoal, tdee } from '../calc';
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
import { PauseTimerCard } from '../components/PauseTimerCard';
import { WidgetCard } from '../components/WidgetCard';
import { WatchGuideCard } from '../components/WatchGuideCard';
import { LANGUAGES, Lang, getLang, locale, t, tk } from '../i18n';
import { useTabSpace } from '../tabSpace';

const ACTIVITY: { value: Activity; label: string; hint: string }[] = [
  { value: 1.2, label: tk("Kaum aktiv"), hint: tk("überwiegend sitzend/liegend, wenig Bewegung") },
  { value: 1.375, label: tk("Leicht aktiv"), hint: tk("Alltagsbewegung, gelegentlich Spaziergänge") },
  { value: 1.55, label: tk("Mäßig aktiv"), hint: tk("regelmäßig Bewegung oder stehende Tätigkeit") },
  { value: 1.725, label: tk("Sehr aktiv"), hint: tk("körperliche Arbeit oder viel Sport") },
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
  focus,
  onOpenDoctor,
  onDeleteAll,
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
  /** beim Öffnen direkt zu diesem Bereich springen */
  focus?: 'reminders';
  /** „Arztgespräch vorbereiten“ öffnen */
  onOpenDoctor?: () => void;
  /** alle Einträge und persönlichen Angaben löschen */
  onDeleteAll?: () => void;
}) {
  const isMenu = part === 'menu';
  const { colors, styles, fs, quiet } = useTheme();
  const tabSpace = useTabSpace();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const jumped = useRef(false);
  const [age, setAge] = useState(profile.age?.toString() ?? '');
  const [height, setHeight] = useState(profile.heightCm?.toString() ?? '');
  const [weight, setWeight] = useState(profile.weightKg?.toString() ?? '');
  const [manual, setManual] = useState(profile.manualGoal?.toString() ?? '');
  const [water, setWater] = useState(profile.waterGoal?.toString() ?? '');
  const [showAbout, setShowAbout] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  const shareReport = async () => {
    if (!getReport) return;
    await shareReportText(getReport());
  };

  const makeBackup = async () => {
    if (!getBackup) return;
    await runBackup(getBackup, setProfile);
  };

  const restoreBackup = async () => {
    if (!onRestore) return;
    try {
      const text = await pickBackupText();
      if (text === null) return;
      const { data, exportedAt } = parseBackup(text);
      const days = Object.keys(data.logs).length + Object.keys(data.diary).length;
      const when = exportedAt ? new Date(exportedAt).toLocaleDateString(locale()) : t('unbekannt');
      confirmDelete(
        t("Sicherung einlesen?"),
        t("Sicherung vom {0}. Alle aktuellen Einträge und Einstellungen auf diesem Gerät werden dadurch ersetzt.", when),
        () => {
          onRestore(data);
          notify(t("Fertig"), days ? t("Deine Daten wurden wiederhergestellt.") : t("Die Sicherung wurde eingelesen (sie enthielt keine Tageseinträge)."));
        },
        t("Ersetzen"),
      );
    } catch (e) {
      notify(t("Einlesen nicht möglich"), e instanceof Error ? e.message : t("Die Datei konnte nicht gelesen werden."));
    }
  };

  const [mailSheet, setMailSheet] = useState<MailKind | null>(null);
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
  const it = tdee(profile);
  const s = suggestedGoal(profile);
  const bmi = calcBmi(profile);
  const deficitOff = noDeficit(profile);
  // Einteilung der WHO für Erwachsene
  const bmiInfo =
    bmi === undefined || (profile.age ?? 30) < 18
      ? undefined
      : bmi < 18.5
        ? { label: t("unter 18,5 (WHO: Untergewicht)") }
        : bmi < 25
          ? { label: t("18,5–24,9 (WHO: Normalgewicht)") }
          : bmi < 30
            ? { label: t("25–29,9 (WHO: Übergewicht)") }
            : { label: t("ab 30 (WHO: Adipositas)") };
  const activityHint = ACTIVITY.find((a) => a.value === profile.activity)?.hint;
  const sexLabel = profile.sex === 'w' ? t('weiblich') : profile.sex === 'm' ? t("männlich") : profile.sex === 'd' ? t("divers / k. A.") : undefined;
  const goalModeLabel = { halten: t("Gewicht halten"), reduzieren: t("Sanft reduzieren"), aufbauen: t("Sanft aufbauen") }[profile.goalMode];
  const angabenParts = [
    sexLabel,
    profile.age ? t("{0} Jahre", profile.age) : undefined,
    profile.heightCm ? `${profile.heightCm} cm` : undefined,
    profile.weightKg ? `${de(profile.weightKg, 1)} kg` : undefined,
  ].filter(Boolean) as string[];
  const angabenSummary = angabenParts.length
    ? [...angabenParts, t(ACTIVITY.find((a) => a.value === profile.activity)?.label ?? ''), quiet ? '' : goalModeLabel].filter(Boolean).join(' · ')
    : undefined;

  return (
    <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, paddingBottom: 32 + (isMenu ? 0 : tabSpace) }} keyboardShouldPersistTaps="handled">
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
            <Text style={{ color: colors.primary, fontWeight: '600', fontSize: fs(14) }}>{t(APP.tagline)}</Text>
          </View>
        </View>
        {onOpenMenu && (
          <Pressable
            onPress={onOpenMenu}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t("Menü: Darstellung, Erinnerungen und mehr")}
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
          <Section title={t("Heute")} />
          {top}
        </>
      )}
      <Section title={t("Meine Ziele")} />
      <CollapsibleCard
        title={t("Meine Angaben")}
        icon="person"
        summary={angabenSummary}
        summaryIcon="person-circle-outline"
        emptyLabel={t("Antippen zum Eintragen – für einen persönlichen Vorschlag")}
      >
        <Text style={styles.label}>{t("Geschlecht (für die Formel)")}</Text>
        <Chips<Sex>
          options={[
            { value: 'w', label: t('weiblich') },
            { value: 'm', label: t("männlich") },
            { value: 'd', label: t("divers / k. A.") },
          ]}
          value={profile.sex}
          onChange={(sex) => update({ sex })}
        />
        <View style={[styles.row, { gap: 8 }]}>
          <Field label={t("Alter")} keyboardType="number-pad" value={age} onChangeText={(v) => { setAge(v); update({ age: num(v) }); }} />
          <Field label={t("Größe (cm)")} keyboardType="number-pad" value={height} onChangeText={(v) => { setHeight(v); update({ heightCm: num(v) }); }} />
          <Field label={t("Gewicht (kg)")} keyboardType="decimal-pad" value={weight} onChangeText={(v) => { setWeight(v); update({ weightKg: num(v) }); }} />
        </View>
        {bmi !== undefined && (
          <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.accentSoft, marginBottom: 12 }}>
            <View style={[styles.row, { alignItems: 'baseline', gap: 8 }]}>
              <Text style={[styles.muted, { fontWeight: '700' }]}>{t("BMI")}</Text>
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
                ? t("Für Kinder und Jugendliche gilt der BMI so nicht – dort werden Alters-Perzentilen verwendet.")
                : t("Der BMI ist nur ein grober Richtwert: Er unterscheidet nicht zwischen Muskeln und Fett und sagt nichts über die Gesundheit eines einzelnen Menschen. Bei älteren Menschen und chronischen Erkrankungen bitte fachlich einordnen.")}
            </Text>
          </View>
        )}
        <Text style={styles.label}>{t("Aktivität im Alltag")}</Text>
        <Chips<Activity>
          options={ACTIVITY.map((a) => ({ value: a.value, label: t(a.label) }))}
          value={profile.activity}
          onChange={(activity) => update({ activity })}
        />
        {activityHint && <Text style={[styles.muted, { marginTop: -4, marginBottom: 12 }]}>{t(activityHint)}</Text>}
        {!quiet && (
          <>
        <Text style={styles.label}>{t("Ziel")}</Text>
        <Chips<GoalMode>
          options={[
            { value: 'halten', label: t("Gewicht halten") },
            { value: 'reduzieren', label: t("Sanft reduzieren"), disabled: deficitOff },
            { value: 'aufbauen', label: t("Sanft aufbauen") },
          ]}
          value={profile.goalMode}
          onChange={(goalMode) => update({ goalMode })}
        />
        {deficitOff && profile.goalMode === 'reduzieren' && (
          <Text style={[styles.muted, { marginTop: -4, marginBottom: 12 }]}>
            {t("Bei deinen Angaben schlägt Gutgetan kein Kaloriendefizit vor. Sprich dein Ziel am besten mit deiner Ärztin, deinem Arzt oder einer Ernährungsfachkraft ab.")}
          </Text>
        )}
          </>
        )}
      </CollapsibleCard>

      {!quiet && (
      <CollapsibleCard
        title={t("Kalorienziel")}
        icon="flag"
        tint={colors.gold}
        summaryIcon="flag-outline"
        summary={t("{0} kcal pro Tag", dailyGoal(profile)) + ' · ' + (profile.manualGoal ? t("eigenes Ziel") : s ? t("Vorschlag aus deinen Angaben") : t("Standardwert, bis deine Angaben eingetragen sind"))}
        emptyLabel=""
      >
        <Text style={styles.h2}>{t("{0} kcal", dailyGoal(profile))}</Text>
        {b !== undefined && it !== undefined ? (
          <Text style={[styles.muted, { marginTop: 6 }]}>
            {t("Grundumsatz ca. {0} kcal · Gesamtumsatz ca. {1} kcal\nVorschlag: {2} kcal{3}", Math.round(b), Math.round(it), s, profile.manualGoal ? t(" (manuelles Ziel aktiv)") : '')}
          </Text>
        ) : (
          <Text style={[styles.muted, { marginTop: 6 }]}>
            {t("Trage Alter, Größe, Gewicht und Geschlecht ein, um einen Vorschlag zu erhalten. Bis dahin gilt 2000 kcal.")}
          </Text>
        )}
        <Text style={[styles.muted, { marginTop: 8 }]}>
          {t("Berechnung nach Mifflin-St Jeor – eine Schätzung, kein Messwert. Der Vorschlag liegt nie unter dem Grundumsatz.")}
        </Text>
        <Text style={[styles.label, { marginTop: 14 }]}>{t("Eigenes Ziel (optional)")}</Text>
        <Text style={[styles.muted, { marginBottom: 10 }]}>
          {t("Z. B. wenn du mit Ärztin, Arzt oder Ernährungsberatung einen Wert vereinbart hast.")}
        </Text>
        <Field
          label={t("kcal pro Tag")}
          keyboardType="number-pad"
          value={manual}
          placeholder={s ? String(s) : '2000'}
          onChangeText={(v) => {
            setManual(v);
            const n = num(v);
            update({ manualGoal: n && n > 0 ? Math.round(n) : undefined });
          }}
        />
      </CollapsibleCard>
      )}

      <CollapsibleCard
        title={t("Trinkziel")}
        icon="water"
        summaryIcon="water-outline"
        summary={t("{0} l pro Tag", ((profile.waterGoal ?? DEFAULT_WATER_GOAL) / 1000).toLocaleString(locale(), { maximumFractionDigits: 2 })) + (profile.waterGoal ? '' : ' · ' + t("Standardwert"))}
        emptyLabel=""
      >
        <Text style={[styles.muted, { marginBottom: 10 }]}>
          {t("Als Orientierung gelten für Erwachsene etwa 1,5 Liter Getränke pro Tag; bei Hitze, Fieber oder Bewegung mehr. Bei Herz- oder Nierenerkrankungen – oder wenn ärztlich mehr Flüssigkeit empfohlen wurde (z. B. bei Kreislaufproblemen) – den Wert bitte ärztlich abstimmen.")}
        </Text>
        <Field
          label={t("ml pro Tag")}
          keyboardType="number-pad"
          value={water}
          placeholder={String(DEFAULT_WATER_GOAL)}
          onChangeText={(v) => {
            setWater(v);
            const n = num(v);
            update({ waterGoal: n && n > 0 ? Math.round(n) : undefined });
          }}
        />
      </CollapsibleCard>
          {footer}
        </>
      )}

      {isMenu && (
        <>
      <Section title={t("Allgemein")} />
      <Card title="Sprache · Language · Мова · Язык" icon="language">
        <Chips<Lang>
          options={LANGUAGES}
          value={getLang()}
          onChange={(language) => update({ language })}
        />
        <Text style={[styles.muted, { marginTop: -4, lineHeight: fs(18) }]}>
          {t("Die Übersetzungen ins Englische, Ukrainische und Russische sind neu. Die schnelle Texteingabe erkennt bisher nur deutsche Begriffe.")}
        </Text>
      </Card>

      <Card title={t("Darstellung")} icon="contrast">
        <Chips<'system' | 'light' | 'dark'>
          options={[
            { value: 'system', label: t("Wie iPhone/Android") },
            { value: 'light', label: t("Hell") },
            { value: 'dark', label: t("Dunkel") },
          ]}
          value={profile.themeMode ?? 'system'}
          onChange={(themeMode) => update({ themeMode })}
        />
        <Text style={[styles.muted, { marginTop: -4 }]}>
          {t("Der dunkle Modus ist angenehmer bei Lichtempfindlichkeit und abends.")}
        </Text>
      </Card>

      <Card title={t("Schriftgröße")} icon="text">
        <Chips<1 | 1.15 | 1.3>
          options={[
            { value: 1, label: t("Normal") },
            { value: 1.15, label: t("Groß") },
            { value: 1.3, label: t("Sehr groß") },
          ]}
          value={profile.fontScale ?? 1}
          onChange={(fontScale) => update({ fontScale })}
        />
        <Text style={[styles.muted, { marginTop: -4 }]}>
          {t("Größere Schrift kann bei Brain Fog und müden Augen entlasten. Zusätzlich gilt die Textgröße deines Handys.")}
        </Text>
      </Card>

      <Card
        title={t("Ruhiger Modus")}
        icon="leaf"
        right={
          <Switch
            value={!!profile.quiet}
            onValueChange={(quiet) => update({ quiet })}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={Platform.OS !== 'ios' ? (profile.quiet ? colors.onPrimary : colors.card) : undefined}
            ios_backgroundColor={colors.border}
            accessibilityLabel={t("Ruhiger Modus")}
          />
        }
      >
        <Text style={styles.muted}>
          {profile.quiet
            ? t("Kalorienzahlen und Kalorienziele sind ausgeblendet. Mahlzeiten, Trinken, Befinden und Pacing bleiben wie gewohnt.")
            : t("Blendet Kalorienzahlen und Kalorienziele aus – für alle, die vor allem Befinden, Energie und Pacing festhalten möchten oder sich von Zahlen unter Druck gesetzt fühlen.")}
        </Text>
      </Card>


      <Card
        title={t("Gesundheitsdaten")}
        icon="heart"
        right={
          health ? (
            <Switch
              value={!!profile.healthEnabled}
              onValueChange={(on) => {
                if (on) onHealthConnect();
                else
                  confirmDelete(
                    t("Verknüpfung ausschalten?"),
                    t("Gutgetan liest dann keine Gesundheitsdaten mehr. Die bereits übernommenen Werte werden aus der App gelöscht. Deine Einträge zu Energie, Befinden und Mahlzeiten bleiben erhalten."),
                    () => {
                      setProfile((p) => ({ ...p, healthEnabled: false }));
                      onHealthClear();
                    },
                  );
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={Platform.OS !== 'ios' ? (profile.healthEnabled ? colors.onPrimary : colors.card) : undefined}
              ios_backgroundColor={colors.border}
              accessibilityLabel={t("Gesundheitsdaten verknüpfen")}
            />
          ) : undefined
        }
      >
        {health && (
          <Text style={[styles.text, { fontWeight: '600' }]}>
            {profile.healthEnabled ? t("Verbunden mit {0}", health.sourceName) : t("Mit {0} verknüpfen", health.sourceName)}
          </Text>
        )}
        {!health ? (
          <Text style={styles.muted}>{t(healthUnavailableReason)}</Text>
        ) : (
          <>
            <Text style={[styles.muted, { marginTop: 10, lineHeight: fs(19) }]}>
              {t("Freiwillig und nur lesend: Schritte, Puls, Ruhepuls und Schlafdauer der letzten 14 Tage. Die Daten bleiben auf diesem Gerät. Welche Werte erlaubt sind, entscheidest du bei der Abfrage des Handys.")}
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
                {t("Ausschalten stoppt das Lesen in Gutgetan. Die Freigabe im Handy entziehst du zusätzlich hier:\n{0}", Platform.OS === 'ios'
                  ? t("Einstellungen › Apps › Health › Datenzugriff & Geräte › Gutgetan (je nach iOS-Version leicht anders benannt).")
                  : t("Health Connect öffnen › App-Berechtigungen › Gutgetan."))}
              </Text>
            </View>
            {health.openSettings && (
              <Text
                onPress={() => health!.openSettings!()}
                accessibilityRole="button"
                style={{ color: colors.primary, fontWeight: '600', marginTop: 10 }}
              >
                {t("{0} öffnen", health.sourceName)}
              </Text>
            )}
          </>
        )}
      </Card>

      <View
        onLayout={(e) => {
          if (focus !== 'reminders' || jumped.current) return;
          jumped.current = true;
          const y = Math.max(0, e.nativeEvent.layout.y - 8);
          setTimeout(() => scrollRef.current?.scrollTo({ y, animated: true }), 250);
        }}
      >
        <Section title={t("Erinnerungen")} />
      </View>
      <Card
        title={t("Trink-Erinnerung")}
        icon="notifications"
        right={
          remindersSupported ? (
            <Switch
              value={!!reminder.enabled}
              onValueChange={async (on) => {
                if (on && !(await requestReminderPermission())) {
                  notify(
                    t("Benachrichtigungen nicht erlaubt"),
                    t("Bitte erlaube Benachrichtigungen für Gutgetan in den Einstellungen des Handys und versuche es dann erneut."),
                  );
                  return;
                }
                setReminder({ enabled: on });
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={Platform.OS !== 'ios' ? (reminder.enabled ? colors.onPrimary : colors.card) : undefined}
              ios_backgroundColor={colors.border}
              accessibilityLabel={t("Trink-Erinnerung")}
            />
          ) : undefined
        }
      >
        {!remindersSupported ? (
          <Text style={styles.muted}>
            {t("Erinnerungen gibt es nur in der App auf iPhone oder Android – nicht in der Web-Version.")}
          </Text>
        ) : !reminder.enabled ? (
          <Text style={styles.muted}>
            {t("Eine sanfte Benachrichtigung erinnert dich tagsüber ans Trinken. Uhrzeit und Abstand stellst du selbst ein.")}
          </Text>
        ) : (
          <>
            <Text style={styles.label}>{t("Erinnern alle")}</Text>
            <Chips<number>
              options={[
                { value: 60, label: t("1 Std.") },
                { value: 90, label: t("1,5 Std.") },
                { value: 120, label: t("2 Std.") },
                { value: 180, label: t("3 Std.") },
              ]}
              value={reminder.every}
              onChange={(every) => setReminder({ every })}
            />
            <Text style={styles.label}>{t("Ab")}</Text>
            <Chips<number>
              options={[7, 8, 9, 10, 11].map((h) => ({ value: h, label: t("{0} Uhr", h) }))}
              value={reminder.from}
              onChange={(from) => setReminder({ from })}
            />
            <Text style={styles.label}>{t("Bis")}</Text>
            <Chips<number>
              options={[17, 18, 19, 20, 21].map((h) => ({ value: h, label: t("{0} Uhr", h) }))}
              value={reminder.to}
              onChange={(to) => setReminder({ to })}
            />
            <Text style={[styles.text, { fontWeight: '600' }]}>
              {t("{0} {1} täglich: {2} Uhr", slots.length, slots.length === 1 ? t("Erinnerung") : t("Erinnerungen"), slots.map(formatTime).join(' · '))}
            </Text>
            <Text style={[styles.muted, { marginTop: 6 }]}>
              {t("Tipp: Bei Reizempfindlichkeit lieber seltener erinnern lassen. Ton und Vibration stellst du in den Mitteilungs-Einstellungen des Handys ein.")}
            </Text>
          </>
        )}
      </Card>

      <Card
        title={t("Abend-Check-in")}
        icon="moon"
        right={
          remindersSupported ? (
            <Switch
              value={!!evening.enabled}
              onValueChange={async (on) => {
                if (on && !(await requestReminderPermission())) {
                  notify(
                    t("Benachrichtigungen nicht erlaubt"),
                    t("Bitte erlaube Benachrichtigungen für Gutgetan in den Einstellungen des Handys und versuche es dann erneut."),
                  );
                  return;
                }
                setEvening({ enabled: on });
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={Platform.OS !== 'ios' ? (evening.enabled ? colors.onPrimary : colors.card) : undefined}
              ios_backgroundColor={colors.border}
              accessibilityLabel={t("Abend-Check-in")}
            />
          ) : undefined
        }
      >
        {!remindersSupported ? (
          <Text style={styles.muted}>
            {t("Erinnerungen gibt es nur in der App auf iPhone oder Android – nicht in der Web-Version.")}
          </Text>
        ) : !evening.enabled ? (
          <Text style={styles.muted}>
            {t("Einmal am Abend eine freundliche Erinnerung, kurz festzuhalten, wie dein Tag war. Ein Tipp darauf öffnet direkt das Befinden.")}
          </Text>
        ) : (
          <>
            <Text style={styles.label}>{t("Uhrzeit")}</Text>
            <Chips<number>
              options={[18, 19, 20, 21, 22].map((h) => ({ value: h, label: t("{0} Uhr", h) }))}
              value={evening.hour}
              onChange={(hour) => setEvening({ hour })}
            />
            <Text style={[styles.muted, { marginTop: -4 }]}>
              {t("Täglich um {0}:00 Uhr. Wer an einem Tag keine Kraft hat, lässt es einfach – das ist völlig in Ordnung.", evening.hour)}
            </Text>
            <Text style={[styles.label, { marginTop: 14 }]}>{t("Tageszusammenfassung zeigen")}</Text>
            <Chips<number>
              options={[
                { value: 1, label: t("Ja") },
                { value: 0, label: t("Nein") },
              ]}
              value={evening.summary ? 1 : 0}
              onChange={(v) => setEvening({ summary: v === 1 })}
            />
            <Text style={[styles.muted, { marginTop: -4 }]}>
              {t("Die Erinnerung zeigt dann, was du heute schon festgehalten hast – zum Beispiel Befinden, Energie, Trinken und Pausen. Nichts wird bewertet. Sie ist auch auf dem Sperrbildschirm und auf deiner Smartwatch zu sehen.")}
            </Text>
          </>
        )}
      </Card>

      <Card
        title={t("Pausen-Erinnerung")}
        icon="pause-circle"
        right={
          remindersSupported ? (
            <Switch
              value={!!pause.enabled}
              onValueChange={async (on) => {
                if (on && !(await requestReminderPermission())) {
                  notify(
                    t("Benachrichtigungen nicht erlaubt"),
                    t("Bitte erlaube Benachrichtigungen für Gutgetan in den Einstellungen des Handys und versuche es dann erneut."),
                  );
                  return;
                }
                setPause({ enabled: on });
              }}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={Platform.OS !== 'ios' ? (pause.enabled ? colors.onPrimary : colors.card) : undefined}
              ios_backgroundColor={colors.border}
              accessibilityLabel={t("Pausen-Erinnerung")}
            />
          ) : undefined
        }
      >
        {!remindersSupported ? (
          <Text style={styles.muted}>
            {t("Erinnerungen gibt es nur in der App auf iPhone oder Android – nicht in der Web-Version.")}
          </Text>
        ) : !pause.enabled ? (
          <Text style={styles.muted}>
            {t("Eine leise Erinnerung an bewusste Ruhepausen – damit die Pause kommt, bevor die Energie aufgebraucht ist.")}
          </Text>
        ) : (
          <>
            <Text style={styles.label}>{t("Erinnern alle")}</Text>
            <Chips<number>
              options={[
                { value: 90, label: t("1,5 Std.") },
                { value: 120, label: t("2 Std.") },
                { value: 180, label: t("3 Std.") },
                { value: 240, label: t("4 Std.") },
              ]}
              value={pause.every}
              onChange={(every) => setPause({ every })}
            />
            <Text style={styles.label}>{t("Ab")}</Text>
            <Chips<number>
              options={[8, 9, 10, 11, 12].map((h) => ({ value: h, label: t("{0} Uhr", h) }))}
              value={pause.from}
              onChange={(from) => setPause({ from })}
            />
            <Text style={styles.label}>{t("Bis")}</Text>
            <Chips<number>
              options={[15, 16, 17, 18, 19].map((h) => ({ value: h, label: t("{0} Uhr", h) }))}
              value={pause.to}
              onChange={(to) => setPause({ to })}
            />
            <Text style={[styles.text, { fontWeight: '600' }]}>
              {t("{0} {1} täglich: {2} Uhr", pauseSlots.length, pauseSlots.length === 1 ? t("Erinnerung") : t("Erinnerungen"), pauseSlots.map(formatTime).join(' · '))}
            </Text>
          </>
        )}
      </Card>

      <PauseTimerCard timer={profile.pauseTimer} onChange={(pauseTimer) => setProfile((p) => ({ ...p, pauseTimer }))} />

      <WidgetCard profile={profile} onChange={update} />

      {remindersSupported && <WatchGuideCard />}

      <Section title={t("Meine Daten")} />
      {onOpenDoctor && menuRow('medkit-outline', t("Arztgespräch vorbereiten"), t("Überblick über 14, 30 oder 90 Tage mit deinen Fragen – als PDF zum Mitnehmen"), onOpenDoctor)}
      {getReport && menuRow('share-outline', t("Wochenbericht teilen"), t("Die letzten 7 Tage als Text zum Teilen"), shareReport)}
      {getBackup && menuRow('download-outline', t("Sicherung erstellen"), t("Alle Daten als Datei speichern oder auf ein neues Handy übertragen") + (profile.lastBackup ? '\n' + t("Letzte Sicherung: {0}", new Date(profile.lastBackup + 'T12:00').toLocaleDateString(locale())) : ''), makeBackup)}
      {onRestore && menuRow('push-outline', t("Sicherung einlesen"), t("Daten aus einer Gutgetan-Sicherungsdatei wiederherstellen"), restoreBackup)}
      <Text style={[styles.muted, { marginBottom: 12, lineHeight: fs(19) }]}>
        {t("Die Sicherungsdatei enthält Gesundheitsdaten. Bewahre sie gut auf und gib sie nur an Menschen oder Dienste weiter, denen du vertraust.")}
      </Text>
      <Button
        title={t("Alle Mahlzeiten-Einträge löschen")}
        variant="secondary"
        onPress={() =>
          confirmDelete(
            t("Wirklich alles löschen?"),
            t("Alle erfassten Mahlzeiten werden entfernt. Das lässt sich nicht rückgängig machen."),
            () => setDiary(() => ({})),
          )
        }
      />
      {onDeleteAll && (
        <View style={{ marginTop: 10 }}>
          <Button
            title={t("Alle Daten löschen")}
            variant="secondary"
            onPress={() =>
              confirmDelete(
                t("Alle Daten löschen?"),
                t("Alle Einträge (Mahlzeiten, Befinden, Beschwerden, Vorhaben, Fragen) und deine Angaben werden von diesem Gerät gelöscht. Erinnerungen werden ausgeschaltet. Sprache und Darstellung bleiben. Das lässt sich nicht rückgängig machen – erstelle vorher eine Sicherung, wenn du die Daten behalten möchtest."),
                () => {
                  onDeleteAll();
                  notify(t("Fertig"), t("Alle Daten wurden gelöscht."));
                },
                t("Alles löschen"),
              )
            }
          />
        </View>
      )}

      <Section title={t("Info")} />
      {menuRow('hand-right-outline', t("Ich teste mit"), t("Kurze Nachricht an Mirko – so weiß er, wer dabei ist"), () => setMailSheet('join'))}
      {menuRow('chatbubble-ellipses-outline', t("Feedback geben"), t("Lob, Kritik oder Fehler – per E-Mail an {0}", FEEDBACK_EMAIL), () => setMailSheet('feedback'))}
      <Pressable
        onPress={() => setShowAbout(true)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.card, styles.row, { gap: 12, opacity: pressed ? 0.7 : 1 }]}
      >
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="information-circle-outline" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.text, { fontWeight: '700' }]}>{t("Über Gutgetan")}</Text>
          <Text style={styles.muted}>{t("Was die App kann und wer dahintersteht")}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.muted} />
      </Pressable>

      <FeedbackSheet kind={mailSheet} onClose={() => setMailSheet(null)} />
      <Modal visible={showAbout} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAbout(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
          <WelcomeScreen onDone={() => setShowAbout(false)} doneLabel={t("Schließen")} />
        </SafeAreaView>
      </Modal>

      <Card title={t("Gut zu wissen")} icon="information-circle">
        <Text style={[styles.muted, { lineHeight: fs(19) }]}>
          {t("Die App hilft beim Beobachten und Reflektieren – sie ersetzt keine ärztliche oder ernährungstherapeutische Beratung. Bei chronischen Erkrankungen (z. B. Long COVID, ME/CFS), in Schwangerschaft und Stillzeit, bei Essstörungen oder Untergewicht bitte Zielwerte fachlich abstimmen. Bei Fatigue und PEM schwankt der Energiebedarf; starke Kaloriendefizite können zusätzlich belasten.")}
        </Text>
      </Card>

      {ANALYTICS_AVAILABLE && (
        <Card
          title={t("Anonyme Nutzungszählung")}
          icon="stats-chart"
          right={
            <Switch
              value={!profile.analyticsOff}
              onValueChange={(on) => update({ analyticsOff: on ? undefined : true })}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={Platform.OS !== 'ios' ? (!profile.analyticsOff ? colors.onPrimary : colors.card) : undefined}
              ios_backgroundColor={colors.border}
              accessibilityLabel={t("Anonyme Nutzungszählung")}
            />
          }
        >
          <Text style={styles.muted}>
            {profile.analyticsOff
              ? t("Ausgeschaltet – diese App wird nicht mitgezählt.")
              : t("Zählt nur, wie oft die Web-Version geöffnet wird – ohne Cookies, ohne deine Einträge. So sehe ich, ob Gutgetan genutzt wird. Danke!")}
          </Text>
        </Card>
      )}
      {menuRow('shield-checkmark-outline', t("Datenschutzerklärung"), t("Welche Daten die App verarbeitet – und welche nicht"), () => setShowPrivacy(true))}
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
          {APP.name} · {t(APP.tagline)}
        </Text>
        <Text style={styles.muted}>{t("Version {0}", appJson.expo.version)}</Text>
        <Text style={[styles.muted, { textAlign: 'center' }]}>{t("Alle Daten bleiben nur auf diesem Gerät gespeichert.")}</Text>
      </View>
        </>
      )}
    </ScrollView>
  );
}
