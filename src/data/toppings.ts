import { BASE_FOODS } from './foods';
import type { Food } from '../types';
import { tk } from '../i18n';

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
    title: tk("Aufstrich"),
    items: [
      { foodId: 'butter', label: tk("Butter"), grams: 5 },
      { foodId: 'margarine', label: tk("Margarine"), grams: 5 },
      { foodId: 'streichfett', label: tk("Streichfett"), grams: 5 },
      { foodId: 'frischkaese', label: tk("Frischkäse"), grams: 15 },
      { foodId: 'marmelade', label: tk("Marmelade"), grams: 15 },
      { foodId: 'honig', label: tk("Honig"), grams: 10 },
      { foodId: 'nussnougat', label: tk("Nuss-Nougat"), grams: 15 },
      { foodId: 'hummus', label: tk("Hummus"), grams: 20 },
    ],
  },
  {
    title: tk("Belag"),
    items: [
      { foodId: 'gouda', label: tk("Käse"), grams: 25 },
      { foodId: 'camembert', label: tk("Camembert"), grams: 25 },
      { foodId: 'kochschinken', label: tk("Schinken"), grams: 25 },
      { foodId: 'salami', label: tk("Salami"), grams: 15 },
      { foodId: 'putenbrust', label: tk("Putenbrust"), grams: 20 },
      { foodId: 'leberwurst', label: tk("Leberwurst"), grams: 20 },
      { foodId: 'ei', label: tk("Ei"), grams: 30 },
    ],
  },
  {
    title: tk("Obendrauf"),
    items: [
      { foodId: 'gurke', label: tk("Gurke"), grams: 20 },
      { foodId: 'tomaten', label: tk("Tomate"), grams: 30 },
      { foodId: 'avocado', label: tk("Avocado"), grams: 30 },
      { foodId: 'radieschen', label: tk("Radieschen"), grams: 15 },
    ],
  },
];

const MUESLI: ToppingGroup[] = [
  {
    title: tk("Milch & Co."),
    items: [
      { foodId: 'vollmilch', label: tk("Milch 3,5 %"), grams: 150 },
      { foodId: 'milch15', label: tk("Milch 1,5 %"), grams: 150 },
      { foodId: 'haferdrink', label: tk("Haferdrink"), grams: 150 },
      { foodId: 'joghurt', label: tk("Naturjoghurt"), grams: 150 },
    ],
  },
  {
    title: tk("Obst"),
    items: [
      { foodId: 'banane', label: tk("Banane"), grams: 60 },
      { foodId: 'apfel', label: tk("Apfel"), grams: 75 },
      { foodId: 'erdbeeren', label: tk("Erdbeeren"), grams: 50 },
      { foodId: 'heidelbeeren', label: tk("Heidelbeeren"), grams: 50 },
      { foodId: 'weintrauben', label: tk("Weintrauben"), grams: 50 },
    ],
  },
  {
    title: tk("Extras"),
    items: [
      { foodId: 'honig', label: tk("Honig"), grams: 10 },
      { foodId: 'walnuesse', label: tk("Walnüsse"), grams: 10 },
      { foodId: 'mandeln', label: tk("Mandeln"), grams: 10 },
    ],
  },
];

export interface ToppingBase {
  groups: ToppingGroup[];
  /** Einheiten je gezähltem Stück: 2 Hälften je Brötchen, ¼ Portion je EL Haferflocken */
  factor: number;
  title: string;
  /** Erklärung der Richtmengen (Platzhalter {0} = Einheit) */
  hint: string;
  unit: string;
}

const brot = (factor: number, unit: string): ToppingBase => ({
  groups: BROT,
  factor,
  title: tk('Belag (optional)'),
  hint: tk('Richtmengen je {0}, z. B. Butter 5 g, Käse 25 g.'),
  unit,
});
const muesli = (factor: number, unit: string): ToppingBase => ({
  groups: MUESLI,
  factor,
  title: tk('Zutaten (optional)'),
  hint: tk('Richtmengen je {0}: Milch 150 ml, Obst 50–75 g, Nüsse 10 g.'),
  unit,
});

/** Grundlagen, bei denen Zutaten angeboten werden. */
export const TOPPING_BASES: Record<string, ToppingBase> = {
  vollkornbrot: brot(1, tk("Scheibe")),
  dinkelbrot: brot(1, tk("Scheibe")),
  toast: brot(1, tk("Scheibe")),
  broetchen: brot(2, tk("Brötchenhälfte")),
  vkbroetchen: brot(2, tk("Brötchenhälfte")),
  muesli: muesli(1, tk("Portion")),
  cornflakes: muesli(1, tk("Portion")),
  haferflocken: muesli(0.25, tk("Portion (4 EL)")),
};

const byId = new Map(BASE_FOODS.map((f) => [f.id, f]));
export const toppingFood = (t: Topping): Food | undefined => byId.get(t.foodId);
