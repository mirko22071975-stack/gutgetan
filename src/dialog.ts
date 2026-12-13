import { Alert, Platform } from 'react-native';
import { t } from './i18n';

/** Hinweis-Dialog – funktioniert auf iOS, Android und im Browser. */
export function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

/** Sicherheitsabfrage vor dem Löschen – funktioniert auf iOS, Android und im Browser. */
export function confirmDelete(title: string, message: string, onConfirm: () => void, confirmLabel = t("Löschen")) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: t("Abbrechen"), style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}
