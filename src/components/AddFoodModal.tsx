import { useTheme } from '../theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useMemo, useState } from 'react';
import {
  SectionList,
  KeyboardAvoidingView,
  ScrollView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BASE_FOODS, DEFAULT_COUNT, isDrink, isFood, suggestionRank } from '../data/foods';
import { portionText } from '../portion';
import { TOPPING_BASES, toppingFood } from '../data/toppings';
import { de, num, uid } from '../calc';
import { confirmDelete as askDelete, notify } from '../dialog';
import { Entry, Food, FoodKind, Meal, MEALS, QuickItem } from '../types';
import { quickKey } from '../quick';
import { parseMeal } from '../quickParse';
import { BarcodeScanner } from './BarcodeScanner';
import { Button, Chips, Field } from './ui';

type Mode = 'search' | 'amount' | 'custom' | 'quick' | 'text';
type Tab = 'speise' | 'getraenk';

export function AddFoodModal({
  visible,
  initialMeal,
  customFoods,
  onClose,
  onAdd,
  onSaveFood,
  onDeleteFood,
  recent = [],
  favorites = [],
  onToggleFavorite,
}: {
  visible: boolean;
  initialMeal: Meal;
  customFoods: Food[];
  onClose: () => void;
  onAdd: (e: Entry) => void;
  onSaveFood: (f: Food) => void;
  onDeleteFood: (id: string) => void;
  recent?: QuickItem[];
  favorites?: QuickItem[];
  onToggleFavorite?: (q: QuickItem) => void;
}) {
  const { colors, styles, fs, quiet } = useTheme();
  const [mode, setMode] = useState<Mode>('search');
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Food | null>(null);
  const [grams, setGrams] = useState('100');
  const [count, setCount] = useState(1);
  const [toppings, setToppings] = useState<string[]>([]);
  const stepBtn = {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: colors.primarySoft,
  };

  const [tab, setTab] = useState<Tab>('speise');
  const [asDrink, setAsDrink] = useState(false);
  const [cKind, setCKind] = useState<FoodKind>('speise');

  // Eigene Lebensmittel / Schnelleingabe
  const [cName, setCName] = useState('');
  const [cKcal, setCKcal] = useState('');
  const [cP, setCP] = useState('');
  const [cC, setCC] = useState('');
  const [cF, setCF] = useState('');
  const [cBarcode, setCBarcode] = useState<string | undefined>();
  const [scanning, setScanning] = useState(false);
  const [freeText, setFreeText] = useState('');
  const [skip, setSkip] = useState<number[]>([]);
  const parsed = useMemo(() => parseMeal(freeText, customFoods), [freeText, customFoods]);
  const parsedItems = parsed.items.filter((_, i) => !skip.includes(i));
  const addParsed = () => {
    const now = Date.now();
    parsedItems.forEach((it, i) => onAdd({ ...it.entry, id: uid(), meal, createdAt: now + i }));
    setFreeText('');
    setSkip([]);
    onClose();
  };

  React.useEffect(() => {
    if (visible) {
      setMeal(initialMeal);
      setMode('search');
      setTab('speise');
      setQuery('');
      setSelected(null);
      setFreeText('');
      setSkip([]);
    }
  }, [visible, initialMeal]);

  const favKeys = new Set(favorites.map(quickKey));
  const fitsQuick = (q: QuickItem) => (tab === 'getraenk' ? q.drinkMl != null : q.drinkMl == null);
  const favList = favorites.filter(fitsQuick);
  const recentList = recent.filter((q) => fitsQuick(q) && !favKeys.has(quickKey(q))).slice(0, 5);

  /** Ein Tipp: Vorlage direkt in die gewählte Mahlzeit eintragen. */
  const addQuick = (q: QuickItem) => {
    onAdd({ ...q, id: uid(), meal, createdAt: Date.now() });
    onClose();
  };

  const quickRow = (q: QuickItem) => {
    const fav = favKeys.has(quickKey(q));
    return (
      <View
        key={quickKey(q)}
        style={[styles.row, { gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }]}
      >
        {onToggleFavorite && (
          <Pressable
            onPress={() => onToggleFavorite(q)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={fav ? `${q.name} aus Favoriten entfernen` : `${q.name} als Favorit merken`}
          >
            <Ionicons name={fav ? 'star' : 'star-outline'} size={22} color={fav ? colors.gold : colors.muted} />
          </Pressable>
        )}
        <Pressable
          onPress={() => addQuick(q)}
          accessibilityRole="button"
          accessibilityLabel={`${q.name} eintragen`}
          style={({ pressed }) => [styles.row, { flex: 1, gap: 10, opacity: pressed ? 0.6 : 1 }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.text} numberOfLines={2}>
              {q.name}
            </Text>
            <Text style={styles.muted}>
              {q.amountLabel ? `${q.amountLabel} · ` : ''}
              {q.grams} {q.drinkMl != null ? 'ml' : 'g'}{quiet ? '' : ` · ${q.kcal} kcal`}
            </Text>
          </View>
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.primary,
            }}
          >
            <Ionicons name="add" size={22} color={colors.onPrimary} />
          </View>
        </Pressable>
      </View>
    );
  };

  const quickHeader =
    !query.trim() && (favList.length > 0 || recentList.length > 0) ? (
      <View style={{ marginBottom: 4 }}>
        {favList.length > 0 && (
          <>
            <Text style={[styles.label, { marginTop: 8, marginBottom: 2, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }]}>
              Favoriten
            </Text>
            {favList.map(quickRow)}
          </>
        )}
        {recentList.length > 0 && (
          <>
            <Text style={[styles.label, { marginTop: 14, marginBottom: 2, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }]}>
              Zuletzt gegessen
            </Text>
            {recentList.map(quickRow)}
          </>
        )}
        <Text style={[styles.muted, { marginTop: 8 }]}>
          Ein Tipp trägt es direkt ein. Mit dem Stern merkst du es dir als Favorit.
        </Text>
      </View>
    ) : undefined;

  const sections = useMemo(() => {
    const fits = tab === 'speise' ? isFood : isDrink;
    const q = query.trim().toLowerCase();
    if (q) {
      const data = [...customFoods, ...BASE_FOODS].filter((f) => fits(f) && f.name.toLowerCase().includes(q));
      return data.length ? [{ title: 'Suchergebnisse', data }] : [];
    }
    const mealLabel = MEALS.find((m) => m.key === meal)?.label ?? '';
    const own = customFoods.filter(fits);
    const base = BASE_FOODS.filter(fits);
    // Typisches für diese Mahlzeit zuerst (z. B. bei Snacks: Chips, Eis & Süßes vor Obst)
    const suggested = base
      .filter((f) => f.meals?.includes(meal))
      .sort((x, y) => suggestionRank(x, meal) - suggestionRank(y, meal));
    const rest = base.filter((f) => !f.meals?.includes(meal));
    return [
      { title: 'Eigene & gescannte', data: own },
      { title: `Vorschläge für ${mealLabel}`, data: suggested },
      { title: tab === 'speise' ? 'Weitere Speisen' : 'Weitere Getränke', data: rest },
    ].filter((sec) => sec.data.length > 0);
  }, [customFoods, query, tab, meal]);

  const resetCustom = () => {
    setCName('');
    setCKcal('');
    setCP('');
    setCC('');
    setCF('');
    setCBarcode(undefined);
    setCKind(tab === 'getraenk' ? 'getraenk' : 'speise');
  };

  const pick = (f: Food, drink = tab === 'getraenk' && isDrink(f)) => {
    setSelected(f);
    setAsDrink(drink);
    setGrams(String(f.portion ?? 100));
    setCount(DEFAULT_COUNT[f.id] ?? 1);
    setToppings([]);
    setMode('amount');
  };

  const byCount = !!(selected?.portion && selected.portionLabel);
  const g = byCount ? count * selected!.portion! : num(grams) ?? 0;
  const base = selected ? TOPPING_BASES[selected.id] : undefined;
  const faces = base?.factor ?? 0;
  // Belag: Summe aller gewählten Beläge für alle Scheiben/Hälften
  const chosen = (base?.groups.flatMap((grp) => grp.items) ?? []).filter((t) => toppings.includes(t.foodId));
  const top = chosen.reduce(
    (acc, t) => {
      const food = toppingFood(t);
      if (!food) return acc;
      const gr = t.grams * faces * count;
      return {
        grams: acc.grams + gr,
        kcal: acc.kcal + (food.kcal * gr) / 100,
        protein: acc.protein + (food.protein * gr) / 100,
        carbs: acc.carbs + (food.carbs * gr) / 100,
        fat: acc.fat + (food.fat * gr) / 100,
      };
    },
    { grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const total = selected
    ? {
        kcal: selected.kcal * (g / 100) + top.kcal,
        protein: selected.protein * (g / 100) + top.protein,
        carbs: selected.carbs * (g / 100) + top.carbs,
        fat: selected.fat * (g / 100) + top.fat,
      }
    : { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const factor = g / 100;

  const confirmAmount = () => {
    if (!selected || g <= 0) return;
    onAdd({
      id: uid(),
      meal,
      name: chosen.length ? `${selected.name} mit ${chosen.map((t) => t.label).join(', ')}` : selected.name,
      grams: Math.round(g + top.grams),
      kcal: Math.round(total.kcal),
      protein: +total.protein.toFixed(1),
      carbs: +total.carbs.toFixed(1),
      fat: +total.fat.toFixed(1),
      drinkMl: asDrink ? g : undefined,
      amountLabel: byCount ? portionText(selected.portionLabel!, count) : undefined,
      createdAt: Date.now(),
    });
    onClose();
  };

  const saveCustom = () => {
    const kcal = num(cKcal);
    if (!cName.trim() || kcal === undefined) {
      notify('Angaben fehlen', 'Bitte mindestens Name und Kalorien angeben.');
      return;
    }
    const food: Food = {
      id: 'c_' + uid(),
      name: cName.trim(),
      kcal,
      protein: num(cP) ?? 0,
      carbs: num(cC) ?? 0,
      fat: num(cF) ?? 0,
      custom: true,
      barcode: cBarcode,
      kind: cKind,
    };
    onSaveFood(food);
    resetCustom();
    pick(food, cKind === 'getraenk');
  };

  const saveQuick = () => {
    const kcal = num(cKcal);
    if (kcal === undefined || kcal <= 0) {
      notify('Angaben fehlen', 'Bitte die Kalorien angeben.');
      return;
    }
    onAdd({
      id: uid(),
      meal,
      name: cName.trim() || 'Schnelleintrag',
      grams: 0,
      kcal: Math.round(kcal),
      protein: num(cP) ?? 0,
      carbs: num(cC) ?? 0,
      fat: num(cF) ?? 0,
      createdAt: Date.now(),
    });
    resetCustom();
    onClose();
  };

  const confirmDelete = (f: Food) =>
    askDelete('Lebensmittel löschen?', `„${f.name}“ aus deinen eigenen Lebensmitteln entfernen?`, () =>
      onDeleteFood(f.id),
    );

  const title =
    mode === 'search' ? 'Hinzufügen'
    : mode === 'amount' ? 'Menge festlegen'
    : mode === 'custom' ? 'Eigenes Lebensmittel'
    : mode === 'text' ? 'Schnell eintragen'
    : 'Schnelleintrag';

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.row, { padding: 16, justifyContent: 'space-between' }]}>
            {mode !== 'search' ? (
              <Pressable onPress={() => setMode('search')} hitSlop={12}>
                <Text style={{ color: colors.primary, fontSize: fs(16) }}>‹ Zurück</Text>
              </Pressable>
            ) : (
              <View style={{ width: 60 }} />
            )}
            <Text style={styles.h2}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={{ color: colors.primary, fontSize: fs(16) }}>Schließen</Text>
            </Pressable>
          </View>

          <View style={{ paddingHorizontal: 16 }}>
            <Chips options={MEALS.map((m) => ({ value: m.key, label: m.label }))} value={meal} onChange={setMeal} />
          </View>

          {mode === 'search' && (
            <View style={{ flex: 1, paddingHorizontal: 16 }}>
              <View style={[styles.row, { gap: 8, marginBottom: 10 }]}>
                {(['speise', 'getraenk'] as Tab[]).map((t) => {
                  const active = tab === t;
                  return (
                    <Pressable
                      key={t}
                      onPress={() => setTab(t)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 12,
                        alignItems: 'center',
                        backgroundColor: active ? colors.primary : colors.card,
                        borderWidth: 1,
                        borderColor: active ? colors.primary : colors.border,
                      }}
                    >
                      <View style={[styles.row, { gap: 8 }]}>
                        <Ionicons
                          name={t === 'speise' ? (active ? 'restaurant' : 'restaurant-outline') : active ? 'cafe' : 'cafe-outline'}
                          size={18}
                          color={active ? colors.onPrimary : colors.text}
                        />
                        <Text style={{ fontSize: fs(16), fontWeight: '700', color: active ? colors.onPrimary : colors.text }}>
                          {t === 'speise' ? 'Speisen' : 'Getränke'}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable
                onPress={() => { setSkip([]); setMode('text'); }}
                accessibilityRole="button"
                accessibilityLabel="Schnell eintragen: einfach schreiben oder sprechen"
                style={({ pressed }) => [
                  styles.row,
                  { gap: 12, padding: 12, borderRadius: 14, marginBottom: 10, backgroundColor: colors.accentSoft, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
                  <Ionicons name="mic" size={20} color={colors.onPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.text, { fontWeight: '700' }]}>Schnell eintragen</Text>
                  <Text style={styles.muted}>Einfach schreiben oder sprechen – ohne Suchen</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.muted} />
              </Pressable>
              <TextInput
                placeholder={tab === 'speise' ? 'Speise suchen, z. B. Haferflocken' : 'Getränk suchen, z. B. Kaffee'}
                placeholderTextColor={colors.muted}
                value={query}
                onChangeText={setQuery}
                style={[styles.input, { marginBottom: 10 }]}
                autoCorrect={false}
              />
              <View style={[styles.row, { gap: 8, marginBottom: 10 }]}>
                <View style={{ flex: 1 }}>
                  <Button title="+ Eigenes" variant="secondary" onPress={() => { resetCustom(); setCName(query); setMode('custom'); }} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title="Barcode" variant="secondary" onPress={() => setScanning(true)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button title="Nur kcal" variant="secondary" onPress={() => { resetCustom(); setMode('quick'); }} />
                </View>
              </View>
              <SectionList
                sections={sections}
                keyExtractor={(f) => f.id}
                stickySectionHeadersEnabled={false}
                keyboardShouldPersistTaps="handled"
                ListHeaderComponent={quickHeader}
                renderSectionHeader={({ section }) => (
                  <Text style={[styles.label, { marginTop: 14, marginBottom: 2, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }]}>
                    {section.title}
                  </Text>
                )}
                ListEmptyComponent={
                  <Text style={[styles.muted, { textAlign: 'center', marginTop: 24 }]}>
                    Nichts gefunden – lege es als eigenes Lebensmittel an.
                  </Text>
                }
                ListFooterComponent={
                  <Text style={[styles.muted, { marginVertical: 16 }]}>
                    Richtwerte pro {tab === 'speise' ? '100 g' : '100 ml'}. Bei verpackten Produkten sind die Angaben auf der Packung genauer.
                  </Text>
                }
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => pick(item)}
                    onLongPress={item.custom ? () => confirmDelete(item) : undefined}
                    style={({ pressed }) => [
                      {
                        paddingVertical: 12,
                        borderBottomWidth: 1,
                        borderBottomColor: colors.border,
                        opacity: pressed ? 0.6 : 1,
                      },
                    ]}
                  >
                    <View style={[styles.row, { justifyContent: 'space-between' }]}>
                      <Text style={[styles.text, { flex: 1 }]}>
                        {item.name}
                        {item.custom ? '  ★' : ''}
                      </Text>
                      {!quiet && <Text style={styles.muted}>{de(item.kcal, 0)} kcal</Text>}
                    </View>
                    <Text style={styles.muted}>
                      {item.portion
                        ? `${item.portionLabel ?? 'Portion'} = ${item.portion} ${tab === 'getraenk' ? 'ml' : 'g'}${quiet ? '' : ` ≈ ${Math.round((item.kcal * item.portion) / 100)} kcal`}`
                        : quiet ? '' : `E ${de(item.protein)} g · KH ${de(item.carbs)} g · F ${de(item.fat)} g`}
                    </Text>
                  </Pressable>
                )}
              />
            </View>
          )}

          {mode === 'text' && (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingTop: 4 }} keyboardShouldPersistTaps="handled">
              <Text style={[styles.muted, { marginBottom: 8 }]}>
                Schreib auf, was du gegessen oder getrunken hast – so, wie du es sagen würdest.
              </Text>
              <TextInput
                value={freeText}
                onChangeText={(t) => { setFreeText(t); setSkip([]); }}
                placeholder="z. B. 2 Scheiben Dinkelbrot mit Butter und Käse, ein Kaffee mit Milch"
                placeholderTextColor={colors.muted}
                multiline
                autoFocus
                accessibilityLabel="Was hast du gegessen oder getrunken?"
                style={[styles.input, { minHeight: 90, textAlignVertical: 'top', paddingTop: 12 }]}
              />
              <View style={[styles.row, { gap: 8, marginTop: 8 }]}>
                <Ionicons name="mic-outline" size={18} color={colors.muted} />
                <Text style={[styles.muted, { flex: 1 }]}>
                  Tipp: Tippe auf das Mikrofon deiner Tastatur und sprich einfach.
                </Text>
              </View>

              {parsed.items.length > 0 && (
                <Text style={[styles.label, { marginTop: 18, marginBottom: 2, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }]}>
                  Erkannt
                </Text>
              )}
              {parsed.items.map((it, i) => {
                const off = skip.includes(i);
                return (
                  <View
                    key={i}
                    style={[styles.row, { gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border, opacity: off ? 0.4 : 1 }]}
                  >
                    <Ionicons name={it.drink ? 'water' : 'restaurant'} size={18} color={colors.accent} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.text, off && { textDecorationLine: 'line-through' }]}>{it.entry.name}</Text>
                      <Text style={styles.muted}>
                        {it.entry.amountLabel ? `${it.entry.amountLabel} · ` : ''}
                        {it.entry.grams} {it.drink ? 'ml' : 'g'}{quiet ? '' : ` · ${it.entry.kcal} kcal`}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => setSkip((l) => (off ? l.filter((x) => x !== i) : [...l, i]))}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={off ? `${it.entry.name} doch eintragen` : `${it.entry.name} weglassen`}
                    >
                      <Ionicons name={off ? 'add-circle-outline' : 'close-circle-outline'} size={24} color={colors.muted} />
                    </Pressable>
                  </View>
                );
              })}

              {parsed.unknown.length > 0 && (
                <View style={{ marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: colors.goldSoft }}>
                  <Text style={[styles.text, { fontWeight: '700' }]}>Nicht erkannt</Text>
                  <Text style={[styles.text, { marginTop: 2 }]}>{parsed.unknown.map((u) => `„${u}“`).join(', ')}</Text>
                  <Text style={[styles.muted, { marginTop: 4 }]}>
                    Das kannst du danach über die Suche oder „+ Eigenes“ eintragen – oder einfach weglassen.
                  </Text>
                </View>
              )}

              {parsedItems.length > 0 && (
                <View style={{ marginTop: 18 }}>
                  <Text style={[styles.muted, { marginBottom: 8 }]}>
                    {quiet ? '' : `Zusammen ca. ${parsedItems.reduce((a, it) => a + it.entry.kcal, 0)} kcal · `}Mengen sind Richtwerte und lassen sich
                    im Tagebuch jederzeit löschen.
                  </Text>
                  <Button
                    title={parsedItems.length === 1 ? '1 Eintrag übernehmen' : `${parsedItems.length} Einträge übernehmen`}
                    onPress={addParsed}
                  />
                </View>
              )}
            </ScrollView>
          )}

          {mode === 'amount' && selected && (
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
              <Text style={[styles.h2, { marginBottom: 4 }]}>{selected.name}</Text>
              <Text style={[styles.muted, { marginBottom: 16 }]}>
                {selected.brand ? `${selected.brand} · ` : ''}
                {quiet ? '' : `${de(selected.kcal, 0)} kcal pro 100 ${asDrink ? 'ml' : 'g'}`}
                {selected.barcode ? '\nQuelle: Open Food Facts bzw. eigene Angabe – bei Abweichung bitte mit der Packung vergleichen.' : ''}
              </Text>
              {byCount ? (
                <View style={{ alignItems: 'center', marginBottom: 16 }}>
                  <View style={[styles.row, { gap: 24 }]}>
                    <Pressable
                      onPress={() => setCount((c) => Math.max(1, c - 1))}
                      disabled={count <= 1}
                      accessibilityRole="button"
                      accessibilityLabel="Weniger"
                      style={({ pressed }) => [stepBtn, { opacity: count <= 1 ? 0.35 : pressed ? 0.6 : 1 }]}
                    >
                      <Ionicons name="remove" size={30} color={colors.primary} />
                    </Pressable>
                    <Text style={[styles.h1, { fontSize: fs(44), minWidth: 64, textAlign: 'center' }]} accessibilityLiveRegion="polite">
                      {count}
                    </Text>
                    <Pressable
                      onPress={() => setCount((c) => Math.min(99, c + 1))}
                      accessibilityRole="button"
                      accessibilityLabel="Mehr"
                      style={({ pressed }) => [stepBtn, { opacity: pressed ? 0.6 : 1 }]}
                    >
                      <Ionicons name="add" size={30} color={colors.primary} />
                    </Pressable>
                  </View>
                  <Text style={[styles.text, { fontWeight: '600', marginTop: 8 }]}>
                    {portionText(selected.portionLabel!, count)}
                  </Text>
                  <Text style={styles.muted}>
                    = {de(g, 0)} {asDrink ? 'ml' : 'g'}
                  </Text>
                </View>
              ) : (
                <>
                  <Field label={asDrink ? 'Menge in ml' : 'Menge in g'} keyboardType="decimal-pad" value={grams} onChangeText={setGrams} autoFocus selectTextOnFocus />
                  <View style={[styles.chips]}>
                    {(asDrink ? [150, 200, 250, 330, 500] : [50, 100, 150, 200]).map((v) => (
                      <Pressable key={v} style={styles.chip} onPress={() => setGrams(String(v))}>
                        <Text style={styles.chipText}>{v} {asDrink ? 'ml' : 'g'}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              {base && (
                <View style={{ marginBottom: 8 }}>
                  <Text style={[styles.h2, { fontSize: fs(16), marginBottom: 2 }]}>{base.title}</Text>
                  <Text style={[styles.muted, { marginBottom: 10 }]}>
                    {base.hint}
                  </Text>
                  {base.groups.map((grp) => (
                    <View key={grp.title}>
                      <Text style={styles.label}>{grp.title}</Text>
                      <View style={styles.chips}>
                        {grp.items.map((t) => {
                          const active = toppings.includes(t.foodId);
                          return (
                            <Pressable
                              key={t.foodId}
                              onPress={() =>
                                setToppings((cur) =>
                                  active ? cur.filter((x) => x !== t.foodId) : [...cur, t.foodId],
                                )
                              }
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                              style={[styles.chip, { paddingVertical: 6 }, active && styles.chipActive]}
                            >
                              <Text style={[styles.chipText, { fontSize: fs(13) }, active && { color: colors.onPrimary }]}>
                                {t.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              )}
              {!quiet && <View style={[styles.card, { alignItems: 'center' }]}>
                <Text style={styles.h1}>{Math.round(total.kcal)} kcal</Text>
                <Text style={styles.muted}>
                  E {de(total.protein)} g · KH {de(total.carbs)} g · F {de(total.fat)} g
                </Text>
                {top.kcal > 0 && (
                  <Text style={[styles.muted, { marginTop: 4 }]}>
                    davon {selected.name} {Math.round(selected.kcal * factor)} kcal · {base?.groups === TOPPING_BASES.muesli.groups ? 'Zutaten' : 'Belag'} {Math.round(top.kcal)} kcal
                  </Text>
                )}
              </View>}
              <Button title="Hinzufügen" onPress={confirmAmount} disabled={g <= 0} />
            </ScrollView>
          )}

          {(mode === 'custom' || mode === 'quick') && (
            <View style={{ padding: 16 }}>
              <Text style={[styles.muted, { marginBottom: 12 }]}>
                {mode === 'custom'
                  ? `Werte pro 100 ${cKind === 'getraenk' ? 'ml' : 'g'}, z. B. von der Packung. Wird für später gespeichert.`
                  : 'Für Gerichte ohne genaue Angaben: einfach die geschätzten Kalorien eintragen.'}
              </Text>
              {mode === 'custom' && (
                <Chips<FoodKind>
                  options={[
                    { value: 'speise', label: 'Speise' },
                    { value: 'getraenk', label: 'Getränk' },
                  ]}
                  value={cKind}
                  onChange={setCKind}
                />
              )}
              <Field label={mode === 'custom' ? 'Name' : 'Bezeichnung (optional)'} value={cName} onChangeText={setCName} />
              <Field label={mode === 'custom' ? `Kalorien (kcal / 100 ${cKind === 'getraenk' ? 'ml' : 'g'})` : 'Kalorien (kcal)'} keyboardType="decimal-pad" value={cKcal} onChangeText={setCKcal} />
              <View style={[styles.row, { gap: 8 }]}>
                <Field label="Eiweiß (g)" keyboardType="decimal-pad" value={cP} onChangeText={setCP} />
                <Field label="Kohlenh. (g)" keyboardType="decimal-pad" value={cC} onChangeText={setCC} />
                <Field label="Fett (g)" keyboardType="decimal-pad" value={cF} onChangeText={setCF} />
              </View>
              <Button title={mode === 'custom' ? 'Speichern & weiter' : 'Eintragen'} onPress={mode === 'custom' ? saveCustom : saveQuick} />
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
      <BarcodeScanner
        visible={scanning}
        knownFoods={customFoods}
        onClose={() => setScanning(false)}
        onFound={(scanned) => {
          setScanning(false);
          const f: Food = !scanned.kind && tab === 'getraenk' ? { ...scanned, kind: 'getraenk' } : scanned;
          if (!customFoods.some((c) => c.id === f.id)) onSaveFood(f);
          pick(f);
        }}
        onNotFound={(code) => {
          setScanning(false);
          resetCustom();
          setCBarcode(code);
          setMode('custom');
          notify(
            'Produkt nicht gefunden',
            'Trage die Nährwerte von der Packung ein. Beim nächsten Scan wird das Produkt dann direkt erkannt.',
          );
        }}
      />
    </Modal>
  );
}
