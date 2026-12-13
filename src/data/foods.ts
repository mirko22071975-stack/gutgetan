import { Food, FoodKind, Meal } from '../types';

/**
 * Startauswahl gängiger Lebensmittel und Getränke.
 * Richtwerte pro 100 g bzw. 100 ml, gerundet. Tatsächliche Werte schwanken je nach
 * Produkt, Rezept und Zubereitung – bei verpackten Produkten die Packungsangabe nutzen.
 * Bei alkoholischen Getränken enthalten die kcal die Energie aus Alkohol.
 */

const F: Meal = 'fruehstueck';
const M: Meal = 'mittag';
const N: Meal = 'nachmittag';
const A: Meal = 'abend';
const S: Meal = 'snack';

function f(
  id: string,
  name: string,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  meals: Meal[],
  portion?: number,
  portionLabel?: string,
  kind: FoodKind = 'speise',
): Food {
  return { id, name, kcal, protein, carbs, fat, meals, portion, portionLabel, kind };
}
const d = (
  id: string, name: string, kcal: number, protein: number, carbs: number, fat: number,
  meals: Meal[], portion: number, portionLabel: string,
) => f(id, name, kcal, protein, carbs, fat, meals, portion, portionLabel, 'getraenk');

export type FoodGroup = 'brot' | 'obst' | 'gemuese' | 'haupt' | 'kuchen' | 'snacks' | 'getraenke';

const grouped = (group: FoodGroup, list: Food[]): Food[] => list.map((x) => ({ ...x, group }));

export const BASE_FOODS: Food[] = [
  // ── Frühstück, Brot & Aufschnitt ──
  ...grouped('brot', [
    f('haferflocken', 'Haferflocken', 370, 13.5, 58.7, 7.0, [F], 10, '1 EL'),
    f('muesli', 'Früchtemüsli', 360, 9.0, 62.0, 6.0, [F], 50, '1 Portion'),
    f('cornflakes', 'Cornflakes', 380, 7.0, 84.0, 1.0, [F], 30, '1 Portion'),
    f('vollkornbrot', 'Vollkornbrot', 220, 7.0, 40.0, 1.5, [F, A], 50, '1 Scheibe'),
    f('dinkelbrot', 'Dinkelbrot', 235, 8.5, 42.0, 2.5, [F, A], 50, '1 Scheibe'),
    f('broetchen', 'Weizenbrötchen', 270, 9.0, 53.0, 1.5, [F], 55, '1 Stück'),
    f('vkbroetchen', 'Vollkornbrötchen', 240, 9.0, 43.0, 2.5, [F], 60, '1 Stück'),
    f('toast', 'Toastbrot', 260, 8.0, 48.0, 3.5, [F, A], 25, '1 Scheibe'),
    f('croissant', 'Croissant', 406, 8.0, 45.0, 21.0, [F, N], 60, '1 Stück'),
    f('butter', 'Butter', 741, 0.7, 0.6, 83.0, [F, A], 10, '1 TL'),
    f('marmelade', 'Konfitüre / Marmelade', 250, 0.4, 60.0, 0.1, [F], 20, '1 EL'),
    f('honig', 'Honig', 304, 0.3, 82.0, 0, [F], 20, '1 EL'),
    f('nussnougat', 'Nuss-Nougat-Creme', 540, 6.0, 57.0, 31.0, [F], 20, '1 EL'),
    f('gouda', 'Gouda 45 % i. Tr.', 356, 25.0, 0, 28.0, [F, A], 30, '1 Scheibe'),
    f('margarine', 'Margarine', 720, 0.2, 0.4, 80.0, [F, A], 10, '1 TL'),
    f('streichfett', 'Streichfett (Butter mit Rapsöl)', 680, 0.5, 0.5, 75.0, [F, A], 10, '1 TL'),
    f('camembert', 'Camembert 45 % i. Tr.', 300, 20.0, 0, 24.0, [F, A], 30, '1 Stück'),
    f('frischkaese', 'Frischkäse (Doppelrahm)', 240, 5.5, 3.0, 23.0, [F, A], 30, '1 EL'),
    f('kochschinken', 'Kochschinken', 110, 19.0, 1.0, 3.5, [F, A], 25, '1 Scheibe'),
    f('salami', 'Salami', 380, 22.0, 1.0, 32.0, [F, A], 5, '1 Scheibe'),
    f('putenbrust', 'Putenbrust (Aufschnitt)', 105, 21.0, 1.0, 2.0, [F, A], 20, '1 Scheibe'),
    f('leberwurst', 'Leberwurst', 300, 14.0, 1.0, 27.0, [F, A], 20, '1 Portion'),
    f('ei', 'Ei, gekocht', 155, 13.0, 1.1, 11.0, [F], 60, '1 Ei (M)'),
    f('ruehrei', 'Rührei', 150, 10.0, 2.0, 11.0, [F, A], 60, '1 Ei'),
    f('joghurt', 'Naturjoghurt 3,5 %', 61, 3.8, 4.0, 3.5, [F, N], 150, '1 Becher'),
    f('fruchtjoghurt', 'Fruchtjoghurt', 95, 3.5, 14.0, 3.0, [F, N, S], 150, '1 Becher'),
    f('magerquark', 'Magerquark', 67, 12.0, 4.0, 0.2, [F, A], 125, '1 Portion'),
  ]),
  // ── Obst ──
  ...grouped('obst', [
    f('banane', 'Banane', 89, 1.1, 20.0, 0.3, [F, N, S], 120, '1 Stück'),
    f('apfel', 'Apfel', 52, 0.3, 11.4, 0.2, [F, N, S], 150, '1 Stück'),
    f('orange', 'Orange', 47, 0.9, 9.2, 0.1, [F, N, S], 150, '1 Stück'),
    f('erdbeeren', 'Erdbeeren', 32, 0.7, 5.5, 0.4, [F, N], 150, '1 Schale'),
    f('heidelbeeren', 'Heidelbeeren', 42, 0.6, 7.4, 0.6, [F, N], 125, '1 Schale'),
    f('weintrauben', 'Weintrauben', 70, 0.7, 16.0, 0.2, [N, S], 125, '1 Handvoll'),
    f('obstsalat', 'Obstsalat', 55, 0.7, 12.0, 0.2, [N, S], 150, '1 Schale'),
  ]),
  // ── Gemüse & Salat ──
  ...grouped('gemuese', [
    f('rohkost', 'Rohkost-Sticks (Karotte, Gurke, Paprika)', 28, 0.9, 5.0, 0.2, [S, A], 150, '1 Portion'),
    f('salat', 'Gemischter Salat (ohne Dressing)', 20, 1.0, 2.5, 0.2, [M, A], 100, '1 Schale'),
    f('dressing', 'Salatdressing (Essig & Öl)', 300, 0, 6.0, 30.0, [M, A], 15, '1 EL'),
    f('brokkoli', 'Brokkoli', 34, 2.8, 2.7, 0.4, [M, A], 150, '1 Portion'),
    f('karotten', 'Karotten', 41, 0.9, 7.0, 0.2, [M, A], 80, '1 Karotte'),
    f('tomaten', 'Tomaten', 18, 0.9, 2.6, 0.2, [F, A], 80, '1 Tomate'),
    f('gurke', 'Gurke', 15, 0.6, 2.2, 0.1, [A], 100, '1 Portion'),
    f('paprika', 'Paprika', 31, 1.0, 5.0, 0.3, [M, A], 100, '½ Paprika'),
    f('radieschen', 'Radieschen', 16, 1.0, 2.0, 0.1, [F, A], 15, '3 Stück'),
    f('avocado', 'Avocado', 160, 2.0, 3.6, 15.0, [F, A], 70, '½ Avocado'),
  ]),
  // ── Warme Mahlzeiten ──
  ...grouped('haupt', [
    f('reis', 'Reis, gekocht', 130, 2.7, 28.0, 0.3, [M, A], 150, '1 Portion'),
    f('nudeln', 'Nudeln, gekocht', 150, 5.0, 30.0, 0.9, [M, A], 200, '1 Portion'),
    f('kartoffeln', 'Kartoffeln, gekocht', 72, 2.0, 15.0, 0.1, [M, A], 70, '1 Kartoffel'),
    f('bratkartoffeln', 'Bratkartoffeln', 140, 3.0, 19.0, 6.0, [M, A], 200, '1 Portion'),
    f('pueree', 'Kartoffelpüree', 100, 2.0, 13.0, 4.5, [M, A], 200, '1 Portion'),
    f('pommes', 'Pommes frites', 290, 3.5, 36.0, 14.5, [M, S], 150, '1 Portion'),
    f('haehnchen', 'Hähnchenbrust, gebraten', 165, 31.0, 0, 3.6, [M, A], 120, '1 Stück'),
    f('schnitzel', 'Schnitzel, paniert', 230, 18.0, 12.0, 12.0, [M], 150, '1 Stück'),
    f('frikadelle', 'Frikadelle', 250, 15.0, 8.0, 18.0, [M, A], 100, '1 Stück'),
    f('bratwurst', 'Bratwurst', 300, 13.0, 1.0, 27.0, [M, A], 100, '1 Stück'),
    f('lachs', 'Lachs, gegart', 208, 20.0, 0, 13.0, [M, A], 125, '1 Filet'),
    f('fischstaebchen', 'Fischstäbchen', 200, 12.0, 18.0, 9.0, [M], 30, '1 Stück'),
    f('linsen', 'Linsen, gekocht', 116, 9.0, 20.0, 0.4, [M], 150, '1 Portion'),
    f('linseneintopf', 'Linseneintopf', 90, 5.0, 11.0, 2.5, [M], 350, '1 Teller'),
    f('gemuesesuppe', 'Gemüsesuppe', 35, 1.2, 5.0, 1.0, [M, A], 300, '1 Teller'),
    f('bolognese', 'Spaghetti Bolognese', 140, 7.0, 17.0, 5.0, [M], 400, '1 Teller'),
    f('lasagne', 'Lasagne', 160, 8.0, 13.0, 8.0, [M, A], 350, '1 Portion'),
    f('pizza', 'Pizza Margherita', 240, 10.0, 30.0, 9.0, [M, A], 350, '1 Pizza'),
    f('doener', 'Döner Kebab', 215, 11.0, 20.0, 10.0, [M], 350, '1 Stück'),
    f('burger', 'Hamburger', 250, 12.0, 25.0, 11.0, [M, A], 200, '1 Stück'),
    f('tofu', 'Tofu natur', 120, 12.0, 2.0, 7.0, [M, A], 100, '1 Portion'),
    f('hummus', 'Hummus', 166, 8.0, 14.0, 10.0, [A, S], 25, '1 EL'),
    f('olivenoel', 'Olivenöl', 884, 0, 0, 100, [M, A], 10, '1 EL'),
  ]),
  // ── Kaffee & Kuchen, Gebäck ──
  ...grouped('kuchen', [
    f('apfelkuchen', 'Apfelkuchen', 230, 3.0, 30.0, 11.0, [N], 120, '1 Stück'),
    f('kaesekuchen', 'Käsekuchen', 230, 7.0, 22.0, 12.0, [N], 120, '1 Stück'),
    f('sahnetorte', 'Sahnetorte (z. B. Schwarzwälder)', 270, 4.0, 30.0, 15.0, [N], 120, '1 Stück'),
    f('ruehrkuchen', 'Rührkuchen / Marmorkuchen', 400, 6.0, 50.0, 19.0, [N], 60, '1 Stück'),
    f('butterkekse', 'Butterkekse', 440, 7.0, 72.0, 13.0, [N, S], 5, '1 Keks'),
    f('donut', 'Donut', 400, 5.0, 48.0, 21.0, [N, S], 60, '1 Stück'),
    f('brezel', 'Laugenbrezel', 270, 8.0, 55.0, 1.5, [N, S], 80, '1 Stück'),
  ]),
  // ── Snacks & Süßes ──
  ...grouped('snacks', [
    f('chips', 'Kartoffelchips', 540, 6.0, 50.0, 34.0, [S], 30, '1 Handvoll'),
    f('flips', 'Erdnussflips', 520, 13.0, 48.0, 30.0, [S], 30, '1 Handvoll'),
    f('salzstangen', 'Salzstangen', 360, 10.0, 75.0, 1.5, [S], 30, '1 Handvoll'),
    f('popcorn', 'Popcorn, gesalzen', 470, 9.0, 56.0, 22.0, [S], 30, '1 Schale'),
    f('vanilleeis', 'Eis (Sahneeis, z. B. Vanille)', 200, 3.5, 24.0, 10.0, [S, N], 75, '1 Kugel'),
    f('wassereis', 'Wassereis', 80, 0, 20.0, 0, [S], 60, '1 Stück'),
    f('schokolade', 'Vollmilchschokolade', 535, 7.7, 59.0, 30.0, [S, N], 25, '¼ Tafel'),
    f('zartbitter', 'Zartbitterschokolade 70 %', 580, 8.0, 34.0, 43.0, [S], 10, '1 Riegel'),
    f('gummibaerchen', 'Fruchtgummi', 340, 7.0, 77.0, 0.1, [S], 25, '1 Handvoll'),
    f('schokoriegel', 'Schokoriegel (Karamell)', 450, 4.0, 68.0, 17.0, [S], 50, '1 Riegel'),
    f('muesliriegel', 'Müsliriegel', 400, 6.0, 65.0, 12.0, [S, N], 25, '1 Riegel'),
    f('reiswaffel', 'Reiswaffel', 380, 8.0, 80.0, 3.0, [S], 8, '1 Stück'),
    f('erdnuesse', 'Erdnüsse, geröstet', 590, 25.0, 12.0, 49.0, [S], 25, '1 Handvoll'),
    f('mandeln', 'Mandeln', 576, 21.0, 9.0, 49.0, [S, N], 25, '1 Handvoll'),
    f('walnuesse', 'Walnüsse', 654, 15.0, 7.0, 65.0, [S], 25, '1 Handvoll'),
    f('studentenfutter', 'Studentenfutter', 470, 13.0, 40.0, 29.0, [S, N], 30, '1 Handvoll'),
  ]),
  // ── Getränke (pro 100 ml) ──
  ...grouped('getraenke', [
    d('wasser', 'Wasser / Mineralwasser', 0, 0, 0, 0, [F, M, N, A, S], 250, '1 Glas'),
    d('kraeutertee', 'Kräuter- / Früchtetee', 1, 0, 0.2, 0, [F, N, A], 250, '1 Tasse'),
    d('schwarztee', 'Schwarzer / grüner Tee', 1, 0, 0.2, 0, [F, N], 250, '1 Tasse'),
    d('kaffee', 'Kaffee, schwarz', 2, 0.1, 0, 0, [F, N], 200, '1 Tasse'),
    d('kaffeemilch', 'Kaffee mit Milch', 15, 0.8, 1.2, 0.8, [F, N], 200, '1 Tasse'),
    d('cappuccino', 'Cappuccino', 37, 2.0, 3.0, 2.0, [F, N], 200, '1 Tasse'),
    d('latte', 'Latte Macchiato', 50, 2.8, 3.9, 2.6, [F, N], 300, '1 Glas'),
    d('kakao', 'Kakao (mit Milch)', 75, 3.3, 10.0, 2.5, [F, N], 250, '1 Becher'),
    f('vollmilch', 'Vollmilch 3,5 %', 64, 3.3, 4.8, 3.5, [F], 200, '1 Glas', 'beides'),
    f('milch15', 'Fettarme Milch 1,5 %', 47, 3.4, 4.9, 1.5, [F], 200, '1 Glas', 'beides'),
    f('haferdrink', 'Haferdrink (ungesüßt)', 46, 0.7, 6.6, 1.5, [F], 200, '1 Glas', 'beides'),
    d('osaft', 'Orangensaft', 45, 0.7, 10.0, 0.2, [F, M], 200, '1 Glas'),
    d('apfelsaft', 'Apfelsaft', 46, 0.1, 11.0, 0.1, [F, M], 200, '1 Glas'),
    d('schorle', 'Apfelschorle (1:1)', 23, 0, 5.5, 0, [M, N, A, S], 300, '1 Glas'),
    d('multivitamin', 'Multivitaminsaft', 50, 0.5, 11.0, 0.1, [F], 200, '1 Glas'),
    d('smoothie', 'Frucht-Smoothie', 55, 0.6, 12.0, 0.2, [F, N, S], 250, '1 Flasche'),
    d('cola', 'Cola', 42, 0, 10.6, 0, [M, S], 330, '1 Dose'),
    d('colazero', 'Cola zero / light', 0.3, 0, 0, 0, [M, S], 330, '1 Dose'),
    d('limo', 'Limonade', 40, 0, 10.0, 0, [M, S], 330, '1 Flasche'),
    d('eistee', 'Eistee', 28, 0, 7.0, 0, [M, N, S], 500, '1 Flasche'),
    d('energy', 'Energydrink', 45, 0, 11.0, 0, [S], 250, '1 Dose'),
    d('bieralkfrei', 'Bier, alkoholfrei', 25, 0.3, 5.5, 0, [A], 500, '1 Flasche'),
    d('bier', 'Bier (Pils)', 42, 0.5, 3.0, 0, [A], 500, '1 Flasche'),
    d('rotwein', 'Rotwein', 83, 0.1, 2.6, 0, [A], 200, '1 Glas'),
    d('weisswein', 'Weißwein', 80, 0.1, 2.5, 0, [A], 200, '1 Glas'),
  ]),
];

export const isDrink = (f: Food) => f.kind === 'getraenk' || f.kind === 'beides';
export const isFood = (f: Food) => !f.kind || f.kind === 'speise' || f.kind === 'beides';

/** Reihenfolge der Gruppen in den Vorschlägen je Mahlzeit */
export const GROUP_ORDER: Record<Meal, FoodGroup[]> = {
  fruehstueck: ['brot', 'obst', 'getraenke', 'gemuese', 'kuchen'],
  mittag: ['haupt', 'gemuese', 'obst', 'getraenke'],
  nachmittag: ['kuchen', 'obst', 'snacks', 'getraenke', 'brot'],
  abend: ['brot', 'haupt', 'gemuese', 'getraenke', 'obst'],
  snack: ['snacks', 'kuchen', 'obst', 'gemuese', 'getraenke', 'brot', 'haupt'],
};

export function suggestionRank(f: Food, meal: Meal): number {
  const i = f.group ? GROUP_ORDER[meal].indexOf(f.group as FoodGroup) : -1;
  return i === -1 ? 99 : i;
}

/** Startanzahl beim Auswählen, wenn eine Portion klein ist (z. B. 4 EL Haferflocken). */
export const DEFAULT_COUNT: Record<string, number> = {
  haferflocken: 4,
  salami: 3,
  ruehrei: 2,
  fischstaebchen: 5,
  hummus: 2,
  butterkekse: 4,
  zartbitter: 2,
  kartoffeln: 3,
};
