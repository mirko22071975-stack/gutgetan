import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { addDays, dateKey, uid } from '../calc';
import { confirmDelete } from '../dialog';
import { weekStart } from '../insights';
import { useTheme } from '../theme';
import type { DayLog, Logs, Plan } from '../types';
import { Card } from './ui';

const MAX_PLANS = 3;
const SUGGESTIONS = [
  'Liegepause am Mittag',
  'Bildschirmpause',
  '10 Min. an die frische Luft',
  'Genug trinken',
  'Früher ins Bett',
  'Etwas, das mir Freude macht',
];

/** Kleine, selbst gewählte Vorhaben – abhaken ohne Druck. */
export function PlansCard({
  plans,
  setPlans,
  logs,
  day,
  log,
  updateLog,
}: {
  plans: Plan[];
  setPlans: (fn: (p: Plan[]) => Plan[]) => void;
  logs: Logs;
  day: Date;
  log: DayLog;
  updateLog: (patch: Partial<DayLog>) => void;
}) {
  const { colors, styles, fs } = useTheme();
  const [text, setText] = useState('');
  const done = log.plansDone ?? [];
  const start = weekStart(day);

  const weekCount = (id: string) => {
    let n = 0;
    for (let i = 0; i < 7; i++) if (logs[dateKey(addDays(start, i))]?.plansDone?.includes(id)) n++;
    return n;
  };

  const add = (t: string) => {
    const v = t.trim();
    if (!v || plans.length >= MAX_PLANS) return;
    setPlans((p) => [...p, { id: uid(), text: v, createdAt: Date.now() }]);
    setText('');
  };

  return (
    <Card title="Meine kleinen Vorhaben" icon="checkbox">
      {plans.length === 0 && (
        <Text style={[styles.muted, { marginBottom: 10 }]}>
          Wähle bis zu drei kleine Dinge, die dir guttun. Abhaken, wenn es gepasst hat – kein Muss. An schlechten Tagen
          hat Ruhe Vorrang.
        </Text>
      )}
      {plans.map((p) => {
        const isDone = done.includes(p.id);
        return (
          <Pressable
            key={p.id}
            onPress={() =>
              updateLog({ plansDone: isDone ? done.filter((x) => x !== p.id) : [...done, p.id] })
            }
            onLongPress={() =>
              confirmDelete('Vorhaben entfernen?', `„${p.text}“ wird aus deiner Liste entfernt.`, () =>
                setPlans((ps) => ps.filter((x) => x.id !== p.id)),
              )
            }
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isDone }}
            style={({ pressed }) => [
              styles.row,
              {
                gap: 10,
                paddingVertical: 10,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                opacity: pressed ? 0.6 : 1,
              },
            ]}
          >
            <Ionicons
              name={isDone ? 'checkmark-circle' : 'ellipse-outline'}
              size={26}
              color={isDone ? colors.gold : colors.muted}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.text}>{p.text}</Text>
              <Text style={styles.muted}>diese Woche {weekCount(p.id)}×</Text>
            </View>
          </Pressable>
        );
      })}
      {plans.length > 0 && (
        <Text style={[styles.muted, { marginTop: 8 }]}>Lange drücken, um ein Vorhaben zu entfernen.</Text>
      )}
      {plans.length < MAX_PLANS && (
        <>
          <View style={[styles.row, { gap: 8, marginTop: 12 }]}>
            <TextInput
              value={text}
              onChangeText={setText}
              onSubmitEditing={() => add(text)}
              placeholder="Eigenes Vorhaben …"
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              style={[styles.input, { flex: 1 }]}
            />
            <Pressable
              onPress={() => add(text)}
              accessibilityRole="button"
              accessibilityLabel="Vorhaben hinzufügen"
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.primary,
              }}
            >
              <Ionicons name="add" size={24} color={colors.onPrimary} />
            </Pressable>
          </View>
          <Text style={[styles.label, { marginTop: 10 }]}>Ideen</Text>
          <View style={[styles.chips, { marginBottom: 0 }]}>
            {SUGGESTIONS.filter((s) => !plans.some((p) => p.text === s)).map((s) => (
              <Pressable key={s} onPress={() => add(s)} style={[styles.chip, { paddingVertical: 6 }]}>
                <Text style={[styles.chipText, { fontSize: fs(13) }]}>+ {s}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </Card>
  );
}
