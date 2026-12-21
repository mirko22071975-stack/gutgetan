import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addDays, dateKey } from '../calc';
import { caffeineCutoff, durationText, hhmm, lateCaffeine, timeInBed } from '../sleep';
import { useTheme } from '../theme';
import { DayLog, Entry, Logs, ObsModule, ROUTINE_OPTIONS } from '../types';
import { Card, Section } from './ui';
import { t, tk } from '../i18n';

type MciName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export const MODULES: { key: ObsModule; title: string; icon: MciName; text: string }[] = [
  {
    key: 'schlafzeiten',
    title: tk("Schlafzeiten"),
    icon: 'weather-night',
    text: tk("Wann bist du ins Bett gegangen, wann aufgestanden? Ein regelmäßiger Rhythmus kann Schlaf und Energie stabilisieren."),
  },
  {
    key: 'pausen',
    title: tk("Bewusste Pausen"),
    icon: 'sofa-single-outline',
    text: tk("Ein Tipp pro Pause. Auf Wunsch mit sanfter Erinnerung (im Menü unter Erinnerungen)."),
  },
  {
    key: 'abendroutine',
    title: tk("Abendroutine"),
    icon: 'spa-outline',
    text: tk("Tee, warme Dusche, Muskelentspannung … Was machst du abends – und schläfst du danach anders?"),
  },
  {
    key: 'koffein',
    title: tk("Koffein-Hinweis"),
    icon: 'coffee-outline',
    text: tk("Ohne zusätzliche Eingabe: Die App erkennt Kaffee, schwarzen Tee oder Cola am späten Nachmittag und Abend in deinem Tagebuch."),
  },
];

/** „Meine Beobachtungen“ auf der Befinden-Seite: nur die gewählten Bausteine. */
export function Observations({
  modules,
  setModules,
  log,
  updateLog,
  logs,
  day,
  entries,
}: {
  modules: ObsModule[];
  setModules: (m: ObsModule[]) => void;
  log: DayLog;
  updateLog: (patch: Partial<DayLog>) => void;
  logs: Logs;
  day: Date;
  entries: Entry[];
}) {
  const { colors, styles, fs } = useTheme();
  const [choose, setChoose] = useState(false);
  const has = (m: ObsModule) => modules.includes(m);

  return (
    <>
      <Section title={t("Meine Beobachtungen")} />
      {!modules.length ? (
        <Pressable
          onPress={() => setChoose(true)}
          accessibilityRole="button"
          accessibilityLabel={t("Beobachtungen wählen: Schlaf und Pausen")}
          style={({ pressed }) => [styles.card, styles.row, { gap: 12, opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <MaterialCommunityIcons name="weather-night" size={22} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.text, { fontWeight: '700' }]}>{t("Schlaf & Pausen beobachten")}</Text>
            <Text style={[styles.muted, { lineHeight: fs(18) }]}>
              {t("Wähle aus, was du in nächster Zeit im Blick behalten möchtest – am besten nur 1 bis 3 Dinge.")}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Pressable>
      ) : (
        <>
          {has('schlafzeiten') && <SleepTimes log={log} updateLog={updateLog} logs={logs} day={day} />}
          {has('pausen') && <Pauses log={log} updateLog={updateLog} />}
          {has('abendroutine') && <Routine log={log} updateLog={updateLog} />}
          {has('koffein') && <Caffeine logs={logs} day={day} entries={entries} />}
          <Pressable
            onPress={() => setChoose(true)}
            accessibilityRole="button"
            hitSlop={8}
            style={({ pressed }) => [styles.row, { gap: 6, justifyContent: 'center', paddingVertical: 6, marginBottom: 6, opacity: pressed ? 0.6 : 1 }]}
          >
            <Ionicons name="options-outline" size={16} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '600', fontSize: fs(14) }}>{t("Beobachtungen anpassen")}</Text>
          </Pressable>
        </>
      )}

      <Modal visible={choose} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setChoose(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
          <View style={[styles.row, { justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12 }]}>
            <Text style={styles.h1}>{t("Beobachtungen")}</Text>
            <Pressable onPress={() => setChoose(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("Fertig")}>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: fs(16) }}>{t("Fertig")}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
            <Text style={[styles.muted, { lineHeight: fs(19), marginBottom: 12 }]}>
              {t("Weniger ist mehr: Jeder Eintrag kostet etwas Energie. Wähle, was dich gerade wirklich interessiert – z. B. gemeinsam im Coaching für die nächsten Wochen. Du kannst es jederzeit wieder ändern.")}
            </Text>
            {MODULES.map((m) => {
              const on = has(m.key);
              return (
                <View key={m.key} style={[styles.card, styles.row, { gap: 12, alignItems: 'flex-start' }]}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialCommunityIcons name={m.icon} size={22} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.text, { fontWeight: '700' }]}>{t(m.title)}</Text>
                    <Text style={[styles.muted, { lineHeight: fs(18), marginTop: 2 }]}>{t(m.text)}</Text>
                  </View>
                  <Switch
                    value={on}
                    onValueChange={(v) => setModules(v ? [...modules, m.key] : modules.filter((x) => x !== m.key))}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor={Platform.OS !== 'ios' ? (on ? colors.onPrimary : colors.card) : undefined}
                    ios_backgroundColor={colors.border}
                    accessibilityLabel={t(m.title)}
                  />
                </View>
              );
            })}
            {modules.length > 3 && (
              <Text style={[styles.muted, { lineHeight: fs(19) }]}>
                {t("Du hast {0} Bausteine gewählt. Wenn es sich nach Pflicht anfühlt, lass ruhig etwas weg.", modules.length)}
              </Text>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

// ── Zuklappen (gleich für alle Beobachtungen) ────────────

/** Karte, die zugeklappt nur eine kurze Zusammenfassung zeigt; Antippen öffnet sie. */
export function CollapsibleCard({
  title,
  icon,
  summary,
  emptyLabel,
  children,
  summaryIcon = 'checkmark-circle',
  tint,
  quick,
}: {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  /** zugeklappt angezeigt, wenn schon etwas eingetragen ist */
  summary?: string;
  /** Symbol vor der Zusammenfassung (Standard: Häkchen) */
  summaryIcon?: React.ComponentProps<typeof Ionicons>['name'];
  tint?: string;
  emptyLabel: string;
  children: React.ReactNode;
  /** Schnell-Knopf, der auch im zugeklappten Zustand da ist (z. B. „+1“) */
  quick?: { label: string; a11y: string; onPress: () => void };
}) {
  const { styles, colors } = useTheme();
  const [open, setOpen] = useState(false);
  const head = {
    title,
    icon,
    tint: tint ?? colors.accent,
    onHeadPress: () => setOpen((o) => !o),
    headLabel: open ? t("{0} zuklappen", title) : t("{0} öffnen", title),
    expanded: open,
    right: <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />,
  };
  if (open) return <Card {...head}>{children}</Card>;
  return (
    <Card {...head}>
      <View style={[styles.row, { gap: 10 }]}>
      <Pressable style={{ flex: 1 }} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t("{0} öffnen", title)}>
        {summary ? (
          <View style={[styles.row, { gap: 8, alignItems: 'flex-start' }]}>
            <Ionicons name={summaryIcon} size={18} color={tint ?? colors.accent} style={{ marginTop: 1 }} />
            <Text style={[styles.text, { flex: 1, fontWeight: '600' }]}>{summary}</Text>
          </View>
        ) : (
          <View style={[styles.row, { gap: 6 }]}>
            <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '600' }}>{emptyLabel}</Text>
          </View>
        )}
      </Pressable>
      {quick && (
        <Pressable
          onPress={quick.onPress}
          accessibilityRole="button"
          accessibilityLabel={quick.a11y}
          hitSlop={6}
          style={({ pressed }) => ({ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.primary, opacity: pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}
        >
          <Text style={{ color: colors.onPrimary, fontWeight: '800' }}>{quick.label}</Text>
        </Pressable>
      )}
      </View>
    </Card>
  );
}

// ── Schlafzeiten ─────────────────────────────────────────

function TimeStepper({
  label,
  icon,
  value,
  fallback,
  onChange,
}: {
  label: string;
  icon: MciName;
  value?: number;
  fallback: number;
  onChange: (v: number | undefined) => void;
}) {
  const { colors, styles, fs } = useTheme();
  const step = (d: number) => onChange((((value ?? fallback) + d) % 1440 + 1440) % 1440);
  const btn = (d: number, name: 'remove' | 'add', a11y: string) => (
    <Pressable
      onPress={() => step(d)}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primarySoft,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Ionicons name={name} size={20} color={colors.primary} />
    </Pressable>
  );
  return (
    <View style={[styles.row, { gap: 10, paddingVertical: 8 }]}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.muted} />
      <Text style={[styles.text, { flex: 1 }]}>{label}</Text>
      {value === undefined ? (
        <Pressable
          onPress={() => onChange(fallback)}
          accessibilityRole="button"
          accessibilityLabel={t("{0} eintragen", label)}
          style={({ pressed }) => [styles.chip, { marginBottom: 0, opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={styles.chipText}>{t("ca. {0} Uhr", hhmm(fallback))}</Text>
        </Pressable>
      ) : (
        <>
          {btn(-15, 'remove', t("{0} 15 Minuten früher", label))}
          <Pressable onLongPress={() => onChange(undefined)} accessibilityLabel={t("{0}: {1} Uhr", label, hhmm(value))}>
            <Text style={{ fontSize: fs(20), fontWeight: '700', color: colors.text, width: fs(72), textAlign: 'center' }}>{hhmm(value)}</Text>
          </Pressable>
          {btn(15, 'add', t("{0} 15 Minuten später", label))}
          <Pressable
            onPress={() => onChange(undefined)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("{0} löschen", label)}
          >
            <Ionicons name="close" size={18} color={colors.muted} />
          </Pressable>
        </>
      )}
    </View>
  );
}

function SleepTimes({ log, updateLog, logs, day }: { log: DayLog; updateLog: (p: Partial<DayLog>) => void; logs: Logs; day: Date }) {
  const { styles, colors, fs } = useTheme();
  // Vorschlag: Werte vom Vortag, sonst übliche Zeiten
  const prev = logs[dateKey(addDays(day, -1))] ?? {};
  const inBed = timeInBed(log.bedTime, log.wakeTime);
  const parts = [
    log.bedTime !== undefined ? t("Ins Bett {0}", hhmm(log.bedTime)) : '',
    log.wakeTime !== undefined ? t("Aufgestanden {0}", hhmm(log.wakeTime)) : '',
  ].filter(Boolean);
  return (
    <CollapsibleCard title={t("Schlafzeiten")} icon="moon" summary={parts.join(' · ')} emptyLabel={t("Antippen zum Eintragen")}>
      <Text style={[styles.muted, { marginBottom: 4 }]}>{t("Letzte Nacht · in 15-Minuten-Schritten, ungefähr reicht")}</Text>
      <TimeStepper
        label={t("Ins Bett")}
        icon="bed-outline"
        value={log.bedTime}
        fallback={prev.bedTime ?? 22 * 60 + 30}
        onChange={(bedTime) => updateLog({ bedTime })}
      />
      <View style={{ height: 1, backgroundColor: colors.border }} />
      <TimeStepper
        label={t("Aufgestanden")}
        icon="weather-sunset-up"
        value={log.wakeTime}
        fallback={prev.wakeTime ?? 7 * 60}
        onChange={(wakeTime) => updateLog({ wakeTime })}
      />
      {inBed !== undefined && (
        <Text style={[styles.muted, { marginTop: 6, lineHeight: fs(18) }]}>
          {t("Etwa {0} im Bett – das ist nicht dasselbe wie geschlafen.", durationText(inBed))}
        </Text>
      )}
    </CollapsibleCard>
  );
}

// ── Pausen ───────────────────────────────────────────────

function Pauses({ log, updateLog }: { log: DayLog; updateLog: (p: Partial<DayLog>) => void }) {
  const { styles, colors, fs } = useTheme();
  const n = log.pauses ?? 0;
  return (
    <CollapsibleCard
      title={t("Bewusste Pausen")}
      icon="pause-circle"
      summary={n ? (n === 1 ? t("1 Pause heute") : t("{0} Pausen heute", n)) : undefined}
      emptyLabel={t("Noch keine Pause heute")}
      quick={{ label: '+1', a11y: t("Pause eintragen. Bisher {0}", n), onPress: () => updateLog({ pauses: n + 1 }) }}
    >
      <View style={[styles.row, { gap: 12 }]}>
        <Pressable
          onPress={() => updateLog({ pauses: n + 1 })}
          accessibilityRole="button"
          accessibilityLabel={t("Pause eintragen. Bisher {0}", n)}
          style={({ pressed }) => [
            styles.row,
            { gap: 8, flex: 1, justifyContent: 'center', paddingVertical: 14, borderRadius: 14, backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <MaterialCommunityIcons name="sofa-single-outline" size={22} color={colors.onPrimary} />
          <Text style={{ color: colors.onPrimary, fontWeight: '700', fontSize: fs(16) }}>{t("Pause gemacht")}</Text>
        </Pressable>
        <View style={{ alignItems: 'center', minWidth: 56 }}>
          <Text style={{ fontSize: fs(26), fontWeight: '800', color: colors.text }}>{n}</Text>
          <Text style={styles.muted}>{t("heute")}</Text>
        </View>
      </View>
      {n > 0 && (
        <View style={[styles.row, { flexWrap: 'wrap', gap: 6, marginTop: 12 }]}>
          {Array.from({ length: Math.min(n, 12) }).map((_, i) => (
            <MaterialCommunityIcons key={i} name="circle" size={10} color={colors.accent} />
          ))}
          <Pressable onPress={() => updateLog({ pauses: Math.max(0, n - 1) || undefined })} hitSlop={8} accessibilityRole="button" style={{ marginLeft: 'auto' }}>
            <Text style={[styles.muted, { textDecorationLine: 'underline' }]}>{t("− 1 korrigieren")}</Text>
          </Pressable>
        </View>
      )}
      <Text style={[styles.muted, { marginTop: 10, lineHeight: fs(18) }]}>
        {t("Gemeint ist echte Ruhe: hinlegen, Augen zu, wenig Reize – am besten, bevor die Energie aufgebraucht ist.")}
      </Text>
    </CollapsibleCard>
  );
}

// ── Abendroutine ─────────────────────────────────────────

function Routine({ log, updateLog }: { log: DayLog; updateLog: (p: Partial<DayLog>) => void }) {
  const { styles, colors, fs } = useTheme();
  const sel = log.routine ?? [];
  return (
    <CollapsibleCard
      title={t("Abendroutine")}
      icon="leaf"
      summary={sel.map((r) => t(r)).join(', ')}
      emptyLabel={t("Antippen zum Auswählen")}
    >
      <Text style={[styles.muted, { marginBottom: 10 }]}>{t("Was hast du heute Abend gemacht? Alles freiwillig.")}</Text>
      <View style={styles.chips}>
        {ROUTINE_OPTIONS.map((r) => {
          const active = sel.includes(r);
          return (
            <Pressable
              key={r}
              onPress={() => updateLog({ routine: active ? sel.filter((x) => x !== r) : [...sel, r] })}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && { color: colors.onPrimary }]}>{t(r)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.muted, { marginTop: -2, lineHeight: fs(18) }]}>
        {t("Bei Belastungsintoleranz nur sehr sanfte Bewegung – wenn Dehnen oder Yoga dich anstrengt, lieber weglassen.")}
      </Text>
    </CollapsibleCard>
  );
}

// ── Koffein ──────────────────────────────────────────────

function Caffeine({ logs, day, entries }: { logs: Logs; day: Date; entries: Entry[] }) {
  const { styles, colors, fs } = useTheme();
  const cutoff = caffeineCutoff(logs, day);
  const late = lateCaffeine(entries, cutoff, day);
  const isToday = dateKey(day) === dateKey(new Date());
  const summary = late.length
    ? late.length === 1
      ? t("{0} um {1} Uhr", late[0].name, hhmm(late[0].time))
      : t("{0} koffeinhaltige Getränke ab {1} Uhr", late.length, hhmm(late[0].time))
    : t("Kein Koffein nach {0} Uhr", hhmm(cutoff));
  return (
    <CollapsibleCard
      title={t("Koffein")}
      icon="cafe-outline"
      tint={colors.gold}
      summary={summary}
      summaryIcon={late.length ? 'time-outline' : 'checkmark-circle'}
      emptyLabel=""
    >
      {late.length ? (
        <>
          <Text style={[styles.text, { fontWeight: '600' }]}>
            {late.length === 1
              ? t("{0} um {1} Uhr", late[0].name, hhmm(late[0].time))
              : t("{0} koffeinhaltige Getränke ab {1} Uhr", late.length, hhmm(late[0].time))}
          </Text>
          <Text style={[styles.muted, { marginTop: 6, lineHeight: fs(19) }]}>
            {t("Koffein wirkt oft viele Stunden nach. Magst du beobachten, ob du in der Nacht danach anders schläfst? Am nächsten Tag kannst du bei „Wie erholsam war der Schlaf?“ festhalten, wie es war.")}
          </Text>
        </>
      ) : (
        <Text style={[styles.muted, { lineHeight: fs(19) }]}>
          {t("{0} kein Koffein nach {1} Uhr eingetragen. Die Grenze liegt etwa 6 Stunden vor deiner üblichen Schlafenszeit.", isToday ? t("Heute") : t("An diesem Tag"), hhmm(cutoff))}
        </Text>
      )}
      <Text style={[styles.muted, { marginTop: 8, fontSize: fs(12) }]}>
        {t("Erkannt werden Kaffee, schwarzer und grüner Tee, Mate, Cola und Energydrinks – zur Uhrzeit, zu der du sie eingetragen hast.")}
      </Text>
    </CollapsibleCard>
  );
}
