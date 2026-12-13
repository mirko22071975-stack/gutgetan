import { TOPPING_BASES, Topping, toppingFood } from './data/toppings';
import { portionText } from './portion';
import { t } from './i18n';
import { Food, QuickItem } from './types';

/**
 * Rechnet eine Auswahl (Lebensmittel, Menge, Belag) in einen Tagebuch-Eintrag um.
 * Gemeinsam genutzt von der Mengenauswahl und der Schnelleingabe per Text.
 */
export function buildEntry(
  food: Food,
  amount: { count: number } | { grams: number },
  toppings: Topping[] = [],
  drink = false,
): QuickItem {
  const byCount = 'count' in amount && !!(food.portion && food.portionLabel);
  const count = 'count' in amount ? amount.count : 1;
  const g = 'grams' in amount ? amount.grams : count * (food.portion ?? 100);
  const faces = (TOPPING_BASES[food.id]?.factor ?? 0) * count;

  let tg = 0, kcal = (food.kcal * g) / 100, protein = (food.protein * g) / 100;
  let carbs = (food.carbs * g) / 100, fat = (food.fat * g) / 100;
  for (const t of toppings) {
    const tf = toppingFood(t);
    if (!tf) continue;
    const gr = t.grams * faces;
    tg += gr;
    kcal += (tf.kcal * gr) / 100;
    protein += (tf.protein * gr) / 100;
    carbs += (tf.carbs * gr) / 100;
    fat += (tf.fat * gr) / 100;
  }

  return {
    name: toppings.length ? t('{0} mit {1}', food.name, toppings.map((x) => t(x.label)).join(', ')) : food.name,
    grams: Math.round(g + tg),
    kcal: Math.round(kcal),
    protein: +protein.toFixed(1),
    carbs: +carbs.toFixed(1),
    fat: +fat.toFixed(1),
    drinkMl: drink ? g : undefined,
    amountLabel: byCount ? portionText(food.portionLabel!, count) : undefined,
  };
}
