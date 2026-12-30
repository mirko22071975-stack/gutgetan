// Testhilfen: legt pro Testlauf eine frische Datenbank an, spielt die
// Migrationen ein und simuliert Supabase-Anfragen als bestimmte Person
// (Rolle "authenticated", JWT-Claims inkl. 2FA-Stufe "aal").
// Es werden ausschließlich fiktive Testkonten verwendet.
import pg from 'pg';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const conn = {
  host: process.env.PGHOST || 'localhost',
  port: Number(process.env.PGPORT || 54329),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD,
};

export async function freshDatabase(name) {
  const admin = new pg.Client({ ...conn, database: 'postgres' });
  await admin.connect();
  await admin.query(`drop database if exists ${name}`);
  await admin.query(`create database ${name}`);
  await admin.end();
  const db = new pg.Client({ ...conn, database: name });
  await db.connect();
  db.on('notice', () => {});
  const files = [
    join(root, 'tests/db/supabase-stub.sql'),
    ...readdirSync(join(root, 'supabase/migrations')).sort().map((f) => join(root, 'supabase/migrations', f)),
    join(root, 'supabase/seed.sql'),
  ];
  for (const f of files) await db.query(readFileSync(f, 'utf8'));
  return db;
}

export async function dropDatabase(db, name) {
  await db.end();
  const admin = new pg.Client({ ...conn, database: 'postgres' });
  await admin.connect();
  await admin.query(`drop database if exists ${name}`);
  await admin.end();
}

let counter = 0;
/** Legt ein fiktives Konto an (wie Supabase Auth nach Registrierung). */
export async function createUser(db, name, { confirmed = true } = {}) {
  counter += 1;
  const email = `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}${counter}@beispiel.test`;
  const { rows } = await db.query(
    `insert into auth.users (email, email_confirmed_at, raw_user_meta_data)
     values ($1, $2, jsonb_build_object('display_name', $3::text)) returning id`,
    [email, confirmed ? new Date() : null, name],
  );
  return { id: rows[0].id, email, name };
}

/** Führt fn als angemeldete Person aus (Rolle authenticated, RLS aktiv). */
export async function as(db, user, fn, { aal = 'aal1', role = 'authenticated' } = {}) {
  await db.query('begin');
  try {
    const claims = user ? { sub: user.id, role, aal } : { role: 'anon' };
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await db.query(`set local role ${user ? role : 'anon'}`);
    const result = await fn((sql, params) => db.query(sql, params));
    await db.query('commit');
    return result;
  } catch (e) {
    await db.query('rollback');
    throw e;
  }
}

export const admin = (db, user, fn) => as(db, user, fn, { aal: 'aal2' });

export async function groupId(db, name) {
  const { rows } = await db.query('select id from groups where name = $1', [name]);
  if (!rows[0]) throw new Error('Gruppe fehlt: ' + name);
  return rows[0].id;
}

/** Registrierung + Antrag + Freischaltung durch den Gründer. */
export async function approvedMember(db, founder, name, { member = true, groups = [] } = {}) {
  const u = await createUser(db, name);
  await as(db, u, (q) =>
    q(`select submit_application($1, 'Über eine Freundin', $3, '{}', true, $2, p_health_consent => true, p_adult => true)`, [
      name,
      groups,
      `Ich (${name}) möchte mich austauschen und dazulernen.`,
    ]),
  );
  const { rows } = await db.query('select id from membership_applications where user_id = $1', [u.id]);
  await admin(db, founder, (q) => q(`select decide_application($1, 'approve', null)`, [rows[0].id]));
  if (member) await db.query(`update profiles set community_role = 'member' where id = $1`, [u.id]);
  return u;
}

export async function rejects(promise, code) {
  try {
    await promise;
  } catch (e) {
    if (code && !String(e.message).includes(code)) {
      throw new Error(`Erwarteter Fehler "${code}", erhalten: "${e.message}"`);
    }
    return e.message;
  }
  throw new Error(`Erwarteter Fehler "${code}" ist nicht aufgetreten`);
}
