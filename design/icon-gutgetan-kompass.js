const { chromium } = require('playwright');
const fs = require('fs');
const wrap = (defs, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${defs}</defs>${inner}</svg>`;
const lg = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const palettes = {
  apricot: { bg: ['#F7B993', '#E0765A'], line: '#FFF7EC', bowl: ['#FFFAF2', '#F1E2CC'], rim: '#E9D5BA', leaf: '#3F8F63', leafVein: '#2C6B49', south: '#FFF7EC' },
  navy:    { bg: ['#24476A', '#122638'], line: '#E8C062', bowl: ['#FFF7E6', '#EBDDC2'], rim: '#D8C6A3', leaf: '#6CC28E', leafVein: '#3E8F61', south: '#F3EADB' },
};

const bowlIcon = (c) => wrap(lg('bg', ...c.bg) + lg('bowl', ...c.bowl), `
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <path d="M512 448 C372 352 372 214 462 214 C498 214 512 244 512 268 C512 244 526 214 562 214 C652 214 652 352 512 448 Z"
        fill="none" stroke="${c.line}" stroke-width="36" stroke-linejoin="round"/>
  <path d="M512 540 C478 510 548 492 512 462" fill="none" stroke="${c.line}" stroke-width="30" stroke-linecap="round"/>
  <path d="M200 572 Q214 842 512 858 Q810 842 824 572 Z" fill="url(#bowl)"/>
  <ellipse cx="512" cy="572" rx="312" ry="52" fill="${c.rim}"/>
  <rect x="412" y="846" width="200" height="36" rx="18" fill="${c.bowl[1]}"/>`);

// Kompass: Windrose (4 Spitzen) + breite Rautennadel, oben Blatt, unten hell
const compassIcon = (c) => wrap(lg('bg', ...c.bg), `
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="512" cy="512" r="340" fill="none" stroke="${c.line}" stroke-width="28"/>
  <!-- Windrose -->
  <g fill="${c.line}" opacity="0.28">
    ${[0, 90, 180, 270].map(d => `<path d="M512 196 L560 464 L512 512 L464 464 Z" transform="rotate(${d} 512 512)"/>`).join('')}
  </g>
  <g fill="${c.line}" opacity="0.18">
    ${[45, 135, 225, 315].map(d => `<path d="M512 270 L540 480 L512 512 L484 480 Z" transform="rotate(${d} 512 512)"/>`).join('')}
  </g>
  <!-- Nadel -->
  <g transform="rotate(18 512 512)">
    <path d="M512 512 L590 540 L512 790 L434 540 Z" fill="${c.south}"/>
    <path d="M512 214 C612 300 626 420 590 500 L512 530 L434 500 C398 420 412 300 512 214 Z" fill="${c.leaf}"/>
    <path d="M512 250 L512 520" stroke="${c.leafVein}" stroke-width="13" stroke-linecap="round"/>
    <path d="M512 330 L462 296 M512 330 L562 296 M512 400 L450 360 M512 400 L574 360 M512 465 L458 432 M512 465 L566 432"
          stroke="${c.leafVein}" stroke-width="10" stroke-linecap="round"/>
  </g>
  <circle cx="512" cy="512" r="34" fill="${c.line}"/>
  <circle cx="512" cy="512" r="13" fill="${c.bg[1]}"/>`);

const variants = [
  ['gutgetan-apricot', bowlIcon(palettes.apricot), 'A  Gutgetan', 'Untertitel: Dein Energiekompass'],
  ['gutgetan-navy', bowlIcon(palettes.navy), 'B  Gutgetan (Nachtblau)', 'Untertitel: Dein Energiekompass'],
  ['kompass-navy', compassIcon(palettes.navy), 'C  Energiekompass', 'Untertitel: Essen, Trinken & was guttut'],
  ['kompass-apricot', compassIcon(palettes.apricot), 'D  Energiekompass (Apricot)', 'Untertitel: Essen, Trinken & was guttut'],
];

(async () => {
  const b = await chromium.launch();
  const pngs = {};
  for (const [id, s] of variants) {
    const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
    await p.setContent(`<body style="margin:0">${s}</body>`);
    await p.screenshot({ path: `${id}.png` });
    pngs[id] = fs.readFileSync(`${id}.png`).toString('base64');
    await p.close();
  }
  const card = ([id, , name, sub]) => `
    <div style="background:#fff;border-radius:22px;padding:22px;width:350px;box-shadow:0 1px 3px #0002">
      <div style="display:flex;gap:18px;align-items:flex-end">
        ${[150, 60, 30].map(s => `<img src="data:image/png;base64,${pngs[id]}" style="width:${s}px;height:${s}px;border-radius:${s * 0.2237}px"/>`).join('')}
        <div style="background:#111;border-radius:12px;padding:8px"><img src="data:image/png;base64,${pngs[id]}" style="width:44px;height:44px;border-radius:10px;display:block"/></div>
      </div>
      <div style="font:700 21px -apple-system,Helvetica;color:#1F2A24;margin-top:14px">${name}</div>
      <div style="font:14px -apple-system,Helvetica;color:#66756B;margin-top:4px">${sub}</div>
    </div>`;
  const p = await b.newPage({ viewport: { width: 840, height: 900 }, deviceScaleFactor: 2 });
  await p.setContent(`<body style="margin:0;padding:24px;background:#EEF1EE"><div style="display:flex;flex-wrap:wrap;gap:20px">${variants.map(card).join('')}</div></body>`);
  await p.screenshot({ path: 'auswahl.png', fullPage: true });
  await b.close();
})();
