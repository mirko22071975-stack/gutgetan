export type Meal = 'fruehstueck' | 'mittag' | 'abend' | 'snack';

export const MEALS: { key: Meal; label: string }[] = [
  { key: 'fruehstueck', label: 'Frühstück' },
  { key: 'mittag', label: 'Mittagessen' },
  { key: 'abend', label: 'Abendessen' },
  { key: 'snack', label: 'Snacks' },
];

/** Nährwerte pro 100 g bzw. 100 ml */
export interface Food {
  id: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** übliche Portion in g/ml (optional) */
  portion?: number;
  portionLabel?: string;
  custom?: boolean;
  barcode?: string;
  brand?: string;
}

export interface Entry {
  id: string;
  meal: Meal;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  createdAt: number;
}

export type Sex = 'm' | 'w' | 'd';
export type Activity = 1.2 | 1.375 | 1.55 | 1.725;
export type GoalMode = 'halten' | 'reduzieren' | 'aufbauen';

export interface Profile {
  age?: number;
  sex?: Sex;
  heightCm?: number;
  weightKg?: number;
  activity: Activity;
  goalMode: GoalMode;
  /** manuell gesetztes Ziel, überschreibt die Berechnung */
  manualGoal?: number;
  /** Trinkziel in ml */
  waterGoal?: number;
  /** Darstellung: System, hell oder dunkel */
  themeMode?: 'system' | 'light' | 'dark';
}

export type Diary = Record<string, Entry[]>; // Schlüssel: YYYY-MM-DD

export type Level = 0 | 1 | 2; // gering / mittel / hoch

export const SYMPTOMS = [
  'Fatigue',
  'Brain Fog',
  'Schmerzen',
  'Kopfschmerzen',
  'Schwindel',
  'Herzrasen',
  'Kribbeln/Taubheit',
  'Reizempfindlichkeit',
  'Verdauung',
] as const;

/** Tagesprotokoll für Trinkmenge, Energie und Befinden */
export interface DayLog {
  water?: number; // ml
  energy?: number; // 0–10
  mood?: number; // 1–5
  sleep?: number; // 1–5 (wie erholsam)
  strainPhysical?: Level;
  strainCognitive?: Level;
  strainEmotional?: Level;
  pem?: boolean; // Verschlechterung nach Belastung
  symptoms?: string[];
  good?: string; // Was hat heute gutgetan?
  note?: string;
}

export type Logs = Record<string, DayLog>;
