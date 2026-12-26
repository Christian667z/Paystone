import { ensureUserWallets, getDb } from "@/lib/db";

export interface WalletDTO {
  id: string;
  currency: string;
  availableBalance: number;
  reservedBalance: number;
  status: string;
  createdAt: string;
}

interface WalletRow {
  id: string;
  currency: string;
  available_balance: number;
  reserved_balance: number;
  status: string;
  created_at: number;
}

function toDto(row: WalletRow): WalletDTO {
  return {
    id: row.id,
    currency: row.currency,
    availableBalance: row.available_balance,
    reservedBalance: row.reserved_balance,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function getUserWallets(userId: string): WalletDTO[] {
  ensureUserWallets(userId);
  const rows = getDb()
    .prepare(
      `SELECT id, currency, available_balance, reserved_balance, status, created_at
         FROM wallets WHERE user_id = ? AND owner_type = 'user' ORDER BY currency`,
    )
    .all(userId) as unknown as WalletRow[];
  return rows.map(toDto);
}

export function getUserWalletByCurrency(userId: string, currency: string): WalletDTO {
  ensureUserWallets(userId);
  const row = getDb()
    .prepare(
      `SELECT id, currency, available_balance, reserved_balance, status, created_at
         FROM wallets WHERE user_id = ? AND owner_type = 'user' AND currency = ?`,
    )
    .get(userId, currency.toUpperCase()) as unknown as WalletRow | undefined;
  if (!row) throw new Error(`Portefeuille ${currency} introuvable.`);
  return toDto(row);
}
