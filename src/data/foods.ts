import { Food } from '../types';

/**
 * Kleine Startauswahl gängiger Lebensmittel.
 * Richtwerte pro 100 g / 100 ml, gerundet. Tatsächliche Werte schwanken je
 * nach Produkt und Zubereitung – im Zweifel die Packungsangabe verwenden.
 */
export const BASE_FOODS: Food[] = [
  { id: 'haferflocken', name: 'Haferflocken', kcal: 370, protein: 13.5, carbs: 58.7, fat: 7.0, portion: 40, portionLabel: '4 EL' },
  { id: 'vollmilch', name: 'Vollmilch 3,5 %', kcal: 64, protein: 3.3, carbs: 4.8, fat: 3.5, portion: 200, portionLabel: '1 Glas' },
  { id: 'milch15', name: 'Fettarme Milch 1,5 %', kcal: 47, protein: 3.4, carbs: 4.9, fat: 1.5, portion: 200, portionLabel: '1 Glas' },
  { id: 'joghurt', name: 'Naturjoghurt 3,5 %', kcal: 61, protein: 3.8, carbs: 4.0, fat: 3.5, portion: 150, portionLabel: '1 Becher' },
  { id: 'magerquark', name: 'Magerquark', kcal: 67, protein: 12.0, carbs: 4.0, fat: 0.2, portion: 125 },
  { id: 'ei', name: 'Ei, gekocht', kcal: 155, protein: 13.0, carbs: 1.1, fat: 11.0, portion: 60, portionLabel: '1 Ei (M)' },
  { id: 'vollkornbrot', name: 'Vollkornbrot', kcal: 220, protein: 7.0, carbs: 40.0, fat: 1.5, portion: 50, portionLabel: '1 Scheibe' },
  { id: 'broetchen', name: 'Weizenbrötchen', kcal: 270, protein: 9.0, carbs: 53.0, fat: 1.5, portion: 55, portionLabel: '1 Stück' },
  { id: 'butter', name: 'Butter', kcal: 741, protein: 0.7, carbs: 0.6, fat: 83.0, portion: 10, portionLabel: '1 TL' },
  { id: 'gouda', name: 'Gouda 45 % i. Tr.', kcal: 356, protein: 25.0, carbs: 0, fat: 28.0, portion: 30, portionLabel: '1 Scheibe' },
  { id: 'banane', name: 'Banane', kcal: 89, protein: 1.1, carbs: 20.0, fat: 0.3, portion: 120, portionLabel: '1 Stück' },
  { id: 'apfel', name: 'Apfel', kcal: 52, protein: 0.3, carbs: 11.4, fat: 0.2, portion: 150, portionLabel: '1 Stück' },
  { id: 'orange', name: 'Orange', kcal: 47, protein: 0.9, carbs: 9.2, fat: 0.1, portion: 150, portionLabel: '1 Stück' },
  { id: 'erdbeeren', name: 'Erdbeeren', kcal: 32, protein: 0.7, carbs: 5.5, fat: 0.4, portion: 150, portionLabel: '1 Schale' },
  { id: 'reis', name: 'Reis, gekocht', kcal: 130, protein: 2.7, carbs: 28.0, fat: 0.3, portion: 150 },
  { id: 'nudeln', name: 'Nudeln, gekocht', kcal: 150, protein: 5.0, carbs: 30.0, fat: 0.9, portion: 200 },
  { id: 'kartoffeln', name: 'Kartoffeln, gekocht', kcal: 72, protein: 2.0, carbs: 15.0, fat: 0.1, portion: 200 },
  { id: 'haehnchen', name: 'Hähnchenbrust, gebraten', kcal: 165, protein: 31.0, carbs: 0, fat: 3.6, portion: 120 },
  { id: 'lachs', name: 'Lachs, gegart', kcal: 208, protein: 20.0, carbs: 0, fat: 13.0, portion: 125 },
  { id: 'linsen', name: 'Linsen, gekocht', kcal: 116, protein: 9.0, carbs: 20.0, fat: 0.4, portion: 150 },
  { id: 'tofu', name: 'Tofu natur', kcal: 120, protein: 12.0, carbs: 2.0, fat: 7.0, portion: 100 },
  { id: 'hummus', name: 'Hummus', kcal: 166, protein: 8.0, carbs: 14.0, fat: 10.0, portion: 50, portionLabel: '2 EL' },
  { id: 'brokkoli', name: 'Brokkoli', kcal: 34, protein: 2.8, carbs: 2.7, fat: 0.4, portion: 150 },
  { id: 'karotten', name: 'Karotten', kcal: 41, protein: 0.9, carbs: 7.0, fat: 0.2, portion: 100 },
  { id: 'tomaten', name: 'Tomaten', kcal: 18, protein: 0.9, carbs: 2.6, fat: 0.2, portion: 100 },
  { id: 'gurke', name: 'Gurke', kcal: 15, protein: 0.6, carbs: 2.2, fat: 0.1, portion: 100 },
  { id: 'avocado', name: 'Avocado', kcal: 160, protein: 2.0, carbs: 3.6, fat: 15.0, portion: 70, portionLabel: '½ Avocado' },
  { id: 'olivenoel', name: 'Olivenöl', kcal: 884, protein: 0, carbs: 0, fat: 100, portion: 10, portionLabel: '1 EL' },
  { id: 'mandeln', name: 'Mandeln', kcal: 576, protein: 21.0, carbs: 9.0, fat: 49.0, portion: 25, portionLabel: '1 Handvoll' },
  { id: 'walnuesse', name: 'Walnüsse', kcal: 654, protein: 15.0, carbs: 7.0, fat: 65.0, portion: 25, portionLabel: '1 Handvoll' },
  { id: 'schokolade', name: 'Vollmilchschokolade', kcal: 535, protein: 7.7, carbs: 59.0, fat: 30.0, portion: 25, portionLabel: '¼ Tafel' },
  { id: 'pizza', name: 'Pizza Margherita', kcal: 240, protein: 10.0, carbs: 30.0, fat: 9.0, portion: 350, portionLabel: '1 Pizza' },
  { id: 'osaft', name: 'Orangensaft', kcal: 45, protein: 0.7, carbs: 10.0, fat: 0.2, portion: 200, portionLabel: '1 Glas' },
  { id: 'cola', name: 'Cola', kcal: 42, protein: 0, carbs: 10.6, fat: 0, portion: 330, portionLabel: '1 Dose' },
  { id: 'kaffee', name: 'Kaffee, schwarz', kcal: 2, protein: 0.1, carbs: 0, fat: 0, portion: 200, portionLabel: '1 Tasse' },
];
