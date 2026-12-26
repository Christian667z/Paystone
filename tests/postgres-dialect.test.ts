import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { translateSql } from "@/lib/db";

describe("Adaptateur PostgreSQL", () => {
  it("traduit les placeholders ? en $n hors chaînes littérales", () => {
    expect(translateSql("SELECT * FROM wallets WHERE id = ? AND currency = ?")).toBe(
      "SELECT * FROM wallets WHERE id = $1 AND currency = $2",
    );
    expect(translateSql("SELECT 'a?b' AS literal, ? AS arg")).toBe("SELECT 'a?b' AS literal, $1 AS arg");
  });

  it("convertit INSERT OR IGNORE en ON CONFLICT DO NOTHING", () => {
    expect(translateSql("INSERT OR IGNORE INTO wallets (id) VALUES (?)")).toBe(
      "INSERT INTO wallets (id) VALUES ($1) ON CONFLICT DO NOTHING",
    );
  });

  it("fournit un schéma PostgreSQL avec ledger immuable, comptes système et contraintes", () => {
    const sql = fs.readFileSync(path.resolve(process.cwd(), "db", "migrations", "001_init.sql"), "utf8");
    for (const token of [
      "CREATE TABLE IF NOT EXISTS financial_transactions",
      "CREATE TABLE IF NOT EXISTS ledger_entries",
      "CREATE TABLE IF NOT EXISTS wallets",
      "trg_ledger_no_update",
      "trg_ledger_no_delete",
      "trg_audit_no_update",
      "SYSTEM_CLEARING_HTG",
      "idempotency_key TEXT NOT NULL UNIQUE",
      "BIGINT NOT NULL",
    ]) {
      expect(sql).toContain(token);
    }
  });
});
