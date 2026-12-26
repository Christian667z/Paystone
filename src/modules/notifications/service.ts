import crypto from "node:crypto";
import { getDb } from "@/lib/db";

export type NotificationType =
  | "payment.accepted"
  | "payment.declined"
  | "card.frozen"
  | "card.reactivated"
  | "card.canceled"
  | "topup.confirmed"
  | "fx.converted"
  | "balance.low"
  | "security.alert"
  | "mfa.enabled"
  | "mfa.disabled";

export interface NotificationDTO {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreferencesDTO {
  payments: boolean;
  security: boolean;
  lowBalance: boolean;
  lowBalanceThresholdMinor: number;
}

interface PrefRow {
  payments: number;
  security: number;
  low_balance: number;
  low_balance_threshold_minor: number;
}

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferencesDTO> {
  const db = await getDb();
  const row = await db.prepare("SELECT * FROM notification_preferences WHERE user_id = ?").get<PrefRow>(userId);
  return {
    payments: row ? row.payments === 1 : true,
    security: row ? row.security === 1 : true,
    lowBalance: row ? row.low_balance === 1 : true,
    lowBalanceThresholdMinor: row?.low_balance_threshold_minor ?? 1000,
  };
}

export async function updateNotificationPreferences(
  userId: string,
  input: Partial<NotificationPreferencesDTO>,
): Promise<NotificationPreferencesDTO> {
  const current = await getNotificationPreferences(userId);
  const next = {
    payments: input.payments ?? current.payments,
    security: input.security ?? current.security,
    lowBalance: input.lowBalance ?? current.lowBalance,
    lowBalanceThresholdMinor: input.lowBalanceThresholdMinor ?? current.lowBalanceThresholdMinor,
  };
  const db = await getDb();
  await db
    .prepare(
      `INSERT INTO notification_preferences (user_id, payments, security, low_balance, low_balance_threshold_minor, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         payments = excluded.payments, security = excluded.security, low_balance = excluded.low_balance,
         low_balance_threshold_minor = excluded.low_balance_threshold_minor, updated_at = excluded.updated_at`,
    )
    .run(
      userId,
      next.payments ? 1 : 0,
      next.security ? 1 : 0,
      next.lowBalance ? 1 : 0,
      Math.max(0, Math.floor(next.lowBalanceThresholdMinor)),
      Date.now(),
    );
  return next;
}

function channelOf(type: NotificationType): "payments" | "security" | "lowBalance" {
  if (type === "security.alert" || type === "mfa.enabled" || type === "mfa.disabled") return "security";
  if (type === "balance.low") return "lowBalance";
  return "payments";
}

export async function notify(input: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}): Promise<string | null> {
  const prefs = await getNotificationPreferences(input.userId);
  if (!prefs[channelOf(input.type)]) return null;
  const id = crypto.randomUUID();
  const db = await getDb();
  await db
    .prepare(
      `INSERT INTO notifications (id, user_id, type, title, body, metadata, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, input.userId, input.type, input.title, input.body, JSON.stringify(input.metadata ?? {}), Date.now());
  return id;
}

interface NotifRow {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata: string;
  read_at: number | null;
  created_at: number;
}

function toDto(row: NotifRow): NotificationDTO {
  let metadata: Record<string, unknown> = {};
  try {
    metadata = JSON.parse(row.metadata);
  } catch {}
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    metadata,
    readAt: row.read_at ? new Date(row.read_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function listNotifications(userId: string, limit = 100): Promise<NotificationDTO[]> {
  const db = await getDb();
  const rows = await db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?")
    .all<NotifRow>(userId, Math.min(Math.max(1, limit), 200));
  return rows.map(toDto);
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL")
    .get<{ n: number }>(userId);
  return Number(row?.n ?? 0);
}

export async function markNotificationRead(userId: string, id?: string): Promise<number> {
  const db = await getDb();
  if (id) {
    return (
      await db
        .prepare("UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL")
        .run(Date.now(), id, userId)
    ).changes;
  }
  return (await db.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").run(Date.now(), userId))
    .changes;
}
