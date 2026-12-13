import { t, tk } from './i18n';
/** Mehrzahl für Portionsangaben („2 Scheiben“, „3 Gläser“). */
const PLURAL: Record<string, string> = {
  Scheibe: tk('Scheiben'),
  Glas: tk('Gläser'),
  Tasse: tk('Tassen'),
  Dose: tk('Dosen'),
  Flasche: tk('Flaschen'),
  Portion: tk('Portionen'),
  Kugel: tk('Kugeln'),
  Schale: tk('Schalen'),
  Pizza: tk('Pizzen'),
  Filet: tk('Filets'),
  Tomate: tk('Tomaten'),
  Karotte: tk('Karotten'),
  Kartoffel: tk('Kartoffeln'),
  Keks: tk('Kekse'),
  Ei: tk('Eier'),
  'Ei (M)': tk('Eier (M)'),
};

/** z. B. ('1 Scheibe', 2) → „2 Scheiben“, ('½ Avocado', 2) → „2 × ½ Avocado“. */
export function portionText(label: string, count: number): string {
  if (label.startsWith('1 ')) {
    const unit = label.slice(2);
    return `${count} ${t(count === 1 ? unit : PLURAL[unit] ?? unit)}`;
  }
  return count === 1 ? t(label) : `${count} × ${t(label)}`;
}
