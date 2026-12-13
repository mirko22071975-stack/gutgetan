import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { addDays, dateKey } from '../calc';
import { weekStart, weekSummary } from '../insights';
import { useTheme } from '../theme';
import { DayLog, Logs, Profile } from '../types';
import { QuickCheckin } from './QuickCheckin';
import { TreasureHint } from './TreasureHint';
import { WeeklyReview } from './WeeklyReview';
import { t } from '../i18n';

/** Willkommen zurück, Wochenrückblick, Kurz-Check-in und Schatzkisten-Hinweis –
 *  genutzt im Tagebuch und oben auf der Startseite. */
export function TodayTop({
  day,
  log,
  updateLog,
  logs,
  profile,
  setProfile,
  onOpenBefinden,
  welcomeBack,
  onDismissWelcomeBack,
}: {
  day: Date;
  log: DayLog;
  updateLog: (patch: Partial<DayLog>) => void;
  logs: Logs;
  profile: Profile;
  setProfile: (fn: (p: Profile) => Profile) => void;
  onOpenBefinden: () => void;
  welcomeBack: number;
  onDismissWelcomeBack: () => void;
}) {
  const { colors, styles } = useTheme();
  const isToday = dateKey(day) === dateKey(new Date());
  const thisWeek = weekStart(new Date());
  const thisWeekKey = dateKey(thisWeek);
  const lastWeek = weekSummary(logs, addDays(thisWeek, -7), profile.plans ?? []);
  const showReview = profile.weekReviewSeen !== thisWeekKey && lastWeek.daysWithEntries > 0;

  return (
    <>
      {welcomeBack > 0 && (
        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            padding: 14,
            borderRadius: 16,
            marginBottom: 12,
            backgroundColor: colors.accentSoft,
          }}
        >
          <Ionicons name="sunny" size={20} color={colors.gold} style={{ marginTop: 1 }} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.text, { fontWeight: '700' }]}>{t("Schön, dass du wieder da bist!")}</Text>
            <Text style={[styles.muted, { marginTop: 2 }]}>
              {t("Lücken sind völlig in Ordnung – du musst nichts nachtragen. Fang einfach bei heute an.")}
            </Text>
          </View>
          <Pressable onPress={onDismissWelcomeBack} hitSlop={10} accessibilityLabel={t("Hinweis schließen")}>
            <Ionicons name="close" size={20} color={colors.muted} />
          </Pressable>
        </View>
      )}

      {isToday && showReview && (
        <WeeklyReview
          summary={lastWeek}
          title={t("Dein Wochenrückblick")}
          onClose={() => setProfile((p) => ({ ...p, weekReviewSeen: thisWeekKey }))}
        />
      )}

      <QuickCheckin log={log} updateLog={updateLog} onMore={onOpenBefinden} />
      <TreasureHint logs={logs} day={day} log={log} />
    </>
  );
}
