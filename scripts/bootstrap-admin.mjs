/**
 * Promouvoir un compte existant en administrateur :
 *   PAYSTONE_ADMIN_EMAIL=utilisateur@exemple.fr node scripts/bootstrap-admin.mjs
 * L'action est écrite dans le journal d'audit (append-only).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const email = process.env.PAYSTONE_ADMIN_EMAIL?.trim().toLowerCase();
if (!email) {
  console.error("PAYSTONE_ADMIN_EMAIL est requis.");
  process.exit(1);
}

const dbPath = process.env.PAYSTONE_DB_PATH?.trim()
  ? path.resolve(process.env.PAYSTONE_DB_PATH.trim())
  : path.join(process.cwd(), "data", "paystone.db");
if (!fs.existsSync(dbPath)) {
  console.error(`Base introuvable : ${dbPath} (démarrez l'application une première fois).`);
  process.exit(1);
}

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON;");
const row = db.prepare("SELECT id, email FROM users WHERE email = ?").get(email);
if (!row) {
  console.error(`Aucun compte trouvé pour ${email}.`);
  db.close();
  process.exit(1);
}

db.exec("BEGIN IMMEDIATE");
try {
  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(row.id);
  db.prepare(
    `INSERT INTO audit_logs (id, actor_user_id, action, target_type, target_id, metadata, created_at)
     VALUES (?, ?, 'admin.access', 'user', ?, ?, ?)`,
  ).run(crypto.randomUUID(), row.id, row.id, JSON.stringify({ event: "role_promoted_to_admin" }), Date.now());
  db.exec("COMMIT");
  console.log(`Compte promu administrateur : ${row.email} (${row.id})`);
} catch (error) {
  db.exec("ROLLBACK");
  console.error("Échec :", error);
  process.exitCode = 1;
} finally {
  db.close();
}
