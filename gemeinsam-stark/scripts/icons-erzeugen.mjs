// Erzeugt PNG-App-Symbole aus public/icon.svg (vorläufiges Symbol).
// Sobald das Originallogo vorliegt: public/icon.svg ersetzen und erneut ausführen.
import { createRequire } from 'node:module';
// Playwright ist in der Entwicklungsumgebung global installiert (NODE_PATH=$(npm root -g)).
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [datei, groesse] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  await page.setViewportSize({ width: groesse, height: groesse });
  await page.setContent(`<html><body style="margin:0;background:#12355b">${svg.replace('<svg ', `<svg width="${groesse}" height="${groesse}" `)}</body></html>`);
  await page.screenshot({ path: new URL(`../public/${datei}`, import.meta.url).pathname, omitBackground: false });
}
await browser.close();
console.log('Symbole erzeugt.');
