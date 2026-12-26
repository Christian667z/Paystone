import { handleApiError, requireApiUser, requireRole } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { clientIp } from "@/lib/security/rate-limit";
import { getAdminOverview } from "@/modules/admin/service";

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    requireRole(user, ["admin"]);
    await recordAudit({
      actorUserId: user.id,
      action: "admin.access",
      targetType: "admin",
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return Response.json({ ok: true, data: await getAdminOverview() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}
