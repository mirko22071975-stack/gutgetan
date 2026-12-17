import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { exportPdf, shareText } from '../backup';
import { dateKey } from '../calc';
import { notify } from '../dialog';
import { doctorHtml, doctorSummary, doctorText, summaryRows } from '../doctor';
import { t } from '../i18n';
import { useTheme } from '../theme';
import { Diary, Logs } from '../types';
import { Button, Card } from './ui';

const RANGES = [14, 30, 90] as const;
const MAX_Q = 6;

/** „Arztgespräch vorbereiten“: Überblick + eigene Fragen, als PDF oder Text zum Mitnehmen. */
export function DoctorPrep({
  visible,
  onClose,
  diary,
  logs,
  questions,
  setQuestions,
}: {
  visible: boolean;
  onClose: () => void;
  diary: Diary;
  logs: Logs;
  questions: string[];
  setQuestions: (q: string[]) => void;
}) {
  const { colors, styles, fs } = useTheme();
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const [withDays, setWithDays] = useState(false);
  const [busy, setBusy] = useState(false);
  const summary = useMemo(() => (visible ? doctorSummary(diary, logs, range) : null), [visible, diary, logs, range]);
  // immer ein leeres Feld zum Weiterschreiben (bis MAX_Q)
  const fields = questions.length < MAX_Q && questions[questions.length - 1] !== '' ? [...questions, ''] : questions;
  const setQ = (i: number, v: string) => {
    const next = [...fields];
    next[i] = v;
    // leere Felder am Ende nicht speichern
    while (next.length && !next[next.length - 1].trim()) next.pop();
    setQuestions(next);
  };
  const removeQ = (i: number) => setQuestions(questions.filter((_, j) => j !== i));

  const fileBase = `gutgetan-arztgespraech-${dateKey(new Date())}`;
  const pdf = async () => {
    if (!summary) return;
    setBusy(true);
    try {
      const ok = await exportPdf(doctorHtml(summary, questions, withDays), fileBase + '.pdf');
      if (!ok) notify(t("Teilen nicht möglich"), t("Auf diesem Gerät kann die Datei nicht geteilt werden."));
    } catch {
      notify(t("PDF nicht möglich"), t("Das PDF konnte nicht erstellt werden. Du kannst die Übersicht als Text teilen."));
    } finally {
      setBusy(false);
    }
  };
  const text = async () => {
    if (!summary) return;
    try {
      const r = await shareText(doctorText(summary, questions, withDays), fileBase + '.txt');
      if (r === 'copied') notify(t('Kopiert'), t("Die Übersicht ist in der Zwischenablage – du kannst sie z. B. in eine Mail einfügen."));
      if (r === 'downloaded') notify(t('Gespeichert'), t("Die Übersicht wurde als Textdatei heruntergeladen."));
    } catch {
      notify(t('Teilen nicht möglich'), t("Die Übersicht konnte nicht geteilt werden."));
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12 }}>
          <Text style={{ fontSize: fs(22), fontWeight: '800', color: colors.text, flex: 1 }}>{t("Arztgespräch vorbereiten")}</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("Schließen")}>
            <Ionicons name="close" size={28} color={colors.text} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Text style={[styles.muted, { lineHeight: fs(20), marginBottom: 12 }]}>
            {t("Eine kurze Übersicht deiner Einträge und deine eigenen Fragen – zum Mitnehmen, Ausdrucken oder Vorzeigen. So gehst du gut vorbereitet und mit weniger Kraftaufwand ins Gespräch.")}
          </Text>

          <View style={[styles.chips, { marginBottom: 12 }]}>
            {RANGES.map((r) => {
              const active = r === range;
              return (
                <Pressable key={r} onPress={() => setRange(r)} accessibilityRole="button" accessibilityState={{ selected: active }} style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && { color: colors.onPrimary }]}>{t("{0} Tage", r)}</Text>
                </Pressable>
              );
            })}
          </View>

          <Card title={t("Überblick")} icon="document-text" tint={colors.accent}>
            {!summary || summary.recorded === 0 ? (
              <Text style={styles.muted}>{t("Für diesen Zeitraum gibt es noch keine Einträge im Befinden.")}</Text>
            ) : (
              summaryRows(summary).map(([k, v], i) => (
                <View key={k} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                  <Text style={[styles.muted, { fontSize: fs(13) }]}>{k}</Text>
                  <Text style={[styles.text, { fontWeight: '600', marginTop: 2 }]}>{v}</Text>
                </View>
              ))
            )}
          </Card>

          <Card title={t("Meine Fragen und Anliegen")} icon="chatbubbles" tint={colors.primary}>
            <Text style={[styles.muted, { marginBottom: 10, lineHeight: fs(19) }]}>
              {t("Tipp: Das Wichtigste zuerst. Was hat sich seit dem letzten Termin verändert? Was möchtest du unbedingt ansprechen?")}
            </Text>
            {fields.map((q, i) => (
              <View key={i} style={[styles.row, { gap: 8, marginBottom: 8 }]}>
                <Text style={[styles.text, { fontWeight: '700', width: 18 }]}>{i + 1}.</Text>
                <TextInput
                  value={q}
                  onChangeText={(v) => setQ(i, v)}
                  placeholder={i === 0 ? t("z. B. Kann meine Erschöpfung mit den Medikamenten zusammenhängen?") : t("Weitere Frage …")}
                  placeholderTextColor={colors.muted}
                  multiline
                  style={[styles.input, { flex: 1, minHeight: 44 }]}
                  accessibilityLabel={t("Frage {0}", i + 1)}
                />
                {i < questions.length && (
                  <Pressable onPress={() => removeQ(i)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Frage {0} löschen", i + 1)}>
                    <Ionicons name="close-circle-outline" size={22} color={colors.muted} />
                  </Pressable>
                )}
              </View>
            ))}
            <Text style={[styles.muted, { fontSize: fs(12) }]}>{t("Deine Fragen bleiben gespeichert, bis du sie löschst.")}</Text>
          </Card>

          <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 14, paddingHorizontal: 4 }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.text, { fontWeight: '600' }]}>{t("Einzelne Tage anhängen")}</Text>
              <Text style={styles.muted}>{t("Alle Tage mit Einträgen als Liste am Ende")}</Text>
            </View>
            <Switch value={withDays} onValueChange={setWithDays} trackColor={{ true: colors.primary }} accessibilityLabel={t("Einzelne Tage anhängen")} />
          </View>

          <View style={{ gap: 10 }}>
            <Button title={busy ? t("PDF wird erstellt …") : Platform.OS === 'web' ? t("Drucken oder als PDF speichern") : t("Als PDF teilen")} onPress={pdf} disabled={busy} />
            <Button title={t("Als Text teilen")} onPress={text} variant="secondary" />
          </View>
          <Text style={[styles.muted, { textAlign: 'center', marginTop: 12, fontSize: fs(12), lineHeight: fs(17) }]}>
            {t("Selbstbeobachtung – keine medizinische Bewertung. Die Datei entsteht auf deinem Gerät und wird nur geteilt, wenn du es auswählst.")}
          </Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
