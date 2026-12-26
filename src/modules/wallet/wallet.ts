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

export async function getUserWallets(userId: string): Promise<WalletDTO[]> {
  await ensureUserWallets(userId);
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT id, currency, available_balance, reserved_balance, status, created_at
         FROM wallets WHERE user_id = ? AND owner_type = 'user' ORDER BY currency`,
    )
    .all<WalletRow>(userId);
  return rows.map(toDto);
}

export async function getUserWalletByCurrency(userId: string, currency: string): Promise<WalletDTO> {
  await ensureUserWallets(userId);
  const db = await getDb();
  const row = await db
    .prepare(
      `SELECT id, currency, available_balance, reserved_balance, status, created_at
         FROM wallets WHERE user_id = ? AND owner_type = 'user' AND currency = ?`,
    )
    .get<WalletRow>(userId, currency.toUpperCase());
  if (!row) throw new Error(`Portefeuille ${currency} introuvable.`);
  return toDto(row);
}
