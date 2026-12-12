import React, { createContext, useContext, useMemo } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

const light = {
  bg: '#F5F7F4',
  card: '#FFFFFF',
  text: '#1F2A24',
  muted: '#66756B',
  border: '#E1E6E1',
  inputBg: '#FFFFFF',
  primary: '#2E7D5B',
  onPrimary: '#FFFFFF',
  primarySoft: '#E3F1EA',
  protein: '#3B6FB6',
  carbs: '#D08C2E',
  fat: '#9A5BA8',
  over: '#C0573E',
  water: '#2B83B8',
  waterSoft: '#E2F0F8',
  energy: '#E0A526',
  energySoft: '#FBF3E0',
  energyText: '#8A6A1F',
};

export type Palette = typeof light;

/** Gedämpfte Farben für dunkle Umgebungen – kein reines Schwarz, blendarm. */
const dark: Palette = {
  bg: '#0F1412',
  card: '#1A211D',
  text: '#E4EBE6',
  muted: '#9AA8A0',
  border: '#2C3631',
  inputBg: '#131916',
  primary: '#5CBF8E',
  onPrimary: '#0B1A12',
  primarySoft: '#1E3328',
  protein: '#7EA6E0',
  carbs: '#E2AC55',
  fat: '#C895D2',
  over: '#E5836B',
  water: '#62B3E2',
  waterSoft: '#16303F',
  energy: '#E9B843',
  energySoft: '#3A311E',
  energyText: '#F2D384',
};

function makeStyles(colors: Palette) {
  return StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  h1: { fontSize: 26, fontWeight: '700', color: colors.text },
  h2: { fontSize: 18, fontWeight: '700', color: colors.text },
  text: { fontSize: 15, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  label: { fontSize: 13, color: colors.muted, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.inputBg,
  },
  btn: { borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnPrimary: { backgroundColor: colors.primary },
  btnSecondary: { backgroundColor: colors.primarySoft },
  btnText: { fontSize: 16, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: 14, color: colors.primary, fontWeight: '600' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
}

type Theme = { colors: Palette; styles: ReturnType<typeof makeStyles>; dark: boolean };

const lightTheme: Theme = { colors: light, styles: makeStyles(light), dark: false };
const darkTheme: Theme = { colors: dark, styles: makeStyles(dark), dark: true };

const ThemeContext = createContext<Theme>(lightTheme);

export function ThemeProvider({ mode, children }: { mode: ThemeMode; children: React.ReactNode }) {
  const system = useColorScheme();
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const value = useMemo(() => (isDark ? darkTheme : lightTheme), [isDark]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
