import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

/** Farbwelt „Gutgetan“: Nachtblau & Gold (wie das App-Symbol), warmer Cremegrund */
const light = {
  bg: '#F7F4EE',
  card: '#FFFFFF',
  text: '#1B2A3A',
  muted: '#56657A',
  border: '#E5E0D6',
  inputBg: '#FFFFFF',
  primary: '#24476A',
  onPrimary: '#FFFFFF',
  primarySoft: '#E4EBF3',
  protein: '#2F8F83',
  carbs: '#D08C2E',
  fat: '#9A5BA8',
  over: '#C0573E',
  water: '#2B83B8',
  waterSoft: '#E2F0F8',
  energy: '#E0A526',
  energySoft: '#FBF3E0',
  energyText: '#8A6A1F',
  headBg: '#F1F4F8',
  accent: '#24476A',
  accentSoft: '#E4EBF3',
  gold: '#B8860B',
  goldSoft: '#FBF1DC',
};

export type Palette = typeof light;

/** Dunkel: tiefes Nachtblau statt Schwarz, Gold als Akzent – blendarm. */
const dark: Palette = {
  bg: '#0E1A26',
  card: '#162638',
  text: '#ECE6DA',
  muted: '#9AA7B6',
  border: '#26394F',
  inputBg: '#112031',
  primary: '#E8C062',
  onPrimary: '#122638',
  primarySoft: '#263B54',
  protein: '#6CC7B8',
  carbs: '#E2AC55',
  fat: '#C895D2',
  over: '#E5836B',
  water: '#62B3E2',
  waterSoft: '#173149',
  energy: '#E9B843',
  energySoft: '#3A311E',
  energyText: '#F2D384',
  headBg: '#1B2E43',
  accent: '#8FB3D9',
  accentSoft: '#22364C',
  gold: '#E8C062',
  goldSoft: '#33301F',
};

/** Schriftgröße: 1 = normal, größer für bessere Lesbarkeit (z. B. bei Brain Fog) */
export type FontScale = 1 | 1.15 | 1.3;

function scaleText<T extends Record<string, object>>(raw: T, k: number): T {
  if (k === 1) return raw;
  const out: Record<string, object> = {};
  for (const [name, st] of Object.entries(raw)) {
    const c: Record<string, unknown> = { ...st };
    for (const key of ['fontSize', 'lineHeight'] as const) {
      if (typeof c[key] === 'number') c[key] = Math.round((c[key] as number) * k);
    }
    out[name] = c;
  }
  return out as T;
}

function makeStyles(colors: Palette, k: number = 1) {
  return StyleSheet.create(scaleText(rawStyles(colors), k));
}

function rawStyles(colors: Palette) {
  return ({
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
  muted: { fontSize: 14, color: colors.muted },
  label: { fontSize: 14, color: colors.muted, marginBottom: 4 },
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
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: colors.headBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cardIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.text, flex: 1 },
  section: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
    marginTop: 14,
    marginBottom: 8,
    marginHorizontal: 4,
  },
} as const);
}

type Theme = {
  colors: Palette;
  styles: ReturnType<typeof makeStyles>;
  dark: boolean;
  /** Schriftgröße für eigene Angaben: fs(15) */
  fs: (n: number) => number;
  /** Ruhiger Modus: Kalorien-Zahlen ausblenden */
  quiet: boolean;
};

const make = (colors: Palette, dark: boolean, k: number, quiet: boolean): Theme => ({
  colors,
  styles: makeStyles(colors, k),
  dark,
  fs: (n: number) => Math.round(n * k),
  quiet,
});

const ThemeContext = createContext<Theme>(make(light, false, 1, false));

export function ThemeProvider({
  mode,
  fontScale = 1,
  quiet = false,
  children,
}: {
  mode: ThemeMode;
  fontScale?: FontScale;
  quiet?: boolean;
  children: React.ReactNode;
}) {
  const system = useColorScheme();
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const value = useMemo(() => make(isDark ? dark : light, isDark, fontScale, quiet), [isDark, fontScale, quiet]);

  // Web: Seitenhintergrund und Browser-Leisten (z. B. Safari) an das Farbschema anpassen,
  // damit oben und unten keine hellen Ränder bleiben.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const bg = value.colors.bg;
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', bg);
  }, [value, isDark]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
