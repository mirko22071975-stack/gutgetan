import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { FEEDBACK_EMAIL, MailKind, copyText, mailContent, openMail } from '../feedback';
import { useTheme } from '../theme';
import { t } from '../i18n';

/**
 * Auswahl für „Feedback geben“ und „Ich teste mit“:
 * E-Mail-Programm öffnen – oder Adresse bzw. Text kopieren, falls das Mailprogramm nicht funktioniert.
 */
export function FeedbackSheet({ kind, onClose }: { kind: MailKind | null; onClose: () => void }) {
  const { colors, styles, fs } = useTheme();
  const [done, setDone] = useState<'' | 'adr' | 'text' | 'fail' | 'nomail'>('');
  useEffect(() => setDone(''), [kind]);
  if (!kind) return null;

  const copy = async (what: 'adr' | 'text') => {
    const { subject, body } = mailContent(kind);
    const ok = await copyText(what === 'adr' ? FEEDBACK_EMAIL : `${subject}\n\n${body}`);
    setDone(ok ? what : 'fail');
  };
  const mail = async () => {
    const ok = await openMail(kind);
    if (ok) onClose();
    else setDone('nomail');
  };

  const row = (icon: React.ComponentProps<typeof Ionicons>['name'], title: string, sub: string, onPress: () => void, check = false) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.row, { gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.primarySoft, opacity: pressed ? 0.7 : 1 }]}
    >
      <Ionicons name={check ? 'checkmark-circle' : icon} size={24} color={check ? colors.protein : colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.text, { fontWeight: '700' }]}>{title}</Text>
        <Text style={styles.muted}>{sub}</Text>
      </View>
    </Pressable>
  );

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} accessibilityLabel={t("Schließen")}>
        <Pressable onPress={() => {}} style={{ backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36, gap: 10 }}>
          <View style={[styles.row, { justifyContent: 'space-between', marginBottom: 2 }]}>
            <Text style={[styles.text, { fontSize: fs(20), fontWeight: '800' }]}>{kind === 'join' ? t("Ich teste mit") : t("Feedback geben")}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("Schließen")}>
              <Ionicons name="close" size={26} color={colors.muted} />
            </Pressable>
          </View>
          <Text style={styles.muted}>
            {kind === 'join'
              ? t("Schick Mirko kurz Bescheid, dass du dabei bist – so, wie es für dich am einfachsten ist.")
              : t("Lob, Kritik oder Fehler – jede Rückmeldung hilft. Wähle, wie du sie schicken möchtest.")}
          </Text>
          <Text selectable style={[styles.text, { fontWeight: '700', marginBottom: 4 }]}>
            {FEEDBACK_EMAIL}
          </Text>
          {row('mail-outline', t("E-Mail schreiben"), t("Öffnet dein Mailprogramm mit vorbereitetem Text"), mail)}
          {row('copy-outline', done === 'adr' ? t("Adresse kopiert") : t("Adresse kopieren"), t("Zum Einfügen in jede Mail-App, z. B. Gmail"), () => copy('adr'), done === 'adr')}
          {row(
            'document-text-outline',
            done === 'text' ? t("Text kopiert") : t("Text kopieren"),
            t("Die vorbereiteten Fragen – zum Einfügen in eine Mail oder Nachricht"),
            () => copy('text'),
            done === 'text',
          )}
          {done === 'nomail' && (
            <Text style={[styles.text, { color: colors.over }]}>
              {t("Das Mailprogramm ließ sich nicht öffnen. Kopiere einfach die Adresse und schreib aus deiner Mail-App.")}
            </Text>
          )}
          {done === 'fail' && <Text style={[styles.text, { color: colors.over }]}>{t("Kopieren hat nicht geklappt. Du kannst die Adresse oben auch gedrückt halten und markieren.")}</Text>}
          <Text style={[styles.muted, { fontSize: fs(13), marginTop: 4 }]}>
            {t("Tipp: Klappt das Senden nicht, liegt es meist an den Mail-Einstellungen des Handys. Dann hilft „Adresse kopieren“.")}
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
