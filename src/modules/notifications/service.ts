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

export function getNotificationPreferences(userId: string): NotificationPreferencesDTO {
  const row = getDb()
    .prepare("SELECT * FROM notification_preferences WHERE user_id = ?")
    .get(userId) as unknown as PrefRow | undefined;
  return {
    payments: row ? row.payments === 1 : true,
    security: row ? row.security === 1 : true,
    lowBalance: row ? row.low_balance === 1 : true,
    lowBalanceThresholdMinor: row?.low_balance_threshold_minor ?? 1000,
  };
}

export function updateNotificationPreferences(
  userId: string,
  input: Partial<NotificationPreferencesDTO>,
): NotificationPreferencesDTO {
  const current = getNotificationPreferences(userId);
  const next = {
    payments: input.payments ?? current.payments,
    security: input.security ?? current.security,
    lowBalance: input.lowBalance ?? current.lowBalance,
    lowBalanceThresholdMinor: input.lowBalanceThresholdMinor ?? current.lowBalanceThresholdMinor,
  };
  getDb()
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

/** Enregistre une notification si la préférence correspondante est activée. */
export function notify(input: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata?: Record<string, unknown>;
}): string | null {
  const prefs = getNotificationPreferences(input.userId);
  if (!prefs[channelOf(input.type)]) return null;
  const id = crypto.randomUUID();
  getDb()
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

export function listNotifications(userId: string, limit = 100): NotificationDTO[] {
  const rows = getDb()
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?")
    .all(userId, Math.min(Math.max(1, limit), 200)) as unknown as NotifRow[];
  return rows.map(toDto);
}

export function unreadNotificationCount(userId: string): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL")
    .get(userId) as unknown as { n: number };
  return row.n;
}

export function markNotificationRead(userId: string, id?: string): number {
  const db = getDb();
  if (id) {
    return Number(
      db.prepare("UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL").run(Date.now(), id, userId).changes,
    );
  }
  return Number(
    db.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").run(Date.now(), userId).changes,
  );
}
