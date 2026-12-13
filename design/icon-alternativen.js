const { chromium } = require('playwright');
const fs = require('fs');
const wrap = (defs, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${defs}</defs>${inner}</svg>`;
const lg = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const icons = {
  gutgetan: wrap(lg('bg', '#F7B993', '#E0765A') + lg('bowl', '#FFFAF2', '#F1E2CC'), `
    <rect width="1024" height="1024" fill="url(#bg)"/>
    <path d="M512 448 C372 352 372 214 462 214 C498 214 512 244 512 268 C512 244 526 214 562 214 C652 214 652 352 512 448 Z"
          fill="none" stroke="#FFF7EC" stroke-width="36" stroke-linejoin="round"/>
    <path d="M512 540 C478 510 548 492 512 462" fill="none" stroke="#FFF7EC" stroke-width="30" stroke-linecap="round"/>
    <path d="M200 572 Q214 842 512 858 Q810 842 824 572 Z" fill="url(#bowl)"/>
    <ellipse cx="512" cy="572" rx="312" ry="52" fill="#E9D5BA"/>
    <rect x="412" y="846" width="200" height="36" rx="18" fill="#F1E2CC"/>`),

  tagesteller: wrap(lg('bg', '#5AAFD3', '#2C6B95'), `
    <rect width="1024" height="1024" fill="url(#bg)"/>
    <circle cx="512" cy="512" r="350" fill="#FFFFFF"/>
    <circle cx="512" cy="512" r="262" fill="#EAF3F8"/>
    <circle cx="512" cy="512" r="92" fill="#F6C343"/>
    ${[...Array(8)].map((_, i) => {
      const a = (i * Math.PI) / 4, r1 = 128, r2 = 182;
      return `<line x1="${512 + r1 * Math.cos(a)}" y1="${512 + r1 * Math.sin(a)}" x2="${512 + r2 * Math.cos(a)}" y2="${512 + r2 * Math.sin(a)}" stroke="#F6C343" stroke-width="30" stroke-linecap="round"/>`;
    }).join('')}`),

  akkuapfel: wrap(lg('bg', '#FCF6EC', '#EFE0C6') + lg('apple', '#F0705F', '#C9433C'), `
    <rect width="1024" height="1024" fill="url(#bg)"/>
    <path d="M512 292 C446 236 318 246 278 356 C232 476 270 652 354 756 C406 818 458 830 512 798 C566 830 618 818 670 756 C754 652 792 476 746 356 C706 246 578 236 512 292 Z" fill="url(#apple)"/>
    <path d="M512 296 C510 250 520 214 548 186" fill="none" stroke="#6B4A2E" stroke-width="26" stroke-linecap="round"/>
    <path d="M560 236 C600 160 690 150 730 170 C700 240 630 270 560 236 Z" fill="#5DAA6B"/>
    <rect x="417" y="420" width="190" height="300" rx="34" fill="none" stroke="#FFF6EA" stroke-width="28"/>
    <rect x="477" y="384" width="70" height="40" rx="12" fill="#FFF6EA"/>
    <rect x="451" y="626" width="122" height="62" rx="14" fill="#FFF6EA"/>
    <rect x="451" y="546" width="122" height="62" rx="14" fill="#FFF6EA"/>
    <rect x="451" y="466" width="122" height="62" rx="14" fill="#FFF6EA" opacity="0.35"/>`),

  energiekompass: wrap(lg('bg', '#24476A', '#122638'), `
    <rect width="1024" height="1024" fill="url(#bg)"/>
    <circle cx="512" cy="512" r="330" fill="none" stroke="#E8C062" stroke-width="30"/>
    ${[0, 90, 180, 270].map(d => `<rect x="500" y="200" width="24" height="58" rx="12" fill="#E8C062" transform="rotate(${d} 512 512)"/>`).join('')}
    <path d="M512 236 C612 340 610 462 512 520 C414 462 412 340 512 236 Z" fill="#6CC28E"/>
    <path d="M512 276 L512 500" stroke="#3E8F61" stroke-width="12" stroke-linecap="round"/>
    <path d="M512 504 C560 556 548 700 512 788 C476 700 464 556 512 504 Z" fill="#F3EADB"/>
    <circle cx="512" cy="512" r="30" fill="#E8C062"/>`),
};

const meta = [
  ['gutgetan', 'Gutgetan', 'Essen, Trinken & was mir guttut'],
  ['tagesteller', 'Tagesteller', 'Mahlzeiten, Trinken & Energie'],
  ['akkuapfel', 'Apfel & Akku', 'Ernährung & Energie im Blick'],
  ['energiekompass', 'Energiekompass', 'Essen, Trinken & Pacing'],
];

(async () => {
  const b = await chromium.launch();
  const pngs = {};
  for (const [id, s] of Object.entries(icons)) {
    const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
    await p.setContent(`<body style="margin:0">${s}</body>`);
    await p.screenshot({ path: `${id}.png` });
    pngs[id] = fs.readFileSync(`${id}.png`).toString('base64');
    await p.close();
  }
  const loeffel = fs.readFileSync('/home/user/kalorien-app/assets/icon.png').toString('base64');
  const card = (src, name, sub, extra = '') => `
    <div style="background:#fff;border-radius:22px;padding:22px;width:300px;box-shadow:0 1px 3px #0002;${extra}">
      <div style="display:flex;gap:18px;align-items:flex-end">
        <img src="data:image/png;base64,${src}" style="width:150px;height:150px;border-radius:${150 * 0.2237}px"/>
        <img src="data:image/png;base64,${src}" style="width:60px;height:60px;border-radius:${60 * 0.2237}px"/>
        <img src="data:image/png;base64,${src}" style="width:30px;height:30px;border-radius:7px"/>
      </div>
      <div style="font:700 22px -apple-system,Helvetica;color:#1F2A24;margin-top:14px">${name}</div>
      <div style="font:15px -apple-system,Helvetica;color:#66756B;margin-top:4px">${sub}</div>
    </div>`;
  const p = await b.newPage({ viewport: { width: 1060, height: 900 }, deviceScaleFactor: 2 });
  await p.setContent(`<body style="margin:0;padding:24px;background:#EEF1EE;font-family:-apple-system,Helvetica">
    <div style="display:flex;flex-wrap:wrap;gap:20px">
      ${meta.map(([id, n, s], i) => card(pngs[id], `${i + 1}. ${n}`, s)).join('')}
      ${card(loeffel, 'Zum Vergleich: Löffelweise', 'Essen, Trinken & Energie', 'opacity:.75')}
    </div></body>`);
  await p.screenshot({ path: 'vergleich.png', fullPage: true });
  await b.close();
})();
