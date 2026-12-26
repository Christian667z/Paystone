import { assertMfaIfEnabled } from "@/lib/auth";
import { ApiError, handleApiError, readJson, requireApiUser, requireRole } from "@/lib/http";
import { postAdminAdjustment } from "@/modules/admin/service";
import { z } from "zod";

const schema = z.object({
  userId: z.string().uuid(),
  currency: z.enum(["HTG", "USD"]),
  amountMinor: z.number().int().positive(),
  direction: z.enum(["CREDIT_USER", "DEBIT_USER"]),
  reason: z.string().trim().min(5).max(240),
});

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    requireRole(user, ["admin"]);
    await assertMfaIfEnabled(user, req.headers.get("x-mfa-code") ?? undefined);
    const result = await postAdminAdjustment({ adminId: user.id, ...schema.parse(await readJson(req)) });
    return Response.json({ ok: true, data: result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ ok: false, error: error.message }, { status: error.status });
    }
    return handleApiError(error);
  }
}
