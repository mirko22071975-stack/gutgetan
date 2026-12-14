import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useTheme } from '../theme';
import { Card } from './ui';
import { useScale } from './Scales';
import { DayLog, SYMPTOMS } from '../types';
import { confirmDelete } from '../dialog';
import { t } from '../i18n';

const MAX_LEN = 40;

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
      () => setCustom((c) => c.filter((x) => x !== sym)),
      t('Entfernen'),
    );

  const chip = (sym: string, label: string, own: boolean) => {
    const active = symptoms.includes(sym);
    return (
      <Pressable
        key={sym}
        onPress={() => toggle(sym)}
        onLongPress={own && custom.includes(sym) ? () => remove(sym) : undefined}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityHint={own && custom.includes(sym) ? t('Lange drücken, um sie aus der Auswahl zu entfernen') : undefined}
        style={[styles.chip, active && styles.chipActive]}
      >
        <Text style={[styles.chipText, active && { color: colors.onPrimary }]}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <Card title={t('Beschwerden heute')} icon="medkit" tint={scale[1]}>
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
        {!adding && (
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
        <Text style={[styles.muted, { marginTop: 8 }]}>{t('Eigene Beschwerden: lange drücken zum Entfernen.')}</Text>
      )}
    </Card>
  );
}
