// Demo-Daten: ausschließlich ERFUNDENE Personen und Inhalte. Keine echten Mitglieder, keine echten Gesundheitsdaten.
// Stammdaten (Kategorien, 46 Gruppen mit Platzhaltertexten, Prüfregeln, Rechtstext-Entwürfe) stammen aus supabase/seed.sql.
import stamm from './stammdaten.json';

export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const ICH = {
  gruender: 'd0000000-0000-4000-8000-000000000001',
  mitglied: 'd0000000-0000-4000-8000-000000000002',
  neu: 'd0000000-0000-4000-8000-000000000003',
} as const;

const P = (n: number) => `d0000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
export const PERSONEN = {
  kai: P(1), ayse: P(2), thomas: P(3), lena: P(4), jonas: P(5), maria: P(6), petra: P(7), werner: P(8), bot: P(9), nina: P(10),
};

const jetzt = Date.now();
export const vor = (min: number) => new Date(jetzt - min * 60000).toISOString();

let zaehler = 0;
export function neueId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  zaehler += 1;
  return `d1000000-0000-4000-8000-${String(zaehler).padStart(12, '0')}`;
}

function profil(id: string, name: string, rolle: string, extra: Row = {}): Row {
  return {
    id, display_name: name, status: 'approved', community_role: rolle, bio: null, bundesland: null, interests: [],
    avatar_path: null, show_bio: false, show_bundesland: false, show_online: false, show_read_receipts: false,
    allow_contact_requests: false, buddy_available: false, rules_version_accepted: 1, approved_at: vor(40000),
    approved_by: ICH.gruender, created_at: vor(50000), updated_at: vor(1000), ...extra,
  };
}

export function erzeugeDatenbank(): Record<string, Row[]> {
  const db: Record<string, Row[]> = {};
  const s = stamm as unknown as Record<string, Row[]>;
  db.group_categories = s.group_categories.map((r) => ({ ...r }));
  db.groups = s.groups.map((r) => ({ ...r }));
  db.legal_documents = s.legal_documents.map((r) => ({ ...r }));
  db.moderation_rules = s.moderation_rules.map((r) => ({ ...r }));
  db.community_settings = s.community_settings.map((r) => ({ ...r, community_name: 'Gemeinsam Stark' }));
  const gid = (name: string) => db.groups.find((g) => g.name === name)!.id as string;

  db.profiles = [
    profil(ICH.gruender, 'Gründer (Demo)', 'founder', { bundesland: 'Nordrhein-Westfalen' }),
    profil(ICH.mitglied, 'Sonja (Demo)', 'member', { bundesland: 'Nordrhein-Westfalen', show_bundesland: true, bio: 'Seit 2022 mit Long Covid, lerne gerade Pacing.', show_bio: true }),
    profil(ICH.neu, 'Neu hier (Demo)', 'new_member', { status: 'pending', approved_at: null, rules_version_accepted: null }),
    profil(PERSONEN.kai, 'Kai (Demo)', 'member'),
    profil(PERSONEN.ayse, 'Ayşe (Demo)', 'member'),
    profil(PERSONEN.thomas, 'Thomas (Demo)', 'member'),
    profil(PERSONEN.lena, 'Lena (Demo)', 'member'),
    profil(PERSONEN.jonas, 'Jonas (Demo)', 'new_member'),
    profil(PERSONEN.maria, 'Maria (Demo)', 'moderator'),
    profil(PERSONEN.petra, 'Petra (Demo)', 'community_admin'),
    profil(PERSONEN.werner, 'Werner (Demo)', 'member'),
    profil(PERSONEN.bot, 'Kursraketen-Profi (Demo)', 'new_member', { status: 'suspicious', approved_at: null }),
    profil(PERSONEN.nina, 'Nina (Demo)', 'new_member', { status: 'pending', approved_at: null }),
  ];
  db.user_settings = db.profiles.map((p) => ({
    user_id: p.id, theme: 'system', font_scale: 1, energy_mode: false, reduced_stimuli: false, high_contrast: false,
    notify_level: 'mentions', quiet_from: null, quiet_to: null, lockscreen_preview: false, digest: 'none', home_layout: [], updated_at: vor(100),
  }));
  db.admin_permissions = [
    ...['members.approve', 'announcements.publish', 'groups.manage', 'security.view', 'reports.handle'].map((permission) => ({ user_id: PERSONEN.petra, permission, granted_by: ICH.gruender, granted_at: vor(30000) })),
    { user_id: PERSONEN.maria, permission: 'reports.handle', granted_by: ICH.gruender, granted_at: vor(30000) },
  ];

  // Mitgliedschaften
  db.group_members = [];
  const mitglied = (g: string, u: string, role = 'member', status = 'active') =>
    db.group_members.push({ group_id: gid(g), user_id: u, role, status, self_muted: false, notify_level: 'default', last_read_at: vor(200), joined_at: vor(30000), decided_by: null });
  for (const g of db.groups) {
    if (g.status === 'active' && !g.is_youth_protected) {
      db.group_members.push({ group_id: g.id, user_id: ICH.gruender, role: 'group_admin', status: 'active', self_muted: false, notify_level: 'default', last_read_at: vor(5), joined_at: vor(40000), decided_by: null });
    }
  }
  const sonja = ['Ankündigungen', 'Gemeinsam Stark', 'Vorstellungsrunde', 'Pacing', 'Myalgische Enzephalomyelitis – ME/CFS', 'Besser essen – besser leben!', 'Rentenversicherung', 'Gemeinsam Stark NRW'];
  sonja.forEach((g) => mitglied(g, ICH.mitglied));
  const andere: [string, string[]][] = [
    [PERSONEN.kai, ['Ankündigungen', 'Gemeinsam Stark', 'Pacing', 'Myalgische Enzephalomyelitis – ME/CFS', 'Gemeinsam Stark NRW']],
    [PERSONEN.ayse, ['Ankündigungen', 'Gemeinsam Stark', 'Vorstellungsrunde', 'Pacing', 'Besser essen – besser leben!', 'Angehörige']],
    [PERSONEN.thomas, ['Ankündigungen', 'Gemeinsam Stark', 'Rentenversicherung', 'Pflegegrad', 'Gemeinsam Stark NRW']],
    [PERSONEN.lena, ['Ankündigungen', 'Gemeinsam Stark', 'Vorstellungsrunde', 'Myalgische Enzephalomyelitis – ME/CFS', 'NextGen Warriors – für junge Betroffene']],
    [PERSONEN.jonas, ['Ankündigungen', 'Gemeinsam Stark', 'Vorstellungsrunde', 'Pacing']],
    [PERSONEN.maria, ['Ankündigungen', 'Gemeinsam Stark', 'Vorstellungsrunde', 'Pacing', 'Angehörige']],
    [PERSONEN.petra, ['Ankündigungen', 'Gemeinsam Stark', 'Vorstellungsrunde']],
    [PERSONEN.werner, ['Ankündigungen', 'Gemeinsam Stark', 'Rentenversicherung', 'Pflegegrad']],
  ];
  andere.forEach(([u, gs]) => gs.forEach((g) => mitglied(g, u)));
  db.group_members.find((m) => m.user_id === PERSONEN.maria && m.group_id === gid('Pacing'))!.role = 'moderator';
  // Beitrittsanfrage (Demo)
  mitglied('Psychische Begleitung', PERSONEN.werner, 'member', 'pending');

  // Nachrichten
  db.messages = [];
  const n = (g: string, autor: string, body: string, min: number, extra: Row = {}) => {
    const row: Row = {
      id: neueId(), group_id: gid(g), author_id: autor, kind: 'text', title: null, body, reply_to: null, status: 'published',
      is_official: false, important: false, announcement_id: null, pinned: false, moderation_score: 0, moderation_reasons: [],
      content_hash: null, created_at: vor(min), edited_at: null, deleted_at: null, ...extra,
    };
    db.messages.push(row);
    return row;
  };
  db.announcements = [];
  db.announcement_targets = [];
  const ank = (titel: string, text: string, gruppen: string[], min: number, wichtig = false, anheften = false) => {
    const a: Row = { id: neueId(), author_id: ICH.gruender, title: titel, body: text, important: wichtig, pin: anheften,
      target_spec: { groups: gruppen.map(gid) }, status: 'published', scheduled_at: null, published_at: vor(min), withdrawn_at: null, created_at: vor(min + 5), updated_at: vor(min) };
    db.announcements.push(a);
    for (const g of gruppen) {
      const m = n(g, ICH.gruender, text, min, { kind: 'announcement', title: titel, is_official: true, important: wichtig, pinned: anheften, announcement_id: a.id });
      db.announcement_targets.push({ announcement_id: a.id, group_id: gid(g), message_id: m.id, status: 'published', published_at: vor(min) });
    }
  };
  ank('Willkommen in der Demo von Gemeinsam Stark!',
    'Hier kannst du alles gefahrlos ausprobieren: Gruppen öffnen, schreiben, reagieren, suchen, den Energiesparmodus testen. Alle Personen und Beiträge sind erfunden, nichts wird gespeichert.',
    ['Ankündigungen', 'Gemeinsam Stark'], 30, true, true);
  ank('Online-Treffen „Pacing im Alltag“',
    'Donnerstag, 18:00 Uhr – kurzes Online-Treffen mit Pausen. Kamera freiwillig, Zuhören ist völlig in Ordnung. (Beispieltermin)',
    ['Ankündigungen', 'Pacing', 'Myalgische Enzephalomyelitis – ME/CFS'], 1500, false, true);

  const p1 = n('Pacing', PERSONEN.kai, 'Wie teilt ihr euch an schlechten Tagen die Energie ein? Ich probiere gerade feste Pausen nach jeder Aufgabe.', 240);
  n('Pacing', ICH.mitglied, 'Mir helfen geplante Liegepausen nach dem Mittag – auch dann, wenn es sich gerade gut anfühlt.', 225, { reply_to: p1.id });
  const p3 = n('Pacing', PERSONEN.ayse, 'Ich schreibe mir abends drei Dinge auf, die ich geschafft habe. Das hilft mir, nicht zu viel zu planen.', 180);
  n('Pacing', PERSONEN.maria, 'Kleiner Hinweis aus der Moderation: Erfahrungen teilen ist super – bei neuen oder starken Beschwerden bitte immer ärztlich abklären lassen. 💙', 120);
  n('Pacing', PERSONEN.jonas, 'Danke euch, ich bin neu hier und lese erst mal mit.', 60);

  n('Myalgische Enzephalomyelitis – ME/CFS', PERSONEN.lena, 'Heute ist ein reizarmer Tag: Rollläden halb zu, Handy auf leise. Wie macht ihr das?', 400);
  n('Myalgische Enzephalomyelitis – ME/CFS', PERSONEN.kai, 'Ich nutze Ohrstöpsel und eine Schlafmaske, auch tagsüber. Klingt simpel, hilft mir aber sehr.', 380);

  n('Vorstellungsrunde', PERSONEN.lena, 'Hallo zusammen! Ich bin Lena (Demo), 24, und freue mich auf den Austausch.', 3000);
  n('Vorstellungsrunde', PERSONEN.ayse, 'Hi, ich bin Ayşe (Demo). Ich begleite meinen Mann und bin vor allem wegen der Angehörigen-Gruppe hier.', 2000);
  n('Vorstellungsrunde', PERSONEN.jonas, 'Moin, Jonas (Demo) hier – seit Kurzem dabei. 👋', 90);

  n('Gemeinsam Stark', PERSONEN.petra, 'Schön, dass so viele den Weg in die App gefunden haben! Fragen gerne hier stellen.', 700);
  n('Gemeinsam Stark', PERSONEN.thomas, 'Klappt bei mir prima, auch die größere Schrift.', 650);

  n('Rentenversicherung', PERSONEN.werner, 'Hat jemand Erfahrung mit dem Antrag auf Erwerbsminderungsrente? Welche Unterlagen habt ihr gesammelt?', 900);
  n('Rentenversicherung', PERSONEN.thomas, 'Ich habe mir eine Mappe mit Arztbriefen und einem Symptomtagebuch angelegt. Eine Sozialberatung hat mir sehr geholfen.', 860);

  n('Besser essen – besser leben!', PERSONEN.ayse, 'Mein Trick für schlechte Tage: am guten Tag doppelt kochen und eine Portion einfrieren.', 1300);
  n('Gemeinsam Stark NRW', PERSONEN.thomas, 'Gibt es Interesse an einem kleinen, ruhigen Treffen im Raum Paderborn? (Beispiel)', 5000);

  // Zurückgehaltene Beiträge für das Sicherheitszentrum
  const spam = n('Gemeinsam Stark', PERSONEN.bot, '🚀 Garantierte 300 % Rendite mit Krypto! Schreib mir privat auf Telegram – nur heute!', 50,
    { status: 'held', moderation_score: 115, moderation_reasons: ['renditeversprechen', 'kryptowerbung', 'kontakt_ausserhalb', 'produktwerbung'] });
  n('Pacing', PERSONEN.jonas, 'Hier ein Video dazu: https://example.org/video', 40, { status: 'held', moderation_score: 30, moderation_reasons: ['link_neues_mitglied'] });

  db.message_reactions = [
    { message_id: p1.id, user_id: ICH.mitglied, emoji: '🤗', created_at: vor(220) },
    { message_id: p1.id, user_id: PERSONEN.ayse, emoji: '🤗', created_at: vor(200) },
    { message_id: p3.id, user_id: PERSONEN.kai, emoji: '💪', created_at: vor(170) },
  ];
  db.saved_messages = [];

  // Aufnahmeanträge
  db.membership_applications = [
    { id: neueId(), user_id: PERSONEN.nina, preferred_name: 'Nina (Demo)', heard_from: 'Über die WhatsApp-Gruppe Pacing', motivation: 'Ich habe seit einem Jahr Post-COVID und suche Austausch mit Menschen, die das kennen.', interests: ['Long Covid / Post-COVID', 'Pacing'], requested_groups: [gid('Pacing')], rules_version: 1, invite_id: null, status: 'pending', suspicion_score: 0, suspicion_reasons: [], admin_question: null, applicant_answer: null, decided_by: null, decided_at: null, decision_note: null, created_at: vor(180), updated_at: vor(180) },
    { id: neueId(), user_id: PERSONEN.bot, preferred_name: 'Kursraketen-Profi (Demo)', heard_from: 'Internet', motivation: 'Ich möchte allen helfen, finanziell frei zu werden. Kontakt über Telegram.', interests: [], requested_groups: [], rules_version: 1, invite_id: null, status: 'suspicious', suspicion_score: 70, suspicion_reasons: ['wegwerf_adresse', 'kontakt_ausserhalb', 'viele_registrierungen_kurz_hintereinander'], admin_question: null, applicant_answer: null, decided_by: null, decided_at: null, decision_note: null, created_at: vor(55), updated_at: vor(55) },
  ];

  db.reports = [];
  db.moderation_cases = [
    { id: neueId(), kind: 'spam_verdacht', status: 'open', severity: 'high', group_id: gid('Gemeinsam Stark'), message_id: spam.id, subject_user_id: PERSONEN.bot, report_id: null, application_id: null, summary: 'Beitrag automatisch zurückgehalten (Punktzahl 115): Renditeversprechen, Krypto, Kontakt außerhalb', created_at: vor(50), resolved_by: null, resolved_at: null, resolution: null },
    { id: neueId(), kind: 'mehrfachregistrierung', status: 'open', severity: 'medium', group_id: null, message_id: null, subject_user_id: PERSONEN.bot, report_id: null, application_id: null, summary: '5 Registrierungen innerhalb von 10 Minuten mit ähnlicher Begründung', created_at: vor(56), resolved_by: null, resolved_at: null, resolution: null },
  ];
  db.sanctions = [];
  db.security_events = [
    { id: neueId(), kind: 'beitrag_zurueckgehalten', severity: 'warning', user_id: PERSONEN.bot, details: { punktzahl: 115 }, created_at: vor(50) },
    { id: neueId(), kind: 'registrierungswelle', severity: 'warning', user_id: null, details: { anzahl: 5, minuten: 10 }, created_at: vor(56) },
    { id: neueId(), kind: 'gruender_eingerichtet', severity: 'critical', user_id: ICH.gruender, details: {}, created_at: vor(50000) },
  ];
  db.audit_log = [
    { id: neueId(), actor_id: ICH.gruender, action: 'ankuendigung_veroeffentlicht', target_type: 'announcement', target_id: db.announcements[0].id, details: { gruppen: 2 }, created_at: vor(30) },
    { id: neueId(), actor_id: ICH.gruender, action: 'recht_vergeben', target_type: 'profile', target_id: PERSONEN.petra, details: { recht: 'members.approve' }, created_at: vor(30000) },
  ];
  db.invites = [
    { id: neueId(), token_hash: 'demo', note: 'Umzug WhatsApp-Gruppe Pacing', max_uses: 50, uses: 12, expires_at: new Date(jetzt + 20 * 86400000).toISOString(), revoked_at: null, created_by: ICH.gruender, created_at: vor(10 * 1440) },
  ];
  db.founder_transfers = [];
  db.consents = [];
  return db;
}
