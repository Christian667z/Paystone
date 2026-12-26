import { requireAdminStepUp, assertAdminDualControl } from "@/lib/security/dual-control";
import { handleApiError, readJson, requireApiUser, requireRole } from "@/lib/http";
import { setFeeConfig } from "@/modules/pricing/pricing";
import { z } from "zod";

const schema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Z0-9_]+$/),
  label: z.string().trim().min(2).max(80),
  amountMinor: z.number().int().min(0).default(0),
  percentBps: z.number().int().min(0).max(5000).default(0),
  currency: z.enum(["HTG", "USD"]).default("USD"),
});

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    requireRole(user, ["admin"]);
    await requireAdminStepUp(user, req);
    await assertAdminDualControl(user, req);
    const fee = await setFeeConfig(schema.parse(await readJson(req)), user.id);
    return Response.json({ ok: true, data: fee }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}
