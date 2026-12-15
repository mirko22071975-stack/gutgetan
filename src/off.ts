import { Food } from './types';
import { t } from './i18n';

/**
 * Produktsuche über Open Food Facts (freie, von der Community gepflegte Datenbank).
 * Angaben können unvollständig oder fehlerhaft sein – daher werden sie vor dem
 * Eintragen angezeigt und lassen sich korrigieren.
 */
export async function lookupBarcode(code: string): Promise<Food | null> {
  const url =
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json` +
    '?fields=product_name,product_name_de,brands,nutriments,serving_quantity';
  const res = await fetch(url, { headers: { 'User-Agent': 'Gutgetan/1.0 (https://mirko22071975-stack.github.io/gutgetan/)' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(t("HTTP {0}", res.status));
  const data = await res.json();
  if (data.status !== 1 || !data.product) return null;
  const p = data.product;
  const n = p.nutriments ?? {};
  let kcal: number | undefined = n['energy-kcal_100g'];
  if (kcal === undefined && typeof n.energy_100g === 'number') kcal = n.energy_100g / 4.184; // kJ → kcal
  if (kcal === undefined) return null;
  const r1 = (v: unknown) => (typeof v === 'number' ? Math.round(v * 10) / 10 : 0);
  const brand = typeof p.brands === 'string' ? p.brands.split(',')[0].trim() : undefined;
  const serving = Number(p.serving_quantity);
  return {
    id: 'bc_' + code,
    name: (p.product_name_de || p.product_name || t("Produkt {0}", code)).trim(),
    brand: brand || undefined,
    kcal: Math.round(kcal),
    protein: r1(n.proteins_100g),
    carbs: r1(n.carbohydrates_100g),
    fat: r1(n.fat_100g),
    portion: Number.isFinite(serving) && serving > 0 ? serving : undefined,
    portionLabel: Number.isFinite(serving) && serving > 0 ? t("1 Portion") : undefined,
    barcode: code,
    custom: true,
  };
}
