// Erzeugt alle App-Symbole für „Gutgetan“ (Variante B, Nachtblau) als PNG in ../assets
// Aufruf: node design/icon-generator.js   (benötigt Playwright)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'assets');
const C = { bg: ['#24476A', '#122638'], gold: '#E8C062', bowl: ['#FFF7E6', '#EBDDC2'], rim: '#D8C6A3' };

const defs = `<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.bg[0]}"/><stop offset="1" stop-color="${C.bg[1]}"/></linearGradient>
  <linearGradient id="bowl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.bowl[0]}"/><stop offset="1" stop-color="${C.bowl[1]}"/></linearGradient>
</defs>`;

// Motiv: Schüssel, deren Dampf ein Herz formt
const motif = ({ mono = false } = {}) => {
  const line = mono ? '#fff' : C.gold;
  return `
  <path d="M512 448 C372 352 372 214 462 214 C498 214 512 244 512 268 C512 244 526 214 562 214 C652 214 652 352 512 448 Z"
        fill="none" stroke="${line}" stroke-width="36" stroke-linejoin="round"/>
  <path d="M512 540 C478 510 548 492 512 462" fill="none" stroke="${line}" stroke-width="30" stroke-linecap="round"/>
  <path d="M200 572 Q214 842 512 858 Q810 842 824 572 Z" fill="${mono ? '#fff' : 'url(#bowl)'}"/>
  ${mono ? '' : `<ellipse cx="512" cy="572" rx="312" ry="52" fill="${C.rim}"/>`}
  <rect x="412" y="846" width="200" height="36" rx="18" fill="${mono ? '#fff' : C.bowl[1]}"/>`;
};

const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="100%" height="100%">${defs}${inner}</svg>`;
const scaled = (s, inner) => `<g transform="translate(512 512) scale(${s}) translate(-512 -512)">${inner}</g>`;
const BG = `<rect width="1024" height="1024" fill="url(#bg)"/>`;

const files = {
  'icon.png': [svg(BG + motif()), 1024, false], // iOS: deckend, Ecken rundet Apple selbst
  'android-icon-foreground.png': [svg(scaled(0.6, motif())), 512, true], // im sicheren Bereich
  'android-icon-background.png': [svg(BG), 512, false],
  'android-icon-monochrome.png': [svg(scaled(0.6, motif({ mono: true }))), 432, true],
  'splash-icon.png': [svg(scaled(0.8, motif())), 1024, true],
  'favicon.png': [svg(`<rect width="1024" height="1024" rx="220" fill="url(#bg)"/>` + motif()), 48, true],
};

(async () => {
  const b = await chromium.launch();
  for (const [name, [s, size, transparent]] of Object.entries(files)) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px;background:transparent">${s}</body></html>`);
    await p.screenshot({ path: path.join(OUT, name), omitBackground: transparent });
    await p.close();
  }
  const b64 = (f) => fs.readFileSync(path.join(OUT, f)).toString('base64');
  const icon = b64('icon.png');
  const tile = (bg, fg) => `<div style="background:${bg};padding:28px 32px;display:flex;gap:28px;align-items:flex-end;border-radius:24px">
    ${[180, 120, 76, 40].map(s => `<div style="text-align:center;color:${fg};font:600 ${s > 60 ? 15 : 11}px -apple-system,Helvetica"><img src="data:image/png;base64,${icon}" style="width:${s}px;height:${s}px;border-radius:${s * 0.2237}px;display:block;margin:0 auto 8px"/>${s > 60 ? 'Gutgetan' : ''}</div>`).join('')}
  </div>`;
  const p = await b.newPage({ viewport: { width: 720, height: 600 }, deviceScaleFactor: 2 });
  await p.setContent(`<body style="margin:0;padding:24px;background:#fff;display:flex;flex-direction:column;gap:20px">${tile('#EEF1EE', '#1F2A24')}${tile('#111', '#eee')}
    <div style="font:14px -apple-system,Helvetica;color:#555;display:flex;align-items:center;gap:16px">Android (rund):
      <span style="display:inline-block;width:96px;height:96px;border-radius:50%;overflow:hidden;background:url(data:image/png;base64,${b64('android-icon-background.png')});background-size:cover">
        <img src="data:image/png;base64,${b64('android-icon-foreground.png')}" style="width:150%;margin:-25%"/></span>
      Einfarbig:
      <span style="display:inline-block;width:96px;height:96px;border-radius:50%;overflow:hidden;background:#555">
        <img src="data:image/png;base64,${b64('android-icon-monochrome.png')}" style="width:150%;margin:-25%"/></span>
    </div></body>`);
  await p.screenshot({ path: path.join(__dirname, 'icon-vorschau.png'), fullPage: true });
  await b.close();
})();
