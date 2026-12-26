import { handleApiError, readJson, requireApiUser } from "@/lib/http";
import { getNotificationPreferences, updateNotificationPreferences } from "@/modules/notifications/service";
import { z } from "zod";

const schema = z.object({
  payments: z.boolean().optional(),
  security: z.boolean().optional(),
  lowBalance: z.boolean().optional(),
  lowBalanceThresholdMinor: z.number().int().min(0).max(100_000_000).optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    return Response.json({ ok: true, data: await getNotificationPreferences(user.id) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: Request) {
  try {
    const user = await requireApiUser(req);
    const prefs = await updateNotificationPreferences(user.id, schema.parse(await readJson(req)));
    return Response.json({ ok: true, data: prefs });
  } catch (error) {
    return handleApiError(error);
  }
}
