import { Pool } from "pg";

/**
 * Connexion PostgreSQL optionnelle (`DATABASE_URL`).
 * Le schéma cible est dans `db/migrations/001_init.sql`.
 * Tant qu'aucun serveur PostgreSQL n'est provisionné, l'application fonctionne
 * sur la base locale `node:sqlite` avec le même modèle de ledger à double entrée.
 */
type GlobalWithPool = typeof globalThis & { __paystonePgPool?: Pool };

export function getPostgresPool(): Pool | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  const globalForPg = globalThis as GlobalWithPool;
  if (!globalForPg.__paystonePgPool) {
    globalForPg.__paystonePgPool = new Pool({ connectionString: url, max: 10, idleTimeoutMillis: 30_000 });
  }
  return globalForPg.__paystonePgPool;
}

/** Exécute `fn` dans une transaction PostgreSQL SERIALIZABLE. */
export async function withPgTransaction<T>(fn: (client: import("pg").PoolClient) => Promise<T>): Promise<T> {
  const pool = getPostgresPool();
  if (!pool) throw new Error("DATABASE_URL non configuré.");
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
