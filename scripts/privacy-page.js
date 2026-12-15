// Erzeugt public/datenschutz.html aus src/content/privacy.ts (deutsche Fassung).
// So hat die Datenschutzerklärung eine eigene Internetadresse (für Google Play / App Store)
// und bleibt immer gleich mit dem Text in der App.
// Aufruf: node scripts/privacy-page.js
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src/content/privacy.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
const mod = { exports: {} };
new Function('module', 'exports', 'require', js)(mod, mod.exports, (m) => {
  if (m === '../i18n') return { tk: (x) => x };
  throw new Error('Unerwarteter Import: ' + m);
});
const { PRIVACY, PRIVACY_UPDATED } = mod.exports;

// Die anonyme Nutzungszählung ist nicht aktiv (siehe src/analytics.ts) – entsprechende Abschnitte weglassen.
const analyticsSrc = fs.readFileSync(path.join(root, 'src/analytics.ts'), 'utf8');
const analyticsOn = !/PIRSCH_CODE\s*=\s*''/.test(analyticsSrc);
const sections = PRIVACY.filter((s) => s.analytics === undefined || s.analytics === analyticsOn);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const body = sections
  .map((s) => `    <section>\n      <h2>${esc(s.title)}</h2>\n      <p>${esc(s.text).replace(/\n/g, '<br>')}</p>\n    </section>`)
  .join('\n');

const html = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Datenschutzerklärung – Gutgetan</title>
  <link rel="icon" href="icon-192.png">
  <style>
    body { margin: 0; background: #F7F4EE; color: #1B2A3A; font: 17px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    main { max-width: 720px; margin: 0 auto; padding: 32px 20px 48px; }
    header { display: flex; align-items: center; gap: 14px; margin-bottom: 8px; }
    header img { width: 56px; height: 56px; border-radius: 14px; }
    h1 { font-size: clamp(21px, 6.4vw, 28px); margin: 0; hyphens: auto; overflow-wrap: anywhere; min-width: 0; }
    .sub { color: #56657A; margin: 0 0 24px; }
    section { background: #fff; border: 1px solid #E5E0D6; border-radius: 16px; padding: 16px 20px; margin-bottom: 14px; }
    h2 { font-size: 18px; margin: 0 0 6px; }
    p { margin: 0; color: #33445A; }
    a { color: #24476A; font-weight: 600; }
    footer { margin-top: 24px; color: #56657A; font-size: 15px; }
  </style>
</head>
<body>
  <main>
    <header><img src="icon-192.png" alt=""><h1>Datenschutzerklärung</h1></header>
    <p class="sub">Gutgetan – Dein Energiekompass · Stand: ${esc(PRIVACY_UPDATED)}</p>
${body}
    <footer>Diese Erklärung gilt für die Web-Version und die installierbaren Apps. <a href="./">Zur App</a></footer>
  </main>
</body>
</html>
`;
fs.writeFileSync(path.join(root, 'public/datenschutz.html'), html);
console.log('public/datenschutz.html geschrieben (' + sections.length + ' Abschnitte)');
