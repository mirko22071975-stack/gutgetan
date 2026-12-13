import { BASE_FOODS } from './foods';
import type { Food } from '../types';

/**
 * Brotbelag: Mengen je belegte Scheibe bzw. Brötchenhälfte (Richtwerte).
 * Wird mit der Anzahl Scheiben/Hälften multipliziert.
 */
export interface Topping {
  foodId: string;
  label: string;
  grams: number;
}

export interface ToppingGroup {
  title: string;
  items: Topping[];
}

export const TOPPING_GROUPS: ToppingGroup[] = [
  {
    title: 'Aufstrich',
    items: [
      { foodId: 'butter', label: 'Butter', grams: 5 },
      { foodId: 'margarine', label: 'Margarine', grams: 5 },
      { foodId: 'streichfett', label: 'Streichfett', grams: 5 },
      { foodId: 'frischkaese', label: 'Frischkäse', grams: 15 },
      { foodId: 'marmelade', label: 'Marmelade', grams: 15 },
      { foodId: 'honig', label: 'Honig', grams: 10 },
      { foodId: 'nussnougat', label: 'Nuss-Nougat', grams: 15 },
      { foodId: 'hummus', label: 'Hummus', grams: 20 },
    ],
  },
  {
    title: 'Belag',
    items: [
      { foodId: 'gouda', label: 'Käse', grams: 25 },
      { foodId: 'camembert', label: 'Camembert', grams: 25 },
      { foodId: 'kochschinken', label: 'Schinken', grams: 25 },
      { foodId: 'salami', label: 'Salami', grams: 15 },
      { foodId: 'putenbrust', label: 'Putenbrust', grams: 20 },
      { foodId: 'leberwurst', label: 'Leberwurst', grams: 20 },
      { foodId: 'ei', label: 'Ei', grams: 30 },
    ],
  },
  {
    title: 'Obendrauf',
    items: [
      { foodId: 'gurke', label: 'Gurke', grams: 20 },
      { foodId: 'tomaten', label: 'Tomate', grams: 30 },
      { foodId: 'avocado', label: 'Avocado', grams: 30 },
      { foodId: 'radieschen', label: 'Radieschen', grams: 15 },
    ],
  },
];

/** Brote, bei denen der Belag angeboten wird – Wert = belegte Flächen je Stück. */
export const BREAD_FACES: Record<string, number> = {
  vollkornbrot: 1,
  dinkelbrot: 1,
  toast: 1,
  broetchen: 2,
  vkbroetchen: 2,
};

const byId = new Map(BASE_FOODS.map((f) => [f.id, f]));
export const toppingFood = (t: Topping): Food | undefined => byId.get(t.foodId);
export const ALL_TOPPINGS: Topping[] = TOPPING_GROUPS.flatMap((g) => g.items);
