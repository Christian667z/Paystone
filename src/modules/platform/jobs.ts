import crypto from "node:crypto";
import { getDb, withTransaction } from "@/lib/db";
import { log } from "@/lib/observability";

/** File de tâches persistée (SQLite / PostgreSQL) avec retry à backoff exponentiel. */
export async function enqueueJob(
  type: string,
  payload: Record<string, unknown>,
  options: { delayMs?: number; maxAttempts?: number } = {},
): Promise<string> {
  const id = crypto.randomUUID();
  const now = Date.now();
  const db = await getDb();
  await db
    .prepare(
      `INSERT INTO jobs (id, type, payload, status, attempts, max_attempts, available_at, created_at, updated_at)
       VALUES (?, ?, ?, 'pending', 0, ?, ?, ?, ?)`,
    )
    .run(id, type, JSON.stringify(payload), options.maxAttempts ?? 5, now + (options.delayMs ?? 0), now, now);
  return id;
}

export interface JobRow {
  id: string;
  type: string;
  payload: string;
  status: string;
  attempts: number;
  max_attempts: number;
  available_at: number;
  last_error: string | null;
}

/** Traite jusqu'à `limit` tâches échues de façon atomique (anti-double-exécution). */
export async function processDueJobs(
  handlers: Record<string, (payload: Record<string, unknown>) => Promise<void>>,
  limit = 10,
): Promise<{ processed: number; failed: number }> {
  const now = Date.now();
  let processed = 0;
  let failed = 0;

  for (let i = 0; i < limit; i++) {
    const job = await withTransaction(async (db) => {
      const candidate = await db
        .prepare("SELECT * FROM jobs WHERE status = 'pending' AND available_at <= ? ORDER BY available_at ASC LIMIT 1")
        .get<JobRow>(now);
      if (!candidate) return null;
      const claim = await db
        .prepare("UPDATE jobs SET status = 'processing', attempts = attempts + 1, updated_at = ? WHERE id = ? AND status = 'pending'")
        .run(now, candidate.id);
      if (!claim.changes) return null;
      return candidate;
    });
    if (!job) break;

    const handler = handlers[job.type];
    try {
      if (!handler) throw new Error(`Aucun gestionnaire pour le type de tâche « ${job.type} ».`);
      await handler(JSON.parse(job.payload));
      const db = await getDb();
      await db.prepare("UPDATE jobs SET status = 'done', last_error = NULL, updated_at = ? WHERE id = ?").run(Date.now(), job.id);
      processed++;
      log("info", "job.processed", { jobId: job.id, type: job.type });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const exhausted = job.attempts + 1 >= job.max_attempts;
      const backoffMs = Math.min(60 * 60 * 1000, 1000 * 2 ** (job.attempts + 1));
      const db = await getDb();
      await db
        .prepare("UPDATE jobs SET status = ?, available_at = ?, last_error = ?, updated_at = ? WHERE id = ?")
        .run(exhausted ? "failed" : "pending", Date.now() + backoffMs, message.slice(0, 500), Date.now(), job.id);
      failed++;
      log("error", "job.failed", { jobId: job.id, type: job.type, attempts: job.attempts + 1, error: message });
    }
  }
  return { processed, failed };
}

export async function listJobs(limit = 50): Promise<JobRow[]> {
  const db = await getDb();
  return db.prepare("SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?").all<JobRow>(Math.min(limit, 200));
}
