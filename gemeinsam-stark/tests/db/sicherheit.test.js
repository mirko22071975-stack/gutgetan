// Automatisierte Datenbank- und Berechtigungstests für Gemeinsam Stark.
// Die Nummern beziehen sich auf den Testkatalog (Abschnitt 28 des Auftrags).
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import pg from 'pg';
import {
  freshDatabase, dropDatabase, createUser, as, admin, groupId, approvedMember, rejects, conn,
} from './helpers.js';

const DB = 'gs_test_' + process.pid;
let db, founder, gA, gB, gC, adminA, alice, bob, mod;

before(async () => {
  db = await freshDatabase(DB);
  founder = await createUser(db, 'Gründer Test');
  await db.query(`select private.ops_bootstrap_founder($1)`, [founder.email]);
  gA = await groupId(db, 'Pacing');
  gB = await groupId(db, 'Diagnostik');
  gC = await groupId(db, 'Psychische Begleitung');
  alice = await approvedMember(db, founder, 'Alice Test', { groups: [gA, gB] });
  bob = await approvedMember(db, founder, 'Bob Test', { groups: [gA, gC] });
  adminA = await approvedMember(db, founder, 'Gruppenadmin Test', { groups: [gA] });
  await admin(db, founder, (q) => q(`select set_group_role($1, $2, 'group_admin')`, [gA, adminA.id]));
  mod = await approvedMember(db, founder, 'Moderator Test');
  await admin(db, founder, (q) => q(`select set_community_role($1, 'moderator')`, [mod.id]));
});

after(async () => {
  if (db) await dropDatabase(db, DB);
});

describe('Grundstruktur', () => {
  it('legt 46 Gruppen in 6 Kategorien an; U18 geschlossen, Vereinsmitglieder archiviert', async () => {
    const { rows } = await db.query(`select count(*)::int n, count(distinct category_id)::int k from groups`);
    assert.equal(rows[0].n, 46);
    assert.equal(rows[0].k, 6);
    const u18 = await db.query(`select status from groups where name = 'Austausch U18'`);
    assert.equal(u18.rows[0].status, 'closed');
    const v = await db.query(`select status from groups where name = 'Vereinsmitglieder Spezial'`);
    assert.equal(v.rows[0].status, 'archived');
  });

  it('nicht angemeldete Personen sehen keine Gruppen, nur Rechtstexte', async () => {
    await rejects(as(db, null, (q) => q('select * from groups')), 'permission denied');
    await rejects(as(db, null, (q) => q('select * from messages')), 'permission denied');
    const legal = await as(db, null, (q) => q('select key from legal_documents'));
    assert.ok(legal.rows.length >= 7);
  });

  it('interne Prüffunktionen sind nicht über die API (Schema public) erreichbar', async () => {
    await rejects(as(db, alice, (q) => q(`select public.is_group_reader($1, $2)`, [gC, bob.id])), 'does not exist');
  });
});

describe('TEST 1 – Neues Mitglied ohne Freischaltung', () => {
  it('sieht keine geschützten Inhalte und kann nicht schreiben', async () => {
    await as(db, alice, (q) => q(`select send_message($1, 'Hallo aus der Pacing-Gruppe, wie teilt ihr eure Energie ein?')`, [gA]));
    const neu = await createUser(db, 'Neu Test');
    await as(db, neu, (q) => q(`select submit_application('Neu', 'Internet', 'Austausch', '{}', true, p_health_consent => true, p_adult => true)`));
    const r = await as(db, neu, async (q) => ({
      msgs: (await q('select * from messages')).rows.length,
      groups: (await q('select * from groups')).rows.length,
      my: (await q('select * from my_groups()')).rows.length,
      dir: (await q('select * from group_directory()')).rows.length,
      prof: (await q('select * from member_profiles')).rows.length,
      search: (await q(`select * from search_content('Energie')`)).rows.length,
    }));
    assert.deepEqual(r, { msgs: 0, groups: 0, my: 0, dir: 0, prof: 0, search: 0 });
    await rejects(as(db, neu, (q) => q(`select send_message($1, 'Hallo')`, [gA])), 'nicht_freigeschaltet');
    await rejects(as(db, neu, (q) => q(`select join_group($1)`, [gA])), 'nicht_freigeschaltet');
  });

  it('unbestätigte E-Mail-Adresse kann keinen Antrag stellen', async () => {
    const u = await createUser(db, 'Unbestaetigt', { confirmed: false });
    await rejects(as(db, u, (q) => q(`select submit_application('U', 'x', 'y', '{}', true, p_health_consent => true, p_adult => true)`)), 'email_nicht_bestaetigt');
  });

  it('Regeln müssen akzeptiert werden', async () => {
    const u = await createUser(db, 'Ohne Regeln');
    await rejects(as(db, u, (q) => q(`select submit_application('U', 'x', 'y', '{}', false, p_health_consent => true, p_adult => true)`)), 'regeln_nicht_akzeptiert');
  });

  it('Einwilligung zu Gesundheitsangaben und Mindestalter sind Pflicht und werden festgehalten', async () => {
    const u = await createUser(db, 'Ohne Einwilligung');
    await rejects(as(db, u, (q) => q(`select submit_application('U', 'x', 'y', '{}', true, p_adult => true)`)), 'einwilligung_gesundheit_fehlt');
    await rejects(as(db, u, (q) => q(`select submit_application('U', 'x', 'y', '{}', true, p_health_consent => true)`)), 'mindestalter_nicht_bestaetigt');
    await as(db, u, (q) => q(`select submit_application('U', 'x', 'y', '{}', true, p_health_consent => true, p_adult => true)`));
    const { rows } = await db.query('select kind from consents where user_id = $1 order by kind', [u.id]);
    assert.deepEqual(rows.map((r) => r.kind), ['community_regeln', 'gesundheitsangaben_freiwillig', 'mindestalter_18']);
  });

  it('die alte Antragsfunktion ohne Einwilligung gibt es nicht mehr; anonym nicht aufrufbar', async () => {
    const { rows } = await db.query(`select count(*)::int n from pg_proc where proname = 'submit_application'`);
    assert.equal(rows[0].n, 1);
    const r = await db.query(`select has_function_privilege('anon', 'public.submit_application(text, text, text, text[], boolean, uuid[], text, text, boolean, boolean)', 'execute') a`);
    assert.equal(r.rows[0].a, false);
  });

  it('Rückfrage, Antwort und Freischaltung funktionieren; danach Zugriff auf Standardgruppen', async () => {
    const u = await createUser(db, 'Rueckfrage Test');
    await as(db, u, (q) => q(`select submit_application('Rück', 'Freundin', 'Austausch', '{}', true, $1, p_health_consent => true, p_adult => true)`, [[gB]]));
    const app = (await db.query('select id from membership_applications where user_id = $1', [u.id])).rows[0].id;
    await admin(db, founder, (q) => q(`select decide_application($1, 'needs_info', 'Wie hast du uns gefunden?')`, [app]));
    await as(db, u, (q) => q(`select answer_application_question('Über die WhatsApp-Gruppe')`));
    await admin(db, founder, (q) => q(`select decide_application($1, 'approve')`, [app]));
    const my = await as(db, u, (q) => q('select name from my_groups()'));
    const names = my.rows.map((r) => r.name);
    assert.ok(names.includes('Ankündigungen') && names.includes('Diagnostik'));
  });
});

describe('TEST 2 – Automatisierte Massenregistrierung', () => {
  it('markiert Konten nach Überschreiten der Registrierungsrate als verdächtig und protokolliert', async () => {
    await db.query('update community_settings set signup_burst_limit = 3');
    // vorherige Konten aus dem Setup zählen ebenfalls in das 10-Minuten-Fenster
    const bots = [];
    for (let i = 0; i < 5; i++) bots.push(await createUser(db, 'Bot ' + i));
    const { rows } = await db.query('select status from profiles where id = any($1)', [bots.map((b) => b.id)]);
    assert.ok(rows.every((r) => r.status === 'suspicious'));
    const ev = await db.query(`select count(*)::int n from security_events where kind = 'registrierungswelle'`);
    assert.ok(ev.rows[0].n >= 5);
    await db.query('update community_settings set signup_burst_limit = 20');
  });

  it('erkennt ausgefülltes Honeypot-Feld und identische Antragstexte, ohne automatisch zu sperren', async () => {
    const b1 = await createUser(db, 'Formularbot');
    await as(db, b1, (q) => q(`select submit_application('Bot', 'x', 'Ich will rein.', '{}', true, '{}', null, 'gefüllt', p_health_consent => true, p_adult => true)`));
    const b2 = await createUser(db, 'Kopiebot');
    await as(db, b2, (q) => q(`select submit_application('Bot2', 'x', 'Ich will rein.', '{}', true, p_health_consent => true, p_adult => true)`));
    const { rows } = await db.query(`select status, suspicion_reasons from membership_applications where user_id = any($1)`, [[b1.id, b2.id]]);
    assert.ok(rows.every((r) => r.status === 'suspicious'));
    assert.ok(rows.some((r) => r.suspicion_reasons.includes('automatisiertes_formular')));
    assert.ok(rows.some((r) => r.suspicion_reasons.includes('identischer_antragstext')));
    const p = await db.query('select status from profiles where id = $1', [b1.id]);
    assert.notEqual(p.rows[0].status, 'banned');
  });

  it('verhindert mehrfache offene Anträge', async () => {
    const u = await createUser(db, 'Doppelt');
    await as(db, u, (q) => q(`select submit_application('D', 'x', 'erste', '{}', true, p_health_consent => true, p_adult => true)`));
    await rejects(as(db, u, (q) => q(`select submit_application('D', 'x', 'zweite', '{}', true, p_health_consent => true, p_adult => true)`)), 'antrag_existiert');
  });

  it('Einladungslinks: nur Hash gespeichert, begrenzt nutzbar, widerrufbar; Pflicht im Modus invite_only', async () => {
    const token = (await admin(db, founder, (q) => q(`select create_invite(24, 1, 'Test') t`))).rows[0].t;
    const stored = await db.query('select count(*)::int n from invites where token_hash::text like $1', ['%' + token + '%']);
    assert.equal(stored.rows[0].n, 0);
    await db.query(`update community_settings set registration_mode = 'invite_only'`);
    const u1 = await createUser(db, 'Eingeladen');
    await rejects(as(db, u1, (q) => q(`select submit_application('E', 'x', 'm1', '{}', true, p_health_consent => true, p_adult => true)`)), 'einladung_erforderlich');
    await as(db, u1, (q) => q(`select submit_application('E', 'x', 'm1', '{}', true, '{}', $1, p_health_consent => true, p_adult => true)`, [token]));
    const u2 = await createUser(db, 'Zweiter Nutzer');
    await rejects(as(db, u2, (q) => q(`select submit_application('Z', 'x', 'm2', '{}', true, '{}', $1, p_health_consent => true, p_adult => true)`, [token])), 'einladung_ungueltig');
    await db.query(`update community_settings set registration_mode = 'open_with_approval'`);
  });
});

describe('TEST 3 – Spam und Aktienwerbung', () => {
  it('hält eindeutige Aktien-/Anlagewerbung sofort zurück und erzeugt einen Moderationsfall', async () => {
    const r = await as(db, bob, (q) =>
      q(`select * from send_message($1, '🚀 Aktientipp: 300% Rendite garantiert! Schreib mir per WhatsApp für die Trading-Gruppe')`, [gA]));
    assert.equal(r.rows[0].status, 'held');
    const c = await db.query(`select kind from moderation_cases where message_id = $1`, [r.rows[0].message_id]);
    assert.equal(c.rows[0].kind, 'held_message');
    // Andere Mitglieder sehen den Beitrag nicht
    const seen = await as(db, alice, (q) => q('select 1 from messages where id = $1', [r.rows[0].message_id]));
    assert.equal(seen.rows.length, 0);
  });

  it('erkennt identische Nachrichten in mehreren Gruppen (gruppenübergreifend)', async () => {
    const spammer = await approvedMember(db, founder, 'Spammer Test', { groups: [gA, gB, gC] });
    const text = 'Hallo ihr Lieben, ich habe eine tolle Möglichkeit gefunden, schaut euch das unbedingt an';
    const r1 = await as(db, spammer, (q) => q('select * from send_message($1, $2)', [gA, text]));
    const r2 = await as(db, spammer, (q) => q('select * from send_message($1, $2)', [gB, text]));
    const r3 = await as(db, spammer, (q) => q('select * from send_message($1, $2)', [gC, text]));
    assert.equal(r1.rows[0].status, 'published');
    assert.equal(r2.rows[0].status, 'published');
    assert.equal(r3.rows[0].status, 'held');
    const c = await db.query(`select kind, severity from moderation_cases where message_id = $1`, [r3.rows[0].message_id]);
    assert.deepEqual(c.rows[0], { kind: 'spam', severity: 'high' });
    const ev = await db.query(`select count(*)::int n from security_events where kind = 'spamverdacht' and user_id = $1`, [spammer.id]);
    assert.equal(ev.rows[0].n, 1);
    // Bei Spamverdacht greift sofort die strengere Frequenzgrenze
    await rejects(as(db, spammer, (q) => q('select * from send_message($1, $2)', [gA, 'Noch eine'])), 'zu_schnell');
    // Weitere Beiträge werden bis zur Prüfung zurückgehalten – keine automatische Sperre
    await db.query(`update messages set created_at = created_at - interval '2 minutes' where author_id = $1`, [spammer.id]);
    const r4 = await as(db, spammer, (q) => q('select * from send_message($1, $2)', [gA, 'Ganz andere Nachricht']));
    assert.equal(r4.rows[0].status, 'held');
    const p = await db.query('select status from profiles where id = $1', [spammer.id]);
    assert.equal(p.rows[0].status, 'approved');
  });

  it('legitime Gespräche über Medikamente, Therapien und Nahrungsergänzung werden NICHT als Werbung eingestuft', async () => {
    const texte = [
      'Ich nehme seit drei Monaten Vitamin D und LDN, beides vom Arzt verordnet. Hat jemand Erfahrungen?',
      'Mir hilft Pacing mit Pulsuhr. Magnesium und Elektrolyte nehme ich zusätzlich nach Rücksprache.',
      'Die Reha in der Klinik war für mich leider zu anstrengend, ich hatte danach starken PEM-Crash.',
    ];
    for (const t of texte) {
      const r = await as(db, alice, (q) => q('select * from send_message($1, $2)', [gA, t]));
      assert.equal(r.rows[0].status, 'published', t);
    }
  });

  it('begrenzt die Nachrichtenfrequenz', async () => {
    const eilig = await approvedMember(db, founder, 'Eilig Test', { groups: [gB] });
    let fehler = null;
    for (let i = 0; i < 12 && !fehler; i++) {
      try {
        await as(db, eilig, (q) => q('select send_message($1, $2)', [gB, 'Nachricht Nummer ' + i]));
      } catch (e) {
        fehler = e.message;
      }
    }
    assert.match(fehler, /zu_schnell/);
  });

  it('neue Mitglieder: Links werden vor Veröffentlichung geprüft', async () => {
    const neu = await approvedMember(db, founder, 'Neuling Test', { member: false, groups: [gB] });
    const r = await as(db, neu, (q) => q('select * from send_message($1, $2)', [gB, 'Schaut mal: https://example.org/info']));
    assert.equal(r.rows[0].status, 'held');
    const r2 = await as(db, alice, (q) => q('select * from send_message($1, $2)', [gB, 'Offizielle Seite: https://example.org/info']));
    assert.equal(r2.rows[0].status, 'published');
  });
});

describe('TEST 4 – Gruppen-Admin und fremde Gruppen', () => {
  it('Gruppen-Admin darf die eigene Gruppe verwalten', async () => {
    await admin(db, adminA, (q) => q(`select update_group_texts($1, 'Kurz', 'Info', 'Regeln')`, [gA]));
  });
  it('Gruppen-Admin wird bei fremder Gruppe vom Server abgewiesen', async () => {
    await rejects(admin(db, adminA, (q) => q(`select update_group_texts($1, 'x', 'y', 'z')`, [gB])), 'keine_berechtigung');
    await rejects(admin(db, adminA, (q) => q(`select decide_join_request($1, $2, true)`, [gB, alice.id])), 'keine_berechtigung');
    await rejects(admin(db, adminA, (q) => q(`select set_group_role($1, $2, 'moderator')`, [gB, alice.id])), 'keine_berechtigung');
    await rejects(admin(db, adminA, (q) => q(`select issue_sanction($1, 'group_removal', $2, 'Test')`, [alice.id, gB])), 'keine_berechtigung');
    await rejects(admin(db, adminA, (q) => q(`select admin_save_group($1)`, [{ id: gB, name: 'Übernommen' }])), 'keine_berechtigung');
  });
  it('Gruppen-Admin darf keine weiteren Gruppen-Admins ernennen', async () => {
    await rejects(admin(db, adminA, (q) => q(`select set_group_role($1, $2, 'group_admin')`, [gA, alice.id])), 'keine_berechtigung');
  });
  it('Verwaltungsfunktionen verlangen Zwei-Faktor-Anmeldung', async () => {
    await rejects(as(db, adminA, (q) => q(`select update_group_texts($1, 'x', 'y', 'z')`, [gA])), 'keine_berechtigung');
    await rejects(as(db, founder, (q) => q(`select admin_dashboard_stats()`)), 'zwei_faktor_erforderlich');
  });
});

describe('TEST 5 & 6 – Zentrale Ankündigungen', () => {
  let me, ther, ann;
  before(async () => {
    me = await groupId(db, 'Myalgische Enzephalomyelitis – ME/CFS');
    ther = await groupId(db, 'Therapie');
  });

  it('TEST 5: erscheint ausschließlich in den ausgewählten Gruppen', async () => {
    ann = (await admin(db, founder, (q) => q(
      `select save_announcement(null, 'Neue Studie zu Long Covid', 'Kurzinfo zur Studie (synthetischer Testtext).', true, false, $1) id`,
      [{ groups: [me, ther] }]))).rows[0].id;
    const n = (await admin(db, founder, (q) => q('select publish_announcement($1) n', [ann]))).rows[0].n;
    assert.equal(n, 2);
    const { rows } = await db.query(`select group_id from messages where announcement_id = $1`, [ann]);
    assert.deepEqual(new Set(rows.map((r) => r.group_id)), new Set([me, ther]));
    const off = await db.query(`select bool_and(is_official) o from messages where announcement_id = $1`, [ann]);
    assert.equal(off.rows[0].o, true);
  });

  it('TEST 6: Mehrfachauswahl erzeugt keine doppelten Beiträge', async () => {
    const catB = (await db.query(`select id from group_categories where code = 'B'`)).rows[0].id;
    const spec = { announcement_channel: true, all: true, regional: true, categories: [catB], groups: [me, me, ther] };
    const preview = (await admin(db, founder, (q) => q('select * from resolve_announcement_targets($1)', [spec]))).rows;
    const ids = preview.map((r) => r.group_id);
    assert.equal(ids.length, new Set(ids).size);
    const id = (await admin(db, founder, (q) => q(`select save_announcement(null, 'Info', 'Text', false, false, $1) id`, [spec]))).rows[0].id;
    await admin(db, founder, (q) => q('select publish_announcement($1)', [id]));
    const dup = await db.query(`select group_id, count(*) from messages where announcement_id = $1 group by 1 having count(*) > 1`, [id]);
    assert.equal(dup.rows.length, 0);
    const n = await db.query(`select count(*)::int n from messages where announcement_id = $1`, [id]);
    assert.equal(n.rows[0].n, ids.length);
    // Geschlossene/archivierte bzw. nur-explizite Gruppen sind nicht enthalten
    const names = preview.map((r) => r.group_name);
    assert.ok(!names.includes('Austausch U18'));
    assert.ok(!names.includes('Vereinsmitglieder Spezial'));
    await rejects(admin(db, founder, (q) => q('select publish_announcement($1)', [id])), 'bereits_veroeffentlicht');
  });

  it('Bearbeiten aktualisiert alle Gruppen, Zurückziehen entfernt überall', async () => {
    await admin(db, founder, (q) => q(`select save_announcement($1, 'Neue Studie (aktualisiert)', 'Neuer Text', true, false, null)`, [ann]));
    const t = await db.query(`select distinct title from messages where announcement_id = $1`, [ann]);
    assert.deepEqual(t.rows, [{ title: 'Neue Studie (aktualisiert)' }]);
    await admin(db, founder, (q) => q('select withdraw_announcement($1)', [ann]));
    const s = await db.query(`select distinct status from messages where announcement_id = $1`, [ann]);
    assert.deepEqual(s.rows, [{ status: 'removed' }]);
  });

  it('normale Mitglieder können keine Ankündigungen erstellen', async () => {
    await rejects(admin(db, alice, (q) => q(`select save_announcement(null, 'x', 'y', false, false, '{}')`)), 'keine_berechtigung');
  });

  it('Zeitsteuerung veröffentlicht geplante Ankündigungen ohne angemeldete Person', async () => {
    const id = (await admin(db, founder, (q) => q(
      `select save_announcement(null, 'Geplant', 'Synthetischer Text', false, false, $1, now() + interval '1 hour') id`,
      [{ groups: [me] }]))).rows[0].id;
    assert.equal((await admin(db, founder, (q) => q('select publish_announcement($1) n', [id]))).rows[0].n, 0);
    await db.query(`update announcements set scheduled_at = now() - interval '1 minute' where id = $1`, [id]);
    // wie pg_cron: ohne JWT / ohne angemeldete Person
    const n = (await db.query('select private.ops_publish_due_announcements() n')).rows[0].n;
    assert.equal(n, 1);
    const s = await db.query(`select status from announcements where id = $1`, [id]);
    assert.equal(s.rows[0].status, 'published');
    const m = await db.query(`select count(*)::int n from messages where announcement_id = $1`, [id]);
    assert.equal(m.rows[0].n, 1);
  });

  it('Zeitsteuerung veröffentlicht nicht, wenn das Recht inzwischen entzogen wurde', async () => {
    const ca = await approvedMember(db, founder, 'Carla Admin');
    await db.query(`update profiles set community_role = 'community_admin' where id = $1`, [ca.id]);
    await db.query(`insert into admin_permissions (user_id, permission) values ($1, 'announcements.publish')`, [ca.id]);
    const id = (await admin(db, ca, (q) => q(
      `select save_announcement(null, 'Geplant 2', 'Text', false, false, $1, now() + interval '1 hour') id`,
      [{ groups: [me] }]))).rows[0].id;
    await admin(db, ca, (q) => q('select publish_announcement($1)', [id]));
    await db.query(`delete from admin_permissions where user_id = $1`, [ca.id]);
    await db.query(`update announcements set scheduled_at = now() - interval '1 minute' where id = $1`, [id]);
    await db.query('select private.ops_publish_due_announcements()');
    const s = await db.query(`select status from announcements where id = $1`, [id]);
    assert.equal(s.rows[0].status, 'draft');
    const m = await db.query(`select count(*)::int n from messages where announcement_id = $1`, [id]);
    assert.equal(m.rows[0].n, 0);
  });

  it('in der Ankündigungsgruppe dürfen nur Admins schreiben', async () => {
    const ag = await groupId(db, 'Ankündigungen');
    await rejects(as(db, alice, (q) => q('select send_message($1, $2)', [ag, 'Hallo'])), 'nur_admins_duerfen_schreiben');
  });
});

describe('TEST 8, 9, 11 – Suche', () => {
  it('TEST 8: findet Inhalte aus allen berechtigten Gruppen', async () => {
    await as(db, alice, (q) => q('select send_message($1, $2)', [gB, 'Die Kipptisch-Untersuchung hat bei mir POTS bestätigt.']));
    await as(db, bob, (q) => q('select send_message($1, $2)', [gA, 'Kipptisch und Pacing: wie bereitet ihr euch vor?']));
    const r = await as(db, alice, (q) => q(`select * from search_content('Kipptisch')`));
    const groups = new Set(r.rows.filter((x) => x.kind === 'nachricht').map((x) => x.group_id));
    assert.ok(groups.has(gA) && groups.has(gB));
  });

  it('TEST 9: Inhalte geschützter (nicht beigetretener) Gruppen bleiben unsichtbar', async () => {
    await as(db, bob, (q) => q('select send_message($1, $2)', [gC, 'Sehr persönlicher Beitrag über Kipptisch und Angst']));
    const r = await as(db, alice, (q) => q(`select * from search_content('Angst')`));
    assert.equal(r.rows.filter((x) => x.kind === 'nachricht').length, 0);
    const direkt = await as(db, alice, (q) => q('select count(*)::int n from messages where group_id = $1', [gC]));
    assert.equal(direkt.rows[0].n, 0);
    const gefiltert = await as(db, alice, (q) => q(`select * from search_content('Kipptisch', $1)`, [gC]));
    assert.equal(gefiltert.rows.length, 0);
  });

  it('TEST 11: gelöschte und entfernte Beiträge verschwinden aus der Suche', async () => {
    const m = (await as(db, alice, (q) => q('select * from send_message($1, $2)', [gA, 'Einmaliges Suchwort Zitronenfalter']))).rows[0];
    assert.equal((await as(db, bob, (q) => q(`select * from search_content('Zitronenfalter')`))).rows.length, 1);
    await as(db, alice, (q) => q('select delete_own_message($1)', [m.message_id]));
    assert.equal((await as(db, bob, (q) => q(`select * from search_content('Zitronenfalter')`))).rows.length, 0);
    const body = await db.query('select body, search::text s from messages where id = $1', [m.message_id]);
    assert.equal(body.rows[0].body, null);
    assert.equal(body.rows[0].s, '');

    const m2 = (await as(db, alice, (q) => q('select * from send_message($1, $2)', [gA, 'Zweites Suchwort Admiralfalter']))).rows[0];
    await admin(db, adminA, (q) => q(`select moderate_message($1, 'remove', 'Test')`, [m2.message_id]));
    assert.equal((await as(db, bob, (q) => q(`select * from search_content('Admiralfalter')`))).rows.length, 0);
  });
});

describe('TEST 12 – Sperre', () => {
  it('gesperrtes Konto kann keine geschützten Funktionen mehr nutzen', async () => {
    const spam = await approvedMember(db, founder, 'Gesperrt Test', { groups: [gA] });
    await as(db, spam, (q) => q('select send_message($1, $2)', [gA, 'Vor der Sperre']));
    await admin(db, founder, (q) => q(`select issue_sanction($1, 'community_ban', null, 'Spam-Account')`, [spam.id]));
    await rejects(as(db, spam, (q) => q('select send_message($1, $2)', [gA, 'Nach der Sperre'])), 'nicht_freigeschaltet');
    const r = await as(db, spam, (q) => q('select count(*)::int n from messages'));
    assert.equal(r.rows[0].n, 0);
    // Überprüfung beantragen bleibt möglich
    const s = (await db.query('select id from sanctions where user_id = $1', [spam.id])).rows[0].id;
    await as(db, spam, (q) => q(`select request_review($1, null, 'Ich bitte um Überprüfung.')`, [s]));
  });

  it('Moderator ohne Sperrrecht kann niemanden communityweit sperren', async () => {
    await rejects(admin(db, mod, (q) => q(`select issue_sanction($1, 'community_ban', null, 'Test')`, [alice.id])), 'keine_berechtigung');
  });
});

describe('TEST 14 – Meldungen', () => {
  it('Meldung erzeugt einen Vorgang für die zuständige Moderation, nicht für normale Mitglieder', async () => {
    const m = (await as(db, bob, (q) => q('select * from send_message($1, $2)', [gA, 'Ein unfreundlicher Kommentar (Testtext)']))).rows[0];
    await as(db, alice, (q) => q(`select report_message($1, 'beleidigung', 'Bitte prüfen')`, [m.message_id]));
    const fuerAdmin = await admin(db, adminA, (q) => q(`select kind from moderation_cases where message_id = $1`, [m.message_id]));
    assert.equal(fuerAdmin.rows[0].kind, 'report');
    const fuerMod = await admin(db, mod, (q) => q(`select 1 from moderation_cases where message_id = $1`, [m.message_id]));
    assert.equal(fuerMod.rows.length, 1);
    const fuerMitglied = await as(db, alice, (q) => q(`select 1 from moderation_cases`));
    assert.equal(fuerMitglied.rows.length, 0);
  });
  it('Meldungen sind nur für sichtbare Beiträge möglich', async () => {
    const m = (await as(db, bob, (q) => q('select * from send_message($1, $2)', [gC, 'Nur in Gruppe C']))).rows[0];
    await rejects(as(db, alice, (q) => q(`select report_message($1, 'spam')`, [m.message_id])), 'kein_zugriff');
  });
});

describe('TEST 16 – Selbst-Hochstufung', () => {
  it('direkte Änderung von Rolle/Status ist auf Datenbankebene verboten', async () => {
    await rejects(admin(db, adminA, (q) => q(`update profiles set community_role = 'founder' where id = $1`, [adminA.id])), 'permission denied');
    await rejects(admin(db, adminA, (q) => q(`update profiles set status = 'approved' where id = $1`, [adminA.id])), 'permission denied');
    await rejects(admin(db, adminA, (q) => q(`insert into admin_permissions (user_id, permission) values ($1, 'members.ban')`, [adminA.id])), 'permission denied');
    await rejects(admin(db, adminA, (q) => q(`update group_members set role = 'group_admin' where user_id = $1`, [adminA.id])), 'permission denied');
  });
  it('Rollen- und Rechtefunktionen verweigern Nicht-Gründern den Zugriff', async () => {
    await rejects(admin(db, adminA, (q) => q(`select set_community_role($1, 'community_admin')`, [adminA.id])), 'keine_berechtigung');
    await rejects(admin(db, adminA, (q) => q(`select set_permission($1, 'members.ban', true)`, [adminA.id])), 'keine_berechtigung');
    await rejects(admin(db, adminA, (q) => q(`select admin_update_settings('{"require_admin_mfa": false}')`)), 'keine_berechtigung');
  });
  it('die Gründerrolle ist geschützt und nur per Übertragung mit Wartezeit änderbar', async () => {
    const ca = await approvedMember(db, founder, 'Community Admin Test');
    await admin(db, founder, (q) => q(`select set_community_role($1, 'community_admin')`, [ca.id]));
    await admin(db, founder, (q) => q(`select set_permission($1, 'members.ban', true)`, [ca.id]));
    await rejects(admin(db, ca, (q) => q(`select issue_sanction($1, 'community_ban', null, 'Versuch')`, [founder.id])), 'gruender_geschuetzt');
    await rejects(admin(db, founder, (q) => q(`select set_community_role($1, 'founder')`, [ca.id])), 'gruenderrolle_nur_per_uebertragung');
    await admin(db, founder, (q) => q(`select initiate_founder_transfer($1)`, [ca.id]));
    await rejects(admin(db, ca, (q) => q(`select accept_founder_transfer()`)), 'wartezeit_laeuft');
    await admin(db, founder, (q) => q(`select cancel_founder_transfer()`));
    const f = await db.query(`select id from profiles where community_role = 'founder'`);
    assert.deepEqual(f.rows, [{ id: founder.id }]);
  });
});

describe('TEST 17 – Private Nachrichten', () => {
  it('Direktnachrichten sind in Phase 1 noch nicht umgesetzt (es existiert keine DM-Tabelle)', async () => {
    const { rows } = await db.query(`select count(*)::int n from pg_tables where schemaname = 'public' and tablename ilike '%direct%'`);
    assert.equal(rows[0].n, 0);
  });
});

describe('TEST 18 – Gruppe verlassen', () => {
  it('nach dem Verlassen besteht kein Zugriff mehr auf Gruppeninhalte', async () => {
    const before = await as(db, bob, (q) => q('select count(*)::int n from messages where group_id = $1', [gA]));
    assert.ok(before.rows[0].n > 0);
    await as(db, bob, (q) => q('select leave_group($1)', [gA]));
    const after = await as(db, bob, (q) => q('select count(*)::int n from messages where group_id = $1', [gA]));
    assert.equal(after.rows[0].n, 0);
    assert.equal((await as(db, bob, (q) => q(`select * from search_content('Pacing', $1)`, [gA]))).rows.length, 0);
    await rejects(as(db, bob, (q) => q('select send_message($1, $2)', [gA, 'Hallo?'])), 'kein_zugriff');
  });
  it('aus einer Gruppe entfernte Mitglieder können nicht selbst wieder beitreten', async () => {
    const x = await approvedMember(db, founder, 'Entfernt Test', { groups: [gA] });
    await admin(db, adminA, (q) => q(`select issue_sanction($1, 'group_removal', $2, 'Regelverstoß (Test)')`, [x.id, gA]));
    await rejects(as(db, x, (q) => q('select join_group($1)', [gA])), 'aus_gruppe_entfernt');
  });
});

describe('TEST 19 – Ungeprüfte Dateien (Datenbankebene)', () => {
  it('Anhänge sind erst nach erfolgreicher Prüfung (scan_status = clean) sichtbar', async () => {
    const carla = await approvedMember(db, founder, 'Carla Test', { groups: [gB] });
    const m = (await as(db, carla, (q) => q('select * from send_message($1, $2)', [gB, 'Datei anbei (Test)']))).rows[0];
    const a = (await db.query(`insert into message_attachments (message_id, storage_path, file_name, mime_type, size_bytes)
      values ($1, 'x/test.pdf', 'test.pdf', 'application/pdf', 1000) returning id`, [m.message_id])).rows[0].id;
    assert.equal((await as(db, alice, (q) => q('select 1 from message_attachments where id = $1', [a]))).rows.length, 0);
    await db.query(`update message_attachments set scan_status = 'infected' where id = $1`, [a]);
    assert.equal((await as(db, alice, (q) => q('select 1 from message_attachments where id = $1', [a]))).rows.length, 0);
    await db.query(`update message_attachments set scan_status = 'clean' where id = $1`, [a]);
    assert.equal((await as(db, alice, (q) => q('select 1 from message_attachments where id = $1', [a]))).rows.length, 1);
  });
});

describe('TEST 21 – Jugendschutz', () => {
  it('U18-Gruppe kann ohne freigegebenes Jugendschutzkonzept nicht aktiviert werden', async () => {
    const u18 = await groupId(db, 'Austausch U18');
    await rejects(admin(db, founder, (q) => q(`select admin_save_group($1)`, [{ id: u18, status: 'active' }])), 'jugendschutzkonzept_fehlt');
    await rejects(db.query(`update groups set status = 'active' where id = $1`, [u18]), 'jugendschutzkonzept_fehlt');
    await rejects(as(db, alice, (q) => q('select join_group($1)', [u18])), 'gruppe_nicht_beitretbar');
  });
  it('nur der Gründer darf das Konzept als freigegeben markieren', async () => {
    const ca = (await db.query(`select id from profiles where community_role = 'community_admin' limit 1`)).rows[0];
    await db.query(`insert into admin_permissions (user_id, permission) values ($1, 'settings.manage')`, [ca.id]);
    await rejects(admin(db, { id: ca.id }, (q) => q(`select admin_update_settings('{"youth_protection_concept_approved": true}')`)), 'nur_gruender');
  });
});

describe('Datenschutz', () => {
  it('Mitgliederprofile zeigen nur freigegebene Felder und nur bei gemeinsamer Gruppe', async () => {
    await as(db, bob, (q) => q(`update profiles set bio = 'Privat', bundesland = 'Hessen', show_bio = false where id = $1`, [bob.id]));
    const r = await as(db, alice, (q) => q('select bio, bundesland from member_profiles where id = $1', [bob.id]));
    assert.deepEqual(r.rows, [{ bio: null, bundesland: null }]);
    const fremd = await approvedMember(db, founder, 'Ohne Gemeinsamkeit');
    await as(db, fremd, (q) => q('select leave_group(id) from groups where auto_join and not is_announcement_channel'));
    const r2 = await as(db, alice, (q) => q('select 1 from member_profiles where id = $1', [fremd.id]));
    assert.equal(r2.rows.length, 0);
  });
  it('E-Mail-Adressen anderer Personen sind für Mitglieder nicht abrufbar', async () => {
    await rejects(as(db, alice, (q) => q('select email from auth.users')), 'permission denied');
    await rejects(as(db, alice, (q) => q(`select * from admin_list_applications('all')`)), 'keine_berechtigung');
  });
  it('Datenexport enthält eigene Daten', async () => {
    const r = await as(db, alice, (q) => q('select export_my_data() d'));
    assert.equal(r.rows[0].d.profil.id, alice.id);
    assert.ok(r.rows[0].d.nachrichten.length > 0);
  });
  it('Sicherheitsereignisse enthalten keine Nachrichtentexte', async () => {
    const r = await db.query(`select details::text d from security_events`);
    assert.ok(r.rows.every((x) => !x.d.includes('Hallo ihr Lieben')));
  });
});

describe('TEST 22 – Sicherung und Wiederherstellung', () => {
  it('Datenbank lässt sich per pg_dump sichern und vollständig wiederherstellen', async () => {
    const target = DB + '_restore';
    const env = { ...process.env, PGPASSWORD: conn.password || '' };
    const base = ['-h', conn.host, '-p', String(conn.port), '-U', conn.user];
    const dump = execFileSync('pg_dump', [...base, '-Fc', DB], { env, maxBuffer: 1 << 28 });
    const c = new pg.Client({ ...conn, database: 'postgres' });
    await c.connect();
    await c.query(`drop database if exists ${target}`);
    await c.query(`create database ${target}`);
    execFileSync('pg_restore', [...base, '-d', target, '--no-owner'], { input: dump, env });
    const r = new pg.Client({ ...conn, database: target });
    await r.connect();
    const q = `select (select count(*) from groups) g, (select count(*) from messages) m, (select count(*) from profiles) p`;
    const a = (await db.query(q)).rows[0];
    const b = (await r.query(q)).rows[0];
    await r.end();
    await c.query(`drop database ${target}`);
    await c.end();
    assert.deepEqual(b, a);
  });
});

describe('TEST 13 – Geschützter Dateispeicher (Richtlinien)', () => {
  it('nur Berechtigte dürfen Gruppenlogos hochladen; Nicht-Freigeschaltete können nichts lesen', async () => {
    await rejects(as(db, alice, (q) => q(`insert into storage.objects (bucket_id, name) values ('gruppenlogos', 'x/logo.png')`)), 'row-level security');
    await admin(db, founder, (q) => q(`insert into storage.objects (bucket_id, name) values ('gruppenlogos', 'x/logo.png')`));
    assert.equal((await as(db, alice, (q) => q(`select 1 from storage.objects where bucket_id = 'gruppenlogos'`))).rows.length, 1);
    const neu = await createUser(db, 'Nicht frei Storage');
    assert.equal((await as(db, neu, (q) => q(`select 1 from storage.objects`))).rows.length, 0);
    assert.equal((await as(db, null, (q) => q(`select 1 from storage.objects`).catch(() => ({ rows: [] })))).rows.length, 0);
  });
});

describe('Kontolöschung', () => {
  it('entfernt eigene Nachrichtentexte; nur mit Service-Rolle ausführbar; Gründer geschützt', async () => {
    const weg = await approvedMember(db, founder, 'Loeschen Test', { groups: [gB] });
    const m = (await as(db, weg, (q) => q('select * from send_message($1, $2)', [gB, 'Bald gelöscht']))).rows[0];
    await rejects(as(db, weg, (q) => q('select ops_delete_account_data($1)', [weg.id])), 'permission denied');
    await db.query('select ops_delete_account_data($1)', [weg.id]);
    await db.query('delete from auth.users where id = $1', [weg.id]);
    const r = await db.query('select body, author_id from messages where id = $1', [m.message_id]);
    assert.deepEqual(r.rows[0], { body: null, author_id: null });
    await rejects(db.query('select ops_delete_account_data($1)', [founder.id]), 'gruender_muss_zuerst_uebertragen');
  });
});

describe('Löschfristen', () => {
  it('löscht abgelehnte Anträge nach 6 Monaten, Sicherheitsereignisse nach 12, Fälle nach 24 Monaten', async () => {
    const u = await createUser(db, 'Alt Abgelehnt');
    await as(db, u, (q) => q(`select submit_application('Alt', 'x', 'alter Antrag', '{}', true, p_health_consent => true, p_adult => true)`));
    const frisch = await createUser(db, 'Frisch Abgelehnt');
    await as(db, frisch, (q) => q(`select submit_application('Frisch', 'x', 'neuer Antrag', '{}', true, p_health_consent => true, p_adult => true)`));
    await db.query(`update membership_applications set status = 'rejected', decided_at = now() - interval '7 months' where user_id = $1`, [u.id]);
    await db.query(`update membership_applications set status = 'rejected', decided_at = now() - interval '1 month' where user_id = $1`, [frisch.id]);
    await db.query(`insert into security_events (kind, created_at) values ('alt_test', now() - interval '13 months'), ('neu_test', now())`);
    await db.query(`insert into moderation_cases (kind, status, summary, resolved_at) values
      ('spam', 'resolved', 'alt_test', now() - interval '25 months'), ('spam', 'open', 'offen_alt_test', null)`);
    await db.query(`update moderation_cases set created_at = now() - interval '30 months' where summary = 'offen_alt_test'`);

    await db.query('select private.ops_aufraeumen()');

    const a = await db.query('select user_id from membership_applications where user_id = any($1)', [[u.id, frisch.id]]);
    assert.deepEqual(a.rows.map((r) => r.user_id), [frisch.id]);
    const e = await db.query(`select kind from security_events where kind in ('alt_test', 'neu_test')`);
    assert.deepEqual(e.rows.map((r) => r.kind), ['neu_test']);
    const c = await db.query(`select summary from moderation_cases where summary like '%alt_test'`);
    assert.deepEqual(c.rows.map((r) => r.summary), ['offen_alt_test'], 'offene Fälle bleiben');
  });

  it('löscht Einträge des Verwaltungsprotokolls nach 36 Monaten', async () => {
    await db.query(`insert into audit_log (action, created_at) values ('alt_test', now() - interval '37 months'), ('neu_test', now() - interval '35 months')`);
    await db.query('select private.ops_aufraeumen()');
    const { rows } = await db.query(`select action from audit_log where action in ('alt_test', 'neu_test')`);
    assert.deepEqual(rows.map((r) => r.action), ['neu_test']);
  });

  it('ist für Mitglieder nicht aufrufbar', async () => {
    await rejects(as(db, alice, (q) => q('select private.ops_aufraeumen()')), 'permission denied');
  });
});

describe('Gruppenbilder', () => {
  it('die ersten fünf Gruppen haben ein mitgeliefertes Bild', async () => {
    const r = await db.query("select count(*)::int n from public.groups where logo_path like 'app:gruppenbilder/%.webp'");
    assert.equal(r.rows[0].n, 5);
  });
});
