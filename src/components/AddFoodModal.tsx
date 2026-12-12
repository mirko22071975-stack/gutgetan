import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BASE_FOODS } from '../data/foods';
import { de, num, uid } from '../calc';
import { colors } from '../theme';
import { Entry, Food, Meal, MEALS } from '../types';
import { BarcodeScanner } from './BarcodeScanner';
import { Button, Chips, Field, styles } from './ui';

type Mode = 'search' | 'amount' | 'custom' | 'quick';

export function AddFoodModal({
  visible,
  initialMeal,
  customFoods,
  onClose,
  onAdd,
  onSaveFood,
  onDeleteFood,
}: {
  visible: boolean;
  initialMeal: Meal;
  customFoods: Food[];
  onClose: () => void;
  onAdd: (e: Entry) => void;
  onSaveFood: (f: Food) => void;
  onDeleteFood: (id: string) => void;
}) {
  const [mode, setMode] = useState<Mode>('search');
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Food | null>(null);
  const [grams, setGrams] = useState('100');

  // Eigene Lebensmittel / Schnelleingabe
  const [cName, setCName] = useState('');
  const [cKcal, setCKcal] = useState('');
  const [cP, setCP] = useState('');
  const [cC, setCC] = useState('');
  const [cF, setCF] = useState('');
  const [cBarcode, setCBarcode] = useState<string | undefined>();
  const [scanning, setScanning] = useState(false);

  React.useEffect(() => {
    if (visible) {
      setMeal(initialMeal);
      setMode('search');
      setQuery('');
      setSelected(null);
    }
  }, [visible, initialMeal]);

  const all = useMemo(() => [...customFoods, ...BASE_FOODS], [customFoods]);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? all.filter((f) => f.name.toLowerCase().includes(q)) : all;
  }, [all, query]);

  const resetCustom = () => {
    setCName('');
    setCKcal('');
    setCP('');
    setCC('');
    setCF('');
    setCBarcode(undefined);
  };

  const pick = (f: Food) => {
    setSelected(f);
    setGrams(String(f.portion ?? 100));
    setMode('amount');
  };

  const g = num(grams) ?? 0;
  const factor = g / 100;

  const confirmAmount = () => {
    if (!selected || g <= 0) return;
    onAdd({
      id: uid(),
      meal,
      name: selected.name,
      grams: g,
      kcal: Math.round(selected.kcal * factor),
      protein: +(selected.protein * factor).toFixed(1),
      carbs: +(selected.carbs * factor).toFixed(1),
      fat: +(selected.fat * factor).toFixed(1),
      createdAt: Date.now(),
    });
    onClose();
  };

  const saveCustom = () => {
    const kcal = num(cKcal);
    if (!cName.trim() || kcal === undefined) {
      Alert.alert('Angaben fehlen', 'Bitte mindestens Name und Kalorien angeben.');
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
    };
    onSaveFood(food);
    resetCustom();
    pick(food);
  };

  const saveQuick = () => {
    const kcal = num(cKcal);
    if (kcal === undefined || kcal <= 0) {
      Alert.alert('Angaben fehlen', 'Bitte die Kalorien angeben.');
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
    Alert.alert('Lebensmittel löschen?', `„${f.name}“ aus deinen eigenen Lebensmitteln entfernen?`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: () => onDeleteFood(f.id) },
    ]);

  const title =
    mode === 'search' ? 'Hinzufügen'
    : mode === 'amount' ? 'Menge festlegen'
    : mode === 'custom' ? 'Eigenes Lebensmittel'
    : 'Schnelleintrag';

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.row, { padding: 16, justifyContent: 'space-between' }]}>
            {mode !== 'search' ? (
              <Pressable onPress={() => setMode('search')} hitSlop={12}>
                <Text style={{ color: colors.primary, fontSize: 16 }}>‹ Zurück</Text>
              </Pressable>
            ) : (
              <View style={{ width: 60 }} />
            )}
            <Text style={styles.h2}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={{ color: colors.primary, fontSize: 16 }}>Schließen</Text>
            </Pressable>
          </View>

          <View style={{ paddingHorizontal: 16 }}>
            <Chips options={MEALS.map((m) => ({ value: m.key, label: m.label }))} value={meal} onChange={setMeal} />
          </View>

          {mode === 'search' && (
            <View style={{ flex: 1, paddingHorizontal: 16 }}>
              <TextInput
                placeholder="Suchen, z. B. Haferflocken"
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
              <FlatList
                data={results}
                keyExtractor={(f) => f.id}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={
                  <Text style={[styles.muted, { textAlign: 'center', marginTop: 24 }]}>
                    Nichts gefunden – lege es als eigenes Lebensmittel an.
                  </Text>
                }
                ListFooterComponent={
                  <Text style={[styles.muted, { marginVertical: 16 }]}>
                    Richtwerte pro 100 g/ml. Bei verpackten Produkten sind die Angaben auf der Packung genauer.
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
                      <Text style={styles.muted}>{item.kcal} kcal</Text>
                    </View>
                    <Text style={styles.muted}>
                      E {de(item.protein)} g · KH {de(item.carbs)} g · F {de(item.fat)} g
                    </Text>
                  </Pressable>
                )}
              />
            </View>
          )}

          {mode === 'amount' && selected && (
            <View style={{ padding: 16 }}>
              <Text style={[styles.h2, { marginBottom: 4 }]}>{selected.name}</Text>
              <Text style={[styles.muted, { marginBottom: 16 }]}>
                {selected.brand ? `${selected.brand} · ` : ''}
                {selected.kcal} kcal pro 100 g
                {selected.barcode ? '\nQuelle: Open Food Facts bzw. eigene Angabe – bei Abweichung bitte mit der Packung vergleichen.' : ''}
              </Text>
              <Field label="Menge in g / ml" keyboardType="decimal-pad" value={grams} onChangeText={setGrams} autoFocus selectTextOnFocus />
              <View style={[styles.chips]}>
                {selected.portion && (
                  <Pressable style={styles.chip} onPress={() => setGrams(String(selected.portion))}>
                    <Text style={styles.chipText}>
                      {selected.portionLabel ?? 'Portion'} ({selected.portion} g)
                    </Text>
                  </Pressable>
                )}
                {[50, 100, 150, 200].map((v) => (
                  <Pressable key={v} style={styles.chip} onPress={() => setGrams(String(v))}>
                    <Text style={styles.chipText}>{v} g</Text>
                  </Pressable>
                ))}
              </View>
              <View style={[styles.card, { alignItems: 'center' }]}>
                <Text style={styles.h1}>{Math.round(selected.kcal * factor)} kcal</Text>
                <Text style={styles.muted}>
                  E {de(selected.protein * factor)} g · KH {de(selected.carbs * factor)} g · F {de(selected.fat * factor)} g
                </Text>
              </View>
              <Button title="Hinzufügen" onPress={confirmAmount} disabled={g <= 0} />
            </View>
          )}

          {(mode === 'custom' || mode === 'quick') && (
            <View style={{ padding: 16 }}>
              <Text style={[styles.muted, { marginBottom: 12 }]}>
                {mode === 'custom'
                  ? 'Werte pro 100 g/ml, z. B. von der Packung. Das Lebensmittel wird für später gespeichert.'
                  : 'Für Gerichte ohne genaue Angaben: einfach die geschätzten Kalorien eintragen.'}
              </Text>
              <Field label={mode === 'custom' ? 'Name' : 'Bezeichnung (optional)'} value={cName} onChangeText={setCName} />
              <Field label={mode === 'custom' ? 'Kalorien (kcal / 100 g)' : 'Kalorien (kcal)'} keyboardType="decimal-pad" value={cKcal} onChangeText={setCKcal} />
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
        onFound={(f) => {
          setScanning(false);
          if (!customFoods.some((c) => c.id === f.id)) onSaveFood(f);
          pick(f);
        }}
        onNotFound={(code) => {
          setScanning(false);
          resetCustom();
          setCBarcode(code);
          setMode('custom');
          Alert.alert(
            'Produkt nicht gefunden',
            'Trage die Nährwerte von der Packung ein. Beim nächsten Scan wird das Produkt dann direkt erkannt.',
          );
        }}
      />
    </Modal>
  );
}
