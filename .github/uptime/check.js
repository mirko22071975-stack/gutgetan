// Prüft die veröffentlichte Web-Version wie ein echtes Handy:
// Seite lädt, App erscheint, alle vier Bereiche lassen sich öffnen, kein Absturz.
const { chromium, devices } = require('playwright');
const URL = process.env.SITE_URL;

async function check() {
  const browser = await chromium.launch();
  const problems = [];
  try {
    for (const dev of ['iPhone 13', 'Pixel 7']) {
      const ctx = await browser.newContext({ ...devices[dev], locale: 'de-DE' });
      const page = await ctx.newPage();
      page.setDefaultTimeout(20000);
      page.on('pageerror', (e) => problems.push(`${dev}: JavaScript-Fehler: ${e.message}`));
      const res = await page.goto(URL + '?check=' + Date.now(), { waitUntil: 'load' });
      if (!res || res.status() !== 200) problems.push(`${dev}: Seite antwortet mit Status ${res && res.status()}`);
      await page.waitForTimeout(3000);
      let text = await page.locator('body').innerText();
      if (!text.includes('Gutgetan')) problems.push(`${dev}: App erscheint nicht (Seite leer?)`);
      // Hauptbereich öffnen und durch alle Tabs gehen
      await page.evaluate(() => localStorage.setItem('kalorien.profile.v1', JSON.stringify({ welcomeSeen: true })));
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(2000);
      for (const tab of ['Befinden', 'Tagebuch', 'Verlauf', 'Start']) {
        try {
          await page.getByRole('tab', { name: tab }).click();
          await page.waitForTimeout(500);
        } catch {
          problems.push(`${dev}: Bereich „${tab}“ lässt sich nicht öffnen`);
        }
      }
      text = await page.locator('body').innerText();
      if (text.includes('Da ist etwas schiefgelaufen')) problems.push(`${dev}: Fehlerseite wird angezeigt`);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  return problems;
}

(async () => {
  let problems = await check();
  if (problems.length) {
    // Kurz nach einer Veröffentlichung kann die Seite kurz hängen – nach 3 Minuten noch einmal prüfen
    console.log('Erster Versuch:\n' + problems.join('\n') + '\nNeuer Versuch in 3 Minuten …');
    await new Promise((r) => setTimeout(r, 180000));
    problems = await check();
  }
  if (problems.length) {
    console.log('::error::Gutgetan ist nicht erreichbar oder fehlerhaft');
    problems.forEach((p) => console.log('::error::' + p));
    process.exit(1);
  }
  console.log('Alles in Ordnung: Seite lädt, App erscheint, alle Bereiche funktionieren (iPhone und Android).');
})();
