/** Mehrzahl für Portionsangaben („2 Scheiben“, „3 Gläser“). */
const PLURAL: Record<string, string> = {
  Scheibe: 'Scheiben',
  Glas: 'Gläser',
  Tasse: 'Tassen',
  Dose: 'Dosen',
  Flasche: 'Flaschen',
  Portion: 'Portionen',
  Kugel: 'Kugeln',
  Schale: 'Schalen',
  Pizza: 'Pizzen',
  Filet: 'Filets',
  Tomate: 'Tomaten',
  Karotte: 'Karotten',
  Kartoffel: 'Kartoffeln',
  Keks: 'Kekse',
  Ei: 'Eier',
  'Ei (M)': 'Eier (M)',
};

/** z. B. ('1 Scheibe', 2) → „2 Scheiben“, ('½ Avocado', 2) → „2 × ½ Avocado“. */
export function portionText(label: string, count: number): string {
  if (label.startsWith('1 ')) {
    const unit = label.slice(2);
    return `${count} ${count === 1 ? unit : PLURAL[unit] ?? unit}`;
  }
  return count === 1 ? label : `${count} × ${label}`;
}
