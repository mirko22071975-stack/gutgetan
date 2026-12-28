import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useTheme } from '../theme';
import { Button, Card, Chips } from './ui';
import { notify } from '../dialog';
import { t } from '../i18n';
import { formatTime, remindersSupported, requestReminderPermission, TIMER_ACTIVITIES, timerSlots } from '../reminders';
import { PauseTimer } from '../types';

const clock = (ms: number) => {
  const d = new Date(ms);
  return formatTime(d.getHours() * 60 + d.getMinutes());
};

/** Pausen-Timer: bewusst für eine Tätigkeit starten, erinnert in kurzen Abständen und endet von selbst. */
export function PauseTimerCard({ timer, onChange }: { timer?: PauseTimer; onChange: (t: PauseTimer | undefined) => void }) {
  const { styles } = useTheme();
  const [activity, setActivity] = useState(timer?.activity ?? 'bildschirm');
  const [every, setEvery] = useState(timer?.every ?? 30);
  const [hours, setHours] = useState(2);
  const [now, setNow] = useState(Date.now());
  const running = !!timer && timer.until > now;

  // solange er läuft, die Anzeige jede halbe Minute auffrischen (nächste Pause, Ende)
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, [running]);

  const start = async () => {
    if (!(await requestReminderPermission())) {
      notify(
        t("Benachrichtigungen nicht erlaubt"),
        t("Bitte erlaube Benachrichtigungen für Gutgetan in den Einstellungen des Handys und versuche es dann erneut."),
      );
      return;
    }
    const s = Date.now();
    setNow(s);
    onChange({ activity, every, start: s, until: s + hours * 3600000 });
  };

  const label = (v: string) => t(TIMER_ACTIVITIES.find((a) => a.value === v)?.label ?? '');
  const next = running ? timerSlots(timer!, now)[0] : undefined;

  return (
    <Card title={t("Pausen-Timer")} icon="timer-outline">
      {!remindersSupported ? (
        <Text style={styles.muted}>
          {t("Erinnerungen gibt es nur in der App auf iPhone oder Android – nicht in der Web-Version.")}
        </Text>
      ) : running ? (
        <>
          <Text style={[styles.text, { fontWeight: '700' }]}>
            {t("{0} · Pause alle {1} Min.", label(timer!.activity), timer!.every)}
          </Text>
          <Text style={[styles.muted, { marginTop: 4, marginBottom: 12 }]}>
            {next ? t("Nächste Pause um {0} Uhr · endet um {1} Uhr", clock(next), clock(timer!.until)) : t("Endet um {0} Uhr", clock(timer!.until))}
          </Text>
          <Button title={t("Timer beenden")} variant="secondary" onPress={() => onChange(undefined)} />
        </>
      ) : (
        <>
          <Text style={[styles.muted, { marginBottom: 10 }]}>
            {t("Für eine bestimmte Tätigkeit, zum Beispiel am Bildschirm: Du startest ihn bewusst, er erinnert dich in kurzen Abständen an eine Pause und hört von selbst wieder auf.")}
          </Text>
          <Text style={styles.label}>{t("Tätigkeit")}</Text>
          <Chips<string> options={TIMER_ACTIVITIES.map((a) => ({ value: a.value, label: t(a.label) }))} value={activity} onChange={setActivity} />
          <Text style={styles.label}>{t("Pause alle")}</Text>
          <Chips<number> options={[20, 30, 45, 60].map((m) => ({ value: m, label: t("{0} Min.", m) }))} value={every} onChange={setEvery} />
          <Text style={styles.label}>{t("Wie lange?")}</Text>
          <Chips<number> options={[1, 2, 3].map((h) => ({ value: h, label: t("{0} Std.", h) }))} value={hours} onChange={setHours} />
          <Button title={t("Timer starten")} onPress={start} />
        </>
      )}
    </Card>
  );
}
