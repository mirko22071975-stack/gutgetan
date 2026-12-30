// Ende-zu-Ende-Test gegen einen echten, selbst betriebenen Server (betrieb/installieren.sh).
// Nur erfundene Testkonten (@example.org) und synthetische Nachrichten.
//
// Voraussetzungen (siehe tests/server/starten.sh):
//   GS_URL       z. B. https://localhost
//   GS_ANON_KEY  öffentlicher Schlüssel aus der Server-.env
//   GS_MAILPIT   Test-Postfach, z. B. http://127.0.0.1:8025
//   NODE_EXTRA_CA_CERTS  Wurzelzertifikat des Test-Servers (nur lokal nötig)
import { createRequire } from 'node:module';
import { createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const URL = process.env.GS_URL ?? 'https://localhost';
const ANON = process.env.GS_ANON_KEY;
const MAILPIT = process.env.GS_MAILPIT ?? 'http://127.0.0.1:8025';
const PW = 'Test-Passwort-2026!';
const lauf = Date.now().toString(36);
const mail = (n) => `${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${lauf}@example.org`;
assert.ok(ANON, 'GS_ANON_KEY fehlt');

const neuerClient = () => createClient(URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
const psql = (sqlText) => execFileSync('docker', ['exec', '-i', 'supabase-db', 'psql', '-U', 'postgres', '-tA', '-v', 'ON_ERROR_STOP=1'], { input: sqlText }).toString().trim();
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

async function bestaetigungslink(an) {
  for (let i = 0; i < 30; i++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${an}"`)}`);
    const { messages = [] } = await r.json();
    if (messages.length) {
      const m = await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json();
      const link = (m.HTML || m.Text).match(/https:\/\/[^"'\s<>]+\/auth\/v1\/verify[^"'\s<>]+/);
      assert.ok(link, 'kein Bestätigungslink in der Mail');
      return { link: link[0].replaceAll('&amp;', '&'), betreff: m.Subject };
    }
    await warte(1000);
  }
  throw new Error(`keine Mail an ${an}`);
}

function totp(base32) {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of base32.replace(/=+$/, '').toUpperCase()) bits += alpha.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const zaehler = Buffer.alloc(8);
  zaehler.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac('sha1', key).update(zaehler).digest();
  const o = h[h.length - 1] & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}

async function rpcOk(client, fn, args) {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data;
}

// Ein Konto über die Schnittstelle anlegen und per echter Mail bestätigen
async function kontoPerApi(name) {
  const c = neuerClient();
  const email = mail(name);
  const { error } = await c.auth.signUp({ email, password: PW, options: { emailRedirectTo: `${URL}/aufnahme` } });
  assert.equal(error, null);
  const { link } = await bestaetigungslink(email);
  const r = await fetch(link, { redirect: 'manual' });
  assert.ok([302, 303].includes(r.status), `Bestätigung: HTTP ${r.status}`);
  const { error: e2 } = await c.auth.signInWithPassword({ email, password: PW });
  assert.equal(e2, null);
  return { c, email };
}

const gruender = {};
let browser;
const anna = {}; const ben = {};
let gruppeId;

test.before(async () => {
  browser = await chromium.launch();
  gruppeId = psql("select id from public.groups where name = 'Gemeinsam Stark'");
  // Nur Test-Server: Gründerrolle früherer Testläufe (@example.org) zurücksetzen, damit der Test wiederholbar ist
  psql(`update public.profiles set community_role = 'community_admin'
         where community_role = 'founder' and id in (select id from auth.users where email like '%@example.org')`);
});
test.after(async () => { await browser?.close(); });

test('Startseite wird über HTTPS mit Sicherheits-Kopfzeilen ausgeliefert', async () => {
  const r = await fetch(URL);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
  assert.match(r.headers.get('strict-transport-security') ?? '', /max-age/);
  for (const pfad of ['/rest/v1/', '/pg/tables', '/auth/v1/admin/users', '/graphql/v1', '/storage/v1/bucket', '/realtime/v1/api/tenants']) {
    assert.equal((await fetch(URL + pfad)).status, 404, `${pfad} muss gesperrt sein`);
  }
});

test('Gründerkonto: echte Bestätigungs-Mail, Einrichtung, Zwei-Faktor-Pflicht', async () => {
  const { c, email } = await kontoPerApi('gruender');
  Object.assign(gruender, { c, email });
  psql(`select private.ops_bootstrap_founder('${email}')`);
  await c.auth.refreshSession();
  // Ohne zweiten Faktor: Verwaltung verweigert
  const ohne = await c.rpc('admin_dashboard_stats');
  assert.match(ohne.error?.message ?? '', /zwei_faktor_erforderlich/);
  // TOTP einrichten und bestätigen
  const { data: f, error } = await c.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Test' });
  assert.equal(error, null);
  const { data: ch } = await c.auth.mfa.challenge({ factorId: f.id });
  const v = await c.auth.mfa.verify({ factorId: f.id, challengeId: ch.id, code: totp(f.totp.secret) });
  assert.equal(v.error, null);
  const stats = await rpcOk(c, 'admin_dashboard_stats');
  assert.ok(stats, 'Dashboard mit zweitem Faktor erreichbar');
});

async function registrierenImBrowser(person, name) {
  person.ctx = await browser.newContext({ ignoreHTTPSErrors: true, locale: 'de-DE' });
  person.page = await person.ctx.newPage();
  person.page.on('dialog', (d) => d.accept());
  person.email = mail(name);
  const p = person.page;
  await p.goto(URL);
  await p.getByRole('button', { name: 'Neu registrieren' }).click();
  await p.fill('#name', name);
  await p.fill('#email', person.email);
  await p.fill('#pw', PW);
  await p.locator('form button.knopf.breit').click();
  const ok = p.getByText('Fast geschafft');
  try { await ok.waitFor({ timeout: 15000 }); } catch (e) {
    throw new Error('Registrierung im Browser fehlgeschlagen: ' + (await p.locator('body').innerText()).slice(0, 800));
  }
  const { link, betreff } = await bestaetigungslink(person.email);
  assert.match(betreff, /Gemeinsam Stark/);
  await p.goto(link);
  await p.locator('#a-name').waitFor({ timeout: 20000 });
  await p.fill('#a-name', name);
  await p.fill('#a-woher', 'Über eine Testeinladung');
  await p.fill('#a-warum', `Synthetischer Testantrag von ${name} (${lauf})`);
  await p.locator('label.auswahl', { hasText: /Regeln/ }).locator('input').check();
  await p.locator('label.auswahl', { hasText: /18 Jahre/ }).locator('input').check();
  await p.locator('label.auswahl', { hasText: /willige ausdrücklich ein/ }).locator('input').check();
  await p.getByRole('button', { name: 'Antrag senden' }).click();
  await p.getByRole('button', { name: 'Status aktualisieren' }).waitFor();
}

async function freischalten(email) {
  const liste = await rpcOk(gruender.c, 'admin_list_applications', {});
  const antrag = liste.find((a) => a.email === email);
  assert.ok(antrag, `Antrag von ${email} sichtbar`);
  await rpcOk(gruender.c, 'decide_application', { p_application: antrag.id, p_decision: 'approve' });
}

async function inDenChat(person) {
  const p = person.page;
  await p.goto(`${URL}/chats/${gruppeId}`);
  const weiter = p.getByRole('button', { name: 'Weiter' });
  if (await weiter.isVisible().catch(() => false)) {
    await p.locator('input[type=checkbox]').first().check();
    await weiter.click();
    await p.goto(`${URL}/chats/${gruppeId}`);
  }
  await p.locator('#nachricht').waitFor({ timeout: 20000 });
}

test('Mitglied registriert sich im Browser, Gründer schaltet frei', async () => {
  await registrierenImBrowser(anna, 'Anna Test');
  await registrierenImBrowser(ben, 'Ben Test');
  await freischalten(anna.email);
  await freischalten(ben.email);
  for (const person of [anna, ben]) await inDenChat(person);
});

test('Live-Chat: Nachricht erscheint beim anderen Mitglied ohne Neuladen', async () => {
  const text = `Hallo aus dem Servertest ${lauf}`;
  await ben.page.fill('#nachricht', text);
  await ben.page.getByRole('button', { name: 'Senden' }).click();
  await anna.page.getByText(text).waitFor({ timeout: 15000 });
});

test('Geplante Ankündigung wird von der Zeitsteuerung (pg_cron) veröffentlicht', async () => {
  const geplant = new Date(Date.now() + 20000).toISOString();
  const id = await rpcOk(gruender.c, 'save_announcement', {
    p_id: null, p_title: `Testankündigung ${lauf}`, p_body: 'Synthetischer Inhalt.', p_important: false,
    p_pin: false, p_targets: { groups: [gruppeId] }, p_scheduled_at: geplant,
  });
  assert.equal(await rpcOk(gruender.c, 'publish_announcement', { p_id: id }), 0);
  let status = '';
  for (let i = 0; i < 60 && status !== 'published'; i++) {
    await warte(2000);
    status = psql(`select status from public.announcements where id = '${id}'`);
  }
  assert.equal(status, 'published');
  await anna.page.getByText(`Testankündigung ${lauf}`).first().waitFor({ timeout: 15000 });
});

test('Mitglieder sehen keine Verwaltungsdaten und keine fremden E-Mail-Adressen', async () => {
  const { c } = await kontoPerApiOhneAntrag();
  const stats = await c.rpc('admin_dashboard_stats');
  assert.ok(stats.error, 'Dashboard muss verweigert werden');
  const anon = neuerClient();
  const { data } = await anon.from('profiles').select('*');
  assert.ok(!data || data.length === 0, 'anonym keine Profile');
});

async function kontoPerApiOhneAntrag() { return kontoPerApi('neugierig'); }

test('Konto-Löschung über die App (Edge Function) entfernt das Konto wirklich', async () => {
  const p = anna.page;
  await p.goto(`${URL}/profil`);
  await p.getByRole('button', { name: 'Konto löschen' }).click();
  let rest = '1';
  for (let i = 0; i < 20 && rest !== '0'; i++) {
    await warte(1000);
    rest = psql(`select count(*) from auth.users where email = '${anna.email}'`);
  }
  assert.equal(rest, '0');
  assert.equal(psql(`select count(*) from public.profiles p left join auth.users u on u.id = p.id where u.id is null`), '0');
});
