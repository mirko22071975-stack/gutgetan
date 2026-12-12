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
}

export type Diary = Record<string, Entry[]>; // Schlüssel: YYYY-MM-DD
