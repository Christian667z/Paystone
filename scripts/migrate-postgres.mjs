/**
 * Applique le schéma PostgreSQL cible :
 *   DATABASE_URL=postgresql://... node scripts/migrate-postgres.mjs
 * Idempotent (suivi dans schema_migrations), identique à l'initialisation
 * effectuée automatiquement par le pilote PostgreSQL au premier démarrage.
 */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error("DATABASE_URL est requis.");
  process.exit(1);
}
const sqlPath = path.resolve(process.cwd(), "db", "migrations", "001_init.sql");
const sql = fs.readFileSync(sqlPath, "utf8");
const pool = new pg.Pool({ connectionString: url });
const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())");
  const existing = await client.query("SELECT version FROM schema_migrations WHERE version = 1");
  if (existing.rowCount === 0) {
    await client.query(sql);
    await client.query("INSERT INTO schema_migrations (version) VALUES (1)");
    console.log("Migration PostgreSQL v1 appliquée.");
  } else {
    console.log("Migration PostgreSQL v1 déjà appliquée.");
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  console.error("Échec de la migration :", error);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
