import { handleApiError, readJson, requireApiUser } from "@/lib/http";
import { listNotifications, markNotificationRead, unreadNotificationCount } from "@/modules/notifications/service";
import { z } from "zod";

const schema = z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() });

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    return Response.json(
      {
        ok: true,
        data: {
          notifications: await listNotifications(user.id),
          unreadCount: await unreadNotificationCount(user.id),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireApiUser(req);
    const body = schema.parse(await readJson(req));
    const updated = await markNotificationRead(user.id, body.all ? undefined : body.id);
    return Response.json(
      { ok: true, data: { updated, unreadCount: await unreadNotificationCount(user.id) } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
