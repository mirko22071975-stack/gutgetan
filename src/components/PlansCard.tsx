import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Sparkles, useCalm, usePop } from './motion';
import { Animated, Pressable, Text, TextInput, View } from 'react-native';
import { addDays, dateKey, uid } from '../calc';
import { confirmDelete } from '../dialog';
import { weekStart } from '../insights';
import { useTheme } from '../theme';
import type { DayLog, Logs, Plan } from '../types';
import { Card } from './ui';
import { t, tk } from '../i18n';

const MAX_PLANS = 3;
const SUGGESTIONS = [
  tk("Liegepause am Mittag"),
  tk("Bildschirmpause"),
  tk("10 Min. an die frische Luft"),
  tk("Genug trinken"),
  tk("Früher ins Bett"),
  tk("Etwas, das mir Freude macht"),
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
  // Ideen: anfangs (noch keine Vorhaben) sichtbar, danach hinter „Ideen zeigen“
  const [showIdeas, setShowIdeas] = useState(plans.length === 0);
  const done = log.plansDone ?? [];
  const start = weekStart(day);
  const calm = useCalm();
  // Funken nur direkt nach dem eigenen Abhaken
  const [spark, setSpark] = useState<{ id: string; n: number }>({ id: '', n: 0 });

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

  const removePlan = (p: Plan) =>
    confirmDelete(t("Vorhaben entfernen?"), t("„{0}“ wird aus deiner Liste entfernt.", p.text), () =>
      setPlans((ps) => ps.filter((x) => x.id !== p.id)),
    );

  return (
    <Card title={t("Meine kleinen Vorhaben")} icon="checkbox">
      {plans.length === 0 && (
        <Text style={[styles.muted, { marginBottom: 10 }]}>
          {t("Wähle bis zu drei kleine Dinge, die dir guttun. Abhaken, wenn es gepasst hat – kein Muss. An schlechten Tagen hat Ruhe Vorrang.")}
        </Text>
      )}
      {plans.map((p) => {
        const isDone = done.includes(p.id);
        return (
          <Pressable
            key={p.id}
            onPress={() => {
              if (!isDone) setSpark((x) => ({ id: p.id, n: x.n + 1 }));
              updateLog({ plansDone: isDone ? done.filter((x) => x !== p.id) : [...done, p.id] });
            }}
            onLongPress={() => removePlan(p)}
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
            <PlanCheck done={isDone} color={isDone ? colors.gold : colors.muted} trigger={spark.id === p.id ? spark.n : 0} calm={calm} />
            <View style={{ flex: 1 }}>
              <Text style={styles.text}>{p.text}</Text>
              <Text style={styles.muted}>{t("diese Woche {0}×", weekCount(p.id))}</Text>
            </View>
            <Pressable
              onPress={() => removePlan(p)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t("„{0}“ entfernen", p.text)}
            >
              <Ionicons name="close" size={20} color={colors.muted} />
            </Pressable>
          </Pressable>
        );
      })}
      {plans.length < MAX_PLANS && (
        <>
          <View style={[styles.row, { gap: 8, marginTop: 12 }]}>
            <TextInput
              value={text}
              onChangeText={setText}
              onSubmitEditing={() => add(text)}
              placeholder={t("Eigenes Vorhaben …")}
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              style={[styles.input, { flex: 1 }]}
            />
            <Pressable
              onPress={() => add(text)}
              accessibilityRole="button"
              accessibilityLabel={t("Vorhaben hinzufügen")}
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
          <Pressable
            onPress={() => setShowIdeas((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showIdeas }}
            hitSlop={8}
            style={[styles.row, { gap: 6, marginTop: 12, alignSelf: 'flex-start' }]}
          >
            <Ionicons name="bulb-outline" size={16} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '600', fontSize: fs(14) }}>
              {showIdeas ? t("Ideen ausblenden") : t("Ideen zeigen")}
            </Text>
            <Ionicons name={showIdeas ? 'chevron-up' : 'chevron-down'} size={15} color={colors.primary} />
          </Pressable>
          {showIdeas && (
            <View style={[styles.chips, { marginBottom: 0, marginTop: 8 }]}>
              {SUGGESTIONS.map((s) => t(s)).filter((s) => !plans.some((p) => p.text === s)).map((s) => (
                <Pressable key={s} onPress={() => add(s)} style={[styles.chip, { paddingVertical: 6 }]}>
                  <Text style={[styles.chipText, { fontSize: fs(13) }]}>+ {s}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}
    </Card>
  );
}

/** Abhak-Kreis: beim Abhaken springt das Häkchen kurz auf und goldene Funken fliegen. */
function PlanCheck({ done, color, trigger, calm }: { done: boolean; color: string; trigger: number; calm: boolean }) {
  const pop = usePop(done ? trigger : 0, calm, 'bounce');
  return (
    <Animated.View style={{ width: 26, height: 26, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }] }}>
      <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={color} />
      <Sparkles trigger={done ? trigger : 0} calm={calm} color={color} />
    </Animated.View>
  );
}
