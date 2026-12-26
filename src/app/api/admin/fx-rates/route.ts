import { requireAdminStepUp, assertAdminDualControl } from "@/lib/security/dual-control";
import { handleApiError, readJson, requireApiUser, requireRole } from "@/lib/http";
import { FxError, setActiveFxRate } from "@/modules/exchange/fx";
import { z } from "zod";

const schema = z.object({
  rateMicro: z.number().int().positive(),
  source: z.string().trim().min(3).max(120),
  marginBps: z.number().int().min(0).max(5000).default(0),
});

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    requireRole(user, ["admin"]);
    await requireAdminStepUp(user, req);
    await assertAdminDualControl(user, req);
    const rate = await setActiveFxRate(schema.parse(await readJson(req)), user.id);
    return Response.json({ ok: true, data: rate }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof FxError) {
      return Response.json({ ok: false, error: error.message, code: error.code }, { status: error.status });
    }
    return handleApiError(error);
  }
}
