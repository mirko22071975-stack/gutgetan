const { chromium } = require('playwright');
const fs = require('fs');

// Löffel mit „Energie“-Füllung. Koordinaten auf 1024er-Fläche.
const SPOON_PATH = 'M512 120 C594 120 646 204 646 302 C646 396 588 458 534 492 L528 548 C531 668 546 806 551 884 A39 39 0 0 1 473 884 C478 806 493 668 496 548 L490 492 C436 458 378 396 378 302 C378 204 430 120 512 120 Z';
const sparkle = (x, y, r, fill) =>
  `<path d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z" fill="${fill}"/>`;
const spoon = ({ mono = false } = {}) => `
  <g transform="translate(512 512) rotate(-35) translate(-512 -520)">
    <path d="${SPOON_PATH}" fill="${mono ? '#fff' : 'url(#gold)'}"/>
    ${mono
      ? `<ellipse cx="512" cy="306" rx="94" ry="140" fill="#000"/>`
      : `<ellipse cx="512" cy="306" rx="96" ry="142" fill="url(#bowl)"/>
         <ellipse cx="478" cy="236" rx="22" ry="54" fill="#FFF6D8" opacity="0.85" transform="rotate(12 478 236)"/>
         <path d="M505 560 C507 680 518 800 521 870" stroke="#FFF2C4" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.55"/>`}
  </g>
  ${mono ? '' : sparkle(770, 250, 58, '#FFF6DE') + sparkle(842, 372, 30, '#FFF6DE')}`;

const defs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3A9A70"/>
      <stop offset="1" stop-color="#1D5A41"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFD873"/>
      <stop offset="1" stop-color="#E7A231"/>
    </linearGradient>
    <radialGradient id="bowl" cx="0.62" cy="0.7" r="0.85">
      <stop offset="0" stop-color="#F6C04E"/>
      <stop offset="1" stop-color="#C9811E"/>
    </radialGradient>
  </defs>`;

const svg = (inner, size = 1024) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${defs}${inner}</svg>`;

const files = {
  // iOS / allgemein: deckend, ohne abgerundete Ecken (Apple rundet selbst)
  'icon.png': [svg(`<rect width="1024" height="1024" fill="url(#bg)"/>${spoon()}`), 1024, false],
  // Android adaptiv: Vordergrund im sicheren Bereich (≈ 62 %), transparent
  'android-icon-foreground.png': [svg(`<g transform="translate(512 512) scale(0.62) translate(-512 -512)">${spoon()}</g>`, 512), 512, true],
  'android-icon-background.png': [svg(`<rect width="1024" height="1024" fill="url(#bg)"/>`, 512), 512, false],
  'android-icon-monochrome.png': [svg(`<g transform="translate(512 512) scale(0.62) translate(-512 -512)">${spoon({ mono: true })}</g>`, 432), 432, true],
  'splash-icon.png': [svg(`<g transform="translate(512 512) scale(0.8) translate(-512 -512)">${spoon()}</g>`), 1024, true],
  'favicon.png': [svg(`<rect width="1024" height="1024" rx="220" fill="url(#bg)"/>${spoon()}`, 48), 48, true],
};

(async () => {
  const b = await chromium.launch();
  for (const [name, [s, size, transparent]] of Object.entries(files)) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<html><body style="margin:0;background:transparent">${s.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`)}</body></html>`);
    await p.screenshot({ path: __dirname + '/../assets/' + name, omitBackground: transparent });
    await p.close();
  }
  // Vorschau: Symbol in mehreren Größen auf hellem und dunklem Grund, mit iOS-Maske
  const icon = fs.readFileSync(__dirname + '/../assets/icon.png').toString('base64');
  const tile = (bg, fg) => `<div style="background:${bg};padding:28px 32px;display:flex;gap:28px;align-items:flex-end;border-radius:24px">
    ${[180, 120, 76, 40].map(s => `<div style="text-align:center;color:${fg};font:600 ${s>60?15:11}px -apple-system,Helvetica"><img src="data:image/png;base64,${icon}" style="width:${s}px;height:${s}px;border-radius:${s*0.2237}px;display:block;margin:0 auto 8px"/>${s>60?'Löffelweise':''}</div>`).join('')}
  </div>`;
  const p = await b.newPage({ viewport: { width: 720, height: 600 }, deviceScaleFactor: 2 });
  await p.setContent(`<body style="margin:0;padding:24px;background:#fff;display:flex;flex-direction:column;gap:20px">${tile('#EEF1EE','#1F2A24')}${tile('#111','#eee')}
    <div style="font:14px -apple-system,Helvetica;color:#555">Android (adaptiv, rund maskiert):
      <span style="display:inline-block;width:96px;height:96px;border-radius:50%;overflow:hidden;vertical-align:middle;margin-left:12px;background:url(data:image/png;base64,${fs.readFileSync(__dirname + '/../assets/android-icon-background.png').toString('base64')});background-size:cover">
      <img src="data:image/png;base64,${fs.readFileSync(__dirname + '/../assets/android-icon-foreground.png').toString('base64')}" style="width:150%;margin:-25%"/></span>
    </div></body>`);
  await p.screenshot({ path: __dirname + '/icon-vorschau.png', fullPage: true });
  await b.close();
})();
