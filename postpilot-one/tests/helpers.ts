import { createDb, migrate, type Db } from "../src/lib/db";

export async function freshDb(): Promise<Db> {
  const db = await createDb({ memory: true });
  await migrate(db);
  return db;
}

export async function makeUser(db: Db, email = `u${Math.random().toString(36).slice(2)}@example.org`) {
  return (await db.query<{ id: string }>(`INSERT INTO users(email, password_hash) VALUES ($1, 'x') RETURNING id`, [email]))[0].id;
}
