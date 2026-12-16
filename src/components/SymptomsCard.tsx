import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useTheme } from '../theme';
import { Card } from './ui';
import { useScale } from './Scales';
import { DayLog, SYMPTOMS } from '../types';
import { confirmDelete } from '../dialog';
import { t } from '../i18n';

const MAX_LEN = 40;
// Im Browser kein Markieren beim Antippen/Halten der Auswahl-Knöpfe
const noSelect = Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : null;

/**
 * „Beschwerden heute“: feste Auswahl, eigene Beschwerden (bleiben für die nächsten Tage
 * gespeichert) und ein kurzes Freitextfeld für Details des Tages.
 */
export function SymptomsCard({
  log,
  updateLog,
  custom,
  setCustom,
}: {
  log: DayLog;
  updateLog: (patch: Partial<DayLog>) => void;
  custom: string[];
  setCustom: (fn: (c: string[]) => string[]) => void;
}) {
  const { colors, styles } = useTheme();
  const scale = useScale();
  const symptoms = log.symptoms ?? [];
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  // Bearbeiten-Modus: eigene Beschwerden mit × entfernen (langes Drücken klappt im iPhone-Browser nicht)
  const [editing, setEditing] = useState(false);
  // zugeklappt: nur Kopfzeile mit Zusammenfassung – Antippen öffnet die Auswahl
  const [open, setOpen] = useState(false);

  // Eigene Beschwerden + alles, was an diesem Tag gewählt, aber nicht mehr in der Auswahl ist
  const fixed = SYMPTOMS as readonly string[];
  const extra = [...custom, ...symptoms.filter((s) => !fixed.includes(s) && !custom.includes(s))];

  const toggle = (sym: string) => {
    const active = symptoms.includes(sym);
    updateLog({ symptoms: active ? symptoms.filter((x) => x !== sym) : [...symptoms, sym], noSymptoms: undefined });
  };

  const add = () => {
    const name = text.trim().replace(/\s+/g, ' ').slice(0, MAX_LEN);
    setText('');
    setAdding(false);
    if (!name) return;
    const known = [...fixed.map((s) => t(s)), ...fixed, ...custom].find((s) => s.toLowerCase() === name.toLowerCase());
    // Schon vorhanden (auch als übersetzter Standardbegriff)? Dann nur auswählen.
    const existing = known ? fixed.find((s) => s === known || t(s) === known) ?? known : undefined;
    const sym = existing ?? name;
    if (!existing) setCustom((c) => [...c, name]);
    if (!symptoms.includes(sym)) updateLog({ symptoms: [...symptoms, sym], noSymptoms: undefined });
  };

  const remove = (sym: string) =>
    confirmDelete(
      t('„{0}“ aus der Auswahl entfernen?', sym),
      t('Bisherige Einträge bleiben erhalten.'),
      () => {
        setCustom((c) => {
          const next = c.filter((x) => x !== sym);
          if (!next.length) setEditing(false);
          return next;
        });
      },
      t('Entfernen'),
    );

  const chip = (sym: string, label: string, own: boolean) => {
    const active = symptoms.includes(sym);
    const removable = own && custom.includes(sym);
    if (editing && removable) {
      return (
        <Pressable
          key={sym}
          onPress={() => remove(sym)}
          accessibilityRole="button"
          accessibilityLabel={t('„{0}“ aus der Auswahl entfernen?', sym)}
          style={[styles.chip, styles.row, { gap: 6, borderWidth: 1.5, borderColor: colors.over }]}
        >
          <Text style={[styles.chipText, noSelect]}>{label}</Text>
          <Ionicons name="close-circle" size={18} color={colors.over} />
        </Pressable>
      );
    }
    return (
      <Pressable
        key={sym}
        onPress={() => toggle(sym)}
        onLongPress={removable ? () => remove(sym) : undefined}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={[styles.chip, active && styles.chipActive]}
      >
        <Text style={[styles.chipText, noSelect, active && { color: colors.onPrimary }]}>{label}</Text>
      </Pressable>
    );
  };

  const summary = log.noSymptoms
    ? t('Keine Beschwerden')
    : symptoms.length
      ? symptoms.map((x) => ((fixed as string[]).includes(x) ? t(x) : x)).join(', ')
      : '';

  const head = {
    title: t('Beschwerden heute'),
    icon: 'medkit' as const,
    tint: scale[1],
    onHeadPress: () => {
      setOpen((o) => !o);
      setAdding(false);
      setEditing(false);
    },
    headLabel: open ? t('Beschwerden zuklappen') : t('Beschwerden auswählen'),
    expanded: open,
    right: <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />,
  };

  if (!open) {
    return (
      <Card {...head}>
        <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t('Beschwerden auswählen')}>
          {summary ? (
            <View style={[styles.row, { gap: 8, alignItems: 'flex-start' }]}>
              <Ionicons
                name={log.noSymptoms ? 'checkmark-circle' : 'ellipse'}
                size={log.noSymptoms ? 18 : 10}
                color={log.noSymptoms ? colors.primary : scale[1]}
                style={{ marginTop: log.noSymptoms ? 1 : 6 }}
              />
              <Text style={[styles.text, { flex: 1, fontWeight: '600' }]}>{summary}</Text>
            </View>
          ) : (
            <View style={[styles.row, { gap: 6 }]}>
              <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
              <Text style={{ color: colors.primary, fontWeight: '600' }}>{t('Antippen zum Auswählen')}</Text>
            </View>
          )}
          {!!summary && !!log.symptomNote && (
            <Text style={[styles.muted, { marginTop: 4 }]} numberOfLines={2}>
              {log.symptomNote}
            </Text>
          )}
        </Pressable>
      </Card>
    );
  }

  return (
    <Card {...head}>
      <View style={styles.chips}>
        <Pressable
          onPress={() => updateLog({ noSymptoms: log.noSymptoms ? undefined : true, symptoms: [], symptomNote: undefined })}
          accessibilityRole="button"
          accessibilityState={{ selected: !!log.noSymptoms }}
          style={[styles.chip, styles.row, { gap: 5 }, log.noSymptoms && styles.chipActive]}
        >
          <Ionicons name="checkmark-circle" size={16} color={log.noSymptoms ? colors.onPrimary : colors.primary} />
          <Text style={[styles.chipText, log.noSymptoms && { color: colors.onPrimary }]}>{t('Keine Beschwerden')}</Text>
        </Pressable>
        {fixed.map((sym) => chip(sym, t(sym), false))}
        {extra.map((sym) => chip(sym, sym, true))}
        {!adding && !editing && (
          <Pressable
            onPress={() => setAdding(true)}
            accessibilityRole="button"
            accessibilityLabel={t('Eigene Beschwerde hinzufügen')}
            style={[styles.chip, styles.row, { gap: 4, backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.primary, borderStyle: 'dashed' }]}
          >
            <Ionicons name="add" size={16} color={colors.primary} />
            <Text style={styles.chipText}>{t('Eigene')}</Text>
          </Pressable>
        )}
      </View>

      {adding && (
        <View style={[styles.row, { gap: 8, marginTop: 4 }]}>
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus
            maxLength={MAX_LEN}
            returnKeyType="done"
            onSubmitEditing={add}
            placeholder={t('z. B. Atemnot, Muskelschmerzen')}
            placeholderTextColor={colors.muted}
            accessibilityLabel={t('Eigene Beschwerde')}
            style={[styles.input, { flex: 1 }]}
          />
          <Pressable
            onPress={add}
            accessibilityRole="button"
            accessibilityLabel={t('Hinzufügen')}
            style={({ pressed }) => [styles.chip, styles.chipActive, { marginBottom: 0, opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[styles.chipText, { color: colors.onPrimary }]}>{t('Hinzufügen')}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setText('');
              setAdding(false);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('Abbrechen')}
            hitSlop={8}
          >
            <Ionicons name="close" size={22} color={colors.muted} />
          </Pressable>
        </View>
      )}

      {symptoms.length > 0 && (
        <TextInput
          value={log.symptomNote ?? ''}
          onChangeText={(symptomNote) => updateLog({ symptomNote })}
          multiline
          placeholder={t('Was genau? (optional) – z. B. Knie links, seit dem Einkaufen')}
          placeholderTextColor={colors.muted}
          accessibilityLabel={t('Was genau? (optional)')}
          style={[styles.input, { minHeight: 48, marginTop: 10, textAlignVertical: 'top' }]}
        />
      )}
      {custom.length > 0 && (
        <Pressable
          onPress={() => setEditing((e) => !e)}
          accessibilityRole="button"
          hitSlop={8}
          style={[styles.row, { gap: 6, marginTop: 10, alignSelf: 'flex-start' }]}
        >
          <Ionicons name={editing ? 'checkmark' : 'create-outline'} size={16} color={colors.primary} />
          <Text style={[styles.text, { color: colors.primary, fontWeight: '600' }]}>
            {editing ? t('Fertig') : t('Eigene Beschwerden bearbeiten')}
          </Text>
        </Pressable>
      )}
      {editing && <Text style={[styles.muted, { marginTop: 4 }]}>{t('Tippe auf ×, um eine eigene Beschwerde aus der Auswahl zu entfernen. Bisherige Einträge bleiben erhalten.')}</Text>}
    </Card>
  );
}
