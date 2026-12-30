// Nachgebildeter Server für die Demo: beantwortet die Anfragen der App direkt im Browser.
// Es verlässt keine Anfrage das Gerät, nichts wird gespeichert – ein Neuladen setzt die Demo zurück.
// Die echten Sicherheitsregeln (Row-Level Security, Rechteprüfung) laufen NUR auf dem echten Server;
// hier sind sie vereinfacht nachgebildet, damit sich die Demo realistisch anfühlt.
import { erzeugeDatenbank, ICH, neueId, PERSONEN, type Row } from './daten';
import { sendeAenderung } from './socket';
import { MITGELIEFERT } from '../lib/gruppenbilder-liste';

export const DEMO_URL = 'https://demo.gemeinsam-stark.invalid';
export const DEMO_SPEICHER = 'gs-demo-sitzung';
const ROLLEN_SCHLUESSEL = 'gs-demo-rolle';
export type DemoRolle = 'gruender' | 'mitglied' | 'neu' | 'abgemeldet';

const db = erzeugeDatenbank();
const jetztIso = () => new Date().toISOString();
const E = (s: string) => db.profiles.find((p) => p.id === s);

// ---------------------------------------------------------------- Speicher
// Manche Browser (z. B. in eingebetteten Ansichten) erlauben keinen lokalen Speicher.
// Dann hält die Demo die Sitzung nur im Arbeitsspeicher; die gewählte Rolle übersteht
// das Neuladen über window.name.
const imSpeicher = new Map<string, string>();
export const demoSpeicher = {
  getItem(k: string): string | null {
    try { return localStorage.getItem(k); } catch { return imSpeicher.get(k) ?? null; }
  },
  setItem(k: string, v: string) {
    imSpeicher.set(k, v);
    try { localStorage.setItem(k, v); } catch { /* nur im Arbeitsspeicher */ }
  },
  removeItem(k: string) {
    imSpeicher.delete(k);
    try { localStorage.removeItem(k); } catch { /* nur im Arbeitsspeicher */ }
  },
};

// ---------------------------------------------------------------- Sitzung
const ROLLEN = ['gruender', 'mitglied', 'neu', 'abgemeldet'];
export function demoRolle(): DemoRolle {
  const r = demoSpeicher.getItem(ROLLEN_SCHLUESSEL) ?? window.name.replace(/^gs-demo:/, '');
  return ROLLEN.includes(r) ? r as DemoRolle : 'mitglied';
}
export function setzeDemoRolle(r: DemoRolle) {
  demoSpeicher.setItem(ROLLEN_SCHLUESSEL, r);
  window.name = `gs-demo:${r}`;
}

const b64 = (o: unknown) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const faktoren: Record<string, Row[]> = {
  [ICH.gruender]: [{ id: 'faktor-demo', factor_type: 'totp', status: 'verified', friendly_name: 'Authenticator-App', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }],
};
function nutzer(uid: string): Row {
  return {
    id: uid, aud: 'authenticated', role: 'authenticated', email: `${uid.slice(-3)}@demo.invalid`, email_confirmed_at: '2026-01-01T00:00:00Z',
    phone: '', confirmed_at: '2026-01-01T00:00:00Z', last_sign_in_at: jetztIso(), app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00Z', updated_at: jetztIso(), factors: faktoren[uid] ?? [],
  };
}
function sitzung(uid: string, aal: 'aal1' | 'aal2'): Row {
  const exp = Math.floor(Date.now() / 1000) + 30 * 86400;
  const amr = [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }];
  if (aal === 'aal2') amr.push({ method: 'totp', timestamp: Math.floor(Date.now() / 1000) });
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, aal, amr, role: 'authenticated', aud: 'authenticated', exp, iat: exp - 3600, session_id: 'demo' })}.demo`;
  return { access_token: token, refresh_token: `demo:${uid}:${aal}`, token_type: 'bearer', expires_in: 30 * 86400, expires_at: exp, user: nutzer(uid) };
}
/** Vor dem Start der App: passende Demo-Sitzung hinterlegen. */
export function bereiteDemoVor() {
  const r = demoRolle();
  if (r === 'abgemeldet') demoSpeicher.removeItem(DEMO_SPEICHER);
  else demoSpeicher.setItem(DEMO_SPEICHER, JSON.stringify(sitzung(ICH[r], r === 'gruender' ? 'aal2' : 'aal1')));
}

function wer(headers: Headers): { uid: string | null; aal: string } {
  const t = (headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  try {
    const p = JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))));
    return { uid: p.sub ?? null, aal: p.aal ?? 'aal1' };
  } catch { return { uid: null, aal: 'aal1' }; }
}

// ---------------------------------------------------------------- Hilfen
class Fehler extends Error {}
const fail = (code: string): never => { throw new Fehler(code); };
const antwort = (daten: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(daten), { status, headers: { 'Content-Type': 'application/json' } });

function istAdmin(uid: string | null) {
  const p = uid ? E(uid) : null;
  return !!p && p.status === 'approved' && ['founder', 'community_admin'].includes(p.community_role);
}
function darf(uid: string | null, recht: string, aal: string) {
  const p = uid ? E(uid) : null;
  if (!p || p.status !== 'approved') return false;
  const ok = p.community_role === 'founder' || (p.community_role === 'moderator' && recht === 'reports.handle') ||
    db.admin_permissions.some((a) => a.user_id === uid && a.permission === recht);
  return ok && (aal === 'aal2' || !['founder', 'community_admin'].includes(p.community_role));
}
const brauche = (uid: string | null, recht: string, aal: string) => {
  if (!uid) fail('nicht_angemeldet');
  const p = E(uid!);
  if (p && ['founder', 'community_admin'].includes(p.community_role) && aal !== 'aal2') fail('zwei_faktor_erforderlich');
  if (!darf(uid, recht, aal)) fail('keine_berechtigung');
};
const mitgliedschaft = (g: string, u: string | null) => db.group_members.find((m) => m.group_id === g && m.user_id === u);
const istLeser = (g: string, u: string | null) => mitgliedschaft(g, u)?.status === 'active';
const gruppe = (id: string) => db.groups.find((g) => g.id === id);
const kategorie = (id: string) => db.group_categories.find((c) => c.id === id);
function protokoll(actor: string | null, action: string, target_type: string, target_id: string, details: Row = {}) {
  db.audit_log.push({ id: neueId(), actor_id: actor, action, target_type, target_id, details, created_at: jetztIso() });
}

// Sichtbarkeit (vereinfachte Nachbildung der Row-Level Security)
function sichtbar(table: string, row: Row, uid: string | null): boolean {
  const admin = istAdmin(uid);
  switch (table) {
    case 'messages':
      if (row.deleted_at) return false;
      if (!istLeser(row.group_id, uid) && !admin) return false;
      return row.status === 'published' || row.author_id === uid || (row.status === 'held' && admin);
    case 'saved_messages': case 'user_settings': return row.user_id === uid;
    case 'admin_permissions': return row.user_id === uid || admin;
    case 'membership_applications': return row.user_id === uid || admin;
    case 'sanctions': return row.user_id === uid || admin;
    case 'profiles': return row.id === uid || admin;
    case 'group_members': return row.user_id === uid || admin || istLeser(row.group_id, uid);
    case 'moderation_cases': case 'security_events': case 'audit_log': case 'invites': case 'announcements': case 'announcement_targets':
    case 'founder_transfers': case 'community_settings': return admin;
    default: return true;
  }
}
function tabelle(name: string, uid: string | null): Row[] {
  if (name === 'member_profiles') {
    return db.profiles.filter((p) => p.status === 'approved').map((p) => ({
      id: p.id, display_name: p.display_name, bio: p.show_bio ? p.bio : null, bundesland: p.show_bundesland ? p.bundesland : null,
      buddy_available: p.buddy_available, community_role: p.community_role,
    }));
  }
  return (db[name] ?? []).filter((r) => sichtbar(name, r, uid));
}

// ---------------------------------------------------------------- PostgREST-Nachbildung
function wertVergleich(a: unknown, b: string): number {
  if (typeof a === 'number') return a - Number(b);
  return String(a).localeCompare(b);
}
function filtern(rows: Row[], params: URLSearchParams): Row[] {
  let out = rows;
  params.forEach((ausdruck, spalte) => {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(spalte)) return;
    let nicht = false; let e = ausdruck;
    if (e.startsWith('not.')) { nicht = true; e = e.slice(4); }
    const punkt = e.indexOf('.');
    const op = e.slice(0, punkt); const wert = e.slice(punkt + 1);
    const test = (r: Row): boolean => {
      const v = r[spalte];
      switch (op) {
        case 'eq': return String(v) === wert;
        case 'neq': return String(v) !== wert;
        case 'lt': return v != null && wertVergleich(v, wert) < 0;
        case 'lte': return v != null && wertVergleich(v, wert) <= 0;
        case 'gt': return v != null && wertVergleich(v, wert) > 0;
        case 'gte': return v != null && wertVergleich(v, wert) >= 0;
        case 'in': return wert.replace(/^\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, '')).includes(String(v));
        case 'is': return wert === 'null' ? v == null : String(v) === wert;
        case 'ilike': case 'like': return new RegExp('^' + wert.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[*%]/g, '.*') + '$', op === 'ilike' ? 'i' : '').test(String(v ?? ''));
        default: return true;
      }
    };
    out = out.filter((r) => test(r) !== nicht);
  });
  return out;
}
function sortieren(rows: Row[], order: string | null): Row[] {
  if (!order) return rows;
  const teile = order.split(',').map((t) => { const [s, richtung] = t.split('.'); return { s, ab: richtung === 'desc' }; });
  return [...rows].sort((a, b) => {
    for (const { s, ab } of teile) {
      const x = a[s]; const y = b[s];
      if (x === y) continue;
      if (x == null) return 1; if (y == null) return -1;
      const c = typeof x === 'number' ? x - y : String(x).localeCompare(String(y));
      return ab ? -c : c;
    }
    return 0;
  });
}
function einbetten(rows: Row[], select: string | null, uid: string | null): Row[] {
  if (!select) return rows;
  const eingebettet = [...select.matchAll(/(\w+)\(([^)]*)\)/g)].map((m) => m[1]);
  if (!eingebettet.length) return rows;
  return rows.map((r) => {
    const neu = { ...r };
    for (const t of eingebettet) {
      const fk = r[`${t.replace(/s$/, '')}_id`];
      neu[t] = tabelle(t, uid).find((x) => x.id === fk) ?? null;
    }
    return neu;
  });
}

async function rest(methode: string, pfad: string, params: URLSearchParams, headers: Headers, body: string | null): Promise<Response> {
  const { uid, aal } = wer(headers);
  const name = pfad.replace(/^\/rest\/v1\//, '');
  const daten = body ? JSON.parse(body) : null;
  if (name.startsWith('rpc/')) {
    const fn = RPC[name.slice(4)];
    if (!fn) return antwort(null);
    try { return antwort((await fn(daten ?? {}, uid, aal)) ?? null); }
    catch (e) { return antwort({ code: 'P0001', message: e instanceof Error ? e.message : String(e), details: null, hint: null }, 400); }
  }
  const einzeln = (headers.get('accept') ?? '').includes('vnd.pgrst.object');
  if (methode === 'GET' || methode === 'HEAD') {
    let rows = sortieren(filtern(tabelle(name, uid), params), params.get('order'));
    const off = Number(params.get('offset') ?? 0); const lim = params.get('limit');
    rows = rows.slice(off, lim ? off + Number(lim) : undefined);
    rows = einbetten(rows, params.get('select'), uid);
    if (einzeln) return rows.length === 1 ? antwort(rows[0]) : antwort({ code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }, 406);
    return antwort(rows);
  }
  const quelle = db[name];
  if (!quelle) return antwort({ message: 'unbekannt' }, 404);
  if (methode === 'PATCH') {
    // Erlaubt sind nur eigene Profil- und Darstellungseinstellungen (wie auf dem echten Server)
    if (!['profiles', 'user_settings'].includes(name)) return antwort({ code: '42501', message: 'permission denied' }, 403);
    const ziele = filtern(quelle, params).filter((r) => (r.id ?? r.user_id) === uid);
    ziele.forEach((r) => Object.assign(r, daten, { updated_at: jetztIso() }));
    return antwort(ziele, (headers.get('prefer') ?? '').includes('return=representation') ? 200 : 204);
  }
  return antwort({ code: '42501', message: 'permission denied' }, 403);
}

// ---------------------------------------------------------------- Serverfunktionen (vereinfacht)
type Rpc = (a: Row, uid: string | null, aal: string) => unknown;
const automatischeAntworten = new Set<string>();
const ANTWORTEN = [
  { von: PERSONEN.kai, text: 'Danke, dass du das teilst! Das kenne ich gut. 💙' },
  { von: PERSONEN.ayse, text: 'Schön, von dir zu lesen. Was hilft dir an solchen Tagen am meisten?' },
  { von: PERSONEN.thomas, text: 'Guter Punkt – ich probiere das diese Woche auch mal aus.' },
];

function regelpruefung(text: string, neu: boolean, inSekunden: number): { score: number; gruende: string[] } {
  let score = 0; const gruende: string[] = [];
  for (const r of db.moderation_rules.filter((x) => x.active)) {
    try {
      if (new RegExp(String(r.pattern).replace(/\\[mM]/g, '\\b'), 'i').test(text)) { score += r.weight; gruende.push(r.category); }
    } catch { /* Muster nicht übertragbar */ }
  }
  if (neu && /https?:\/\/|www\./i.test(text)) { score += 30; gruende.push('link_neues_mitglied'); }
  const doppelt = db.messages.filter((m) => m.body === text && new Date(m.created_at).getTime() > Date.now() - inSekunden * 1000).length;
  if (doppelt >= 2) { score += 40; gruende.push('mehrfach_gleicher_text'); }
  return { score, gruende };
}

function einfuegenNachricht(row: Row) {
  db.messages.push(row);
  sendeAenderung('messages', 'INSERT', row);
}

const RPC: Record<string, Rpc> = {
  public_community_info: () => ({ name: 'Gemeinsam Stark', tagline: 'Dein Netzwerk. Dein Wissen. Deine Gemeinschaft.', registration_mode: 'approval', rules_version: 1 }),
  accept_current_rules: (_a, uid) => { const p = E(uid!); if (p) p.rules_version_accepted = 1; },

  my_groups: (_a, uid) => db.group_members.filter((m) => m.user_id === uid && m.status === 'active').map((m) => {
    const g = gruppe(m.group_id)!;
    const sichtbare = db.messages.filter((x) => x.group_id === g.id && sichtbar('messages', x, uid));
    const letzte = sichtbare.reduce<string | null>((acc, x) => (!acc || x.created_at > acc ? x.created_at : acc), null);
    return {
      group_id: g.id, name: g.name, category: kategorie(g.category_id)?.name, logo_path: g.logo_path ?? MITGELIEFERT[g.name] ?? null, role: m.role,
      unread: sichtbare.filter((x) => x.author_id !== uid && x.created_at > m.last_read_at).length,
      last_message_at: letzte, self_muted: m.self_muted, is_announcement_channel: g.is_announcement_channel, group_status: g.status,
    };
  }).sort((a, b) => String(b.last_message_at ?? '').localeCompare(String(a.last_message_at ?? ''))),

  group_directory: (_a, uid) => db.groups.filter((g) => g.status === 'active' || istAdmin(uid)).map((g) => {
    const k = kategorie(g.category_id)!;
    return {
      id: g.id, name: g.name, short_description: g.short_description, category_id: k.id, category: k.name, category_sort: k.sort,
      is_regional: k.is_regional, access: g.access, status: g.status,
      member_count: db.group_members.filter((m) => m.group_id === g.id && m.status === 'active').length,
      my_status: mitgliedschaft(g.id, uid)?.status ?? null, texts_are_placeholders: g.texts_are_placeholders, logo_path: g.logo_path ?? MITGELIEFERT[g.name] ?? null,
      is_youth_protected: g.is_youth_protected, sort: g.sort,
    };
  }),
  signup_group_choices: () => db.groups.filter((g) => g.status === 'active' && g.access !== 'invite_only' && !g.is_announcement_channel)
    .map((g) => { const k = kategorie(g.category_id)!; return { id: g.id, name: g.name, category: k.name, category_sort: k.sort, access: g.access }; }),
  join_group: (a, uid) => {
    const g = gruppe(a.p_group); if (!g || g.status !== 'active') fail('nicht_gefunden');
    if (g!.access === 'invite_only') fail('nur_mit_einladung');
    const status = g!.access === 'approval' ? 'pending' : 'active';
    const m = mitgliedschaft(a.p_group, uid);
    if (m) Object.assign(m, { status, last_read_at: '1970-01-01T00:00:00Z' });
    else db.group_members.push({ group_id: a.p_group, user_id: uid, role: 'member', status, self_muted: false, notify_level: 'default', last_read_at: '1970-01-01T00:00:00Z', joined_at: jetztIso(), decided_by: null });
    return status;
  },
  leave_group: (a, uid) => {
    const g = gruppe(a.p_group); if (g?.auto_join && g.is_announcement_channel) fail('ankuendigungen_nicht_verlassbar');
    const m = mitgliedschaft(a.p_group, uid); if (m) m.status = 'left';
  },
  mark_group_read: (a, uid) => { const m = mitgliedschaft(a.p_group, uid); if (m) m.last_read_at = jetztIso(); },
  set_group_notifications: (a, uid) => { const m = mitgliedschaft(a.p_group, uid); if (m) Object.assign(m, { notify_level: a.p_level, self_muted: a.p_muted }); },
  my_join_requests: (_a, uid) => (istAdmin(uid) ? db.group_members.filter((m) => m.status === 'pending') : []).map((m) => ({
    group_id: m.group_id, group_name: gruppe(m.group_id)?.name, user_id: m.user_id, display_name: E(m.user_id)?.display_name, requested_at: m.joined_at,
  })),
  decide_join_request: (a, uid, aal) => {
    brauche(uid, 'groups.manage', aal);
    const m = mitgliedschaft(a.p_group, a.p_user); if (m) { m.status = a.p_approve ? 'active' : 'rejected'; m.decided_by = uid; }
  },

  send_message: (a, uid) => {
    const p = E(uid!); if (!p || p.status !== 'approved') fail('nicht_freigeschaltet');
    const g = gruppe(a.p_group)!;
    if (!istLeser(g.id, uid)) fail('kein_gruppenmitglied');
    if (g.is_announcement_channel && !istAdmin(uid)) fail('nur_admins_duerfen_schreiben');
    const text = String(a.p_body ?? '').trim();
    if (!text) fail('leere_nachricht');
    const kurz = db.messages.filter((m) => m.author_id === uid && new Date(m.created_at).getTime() > Date.now() - 60000).length;
    if (kurz >= 8) fail('zu_schnell');
    const { score, gruende } = regelpruefung(text, p!.community_role === 'new_member', 600);
    const status = score >= 60 || gruende.includes('link_neues_mitglied') ? 'held' : 'published';
    const row: Row = {
      id: neueId(), group_id: g.id, author_id: uid, kind: 'text', title: null, body: text, reply_to: a.p_reply_to ?? null, status,
      is_official: false, important: false, announcement_id: null, pinned: false, moderation_score: score, moderation_reasons: gruende,
      content_hash: null, created_at: jetztIso(), edited_at: null, deleted_at: null,
    };
    einfuegenNachricht(row);
    if (status === 'held') {
      db.moderation_cases.push({ id: neueId(), kind: 'beitrag_zurueckgehalten', status: 'open', severity: score >= 60 ? 'high' : 'low', group_id: g.id, message_id: row.id, subject_user_id: uid, report_id: null, application_id: null, summary: `Automatisch zurückgehalten: ${gruende.join(', ')}`, created_at: jetztIso(), resolved_by: null, resolved_at: null, resolution: null });
      return [{ message_id: row.id, status, notice: 'Dein Beitrag wird kurz von der Moderation geprüft und danach freigegeben.' }];
    }
    // Demo: eine erfundene Person antwortet einmal pro Gruppe – zeigt die Live-Übertragung
    if (!g.is_announcement_channel && !automatischeAntworten.has(g.id)) {
      automatischeAntworten.add(g.id);
      const a2 = ANTWORTEN[automatischeAntworten.size % ANTWORTEN.length];
      if (!istLeser(g.id, a2.von)) db.group_members.push({ group_id: g.id, user_id: a2.von, role: 'member', status: 'active', self_muted: false, notify_level: 'default', last_read_at: jetztIso(), joined_at: jetztIso(), decided_by: null });
      setTimeout(() => einfuegenNachricht({ ...row, id: neueId(), author_id: a2.von, body: a2.text, reply_to: row.id, moderation_score: 0, moderation_reasons: [], created_at: jetztIso() }), 3500);
    }
    return [{ message_id: row.id, status, notice: null }];
  },
  edit_message: (a, uid) => {
    const m = db.messages.find((x) => x.id === a.p_message); if (!m || m.author_id !== uid) fail('keine_berechtigung');
    Object.assign(m!, { body: a.p_body, edited_at: jetztIso() }); sendeAenderung('messages', 'UPDATE', m!); return m!.status;
  },
  delete_own_message: (a, uid) => {
    const m = db.messages.find((x) => x.id === a.p_message); if (!m || m.author_id !== uid) fail('keine_berechtigung');
    Object.assign(m!, { body: null, deleted_at: jetztIso() }); sendeAenderung('messages', 'UPDATE', m!);
  },
  toggle_reaction: (a, uid) => {
    const i = db.message_reactions.findIndex((r) => r.message_id === a.p_message && r.user_id === uid && r.emoji === a.p_emoji);
    if (i >= 0) { const [alt] = db.message_reactions.splice(i, 1); sendeAenderung('message_reactions', 'DELETE', null, alt); return false; }
    const r = { message_id: a.p_message, user_id: uid, emoji: a.p_emoji, created_at: jetztIso() };
    db.message_reactions.push(r); sendeAenderung('message_reactions', 'INSERT', r); return true;
  },
  toggle_saved: (a, uid) => {
    const i = db.saved_messages.findIndex((r) => r.message_id === a.p_message && r.user_id === uid);
    if (i >= 0) { db.saved_messages.splice(i, 1); return false; }
    db.saved_messages.push({ user_id: uid, message_id: a.p_message, created_at: jetztIso() }); return true;
  },
  pin_message: (a, uid, aal) => {
    const m = db.messages.find((x) => x.id === a.p_message)!;
    const rolle = mitgliedschaft(m.group_id, uid)?.role;
    if (!(rolle === 'group_admin' || rolle === 'moderator' || darf(uid, 'groups.manage', aal))) fail('keine_berechtigung');
    m.pinned = a.p_pinned; sendeAenderung('messages', 'UPDATE', m);
  },
  report_message: (a, uid) => {
    const r = { id: neueId(), reporter_id: uid, message_id: a.p_message, reason: a.p_reason, note: a.p_note, status: 'open', created_at: jetztIso() };
    db.reports.push(r);
    const m = db.messages.find((x) => x.id === a.p_message);
    db.moderation_cases.push({ id: neueId(), kind: 'meldung', status: 'open', severity: 'medium', group_id: m?.group_id, message_id: a.p_message, subject_user_id: m?.author_id, report_id: r.id, application_id: null, summary: `Meldung: ${a.p_reason}`, created_at: jetztIso(), resolved_by: null, resolved_at: null, resolution: null });
    return r.id;
  },
  search_content: (a, uid) => {
    const q = String(a.p_query ?? '').trim().toLowerCase(); if (q.length < 2) return [];
    const woerter = q.split(/\s+/);
    return db.messages.filter((m) => sichtbar('messages', m, uid) && m.status === 'published' && (!a.p_group || m.group_id === a.p_group)
      && woerter.every((w) => `${m.title ?? ''} ${m.body ?? ''}`.toLowerCase().includes(w)))
      .sort((x, y) => y.created_at.localeCompare(x.created_at)).slice(0, a.p_limit ?? 30)
      .map((m) => {
        const text = String(m.body); const i = text.toLowerCase().indexOf(woerter[0]);
        const snippet = (i > 40 ? '…' : '') + text.slice(Math.max(0, i - 40), i) + '«' + text.slice(i, i + woerter[0].length) + '»' + text.slice(i + woerter[0].length, i + 120);
        return { kind: 'nachricht', id: m.id, group_id: m.group_id, group_name: gruppe(m.group_id)?.name, title: m.title, snippet, created_at: m.created_at, is_official: m.is_official, rank: 1 };
      });
  },

  // Aufnahme
  submit_application: (a, uid) => {
    if (a.p_honeypot) fail('ungueltige_eingabe');
    if (!a.p_rules_accepted) fail('regeln_nicht_akzeptiert');
    if (!a.p_adult) fail('mindestalter_nicht_bestaetigt');
    if (!a.p_health_consent) fail('einwilligung_gesundheit_fehlt');
    const id = neueId();
    db.membership_applications.push({ id, user_id: uid, preferred_name: a.p_preferred_name, heard_from: a.p_heard_from, motivation: a.p_motivation, interests: a.p_interests ?? [], requested_groups: a.p_requested_groups ?? [], rules_version: 1, invite_id: null, status: 'pending', suspicion_score: 0, suspicion_reasons: [], admin_question: null, applicant_answer: null, decided_by: null, decided_at: null, decision_note: null, created_at: jetztIso(), updated_at: jetztIso() });
    const p = E(uid!); if (p) Object.assign(p, { display_name: a.p_preferred_name, rules_version_accepted: 1 });
    // Demo: nach kurzer Zeit „schaltet die Verwaltung frei“
    setTimeout(() => {
      const ap = db.membership_applications.find((x) => x.id === id);
      if (ap && ap.status === 'pending') { ap.status = 'approved'; aufnehmen(ap); }
    }, 8000);
    return id;
  },
  answer_application_question: (a, uid) => {
    const ap = db.membership_applications.find((x) => x.user_id === uid && x.status === 'needs_info');
    if (ap) Object.assign(ap, { applicant_answer: a.p_answer, status: 'pending' });
  },
  admin_list_applications: (a, uid, aal) => {
    brauche(uid, 'members.approve', aal);
    const offen = ['pending', 'needs_info', 'suspicious'];
    return db.membership_applications.filter((x) => (a.p_status ?? 'open') === 'open' ? offen.includes(x.status) : x.status === a.p_status)
      .map((x) => ({ ...x, email: `${x.user_id.slice(-3)}@demo.invalid`, email_confirmed: true, invited: false }));
  },
  decide_application: (a, uid, aal) => {
    brauche(uid, 'members.approve', aal);
    const ap = db.membership_applications.find((x) => x.id === a.p_application); if (!ap) fail('nicht_gefunden');
    if (a.p_decision === 'approve') { ap!.status = 'approved'; aufnehmen(ap!); }
    else if (a.p_decision === 'reject') { ap!.status = 'rejected'; const p = E(ap!.user_id); if (p) p.status = 'rejected'; }
    else if (a.p_decision === 'ask') { Object.assign(ap!, { status: 'needs_info', admin_question: a.p_note }); }
    Object.assign(ap!, { decided_by: uid, decided_at: jetztIso(), decision_note: a.p_note ?? null });
    protokoll(uid, `antrag_${a.p_decision}`, 'application', ap!.id);
  },

  // Ankündigungen
  resolve_announcement_targets: (a, uid, aal) => { brauche(uid, 'announcements.publish', aal); return ziele(a.p_spec ?? {}); },
  save_announcement: (a, uid, aal) => {
    brauche(uid, 'announcements.publish', aal);
    let an = db.announcements.find((x) => x.id === a.p_id);
    if (!an) {
      an = { id: neueId(), author_id: uid, status: 'draft', created_at: jetztIso(), published_at: null, withdrawn_at: null };
      db.announcements.push(an);
    }
    Object.assign(an, { title: a.p_title, body: a.p_body, important: a.p_important, pin: a.p_pin, target_spec: a.p_targets ?? an.target_spec, scheduled_at: a.p_scheduled_at ?? null, updated_at: jetztIso() });
    if (an.status === 'published') {
      db.messages.filter((m) => m.announcement_id === an!.id).forEach((m) => { Object.assign(m, { title: an!.title, body: an!.body, important: an!.important, edited_at: jetztIso() }); sendeAenderung('messages', 'UPDATE', m); });
    }
    return an.id;
  },
  publish_announcement: (a, uid, aal) => {
    brauche(uid, 'announcements.publish', aal);
    const an = db.announcements.find((x) => x.id === a.p_id); if (!an) fail('nicht_gefunden');
    if (!['draft', 'scheduled'].includes(an!.status)) fail('bereits_veroeffentlicht');
    const z = ziele(an!.target_spec ?? {}); if (!z.length) fail('keine_zielgruppen');
    if (an!.scheduled_at && an!.scheduled_at > jetztIso()) {
      an!.status = 'scheduled';
      setTimeout(() => { if (an!.status === 'scheduled') veroeffentlichen(an!); }, Math.min(new Date(an!.scheduled_at).getTime() - Date.now(), 2 ** 31 - 1));
      return 0;
    }
    return veroeffentlichen(an!);
  },
  withdraw_announcement: (a, uid, aal) => {
    brauche(uid, 'announcements.publish', aal);
    const an = db.announcements.find((x) => x.id === a.p_id); if (!an) fail('nicht_gefunden');
    Object.assign(an!, { status: 'withdrawn', withdrawn_at: jetztIso() });
    db.messages.filter((m) => m.announcement_id === an!.id).forEach((m) => { m.status = 'removed'; m.deleted_at = jetztIso(); sendeAenderung('messages', 'UPDATE', m); });
    db.announcement_targets.filter((t) => t.announcement_id === an!.id).forEach((t) => { t.status = 'withdrawn'; });
  },

  // Verwaltung
  admin_dashboard_stats: (_a, uid, aal) => {
    if (aal !== 'aal2') fail('zwei_faktor_erforderlich');
    if (!istAdmin(uid)) fail('keine_berechtigung');
    const woche = new Date(Date.now() - 7 * 86400000).toISOString();
    return {
      registriert: db.profiles.length, freigeschaltet: db.profiles.filter((p) => p.status === 'approved').length,
      ausstehend: db.membership_applications.filter((x) => ['pending', 'needs_info'].includes(x.status)).length,
      verdaechtig: db.membership_applications.filter((x) => x.status === 'suspicious').length,
      gesperrt: db.profiles.filter((p) => p.status === 'banned').length, aktive_gruppen: db.groups.filter((g) => g.status === 'active').length,
      offene_faelle: db.moderation_cases.filter((c) => ['open', 'in_progress'].includes(c.status)).length,
      zurueckgehalten: db.messages.filter((m) => m.status === 'held' && !m.deleted_at).length,
      offene_meldungen: db.reports.filter((r) => r.status === 'open').length,
      nachrichten_7_tage: db.messages.filter((m) => m.created_at > woche).length,
      sicherheitswarnungen_7_tage: db.security_events.filter((e) => e.severity !== 'info' && e.created_at > woche).length,
    };
  },
  admin_list_members: (a, uid, aal) => {
    brauche(uid, 'members.approve', aal);
    const q = String(a.p_search ?? '').toLowerCase();
    return db.profiles.filter((p) => (!q || p.display_name.toLowerCase().includes(q)) && (!a.p_status || p.status === a.p_status)).map((p) => ({
      id: p.id, display_name: p.display_name, status: p.status, community_role: p.community_role, created_at: p.created_at, approved_at: p.approved_at,
      permissions: db.admin_permissions.filter((x) => x.user_id === p.id).map((x) => x.permission),
      group_count: db.group_members.filter((m) => m.user_id === p.id && m.status === 'active').length,
    }));
  },
  set_community_role: (a, uid, aal) => {
    if (E(uid!)?.community_role !== 'founder') fail('nur_gruender'); if (aal !== 'aal2') fail('zwei_faktor_erforderlich');
    if (a.p_role === 'founder') fail('gruender_nur_per_uebertragung');
    const p = E(a.p_user); if (p) p.community_role = a.p_role; protokoll(uid, 'rolle_geaendert', 'profile', a.p_user, { rolle: a.p_role });
  },
  set_permission: (a, uid, aal) => {
    if (E(uid!)?.community_role !== 'founder') fail('nur_gruender'); if (aal !== 'aal2') fail('zwei_faktor_erforderlich');
    db.admin_permissions = db.admin_permissions.filter((x) => !(x.user_id === a.p_user && x.permission === a.p_perm));
    if (a.p_grant) db.admin_permissions.push({ user_id: a.p_user, permission: a.p_perm, granted_by: uid, granted_at: jetztIso() });
    protokoll(uid, a.p_grant ? 'recht_vergeben' : 'recht_entzogen', 'profile', a.p_user, { recht: a.p_perm });
  },
  set_group_role: (a, uid, aal) => { brauche(uid, 'groups.manage', aal); const m = mitgliedschaft(a.p_group, a.p_user); if (m) m.role = a.p_role; },
  admin_save_group: (a, uid, aal) => {
    brauche(uid, 'groups.manage', aal);
    const p = a.p ?? {}; let g = db.groups.find((x) => x.id === p.id);
    if (!g) { g = { id: neueId(), created_at: jetztIso(), texts_are_placeholders: false, is_youth_protected: false, sort: 999, auto_join: false, is_announcement_channel: false }; db.groups.push(g); }
    Object.assign(g, p, { id: g.id, updated_at: jetztIso() }); return g.id;
  },
  update_group_texts: (a, uid, aal) => {
    brauche(uid, 'groups.manage', aal);
    const g = gruppe(a.p_group); if (g) Object.assign(g, { short_description: a.p_short, info_text: a.p_info, rules: a.p_rules, texts_are_placeholders: false });
  },
  admin_save_category: (a, uid, aal) => {
    brauche(uid, 'groups.manage', aal);
    let k = db.group_categories.find((x) => x.id === a.p_id);
    if (!k) { k = { id: neueId(), code: 'X', created_at: jetztIso() }; db.group_categories.push(k); }
    Object.assign(k, { name: a.p_name, description: a.p_description, sort: a.p_sort, is_regional: a.p_regional }); return k.id;
  },
  admin_merge_groups: () => fail('in_der_demo_nicht_verfuegbar'),
  admin_update_settings: (a, uid, aal) => { brauche(uid, 'settings.manage', aal); Object.assign(db.community_settings[0], a.p ?? {}); },
  admin_save_legal: (a, uid, aal) => {
    brauche(uid, 'settings.manage', aal);
    const d = db.legal_documents.find((x) => x.key === a.p_key); if (d) Object.assign(d, { title: a.p_title, body: a.p_body, version: d.version + 1, updated_at: jetztIso() });
  },
  create_invite: (a, uid, aal) => {
    brauche(uid, 'invites.create', aal);
    const token = `demo-${Math.random().toString(36).slice(2, 10)}`;
    db.invites.unshift({ id: neueId(), token_hash: 'demo', note: a.p_note, max_uses: a.p_max_uses ?? 1, uses: 0, expires_at: new Date(Date.now() + (a.p_hours ?? 168) * 3600000).toISOString(), revoked_at: null, created_by: uid, created_at: jetztIso() });
    return token;
  },
  revoke_invite: (a, uid, aal) => { brauche(uid, 'invites.create', aal); const i = db.invites.find((x) => x.id === a.p_invite); if (i) i.revoked_at = jetztIso(); },

  // Moderation
  moderate_message: (a, uid, aal) => {
    const m = db.messages.find((x) => x.id === a.p_message); if (!m) fail('nicht_gefunden');
    const rolle = mitgliedschaft(m!.group_id, uid)?.role;
    if (!(rolle === 'moderator' || rolle === 'group_admin' || darf(uid, 'reports.handle', aal))) fail('keine_berechtigung');
    if (a.p_action === 'approve') m!.status = 'published';
    if (a.p_action === 'remove') { m!.status = 'removed'; m!.deleted_at = jetztIso(); }
    db.moderation_cases.filter((c) => c.message_id === m!.id && c.status === 'open').forEach((c) => Object.assign(c, { status: 'resolved', resolved_by: uid, resolved_at: jetztIso(), resolution: a.p_action }));
    sendeAenderung('messages', m!.status === 'published' ? 'INSERT' : 'UPDATE', m!);
    protokoll(uid, `beitrag_${a.p_action}`, 'message', m!.id);
  },
  resolve_case: (a, uid, aal) => {
    brauche(uid, 'reports.handle', aal);
    const c = db.moderation_cases.find((x) => x.id === a.p_case); if (c) Object.assign(c, { status: a.p_status, resolution: a.p_resolution, resolved_by: uid, resolved_at: jetztIso() });
  },
  issue_sanction: (a, uid, aal) => {
    brauche(uid, 'members.ban', aal);
    const id = neueId();
    db.sanctions.push({ id, user_id: a.p_user, type: a.p_type, group_id: a.p_group, reason: a.p_reason, issued_by: uid, starts_at: jetztIso(), ends_at: a.p_hours ? new Date(Date.now() + a.p_hours * 3600000).toISOString() : null, lifted_by: null, lifted_at: null, lift_reason: null });
    if (a.p_type === 'community_ban') { const p = E(a.p_user); if (p) p.status = 'banned'; }
    protokoll(uid, 'sanktion', 'profile', a.p_user, { art: a.p_type }); return id;
  },
  lift_sanction: (a, uid, aal) => {
    brauche(uid, 'members.ban', aal);
    const s = db.sanctions.find((x) => x.id === a.p_sanction); if (s) Object.assign(s, { lifted_at: jetztIso(), lifted_by: uid, lift_reason: a.p_reason });
  },
  request_review: () => neueId(),

  // Gründer-Übertragung, Konto
  initiate_founder_transfer: () => fail('in_der_demo_nicht_verfuegbar'),
  cancel_founder_transfer: () => null,
  accept_founder_transfer: () => fail('in_der_demo_nicht_verfuegbar'),
  export_my_data: (_a, uid) => ({
    hinweis: 'DEMO – erfundene Daten', exportiert_am: jetztIso(), profil: E(uid!),
    einstellungen: db.user_settings.find((s) => s.user_id === uid),
    gruppen: db.group_members.filter((m) => m.user_id === uid).map((m) => ({ gruppe: gruppe(m.group_id)?.name, status: m.status, seit: m.joined_at })),
    nachrichten: db.messages.filter((m) => m.author_id === uid).map((m) => ({ gruppe: gruppe(m.group_id)?.name, text: m.body, zeit: m.created_at, status: m.status })),
  }),
};

function aufnehmen(ap: Row) {
  const p = E(ap.user_id); if (!p) return;
  Object.assign(p, { status: 'approved', community_role: 'new_member', approved_at: jetztIso() });
  const gruppen = new Set<string>([...db.groups.filter((g) => g.auto_join && g.status === 'active').map((g) => g.id), ...(ap.requested_groups ?? [])]);
  gruppen.forEach((g) => { if (!mitgliedschaft(g, p.id)) db.group_members.push({ group_id: g, user_id: p.id, role: 'member', status: 'active', self_muted: false, notify_level: 'default', last_read_at: '1970-01-01T00:00:00Z', joined_at: jetztIso(), decided_by: null }); });
}

function ziele(spec: Row): Row[] {
  const erg = new Map<string, Row>();
  const add = (g: Row, grund: string) => { if (!erg.has(g.id)) erg.set(g.id, { group_id: g.id, group_name: g.name, category: kategorie(g.category_id)?.name, reason: grund }); };
  const aktiv = db.groups.filter((g) => g.status === 'active' && !g.is_youth_protected);
  aktiv.filter((g) => (spec.groups ?? []).includes(g.id)).forEach((g) => add(g, 'einzeln ausgewählt'));
  if (spec.announcement_channel) aktiv.filter((g) => g.is_announcement_channel).forEach((g) => add(g, 'Ankündigungsgruppe'));
  if (spec.all) aktiv.filter((g) => g.announcement_receive === 'all').forEach((g) => add(g, 'alle Gruppen'));
  if (spec.regional) aktiv.filter((g) => kategorie(g.category_id)?.is_regional && g.announcement_receive === 'all').forEach((g) => add(g, 'alle regionalen Gruppen'));
  aktiv.filter((g) => (spec.categories ?? []).includes(g.category_id) && g.announcement_receive === 'all').forEach((g) => add(g, 'Kategorie'));
  return [...erg.values()];
}
function veroeffentlichen(an: Row): number {
  let n = 0;
  for (const z of ziele(an.target_spec ?? {})) {
    if (db.announcement_targets.some((t) => t.announcement_id === an.id && t.group_id === z.group_id)) continue;
    const m: Row = { id: neueId(), group_id: z.group_id, author_id: an.author_id, kind: 'announcement', title: an.title, body: an.body, reply_to: null, status: 'published', is_official: true, important: an.important, announcement_id: an.id, pinned: an.pin, moderation_score: 0, moderation_reasons: [], content_hash: null, created_at: jetztIso(), edited_at: null, deleted_at: null };
    einfuegenNachricht(m);
    db.announcement_targets.push({ announcement_id: an.id, group_id: z.group_id, message_id: m.id, status: 'published', published_at: jetztIso() });
    n += 1;
  }
  Object.assign(an, { status: 'published', published_at: jetztIso() });
  return n;
}

// ---------------------------------------------------------------- Anmeldung (Auth)
function auth(methode: string, pfad: string, params: URLSearchParams, headers: Headers, body: string | null): Response {
  const daten = body ? JSON.parse(body) : {};
  const { uid, aal } = wer(headers);
  if (pfad === '/auth/v1/token') {
    if (params.get('grant_type') === 'refresh_token') {
      const [, u, l] = String(daten.refresh_token ?? '').split(':');
      return u ? antwort(sitzung(u, l === 'aal2' ? 'aal2' : 'aal1')) : antwort({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' }, 400);
    }
    // Anmeldung: jede Eingabe führt in der Demo zum Mitgliedskonto
    setzeDemoRolle('mitglied');
    return antwort(sitzung(ICH.mitglied, 'aal1'));
  }
  if (pfad === '/auth/v1/signup') return antwort({ ...nutzer(neueId()), identities: [{}], confirmation_sent_at: jetztIso() });
  if (pfad === '/auth/v1/otp' || pfad === '/auth/v1/recover' || pfad === '/auth/v1/resend') return antwort({});
  if (pfad === '/auth/v1/logout') { setzeDemoRolle('abgemeldet'); return antwort(null, 204); }
  if (pfad === '/auth/v1/user') return uid ? antwort(nutzer(uid)) : antwort({ message: 'not logged in' }, 401);
  const faktor = pfad.match(/^\/auth\/v1\/factors(?:\/([^/]+)\/(challenge|verify))?$/);
  if (faktor && uid) {
    if (!faktor[1] && methode === 'POST') {
      const f = { id: neueId(), factor_type: 'totp', status: 'unverified', friendly_name: daten.friendly_name ?? 'Authenticator-App', created_at: jetztIso(), updated_at: jetztIso() };
      faktoren[uid] = [...(faktoren[uid] ?? []), f];
      const qr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#fff"/><text x="60" y="55" font-size="12" text-anchor="middle" font-family="sans-serif">DEMO</text><text x="60" y="72" font-size="9" text-anchor="middle" font-family="sans-serif">kein echter Code</text></svg>`;
      return antwort({ id: f.id, type: 'totp', friendly_name: f.friendly_name, totp: { qr_code: `data:image/svg+xml;utf-8,${encodeURIComponent(qr)}`, secret: 'DEMODEMODEMODEMO', uri: 'otpauth://totp/demo' } });
    }
    if (faktor[2] === 'challenge') return antwort({ id: neueId(), type: 'totp', expires_at: Math.floor(Date.now() / 1000) + 300 });
    if (faktor[2] === 'verify') {
      if (!/^\d{6}$/.test(String(daten.code ?? ''))) return antwort({ code: 'mfa_verification_failed', message: 'Invalid TOTP code entered' }, 422);
      (faktoren[uid] ?? []).forEach((f) => { if (f.id === faktor[1]) f.status = 'verified'; });
      return antwort(sitzung(uid, 'aal2'));
    }
  }
  void aal;
  return antwort({});
}

// ---------------------------------------------------------------- Einstieg
export async function demoFetch(eingabe: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const anfrage = eingabe instanceof Request ? eingabe : null;
  const url = new URL(anfrage ? anfrage.url : String(eingabe));
  const methode = (init?.method ?? anfrage?.method ?? 'GET').toUpperCase();
  const headers = new Headers(init?.headers ?? anfrage?.headers);
  const body = init?.body != null ? String(init.body) : anfrage ? await anfrage.text() || null : null;
  await new Promise((r) => setTimeout(r, 60)); // etwas Netzwerkgefühl
  try {
    if (url.pathname.startsWith('/auth/v1/')) return auth(methode, url.pathname, url.searchParams, headers, body);
    if (url.pathname.startsWith('/rest/v1/')) return await rest(methode, url.pathname, url.searchParams, headers, body);
    if (url.pathname.startsWith('/functions/v1/konto-loeschen')) {
      return antwort({ message: 'In der Demo wird kein Konto gelöscht. Auf dem echten Server wird das Konto hier endgültig entfernt.' }, 409);
    }
    if (url.pathname.startsWith('/storage/v1/')) return antwort({ message: 'In der Demo gibt es keine hochgeladenen Dateien.' }, 400);
  } catch (e) {
    return antwort({ message: e instanceof Error ? e.message : 'Fehler' }, 500);
  }
  return antwort({ message: 'nicht gefunden' }, 404);
}
