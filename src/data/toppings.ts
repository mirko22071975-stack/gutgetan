import { BASE_FOODS } from './foods';
import type { Food } from '../types';

/**
 * Zutaten, die man direkt zur Grundlage dazuwählen kann (Brotbelag, Müsli mit Milch & Obst).
 * Mengen sind Richtwerte je Einheit (Scheibe, Brötchenhälfte oder Portion Müsli).
 */
export interface Topping {
  foodId: string;
  label: string;
  /** Gramm bzw. ml je Einheit */
  grams: number;
}

export interface ToppingGroup {
  title: string;
  items: Topping[];
}

const BROT: ToppingGroup[] = [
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

const MUESLI: ToppingGroup[] = [
  {
    title: 'Milch & Co.',
    items: [
      { foodId: 'vollmilch', label: 'Milch 3,5 %', grams: 150 },
      { foodId: 'milch15', label: 'Milch 1,5 %', grams: 150 },
      { foodId: 'haferdrink', label: 'Haferdrink', grams: 150 },
      { foodId: 'joghurt', label: 'Naturjoghurt', grams: 150 },
    ],
  },
  {
    title: 'Obst',
    items: [
      { foodId: 'banane', label: 'Banane', grams: 60 },
      { foodId: 'apfel', label: 'Apfel', grams: 75 },
      { foodId: 'erdbeeren', label: 'Erdbeeren', grams: 50 },
      { foodId: 'heidelbeeren', label: 'Heidelbeeren', grams: 50 },
      { foodId: 'weintrauben', label: 'Weintrauben', grams: 50 },
    ],
  },
  {
    title: 'Extras',
    items: [
      { foodId: 'honig', label: 'Honig', grams: 10 },
      { foodId: 'walnuesse', label: 'Walnüsse', grams: 10 },
      { foodId: 'mandeln', label: 'Mandeln', grams: 10 },
    ],
  },
];

export interface ToppingBase {
  groups: ToppingGroup[];
  /** Einheiten je gezähltem Stück: 2 Hälften je Brötchen, ¼ Portion je EL Haferflocken */
  factor: number;
  title: string;
  /** Erklärung der Richtmengen */
  hint: string;
}

const brot = (factor: number, unit: string): ToppingBase => ({
  groups: BROT,
  factor,
  title: 'Belag (optional)',
  hint: `Richtmengen je ${unit}, z. B. Butter 5 g, Käse 25 g.`,
});
const muesli = (factor: number, unit: string): ToppingBase => ({
  groups: MUESLI,
  factor,
  title: 'Zutaten (optional)',
  hint: `Richtmengen je ${unit}: Milch 150 ml, Obst 50–75 g, Nüsse 10 g.`,
});

/** Grundlagen, bei denen Zutaten angeboten werden. */
export const TOPPING_BASES: Record<string, ToppingBase> = {
  vollkornbrot: brot(1, 'Scheibe'),
  dinkelbrot: brot(1, 'Scheibe'),
  toast: brot(1, 'Scheibe'),
  broetchen: brot(2, 'Brötchenhälfte'),
  vkbroetchen: brot(2, 'Brötchenhälfte'),
  muesli: muesli(1, 'Portion'),
  cornflakes: muesli(1, 'Portion'),
  haferflocken: muesli(0.25, 'Portion (4 EL)'),
};

const byId = new Map(BASE_FOODS.map((f) => [f.id, f]));
export const toppingFood = (t: Topping): Food | undefined => byId.get(t.foodId);
