import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTheme } from '../theme';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { lookupBarcode } from '../off';
import { Food } from '../types';
import { Button } from './ui';
import { t } from '../i18n';

export function BarcodeScanner({
  visible,
  knownFoods,
  onClose,
  onFound,
  onNotFound,
}: {
  visible: boolean;
  knownFoods: Food[];
  onClose: () => void;
  onFound: (f: Food) => void;
  onNotFound: (code: string) => void;
}) {
  const { colors, styles, fs } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const lock = useRef(false);

  React.useEffect(() => {
    if (visible) {
      lock.current = false;
      setBusy(false);
      setError(null);
      setManual('');
    }
  }, [visible]);

  const handle = async (code: string) => {
    if (lock.current) return;
    lock.current = true;
    setError(null);
    // Schon einmal gescannt? Dann ohne Internet aus der eigenen Liste.
    const local = knownFoods.find((f) => f.barcode === code);
    if (local) {
      onFound(local);
      return;
    }
    setBusy(true);
    try {
      const food = await lookupBarcode(code);
      if (food) onFound(food);
      else onNotFound(code);
    } catch {
      setError(t("Keine Verbindung zur Produktdatenbank. Bitte Internet prüfen und erneut versuchen."));
      lock.current = false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }} edges={['top', 'bottom']}>
        <View style={[styles.row, { justifyContent: 'space-between', padding: 16 }]}>
          <Text style={[styles.h2, { color: '#fff' }]}>{t("Barcode scannen")}</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: '#fff', fontSize: fs(16) }}>{t("Schließen")}</Text>
          </Pressable>
        </View>

        <View style={{ flex: 1, justifyContent: 'center' }}>
          {!permission ? (
            <ActivityIndicator color="#fff" />
          ) : !permission.granted ? (
            <View style={{ padding: 24 }}>
              <Text style={[styles.text, { color: '#fff', marginBottom: 16, textAlign: 'center' }]}>
                {t("Für den Scanner braucht die App Zugriff auf die Kamera. Bilder werden nicht gespeichert.")}
              </Text>
              {permission.canAskAgain ? (
                <Button title={t("Kamera erlauben")} onPress={requestPermission} />
              ) : (
                <Text style={[styles.muted, { color: '#ccc', textAlign: 'center' }]}>
                  {t("Der Zugriff wurde abgelehnt. Du kannst ihn in den Einstellungen des Telefons erlauben – oder den Code unten eintippen.")}
                </Text>
              )}
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
                onBarcodeScanned={busy ? undefined : (r) => handle(r.data)}
              />
              <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: '75%', height: 140, borderWidth: 3, borderColor: '#fff', borderRadius: 16 }} />
              </View>
            </View>
          )}
          {busy && (
            <View style={{ position: 'absolute', alignSelf: 'center', backgroundColor: '#000a', padding: 16, borderRadius: 12 }}>
              <ActivityIndicator color="#fff" />
              <Text style={{ color: '#fff', marginTop: 8 }}>{t("Suche Produkt …")}</Text>
            </View>
          )}
        </View>

        <View style={{ padding: 16, backgroundColor: colors.bg }}>
          {error && <Text style={{ color: colors.over, marginBottom: 8 }}>{error}</Text>}
          <Text style={styles.label}>{t("Oder Barcode-Nummer eintippen")}</Text>
          <View style={[styles.row, { gap: 8 }]}>
            <TextInput
              value={manual}
              onChangeText={(v) => setManual(v.replace(/\D/g, ''))}
              keyboardType="number-pad"
              placeholder="z. B. 4000417025005"
              placeholderTextColor={colors.muted}
              style={[styles.input, { flex: 1 }]}
            />
            <Button title={t("Suchen")} disabled={manual.length < 8 || busy} onPress={() => { lock.current = false; handle(manual); }} />
          </View>
          <Text style={[styles.muted, { marginTop: 8 }]}>{t("Produktdaten: Open Food Facts (frei, von Nutzenden gepflegt).")}</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
