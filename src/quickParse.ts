import { BASE_FOODS, DEFAULT_COUNT, isDrink, isFood } from './data/foods';
import { TOPPING_BASES, Topping } from './data/toppings';
import { buildEntry } from './buildEntry';
import { Food, QuickItem } from './types';

/**
 * Schnelleingabe: „2 Scheiben Dinkelbrot mit Butter und Käse, ein Kaffee mit Milch“
 * → Einträge aus der Lebensmittelliste. Läuft komplett auf dem Gerät, ohne KI und ohne Internet.
 */

export interface ParsedItem {
  food: Food;
  count?: number;
  grams?: number;
  toppings: Topping[];
  drink: boolean;
  entry: QuickItem;
}

export interface ParseResult {
  items: ParsedItem[];
  /** Textteile, die keinem Lebensmittel zugeordnet werden konnten */
  unknown: string[];
}

/** Zusätzliche Wörter, unter denen Lebensmittel gefunden werden. */
const SYNONYMS: Record<string, string[]> = {
  vollkornbrot: ['brot', 'schwarzbrot', 'graubrot', 'vollkorn brot'],
  broetchen: ['brötchen', 'semmel', 'schrippe', 'weizenbrötchen', 'weissbrötchen'],
  vkbroetchen: ['vollkornbrötchen', 'körnerbrötchen'],
  toast: ['toast', 'toastbrot'],
  muesli: ['müsli', 'muesli'],
  haferflocken: ['haferflocken', 'porridge', 'haferbrei'],
  gouda: ['käse', 'gouda', 'scheibenkäse'],
  kochschinken: ['schinken'],
  marmelade: ['marmelade', 'konfitüre'],
  nussnougat: ['nutella', 'nuss nougat', 'nusscreme', 'schokocreme'],
  frischkaese: ['frischkäse'],
  ei: ['ei', 'eier', 'gekochtes ei', 'frühstücksei'],
  ruehrei: ['rührei'],
  joghurt: ['joghurt', 'naturjoghurt', 'jogurt'],
  magerquark: ['quark'],
  vollmilch: ['milch', 'vollmilch'],
  milch15: ['fettarme milch', 'milch 1,5'],
  haferdrink: ['hafermilch', 'haferdrink'],
  kaffee: ['kaffee', 'schwarzer kaffee', 'filterkaffee', 'espresso'],
  kaffeemilch: ['kaffee mit milch', 'milchkaffee'],
  schwarztee: ['tee', 'schwarztee', 'schwarzer tee', 'grüner tee', 'grüntee'],
  kraeutertee: ['kräutertee', 'früchtetee', 'pfefferminztee', 'kamillentee'],
  wasser: ['wasser', 'mineralwasser', 'sprudel', 'leitungswasser'],
  osaft: ['orangensaft', 'o saft', 'osaft'],
  schorle: ['schorle', 'apfelschorle', 'saftschorle'],
  kakao: ['kakao', 'kakao mit milch', 'heiße schokolade'],
  colazero: ['cola zero', 'cola light', 'coke zero'],
  karotten: ['karotte', 'möhre', 'möhren', 'mohrrübe'],
  tomaten: ['tomate'],
  kartoffeln: ['kartoffel', 'salzkartoffeln', 'pellkartoffeln'],
  haehnchen: ['hähnchen', 'hühnchen', 'hähnchenbrust', 'hühnerbrust', 'chicken'],
  heidelbeeren: ['blaubeeren', 'heidelbeeren'],
  weintrauben: ['trauben', 'weintrauben'],
  erdbeeren: ['erdbeere'],
  nudeln: ['nudeln', 'pasta'],
  bolognese: ['spaghetti bolognese', 'nudeln mit bolognese', 'nudeln bolognese', 'pasta mit bolognese', 'bolognese', 'spaghetti'],
  linseneintopf: ['linsensuppe', 'linseneintopf'],
  gemuesesuppe: ['gemüsesuppe', 'suppe'],
  bratwurst: ['bratwurst', 'würstchen', 'wiener', 'bockwurst'],
  bieralkfrei: ['alkoholfreies bier', 'bier alkoholfrei', 'alkoholfrei bier'],
  pizza: ['pizza'],
  pommes: ['pommes', 'fritten'],
  schokolade: ['schokolade', 'schoki'],
  vanilleeis: ['eis', 'eiscreme', 'vanilleeis'],
  gummibaerchen: ['gummibärchen', 'fruchtgummi'],
  salat: ['salat'],
  apfelkuchen: ['apfelkuchen'],
  butterkekse: ['kekse', 'keks', 'butterkekse'],
  bier: ['bier', 'pils'],
  rotwein: ['rotwein'],
  weisswein: ['weißwein', 'wein'],
};

const NUMBERS: Record<string, number> = {
  ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1,
  zwei: 2, drei: 3, vier: 4, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10,
  halb: 0.5, halbe: 0.5, halben: 0.5, anderthalb: 1.5, eineinhalb: 1.5,
};

/** Wörter für Einheiten und Füllwörter – sie zählen nicht als „nicht erkannt“. */
const FILLER = new Set(
  [
    'scheibe', 'scheiben', 'glas', 'glaeser', 'tasse', 'tassen', 'becher', 'stueck', 'stuecke', 'stuck',
    'el', 'essloeffel', 'tl', 'teeloeffel', 'portion', 'portionen', 'schale', 'schalen', 'schuessel',
    'flasche', 'flaschen', 'dose', 'dosen', 'kugel', 'kugeln', 'handvoll', 'teller', 'riegel', 'filet',
    'g', 'gr', 'gramm', 'ml', 'l', 'liter', 'kg',
    'ich', 'habe', 'hab', 'hatte', 'gegessen', 'getrunken', 'esse', 'trinke', 'gab', 'es',
    'zum', 'zur', 'fruehstueck', 'mittag', 'mittagessen', 'abend', 'abendessen', 'snack', 'nachmittag',
    'der', 'die', 'das', 'den', 'dem', 'des', 'von', 'vom', 'etwas', 'bisschen', 'noch', 'dann', 'heute',
    'morgens', 'mittags', 'abends', 'auch', 'so', 'ca', 'circa', 'ungefaehr', 'etwa', 'paar', 'mal', 'x',
    'kleine', 'kleinen', 'kleiner', 'grosse', 'grossen', 'grosser', 'normale', 'normalen', 'frische', 'frischen',
    'gekocht', 'gekochte', 'gekochten', 'warm', 'warme', 'kalt', 'kalte', 'selbstgemacht', 'drauf', 'darauf',
  ].map((w) => w),
);

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/½/g, ' 0.5 ')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/(\d)\s*\/\s*(\d)/g, (_, a, b) => ` ${(+a / +b).toString()} `)
    .replace(/[^a-z0-9.%\s-]/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Einfache Mehrzahl-Toleranz: „Scheiben“ ≈ „Scheibe“, „Tomaten“ ≈ „Tomate“. */
function stem(w: string): string {
  if (w.length <= 4) return w;
  return w.replace(/(en|er|n|e|s)$/, '');
}

interface Alias {
  food: Food;
  tokens: string[];
}

function aliasesFor(food: Food): string[] {
  const n = normalize(food.name);
  const main = normalize(food.name.split(/[,(]/)[0]);
  const parts = food.name.split('/').map((p) => normalize(p.split(/[,(]/)[0]));
  return [n, main, ...parts].filter((a) => a.length > 1);
}

function buildAliases(customFoods: Food[]): Alias[] {
  const seen = new Set<string>();
  const out: Alias[] = [];
  const add = (food: Food, a: string) => {
    if (a.length < 2 || seen.has(a)) return;
    seen.add(a);
    out.push({ food, tokens: a.split(' ').filter((t) => !/^[0-9.%]+$/.test(t) && t !== 'i' && t !== 'tr').map(stem) });
  };
  // Reihenfolge = Vorrang: eigene Lebensmittel, dann feste Synonyme, dann Namen der Liste
  for (const f of customFoods) aliasesFor(f).forEach((a) => add(f, a));
  for (const f of BASE_FOODS) (SYNONYMS[f.id] ?? []).forEach((a) => add(f, normalize(a)));
  for (const f of BASE_FOODS) aliasesFor(f).forEach((a) => add(f, a));
  return out.filter((a) => a.tokens.length > 0).sort((a, b) => b.tokens.join(' ').length - a.tokens.join(' ').length);
}

function findIn(tokens: string[], alias: string[]): number {
  outer: for (let i = 0; i + alias.length <= tokens.length; i++) {
    for (let j = 0; j < alias.length; j++) if (tokens[i + j] !== alias[j]) continue outer;
    return i;
  }
  return -1;
}

interface Piece {
  food: Food;
  number?: number;
  grams?: number;
}

/** Erkennt in einem Textstück Menge und Lebensmittel. */
function readPiece(raw: string, aliases: Alias[]): { piece?: Piece; rest: string[] } {
  let text = normalize(raw);
  let grams: number | undefined;
  const gm = text.match(/(\d+(?:\.\d+)?)\s*(kg|g|gr|gramm|ml|l|liter)\b/);
  if (gm) {
    const v = parseFloat(gm[1]);
    grams = gm[2] === 'kg' || gm[2] === 'l' || gm[2] === 'liter' ? v * 1000 : v;
    text = text.replace(gm[0], ' ');
  }
  let number: number | undefined;
  const words = text.split(' ').filter(Boolean);
  const tokens: string[] = [];
  for (const w of words) {
    if (number === undefined && /^\d+(\.\d+)?$/.test(w)) number = parseFloat(w);
    else if (number === undefined && w in NUMBERS) number = NUMBERS[w];
    else tokens.push(w);
  }
  const stems = tokens.map(stem);
  for (const a of aliases) {
    const at = findIn(stems, a.tokens);
    if (at < 0) continue;
    const rest = tokens.filter((_, i) => i < at || i >= at + a.tokens.length);
    return { piece: { food: a.food, number, grams }, rest };
  }
  return { rest: tokens };
}

const meaningful = (rest: string[]) => rest.filter((w) => !FILLER.has(w) && !/^[0-9.%]+$/.test(w) && w.length > 1);

export function parseMeal(input: string, customFoods: Food[] = []): ParseResult {
  const aliases = buildAliases(customFoods);
  // Ausdrücke mit „mit“, die selbst ein Lebensmittel sind (z. B. „Kaffee mit Milch“), nicht zerlegen
  const withMit = aliases.filter((a) => a.tokens.includes('mit'));

  const items: ParsedItem[] = [];
  const unknown: string[] = [];
  let base: { item: ParsedItem; open: boolean } | null = null;

  const chunks = input
    .replace(/(\d),(\d)/g, '$1.$2')
    .split(/[,;+\n]|\bund\b|\bdazu\b|\bsowie\b|\bplus\b|\bausserdem\b|\baußerdem\b/i)
    .map((c) => c.trim())
    .filter(Boolean);

  for (const chunk of chunks) {
    const stems = normalize(chunk).split(' ').map(stem);
    const keepWhole = withMit.some((a) => findIn(stems, a.tokens) >= 0);
    const parts = keepWhole ? [chunk] : chunk.split(/\bmit\b/i);

    parts.forEach((part, idx) => {
      if (!part.trim()) return;
      const afterMit = idx > 0;
      const { piece, rest } = readPiece(part, aliases);
      const left = meaningful(rest);

      if (!piece) {
        if (left.length) unknown.push(part.trim());
        return;
      }

      // Belag/Zutat zur vorherigen Grundlage (Brot, Müsli …)?
      const topBase: ParsedItem | undefined = base?.item;
      const baseDef = topBase ? TOPPING_BASES[topBase.food.id] : undefined;
      const topping = baseDef?.groups.flatMap((g) => g.items).find((t) => t.foodId === piece.food.id);
      if (topBase && baseDef && topping && (afterMit || base!.open) && piece.number === undefined && piece.grams === undefined) {
        if (!topBase.toppings.some((t) => t.foodId === topping.foodId)) topBase.toppings.push(topping);
        base!.open = true;
        if (left.length) unknown.push(left.join(' '));
        return;
      }

      const f = piece.food;
      const drink = isDrink(f) && (!isFood(f) || f.kind === 'beides');
      const item: ParsedItem = {
        food: f,
        count: piece.grams === undefined ? piece.number ?? DEFAULT_COUNT[f.id] ?? 1 : undefined,
        grams: piece.grams,
        toppings: [],
        drink,
        entry: undefined as unknown as QuickItem,
      };
      items.push(item);
      base = TOPPING_BASES[f.id] ? { item, open: false } : null;
      if (left.length) unknown.push(left.join(' '));
    });
  }

  for (const it of items) {
    const amount = it.grams !== undefined ? { grams: it.grams } : it.food.portion ? { count: it.count ?? 1 } : { grams: 100 * (it.count ?? 1) };
    it.entry = buildEntry(it.food, amount, it.toppings, it.drink);
  }
  return { items, unknown };
}
