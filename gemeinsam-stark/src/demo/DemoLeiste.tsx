import { demoRolle, setzeDemoRolle, type DemoRolle } from './backend';

const ROLLEN: { wert: DemoRolle; text: string }[] = [
  { wert: 'mitglied', text: 'Mitglied' },
  { wert: 'gruender', text: 'Gründer / Verwaltung' },
  { wert: 'neu', text: 'Neu registriert' },
  { wert: 'abgemeldet', text: 'Abgemeldet' },
];

/** Hinweisleiste der Demo-Version mit Rollenwechsel. */
export default function DemoLeiste() {
  const rolle = demoRolle();
  const wechseln = (r: DemoRolle) => {
    setzeDemoRolle(r);
    window.location.hash = '#/';
    window.location.reload();
  };
  return (
    <aside className="demo-leiste" aria-label="Hinweis zur Demo">
      <p><strong>DEMO</strong> – alle Personen und Inhalte sind erfunden. Nichts wird gespeichert oder verschickt.</p>
      <label>
        <span>Ansehen als:</span>
        <select value={rolle} onChange={(e) => wechseln(e.target.value as DemoRolle)}>
          {ROLLEN.map((r) => <option key={r.wert} value={r.wert}>{r.text}</option>)}
        </select>
      </label>
    </aside>
  );
}
