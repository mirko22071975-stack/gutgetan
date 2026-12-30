// Oberflächentest mit SIMULIERTEM Backend (synthetische Testdaten, keine echten Personen).
// Prüft: Darstellung, Navigation, kleine Bildschirme (TEST 20), Energiesparmodus (TEST 15),
// Dunkelmodus, Ankündigungs-Vorschau. Die Serverlogik selbst wird in tests/db geprüft.
//
// Ausführen:  npm run test:ui   (baut die App mit Test-URL und startet "vite preview")
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASIS = 'http://localhost:4173';
const AUS = new URL('../../docs/bilder/', import.meta.url).pathname;
mkdirSync(AUS, { recursive: true });

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (sub, aal) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, aal, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600, amr: [{ method: 'password', timestamp: 1 }] })}.test`;

const ICH = '00000000-0000-4000-8000-000000000001';
const G = (n) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
const jetzt = Date.now();
const vor = (min) => new Date(jetzt - min * 60000).toISOString();

const meineGruppen = [
  { group_id: G(1), name: 'Ankündigungen', category: 'Community und Austausch', role: 'member', unread: 1, last_message_at: vor(30), self_muted: false, is_announcement_channel: true, group_status: 'active', logo_path: null },
  { group_id: G(14), name: 'Pacing', category: 'Gesundheit und Erkrankungen', role: 'member', unread: 3, last_message_at: vor(5), self_muted: false, is_announcement_channel: false, group_status: 'active', logo_path: null },
  { group_id: G(16), name: 'Diagnostik', category: 'Gesundheit und Erkrankungen', role: 'member', unread: 0, last_message_at: vor(600), self_muted: false, is_announcement_channel: false, group_status: 'active', logo_path: null },
  { group_id: G(35), name: 'Gemeinsam Stark NRW', category: 'Regionale Vernetzung', role: 'member', unread: 0, last_message_at: vor(3000), self_muted: true, is_announcement_channel: false, group_status: 'active', logo_path: null },
];
const nachrichten = [
  { id: 'm1', group_id: G(14), author_id: 'u2', kind: 'text', title: null, body: 'Wie teilt ihr euch an schlechten Tagen die Energie ein? Ich arbeite gerade mit Pulsuhr und festen Pausen.', reply_to: null, status: 'published', is_official: false, important: false, pinned: false, created_at: vor(50), edited_at: null, deleted_at: null, moderation_reasons: [] },
  { id: 'm2', group_id: G(14), author_id: ICH, kind: 'text', title: null, body: 'Mir helfen feste Liegepausen nach dem Mittag – auch wenn es sich gut anfühlt.', reply_to: 'm1', status: 'published', is_official: false, important: false, pinned: false, created_at: vor(40), edited_at: null, deleted_at: null, moderation_reasons: [] },
  { id: 'm3', group_id: G(14), author_id: 'u1', kind: 'announcement', title: 'Online-Treffen zum Thema Pacing', body: 'Am Donnerstag um 18 Uhr (synthetischer Testtext).', reply_to: null, status: 'published', is_official: true, important: true, pinned: true, created_at: vor(30), edited_at: null, deleted_at: null, moderation_reasons: [] },
  { id: 'm4', group_id: G(14), author_id: ICH, kind: 'text', title: null, body: 'Hier der Link zur Broschüre: https://example.org/pacing', reply_to: null, status: 'held', is_official: false, important: false, pinned: false, created_at: vor(2), edited_at: null, deleted_at: null, moderation_reasons: ['link_neues_mitglied'] },
];

function profil(rolle) {
  return { id: ICH, display_name: rolle === 'founder' ? 'Gründer (Test)' : 'Sonja (Test)', status: 'approved', community_role: rolle, bio: null, bundesland: 'Nordrhein-Westfalen', interests: [], show_bio: false, show_bundesland: false, show_online: false, show_read_receipts: false, allow_contact_requests: false, buddy_available: false, rules_version_accepted: 1 };
}

async function seite(browser, { rolle = 'new_member', aal = 'aal1', breite = 390, hoehe = 844, darstellung = {}, ohneSitzung = false, dpr = 2 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: dpr, locale: 'de-DE' });
  const page = await ctx.newPage();
  const fehler = [];
  page.on('pageerror', (e) => fehler.push(e.message));
  await page.addInitScript(({ sitzung, darstellung }) => {
    if (sitzung) localStorage.setItem('sb-mock-auth-token', JSON.stringify(sitzung));
    localStorage.setItem('gs-darstellung', JSON.stringify(darstellung));
  }, {
    sitzung: ohneSitzung ? null : { access_token: jwt(ICH, aal), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: ICH, email: 'sonja@beispiel.test', email_confirmed_at: vor(9999), aud: 'authenticated', role: 'authenticated', factors: aal === 'aal2' ? [{ id: 'f', factor_type: 'totp', status: 'verified' }] : [], app_metadata: {}, user_metadata: {}, created_at: vor(99999) } },
    darstellung,
  });
  const einstellungen = { user_id: ICH, theme: 'system', font_scale: 1, energy_mode: false, reduced_stimuli: false, high_contrast: false, notify_level: 'mentions', lockscreen_preview: false, digest: 'none', quiet_from: null, quiet_to: null, home_layout: [], ...darstellung };
  await page.route('https://mock.supabase.test/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    const einzeln = (route.request().headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const antwort = (daten) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(einzeln && Array.isArray(daten) ? daten[0] ?? null : daten) });
    if (p.startsWith('/auth/v1/user')) return antwort({ id: ICH, email: 'sonja@beispiel.test', factors: [] });
    if (p.startsWith('/auth/v1/')) return antwort({});
    const tabelle = p.replace('/rest/v1/', '');
    switch (tabelle) {
      case 'profiles': return antwort([profil(rolle)]);
      case 'user_settings': return antwort([einstellungen]);
      case 'admin_permissions': return antwort([]);
      case 'rpc/public_community_info': return antwort({ name: 'Gemeinsam Stark', rules_version: 1 });
      case 'rpc/my_groups': return antwort(meineGruppen);
      case 'rpc/mark_group_read': return antwort(null);
      case 'rpc/admin_dashboard_stats': return antwort({ registriert: 128, freigeschaltet: 117, ausstehend: 6, verdaechtig: 2, gesperrt: 1, aktive_gruppen: 44, offene_faelle: 3, zurueckgehalten: 1, offene_meldungen: 1, nachrichten_7_tage: 842, sicherheitswarnungen_7_tage: 2 });
      case 'rpc/resolve_announcement_targets': return antwort([
        { group_id: G(1), group_name: 'Ankündigungen', category: 'Community und Austausch', reason: 'Ankündigungsgruppe' },
        { group_id: G(9), group_name: 'Myalgische Enzephalomyelitis – ME/CFS', category: 'Gesundheit und Erkrankungen', reason: 'einzeln ausgewählt' },
        { group_id: G(16), group_name: 'Diagnostik', category: 'Gesundheit und Erkrankungen', reason: 'einzeln ausgewählt' },
        { group_id: G(35), group_name: 'Gemeinsam Stark NRW', category: 'Regionale Vernetzung', reason: 'alle regionalen Gruppen' }]);
      case 'rpc/search_content': return antwort([
        { kind: 'nachricht', id: 'm1', group_id: G(14), group_name: 'Pacing', title: null, snippet: 'Wie teilt ihr euch an schlechten Tagen die «Energie» ein?', created_at: vor(50), is_official: false },
        { kind: 'nachricht', id: 'm9', group_id: G(1), group_name: 'Ankündigungen', title: 'Neue Leitlinie', snippet: 'Hinweise zu «Energie»management und Pacing …', created_at: vor(3000), is_official: true }]);
      case 'messages': {
        if (url.searchParams.get('is_official')) return antwort([{ id: 'a1', group_id: G(1), title: 'Willkommen in der neuen App!', body: 'Schön, dass ihr da seid. Hier findet ihr alle Gruppen wieder (Testtext).', important: true, created_at: vor(30) }]);
        if (url.searchParams.get('pinned')) return antwort([nachrichten[2]]);
        return antwort([...nachrichten].reverse());
      }
      case 'member_profiles': return antwort([{ id: 'u2', display_name: 'Kai (Test)' }, { id: ICH, display_name: 'Sonja (Test)' }]);
      case 'groups': return antwort([{ id: G(14), name: 'Pacing', short_description: '[Platzhalter] Kurzbeschreibung folgt.', info_text: '[Platzhalter]', rules: '[Platzhalter]', posting: 'all', status: 'active', texts_are_placeholders: true, is_announcement_channel: false }]);
      case 'group_categories': return antwort([{ id: 'k1', name: 'Community und Austausch' }, { id: 'k2', name: 'Gesundheit und Erkrankungen' }, { id: 'k6', name: 'Regionale Vernetzung' }]);
      case 'announcements': return antwort([]);
      case 'message_reactions': return antwort([{ message_id: 'm1', user_id: ICH, emoji: '🤗' }, { message_id: 'm1', user_id: 'u3', emoji: '🤗' }, { message_id: 'm2', user_id: 'u2', emoji: '💪' }]);
      case 'saved_messages': return antwort([]);
      case 'legal_documents': return antwort([{ title: 'Community-Regeln', body: 'ENTWURF …', is_draft: true, version: 1, updated_at: vor(100) }]);
      default: return antwort([]);
    }
  });
  return { ctx, page, fehler };
}

async function keinUeberlauf(page, name) {
  const r = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth, w: window.innerWidth,
    wer: [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${e.className} „${(e.textContent || '').trim().slice(0, 30)}“`),
  }));
  assert.ok(r.sw <= r.w, `${name}: horizontaler Überlauf (${r.sw}px > ${r.w}px) durch ${r.wer.join('; ')}`);
}

const server = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch();
const ergebnisse = [];
const pruefe = async (name, fn) => {
  try { await fn(); ergebnisse.push(['✔', name]); } catch (e) { ergebnisse.push(['✖', name + ' – ' + e.message]); }
};

try {
  await pruefe('Anmeldeseite ohne Sitzung', async () => {
    const { page, ctx, fehler } = await seite(browser, { ohneSitzung: true });
    await page.goto(BASIS);
    await page.getByRole('button', { name: 'Neu registrieren' }).click();
    await page.getByLabel('E-Mail-Adresse').waitFor();
    await page.screenshot({ path: AUS + '01-registrierung.png' });
    assert.deepEqual(fehler, []);
    await ctx.close();
  });

  await pruefe('Startseite (normal)', async () => {
    const { page, ctx, fehler } = await seite(browser);
    await page.goto(BASIS);
    await page.getByText('Willkommen in der neuen App!').waitFor();
    await page.getByText('Pacing').first().waitFor();
    await page.screenshot({ path: AUS + '02-startseite.png' });
    assert.deepEqual(fehler, []);
    await ctx.close();
  });

  await pruefe('TEST 15: Energiesparmodus reduziert die Startseite', async () => {
    const { page, ctx } = await seite(browser, { darstellung: { energy_mode: true } });
    await page.goto(BASIS);
    await page.getByText('Willkommen in der neuen App!').waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Für dich' }).isVisible(), false);
    await page.getByText(/ungelesene Nachrichten in/).waitFor();
    const groesse = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
    assert.ok(groesse >= 20, 'Schrift im Energiesparmodus größer: ' + groesse);
    await page.screenshot({ path: AUS + '03-energiesparmodus.png' });
    await ctx.close();
  });

  await pruefe('Chat mit Antwort, Reaktionen, offiziellem Beitrag und zurückgehaltenem Beitrag', async () => {
    const { page, ctx, fehler } = await seite(browser);
    await page.goto(`${BASIS}/chats/${G(14)}`);
    await page.getByText('Mir helfen feste Liegepausen').waitFor();
    await page.getByText('Wird geprüft').waitFor();
    // Aktionen sind zugeklappt und öffnen sich erst auf Antippen – immer nur bei einer Nachricht.
    assert.equal(await page.getByRole('button', { name: 'Merken' }).count(), 0, 'Aktionen sollten zugeklappt sein');
    const schalter = page.getByRole('button', { name: 'Aktionen für diese Nachricht' });
    assert.ok((await schalter.count()) > 1, 'Aktionsschalter fehlen');
    await schalter.first().click();
    assert.equal(await page.getByRole('button', { name: 'Merken' }).count(), 1);
    await schalter.first().click();
    assert.equal(await page.getByRole('button', { name: 'Merken' }).count(), 2 - 1, 'nur ein Menü offen');
    await page.getByRole('button', { name: 'Aktionen schließen' }).click();
    assert.equal(await page.getByRole('button', { name: 'Merken' }).count(), 0);
    await page.screenshot({ path: AUS + '04-chat.png' });
    assert.deepEqual(fehler, []);
    await ctx.close();
  });

  await pruefe('Suche mit Ergebnissen', async () => {
    const { page, ctx } = await seite(browser);
    await page.goto(`${BASIS}/suche`);
    await page.getByLabel('Wonach suchst du?').fill('Energie');
    await page.getByRole('button', { name: 'Suchen', exact: true }).click();
    await page.getByText('2 Ergebnisse').waitFor();
    await page.screenshot({ path: AUS + '05-suche.png', fullPage: true });
    await ctx.close();
  });

  await pruefe('Dunkelmodus', async () => {
    const { page, ctx } = await seite(browser, { darstellung: { theme: 'dark' } });
    await page.goto(`${BASIS}/chats`);
    await page.getByText('Gemeinsam Stark NRW').waitFor();
    // Knöpfe in der Kopfleiste müssen auf dem dunklen Grund hell sein.
    const farbe = await page.evaluate(() => getComputedStyle(document.querySelector('.kopf .knopf')).color);
    assert.equal(farbe, 'rgb(255, 255, 255)', 'Kopfleisten-Knopf im Dunkelmodus: ' + farbe);
    await page.screenshot({ path: AUS + '06-dunkelmodus-chats.png' });
    await ctx.close();
  });

  await pruefe('Verwaltung im Dunkelmodus: Knopf hell, Kachel-Titel ohne Überlauf', async () => {
    const { page, ctx } = await seite(browser, { rolle: 'founder', aal: 'aal2', darstellung: { theme: 'dark' } });
    await page.goto(`${BASIS}/verwaltung`);
    await page.getByText('Auf einen Blick').waitFor();
    const farbe = await page.evaluate(() => getComputedStyle(document.querySelector('.kopf .kopf-verwaltung')).color);
    assert.equal(farbe, 'rgb(255, 255, 255)', 'Verwaltung-Knopf: ' + farbe);
    const zuBreit = await page.evaluate(() => [...document.querySelectorAll('a.kachel')]
      .filter((k) => k.scrollWidth > k.clientWidth + 1).map((k) => k.textContent));
    assert.deepEqual(zuBreit, [], 'Kachel-Text läuft über');
    await page.screenshot({ path: AUS + '10-verwaltung-dunkel.png', fullPage: true });
    await ctx.close();
  });

  await pruefe('Gründer-Dashboard und Ankündigungs-Vorschau', async () => {
    const { page, ctx, fehler } = await seite(browser, { rolle: 'founder', aal: 'aal2' });
    await page.goto(`${BASIS}/verwaltung`);
    await page.getByText('Auf einen Blick').waitFor();
    await page.screenshot({ path: AUS + '07-gruender-dashboard.png', fullPage: true });
    await page.goto(`${BASIS}/verwaltung/ankuendigungen`);
    await page.getByLabel('Titel').fill('Neue Studie zu Long Covid');
    await page.getByLabel('Text', { exact: true }).fill('Kurze Zusammenfassung der Studie (synthetischer Testtext).');
    await page.getByRole('button', { name: /Vorschau/ }).click();
    await page.getByText('Erscheint in 4 Gruppen').waitFor();
    await page.screenshot({ path: AUS + '08-ankuendigung-vorschau.png' });
    assert.deepEqual(fehler, []);
    await ctx.close();
  });

  await pruefe('TEST 20: kein horizontaler Überlauf bei 320 px Breite', async () => {
    const { page, ctx } = await seite(browser, { breite: 320, hoehe: 640, dpr: 1, rolle: 'founder', aal: 'aal2' });
    for (const pfad of ['/', '/chats', `/chats/${G(14)}`, '/suche', '/wissen', '/profil', '/verwaltung', '/verwaltung/ankuendigungen']) {
      await page.goto(BASIS + pfad);
      await page.waitForLoadState('networkidle');
      await keinUeberlauf(page, pfad);
    }
    await page.goto(`${BASIS}/chats/${G(14)}`);
    await page.getByText('Mir helfen feste Liegepausen').waitFor();
    await page.screenshot({ path: AUS + '09-320px-chat.png' });
    await ctx.close();
  });
} finally {
  await browser.close();
  server.kill();
}

for (const [z, n] of ergebnisse) console.log(z, n);
if (ergebnisse.some(([z]) => z === '✖')) process.exit(1);
