import crypto from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { redactMetadata } from "./security/crypto";

const requestContext = new AsyncLocalStorage<{ requestId: string; startedAt: number }>();

export function getRequestId(): string | undefined {
  return requestContext.getStore()?.requestId;
}

export function runWithRequestId<T>(requestId: string, fn: () => T): T {
  return requestContext.run({ requestId, startedAt: Date.now() }, fn);
}

export type LogLevel = "info" | "warn" | "error";

/** Journal structuré JSON avec request_id et masquage des champs sensibles. */
export function log(level: LogLevel, event: string, meta: Record<string, unknown> = {}): void {
  const store = requestContext.getStore();
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    requestId: store?.requestId ?? getRequestId() ?? null,
    ...JSON.parse(redactMetadata(meta)),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

export function newRequestId(): string {
  return crypto.randomUUID();
}
