import { getDb } from "@/lib/db";
import { syncCardsFromStripe } from "@/lib/issuing/service";
import { processDueJobs } from "./jobs";

export const jobHandlers: Record<string, (payload: Record<string, unknown>) => Promise<void>> = {
  "stripe.sync_cardholder": async (payload) => {
    const cardholderId = String(payload.cardholderId ?? "");
    if (!cardholderId) return;
    const db = await getDb();
    const holder = await db
      .prepare("SELECT user_id FROM cardholders WHERE provider_id = ? AND mode = 'stripe'")
      .get<{ user_id: string }>(cardholderId);
    if (holder) await syncCardsFromStripe(holder.user_id);
  },
};

export async function runPendingJobs(limit = 10) {
  return processDueJobs(jobHandlers, limit);
}
