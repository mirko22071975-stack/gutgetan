// Führt Datenbankmigrationen aus: npm run db:migrate (nutzt DATABASE_URL bzw. lokal PGlite)
import { createDb, migrate } from "../src/lib/db.ts";

const db = await createDb();
const applied = await migrate(db);
console.log(applied.length ? `Angewendet: ${applied.join(", ")}` : "Datenbank ist aktuell.");
await db.close();
