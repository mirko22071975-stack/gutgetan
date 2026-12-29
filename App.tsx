import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Modal, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabSpace } from './src/tabSpace';
import { ErrorBoundary } from './src/ErrorBoundary';
import { dailyGoal, dateKey, DEFAULT_WATER_GOAL } from './src/calc';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { DoctorPrep } from './src/components/DoctorPrep';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { TodayTop } from './src/components/TodayTop';
import { TodayScreen } from './src/screens/TodayScreen';
import { WelcomeScreenB as WelcomeScreen } from './src/screens/WelcomeScreenB';
import { WellbeingScreen } from './src/screens/WellbeingScreen';
import { BackupData } from './src/backup';
import { notify } from './src/dialog';
import { buildReport } from './src/report';
import { health } from './src/health';
import { useHealthSync } from './src/health/useHealthSync';
import { daysBetween } from './src/insights';
import { applyReminders, onReminderTap } from './src/reminders';
import { removeRescuedData, useAppData } from './src/storage';
import { ThemeProvider, useTheme } from './src/theme';
import { DayLog } from './src/types';
import { Lang, setLang, t, tk } from './src/i18n';
import { applyAnalytics } from './src/analytics';
import { daySummary } from './src/daySummary';
import { applyWidgetSettings, finishedWidgetEvents, mergeWidgetEvents, readWidgetEvents, widget } from './src/widget';

/** Änderung aus der App: Eine hier eingetragene Energie gehört ab dann nicht mehr dem Widget. */
const patchLog = (log: DayLog | undefined, patch: Partial<DayLog>): DayLog =>
  'energy' in patch ? { ...log, ...patch, energyFromWidget: undefined } : { ...log, ...patch };

type Tab = 'heute' | 'befinden' | 'verlauf' | 'profil';
type IconName = React.ComponentProps<typeof Ionicons>['name'];
const TABS: { key: Tab; label: string; icon: IconName; iconActive: IconName }[] = [
  { key: 'profil', label: tk("Start"), icon: 'home-outline', iconActive: 'home' },
  { key: 'befinden', label: tk("Befinden"), icon: 'partly-sunny-outline', iconActive: 'partly-sunny' },
  { key: 'heute', label: tk("Tagebuch"), icon: 'restaurant-outline', iconActive: 'restaurant' },
  { key: 'verlauf', label: tk("Verlauf"), icon: 'stats-chart-outline', iconActive: 'stats-chart' },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <Root />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

/** Sprache des Geräts als Vorschlag, solange keine Sprache gewählt ist. */
function deviceLang(): Lang {
  let loc = 'de';
  try {
    loc = Intl.DateTimeFormat().resolvedOptions().locale || 'de';
  } catch {
    /* Standard: Deutsch */
  }
  const l = loc.slice(0, 2).toLowerCase();
  return l === 'en' || l === 'uk' || l === 'ru' ? l : 'de';
}

function Root() {
  const data = useAppData();
  const lang = data.profile.language ?? deviceLang();
  // vor dem Zeichnen setzen, damit alle Texte in der gewählten Sprache erscheinen
  setLang(lang);
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = lang;
  }, [lang]);
  return (
    <ThemeProvider
      mode={data.profile.themeMode ?? 'system'}
      fontScale={data.profile.fontScale ?? 1}
      quiet={!!data.profile.quiet}
    >
      <Main data={data} />
    </ThemeProvider>
  );
}

function Main({ data }: { data: ReturnType<typeof useAppData> }) {
  const { colors, dark, fs } = useTheme();
  const [tab, setTab] = useState<Tab>('profil');
  const [day, setDay] = useState(() => new Date());

  // Tageswechsel erkennen (App bleibt über Nacht offen oder kommt aus dem Hintergrund):
  // Wer „heute“ angesehen hat, landet automatisch beim neuen Tag. Die Minuten-Uhr
  // aktualisiert außerdem die „Jetzt“-Markierung der Mahlzeiten.
  const [, setClock] = useState(0);
  const lastTodayRef = useRef(dateKey(new Date()));
  useEffect(() => {
    const check = () => {
      setClock((c) => c + 1);
      const now = dateKey(new Date());
      if (now !== lastTodayRef.current) {
        const prev = lastTodayRef.current;
        lastTodayRef.current = now;
        setDay((d) => (dateKey(d) === prev ? new Date() : d));
      }
    };
    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  const goal = dailyGoal(data.profile);
  const waterGoal = data.profile.waterGoal ?? DEFAULT_WATER_GOAL;
  const key = dateKey(day);
  const log = data.logs[key] ?? {};
  const { setLogs } = data;

  const updateLog = useCallback(
    (patch: Partial<DayLog>) => setLogs((l) => ({ ...l, [key]: patchLog(l[key], patch) })),
    [key, setLogs],
  );

  // Heutiger Eintrag – für den Kurz-Check-in oben auf der Startseite
  const todayKey = dateKey(new Date());
  const todayLog = data.logs[todayKey] ?? {};
  const updateTodayLog = useCallback(
    (patch: Partial<DayLog>) => setLogs((l) => ({ ...l, [todayKey]: patchLog(l[todayKey], patch) })),
    [todayKey, setLogs],
  );

  // Tageszusammenfassung für den Abend-Check-in – ändert sich mit jedem Eintrag von heute
  const todaySummary = data.profile.eveningReminder?.enabled && data.profile.eveningReminder.summary
    ? daySummary(todayLog, data.diary[todayKey])
    : undefined;

  // Trink-Erinnerungen bei jeder Änderung der Einstellung neu planen
  const reminderKey = JSON.stringify([
    data.profile.drinkReminder ?? null,
    data.profile.eveningReminder ?? null,
    data.profile.pauseReminder ?? null,
    data.profile.pauseTimer ?? null,
    todaySummary ?? null,
  ]);
  useEffect(() => {
    if (data.loaded) applyReminders(data.profile.drinkReminder, data.profile.eveningReminder, data.profile.pauseReminder, data.profile.pauseTimer, todaySummary);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.loaded, reminderKey]);

  // Einträge aus dem Android-Widget übernehmen: beim Start und jedes Mal, wenn die App nach vorn kommt
  useEffect(() => {
    if (!data.loaded || !widget) return;
    const sync = () => {
      const events = readWidgetEvents();
      if (events.length) setLogs((l) => mergeWidgetEvents(l, events));
    };
    // data.logs ist hier frisch vom Speicher gelesen – nur jetzt darf der Eingangskorb aufgeräumt werden
    const done = finishedWidgetEvents(data.logs, readWidgetEvents(), dateKey(new Date()), Date.now());
    if (done.length) widget.removeEvents(done);
    sync();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && sync());
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.loaded, setLogs]);

  const lang = data.profile.language ?? deviceLang();
  useEffect(() => {
    if (data.loaded) applyWidgetSettings(data.profile, lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.loaded, data.profile.widgetPause, data.profile.widgetNotify, lang]);

  // Anonyme Nutzungszählung (nur Web, nur wenn nicht ausgeschaltet) – erst, wenn die Einstellungen geladen sind
  useEffect(() => {
    if (data.loaded) applyAnalytics(!data.profile.analyticsOff);
  }, [data.loaded, data.profile.analyticsOff]);

  // Tipp auf eine Erinnerung öffnet den passenden Bereich für heute
  useEffect(
    () =>
      onReminderTap((screen) => {
        if (screen === 'befinden' || screen === 'heute') {
          setTab(screen);
          setDay(new Date());
        }
      }),
    [],
  );

  // „Schön, dass du wieder da bist“ nach mindestens drei Tagen Pause
  const [welcomeBack, setWelcomeBack] = useState(0);
  const openedRef = useRef(false);
  useEffect(() => {
    if (!data.loaded || openedRef.current) return;
    openedRef.current = true;
    const today = dateKey(new Date());
    const last = data.profile.lastOpen;
    if (last && daysBetween(last, today) >= 3 && data.profile.welcomeSeen) setWelcomeBack(daysBetween(last, today));
    if (last !== today) data.setProfile((p) => ({ ...p, lastOpen: today }));
  }, [data.loaded, data.profile.lastOpen, data.profile.welcomeSeen, data.setProfile]);

  const healthEnabled = !!data.profile.healthEnabled && !!health;
  const { busy: healthBusy, syncDays } = useHealthSync(healthEnabled, data.loaded, data.logs, setLogs);
  const connectHealth = useCallback(async () => {
    if (!health) return;
    if (!(await health.isAvailable())) {
      notify(
        t("Nicht verfügbar"),
        health.sourceName === 'Health Connect'
          ? t("Health Connect ist auf diesem Gerät nicht installiert oder muss aktualisiert werden.")
          : t("Apple Health ist auf diesem Gerät nicht verfügbar."),
      );
      return;
    }
    const ok = await health.requestAccess();
    if (ok) data.setProfile((p) => ({ ...p, healthEnabled: true }));
    else notify(t("Verbindung fehlgeschlagen"), t("Der Zugriff auf {0} konnte nicht angefragt werden.", health.sourceName));
  }, [data.setProfile]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [doctorOpen, setDoctorOpen] = useState(false);
  // nach „Alle Daten löschen“ Bildschirme neu aufbauen (Eingabefelder halten sonst alte Werte)
  const [resetKey, setResetKey] = useState(0);
  const [menuFocus, setMenuFocus] = useState<'reminders' | undefined>(undefined);
  const insets = useSafeAreaInsets();
  const [tabH, setTabH] = useState(64);
  const showTabs = data.loaded && !!data.profile.welcomeSeen;
  // Leiste leicht durchscheinend: Inhalt gleitet beim Scrollen sichtbar darunter durch.
  const tabBg = dark ? 'rgba(22, 38, 56, 0.6)' : 'rgba(255, 255, 255, 0.6)';
  const profileProps = {
    profile: data.profile,
    setProfile: data.setProfile,
    setDiary: data.setDiary,
    onHealthConnect: connectHealth,
    onHealthClear: () =>
      setLogs((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, { ...v, health: undefined }]))),
    getBackup: (): BackupData => ({
      diary: data.diary,
      profile: data.profile,
      customFoods: data.customFoods,
      logs: data.logs,
      favorites: data.favorites,
    }),
    onRestore: (d: BackupData) => {
      data.setDiary(() => d.diary);
      data.setProfile(() => ({ ...d.profile, welcomeSeen: true }));
      data.setCustomFoods(() => d.customFoods);
      data.setLogs(() => d.logs);
      data.setFavorites(() => d.favorites);
    },
    onDeleteAll: () => {
      removeRescuedData();
      widget?.clear();
      data.setDiary(() => ({}));
      data.setLogs(() => ({}));
      data.setCustomFoods(() => []);
      data.setFavorites(() => []);
      // Darstellung und Sprache bleiben, alles Persönliche (Angaben, Ziele, Vorhaben, Erinnerungen) wird zurückgesetzt
      data.setProfile((p) => ({
        activity: 1.375,
        goalMode: 'halten',
        welcomeSeen: true,
        language: p.language,
        themeMode: p.themeMode,
        fontScale: p.fontScale,
        quiet: p.quiet,
        analyticsOff: p.analyticsOff,
      }));
      setResetKey((k) => k + 1);
    },
    onOpenDoctor: () => {
      setMenuOpen(false);
      setTimeout(() => setDoctorOpen(true), Platform.OS === 'ios' ? 450 : 0);
    },
    getReport: () => buildReport(data.diary, data.logs, 7, (data.profile.modules ?? []).includes('koffein')),
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={showTabs ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}>
      <TabSpace.Provider value={showTabs ? tabH : 0}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {!data.loaded ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : !data.profile.welcomeSeen ? (
        <WelcomeScreen
          onDone={() => data.setProfile((p) => ({ ...p, welcomeSeen: true }))}
          quiet={!!data.profile.quiet}
          onQuietChange={(quiet) => data.setProfile((p) => ({ ...p, quiet }))}
          onLanguage={(language) => data.setProfile((p) => ({ ...p, language }))}
        />
      ) : (
        <View style={{ flex: 1 }}>
          {tab === 'heute' && (
            <TodayScreen
              footer={<NextButton tab={tab} setTab={setTab} />}
              day={day}
              setDay={setDay}
              log={log}
              updateLog={updateLog}
              waterGoal={waterGoal}
              diary={data.diary}
              setDiary={data.setDiary}
              goal={goal}
              customFoods={data.customFoods}
              setCustomFoods={data.setCustomFoods}
              profile={data.profile}
              favorites={data.favorites}
              setFavorites={data.setFavorites}
              onOpenReminders={() => {
                setMenuFocus('reminders');
                setMenuOpen(true);
              }}
            />
          )}
          {tab === 'befinden' && (
            <WellbeingScreen
              footer={<NextButton tab={tab} setTab={setTab} />}
              day={day}
              setDay={setDay}
              log={log}
              updateLog={updateLog}
              healthEnabled={healthEnabled}
              healthBusy={healthBusy}
              onHealthConnect={connectHealth}
              onHealthRefresh={() => syncDays([day])}
              logs={data.logs}
              plans={data.profile.plans ?? []}
              setPlans={(fn) => data.setProfile((p) => ({ ...p, plans: fn(p.plans ?? []) }))}
              modules={data.profile.modules ?? []}
              setModules={(modules) => data.setProfile((p) => ({ ...p, modules }))}
              customSymptoms={data.profile.customSymptoms ?? []}
              setCustomSymptoms={(fn) => data.setProfile((p) => ({ ...p, customSymptoms: fn(p.customSymptoms ?? []) }))}
              entries={data.diary[key] ?? []}
            />
          )}
          {tab === 'verlauf' && (
            <HistoryScreen
              footer={<NextButton tab={tab} setTab={setTab} />} onOpenDay={(d) => { setDay(d); setTab('heute'); }} diary={data.diary} logs={data.logs} goal={goal} waterGoal={waterGoal} plans={data.profile.plans ?? []} modules={data.profile.modules ?? []} onOpenDoctor={() => setDoctorOpen(true)} />
          )}
          {tab === 'profil' && (
            <ProfileScreen
              key={resetKey}
              footer={<NextButton tab={tab} setTab={setTab} />}
              top={
                <TodayTop
                  day={new Date()}
                  log={todayLog}
                  updateLog={updateTodayLog}
                  logs={data.logs}
                  profile={data.profile}
                  setProfile={data.setProfile}
                  onOpenBefinden={() => {
                    setDay(new Date());
                    setTab('befinden');
                  }}
                  welcomeBack={welcomeBack}
                  onDismissWelcomeBack={() => setWelcomeBack(0)}
                  getBackup={profileProps.getBackup}
                />
              }
              onOpenMenu={() => {
                setMenuFocus(undefined);
                setMenuOpen(true);
              }}
              {...profileProps}
            />
          )}
          <Modal visible={menuOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setMenuOpen(false)}>
            <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12 }}>
                <Text style={{ fontSize: fs(24), fontWeight: '800', color: colors.text }}>{t("Menü")}</Text>
                <Pressable onPress={() => setMenuOpen(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("Menü schließen")}>
                  <Ionicons name="close" size={28} color={colors.text} />
                </Pressable>
              </View>
              <ProfileScreen part="menu" focus={menuFocus} {...profileProps} />
            </SafeAreaView>
          </Modal>
          <DoctorPrep
            visible={doctorOpen}
            onClose={() => setDoctorOpen(false)}
            diary={data.diary}
            logs={data.logs}
            questions={data.profile.doctorQuestions ?? []}
            setQuestions={(doctorQuestions) => data.setProfile((p) => ({ ...p, doctorQuestions }))}
          />
        </View>
      )}
      {data.loaded && data.profile.welcomeSeen && (
      <View
        onLayout={(e) => setTabH(Math.round(e.nativeEvent.layout.height))}
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            flexDirection: 'row',
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: tabBg,
            paddingBottom: insets.bottom,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
          Platform.OS === 'web' ? ({ backdropFilter: 'blur(14px) saturate(160%)', WebkitBackdropFilter: 'blur(14px) saturate(160%)' } as object) : null,
        ]}
      >
        {TABS.map((tb) => {
          const active = tb.key === tab;
          return (
            <Pressable
              key={tb.key}
              onPress={() => setTab(tb.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{ flex: 1, alignItems: 'center', paddingTop: 8, paddingBottom: 6 }}
            >
              <View
                style={{
                  width: 56,
                  height: 30,
                  borderRadius: 15,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: active ? colors.primarySoft : 'transparent',
                  marginBottom: 3,
                }}
              >
                <Ionicons name={active ? tb.iconActive : tb.icon} size={22} color={active ? colors.primary : colors.muted} />
              </View>
              <Text style={{ fontSize: fs(11.5), letterSpacing: 0.2, color: active ? colors.primary : colors.muted, fontWeight: active ? '700' : '500' }}>
                {t(tb.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      )}
      </TabSpace.Provider>
    </SafeAreaView>
  );
}

/** „Weiter“-Knopf am Seitenende: führt in der Reihenfolge der Tab-Leiste zur nächsten Seite. */
function NextButton({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  const { colors, styles, fs } = useTheme();
  const i = TABS.findIndex((t) => t.key === tab);
  const last = i === TABS.length - 1;
  const target = last ? TABS[0] : TABS[i + 1];
  return (
    <Pressable
      onPress={() => setTab(target.key)}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        last ? styles.btnSecondary : styles.btnPrimary,
        { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 16, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      {last && <Ionicons name="arrow-back" size={20} color={colors.primary} />}
      <Text style={[styles.btnText, { color: last ? colors.primary : colors.onPrimary }]}>
        {last ? t("Zurück zum {0}", t(target.label)) : t("Weiter zum {0}", t(target.label))}
      </Text>
      {!last && <Ionicons name="arrow-forward" size={20} color={colors.onPrimary} />}
    </Pressable>
  );
}
