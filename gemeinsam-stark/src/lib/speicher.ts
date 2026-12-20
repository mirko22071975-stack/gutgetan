/** Lokaler Speicher, der nicht abstürzt, wenn der Browser ihn verweigert (z. B. privater Modus, eingebettete Ansicht). */
export const lokal = {
  lesen(k: string): string | null {
    try { return localStorage.getItem(k); } catch { return null; }
  },
  schreiben(k: string, v: string) {
    try { localStorage.setItem(k, v); } catch { /* Einstellung gilt dann nur bis zum Neuladen */ }
  },
};
