// Rundgang durch die Demo-Version: jede Seite in jeder Rolle, ohne Fehler im Browser.
// Aufruf: npm run test:demo   (baut vorher dist-demo)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const PORT = 4179;
const server = spawn('npx', ['vite', 'preview', '--outDir', 'dist-demo', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'ignore', detached: true });
const stoppen = () => { try { process.kill(-server.pid); } catch { /* schon beendet */ } };
process.on('exit', stoppen);
const basis = `http://localhost:${PORT}/`;
for (let i = 0; i < 50; i++) { try { await fetch(basis); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }

const browser = await chromium.launch();
const fehler = [];
let ok = 0;
async function seite(rolle, breite = 390) {
  const ctx = await browser.newContext({ viewport: { width: breite, height: 800 } });
  await ctx.addInitScript((r) => { if (!sessionStorage.getItem('gs-test')) { localStorage.clear(); localStorage.setItem('gs-demo-rolle', r); sessionStorage.setItem('gs-test', '1'); } }, rolle);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => fehler.push(`${rolle}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') fehler.push(`${rolle} console: ${m.text()}`); });
  await p.goto(basis);
  return p;
}
async function pruefe(name, fn) {
  try { await fn(); ok++; console.log('✓', name); }
  catch (e) { console.log('✗', name, '\n  ', e.message.split('\n')[0]); process.exitCode = 1; }
}
const text = async (p) => (await p.locator('body').innerText());

// Mitglied
const m = await seite('mitglied');
await pruefe('Mitglied: Startseite mit Demo-Hinweis', async () => {
  await m.getByText('alle Personen und Inhalte sind erfunden').waitFor();
  await m.getByText('Willkommen', { exact: false }).first().waitFor();
});
for (const r of ['chats', 'suche', 'wissen', 'profil', 'profil/merkliste', 'profil/sicherheit']) {
  await pruefe(`Mitglied: Seite ${r}`, async () => { await m.goto(basis + '#/' + r); await m.waitForTimeout(400); assert.ok((await text(m)).length > 50); });
}
await pruefe('Mitglied: Verwaltung gesperrt', async () => {
  await m.goto(basis + '#/verwaltung'); await m.waitForTimeout(400);
  assert.ok(!(await text(m)).includes('Anträge'), 'Mitglied sieht Verwaltung');
});
await pruefe('Mitglied: Nachricht senden + Antwort über Echtzeit', async () => {
  await m.goto(basis + '#/chats'); await m.getByText('Pacing', { exact: false }).first().click();
  const feld = m.locator('textarea').first(); await feld.waitFor();
  await feld.fill('Hallo zusammen, ich teste die Demo.'); await m.getByRole('button', { name: 'Senden' }).click();
  await m.getByText('Hallo zusammen, ich teste die Demo.').waitFor({ timeout: 4000 });
  const vorher = await m.getByRole('button', { name: 'Aktionen für diese Nachricht' }).count();
  await m.waitForTimeout(5000);
  const nachher = await m.getByRole('button', { name: 'Aktionen für diese Nachricht' }).count();
  assert.ok(nachher > vorher, `keine automatische Antwort (${vorher} → ${nachher})`);
});
await pruefe('Mitglied: Spam wird zurückgehalten', async () => {
  const feld = m.locator('textarea').first();
  await feld.fill('Garantierte Gewinne mit Krypto – schreib mir per WhatsApp'); await m.getByRole('button', { name: 'Senden' }).click();
  await m.waitForTimeout(800);
  assert.match(await text(m), /zurückgehalten|geprüft|Prüfung/i);
});
await pruefe('Mitglied: Suche findet Gruppe', async () => {
  await m.goto(basis + '#/suche'); const f = m.locator('input').first(); await f.fill('Pacing'); await f.press('Enter');
  await m.waitForTimeout(800); assert.match(await text(m), /Pacing/);
});

// Gründer
const g = await seite('gruender', 1280);
for (const r of ['verwaltung', 'verwaltung/antraege', 'verwaltung/mitglieder', 'verwaltung/gruppen', 'verwaltung/ankuendigungen', 'verwaltung/sicherheit', 'verwaltung/einladungen', 'verwaltung/einstellungen']) {
  await pruefe(`Gründer: ${r}`, async () => { await g.goto(basis + '#/' + r); await g.waitForTimeout(600); assert.ok((await text(g)).length > 80, 'Seite leer'); });
}
await pruefe('Gründer: Antrag von Nina sichtbar', async () => {
  await g.goto(basis + '#/verwaltung/antraege'); await g.getByText('Nina', { exact: false }).first().waitFor({ timeout: 3000 });
});

// Neu registriert → Aufnahme
const n = await seite('neu');
await pruefe('Neu: Aufnahmeseite', async () => { await n.waitForTimeout(600); assert.match(await text(n), /Aufnahme|Antrag|Willkommen/i); });
await pruefe('Neu: Antrag erst mit Regeln, Mindestalter und Einwilligung möglich', async () => {
  const knopf = n.getByRole('button', { name: 'Antrag senden' });
  if (!(await knopf.count())) return; // Demo-Konto hat den Antrag schon gestellt
  await n.fill('#a-name', 'Neu Test'); await n.fill('#a-woher', 'Test'); await n.fill('#a-warum', 'Test');
  await n.locator('label.auswahl', { hasText: /Regeln/ }).locator('input').check();
  assert.ok(await knopf.isDisabled(), 'ohne Einwilligung absendbar');
  await n.locator('label.auswahl', { hasText: /18 Jahre/ }).locator('input').check();
  assert.ok(await knopf.isDisabled(), 'ohne Gesundheits-Einwilligung absendbar');
  await n.locator('label.auswahl', { hasText: /willige ausdrücklich ein/ }).locator('input').check();
  assert.ok(await knopf.isEnabled(), 'trotz aller Häkchen gesperrt');
});

// Abgemeldet → Anmelden, auch auf 320 px
const a = await seite('abgemeldet', 320);
await pruefe('Abgemeldet: Anmeldeseite 320 px ohne Querscrollen', async () => {
  await a.locator('input[type=email]').first().waitFor();
  const w = await a.evaluate(() => document.documentElement.scrollWidth); assert.ok(w <= 320, `Breite ${w}`);
});
await pruefe('Abgemeldet: Anmelden führt in die App', async () => {
  await a.locator('input[type=email]').first().fill('sonja@beispiel.invalid');
  await a.locator('input[type=password]').first().fill('irgendwas123');
  await a.locator('button.knopf.breit').click();
  await a.waitForTimeout(1200); assert.ok(!(await a.locator('input[type=password]').count()), 'noch auf Anmeldeseite');
});

await browser.close(); stoppen();
const echt = fehler.filter((f) => !/favicon/.test(f));
if (echt.length) { console.log('Browserfehler:\n ' + echt.join('\n ')); process.exitCode = 1; }
console.log(`\n${ok} Prüfungen bestanden${process.exitCode ? ', es gab Fehler' : ''}.`);
