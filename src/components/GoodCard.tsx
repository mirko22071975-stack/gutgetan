import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, TextInput, View } from 'react-native';
import { useTheme } from '../theme';
import type { DayLog } from '../types';
import { Card } from './ui';
import { useCalm } from './motion';
import { t } from '../i18n';

const W = 104; // Breite der Truhe

/**
 * „Was hat mir heute gutgetan?“ als Schatztruhe:
 * Der Text wird mit „In die Schatzkiste legen“ als Blatt in die Truhe fallen gelassen.
 * Gespeichert wird wie bisher in `log.good` (mehrere Schätze eines Tages mit „ · “ verbunden).
 */
export function GoodCard({
  log,
  updateLog,
  treasureCount,
  onOpenTreasure,
}: {
  log: DayLog;
  updateLog: (p: Partial<DayLog>) => void;
  treasureCount: number;
  onOpenTreasure: () => void;
}) {
  const { colors, styles, fs } = useTheme();
  const calm = useCalm();
  const saved = log.good?.trim() ?? '';
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const writing = draft.trim().length > 0;

  // Nicht eingelegter Entwurf geht nicht verloren (z. B. beim Tabwechsel)
  const pending = useRef({ draft, editing, saved, updateLog });
  pending.current = { draft, editing, saved, updateLog };
  useEffect(
    () => () => {
      const p = pending.current;
      const d = p.draft.trim();
      if (!d) return;
      p.updateLog({ good: p.editing || !p.saved ? d : `${p.saved} · ${d}` });
    },
    [],
  );

  // Deckel öffnet sich, sobald geschrieben wird
  const lid = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(lid, { toValue: writing ? 1 : 0, duration: calm ? 0 : 350, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [writing, calm, lid]);

  // Blatt fällt hinein, Truhe hüpft, Funkeln
  const drop = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const [flying, setFlying] = useState('');

  const put = () => {
    const d = draft.trim();
    if (!d) {
      // beim Ändern alles gelöscht → Eintrag des Tages entfernen
      if (editing) {
        updateLog({ good: undefined });
        setEditing(false);
      }
      return;
    }
    updateLog({ good: editing || !saved ? d : `${saved} · ${d}` });
    setDraft('');
    setEditing(false);
    if (calm) return;
    setFlying(d);
    lid.setValue(1);
    drop.setValue(0);
    pop.setValue(0);
    Animated.sequence([
      Animated.timing(drop, { toValue: 1, duration: 650, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(lid, { toValue: 0, duration: 250, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true }),
          Animated.delay(700),
          Animated.timing(pop, { toValue: 2, duration: 450, useNativeDriver: true }),
        ]),
      ]),
    ]).start(() => setFlying(''));
  };

  const lidRot = lid.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-24deg'] });
  const lidY = lid.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const glow = lid.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  const dropY = drop.interpolate({ inputRange: [0, 1], outputRange: [-34, 46] });
  const dropO = drop.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] });
  const dropS = drop.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] });
  const dropR = drop.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '25deg'] });
  const chestScale = pop.interpolate({ inputRange: [0, 1, 2], outputRange: [1, 1.07, 1] });
  const burst = (dx: number, dy: number) => ({
    opacity: pop.interpolate({ inputRange: [0, 0.3, 1.4, 2], outputRange: [0, 1, 1, 0] }),
    transform: [
      { translateX: pop.interpolate({ inputRange: [0, 1, 2], outputRange: [0, dx, dx * 1.2] }) },
      { translateY: pop.interpolate({ inputRange: [0, 1, 2], outputRange: [0, dy, dy * 1.2] }) },
    ],
  });

  const wood = colors.gold;
  const band = 'rgba(0,0,0,0.18)';
  const showInput = !saved || editing || writing;

  return (
    <Card title={t("Was hat mir heute gutgetan?")} icon="leaf" accent="gold">
      <Text style={[styles.muted, { marginBottom: 4 }]}>{t("Was kommt heute in meine Schatzkiste? Kleine Dinge zählen – eine Pause, ein Gespräch, eine Mahlzeit.")}</Text>

      {/* Schatztruhe */}
      <Pressable
        onPress={onOpenTreasure}
        accessibilityRole="button"
        accessibilityLabel={t("Schatzkiste öffnen, {0} Schätze", treasureCount)}
        style={{ alignSelf: 'center', alignItems: 'center', width: W + 60, paddingTop: 40, paddingBottom: 6 }}
      >
        {flying ? (
          <Animated.View style={{ position: 'absolute', top: 6, zIndex: 3, opacity: dropO, transform: [{ translateY: dropY }, { scale: dropS }, { rotate: dropR }] }}>
            <Ionicons name="leaf" size={24} color={colors.gold} />
          </Animated.View>
        ) : null}
        {[
          [-56, -26, 'sparkles'],
          [56, -30, 'sparkles'],
          [-62, 14, 'star'],
          [62, 14, 'star'],
        ].map(([dx, dy, n], i) => (
          <Animated.View key={i} style={[{ position: 'absolute', top: 58, zIndex: 4 }, burst(dx as number, dy as number)]}>
            <Ionicons name={n as 'star'} size={i < 2 ? 20 : 14} color={colors.gold} />
          </Animated.View>
        ))}
        <Animated.View style={{ alignItems: 'center', transform: [{ scale: chestScale }] }}>
          {/* Leuchten aus der offenen Truhe */}
          <Animated.View
            style={{ position: 'absolute', top: -2, width: W - 16, height: 22, borderRadius: 11, backgroundColor: colors.goldSoft, opacity: glow, zIndex: 0 }}
          />
          {/* Deckel – klappt hinten am Scharnier auf */}
          <Animated.View
            style={{
              width: W,
              height: 30,
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
              backgroundColor: wood,
              overflow: 'hidden',
              zIndex: 2,
              transformOrigin: 'left bottom',
              transform: [{ translateY: lidY }, { rotate: lidRot }],
            }}
          >
            <View style={{ position: 'absolute', left: 18, top: 0, bottom: 0, width: 8, backgroundColor: band }} />
            <View style={{ position: 'absolute', right: 18, top: 0, bottom: 0, width: 8, backgroundColor: band }} />
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, backgroundColor: band }} />
          </Animated.View>
          {/* Truhe */}
          <View style={{ width: W, height: 54, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, backgroundColor: wood, overflow: 'hidden', marginTop: 2, zIndex: 1 }}>
            <View style={{ position: 'absolute', left: 18, top: 0, bottom: 0, width: 8, backgroundColor: band }} />
            <View style={{ position: 'absolute', right: 18, top: 0, bottom: 0, width: 8, backgroundColor: band }} />
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, backgroundColor: band }} />
          </View>
          {/* Schloss */}
          <View
            style={{
              position: 'absolute',
              top: 24,
              width: 20,
              height: 24,
              borderRadius: 5,
              backgroundColor: colors.card,
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 3,
            }}
          >
            <View style={{ width: 4, height: 9, borderRadius: 2, backgroundColor: wood }} />
          </View>
          {/* Anzahl */}
          <View
            style={{
              position: 'absolute',
              top: -12,
              right: -14,
              minWidth: 28,
              height: 28,
              paddingHorizontal: 6,
              borderRadius: 14,
              backgroundColor: colors.card,
              borderWidth: 2,
              borderColor: wood,
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 5,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: fs(13) }}>{treasureCount}</Text>
          </View>
        </Animated.View>
      </Pressable>

      {/* Was heute schon drin ist */}
      {saved && !editing ? (
        <View style={{ marginTop: 6, padding: 12, borderRadius: 12, backgroundColor: colors.goldSoft, gap: 4 }}>
          <Text style={[styles.muted, { fontSize: fs(13) }]}>{t("Heute in deiner Schatzkiste")}</Text>
          <Text style={[styles.text, { lineHeight: fs(21) }]}>{saved}</Text>
          <Pressable
            onPress={() => {
              setDraft(saved);
              setEditing(true);
            }}
            hitSlop={8}
            accessibilityRole="button"
            style={[styles.row, { gap: 4, alignSelf: 'flex-start', marginTop: 2 }]}
          >
            <Ionicons name="pencil" size={14} color={colors.muted} />
            <Text style={[styles.muted, { fontWeight: '600' }]}>{t("Ändern")}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Eingabe */}
      <TextInput
        value={draft}
        onChangeText={setDraft}
        multiline
        submitBehavior="blurAndSubmit"
        returnKeyType="done"
        onSubmitEditing={put}
        placeholder={saved && !editing ? t("Noch etwas dazulegen …") : t("z. B. Mittagspause im Liegen, Telefonat mit meiner Schwester")}
        placeholderTextColor={colors.muted}
        accessibilityLabel={t("Was hat mir heute gutgetan?")}
        style={[styles.input, { minHeight: showInput ? 60 : 44, textAlignVertical: 'top', marginTop: 10 }]}
      />
      {(writing || editing) && (
        <Pressable
          onPress={put}
          disabled={!writing && !editing}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.row,
            { gap: 8, justifyContent: 'center', marginTop: 10, padding: 12, borderRadius: 12, backgroundColor: colors.gold, opacity: !writing && !editing ? 0.5 : pressed ? 0.8 : 1 },
          ]}
        >
          <Ionicons name="leaf" size={18} color={colors.onPrimary} />
          <Text style={{ color: colors.onPrimary, fontWeight: '700', fontSize: fs(15) }}>
            {editing ? t("Speichern") : t("In die Schatzkiste legen")}
          </Text>
        </Pressable>
      )}
      {editing && (
        <Pressable onPress={() => { setEditing(false); setDraft(''); }} accessibilityRole="button" style={{ alignSelf: 'center', padding: 8 }}>
          <Text style={[styles.muted, { fontWeight: '600' }]}>{t("Abbrechen")}</Text>
        </Pressable>
      )}

      <Pressable
        onPress={onOpenTreasure}
        accessibilityRole="button"
        style={({ pressed }) => [styles.row, { gap: 8, marginTop: 10, padding: 12, borderRadius: 12, backgroundColor: colors.goldSoft, opacity: pressed ? 0.7 : 1 }]}
      >
        <Ionicons name="leaf" size={18} color={colors.gold} />
        <Text style={[styles.text, { flex: 1, fontWeight: '600' }]}>{t("Meine Schatzkiste ansehen")}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>
    </Card>
  );
}
