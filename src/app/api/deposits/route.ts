import { assertMfaIfEnabled } from "@/lib/auth";
import { handleApiError, readJson, requireApiUser } from "@/lib/http";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { recordAudit } from "@/lib/security/audit";
import { listDepositRequests, requestDeposit } from "@/modules/payments/service";
import { ProviderNotConfiguredError } from "@/modules/payments/providers/types";
import { z } from "zod";

const schema = z.object({
  provider: z.enum(["moncash", "natcash"]),
  amountHtgMinor: z.number().int().positive().max(1_000_000_000),
  idempotencyKey: z.string().min(8).max(128),
  phone: z.string().trim().min(8).max(24).optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    return Response.json(
      { ok: true, data: { deposits: await listDepositRequests(user.id) } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    await assertMfaIfEnabled(user, req.headers.get("x-mfa-code") ?? undefined);
    await checkRateLimit(`deposit:${user.id}`, 10, 15 * 60 * 1000);
    const input = schema.parse(await readJson(req));
    const deposit = await requestDeposit({
      userId: user.id,
      providerCode: input.provider,
      amountHtgMinor: input.amountHtgMinor,
      idempotencyKey: input.idempotencyKey,
      phone: input.phone,
    });
    await recordAudit({
      actorUserId: user.id,
      action: "deposit.requested",
      targetType: "deposit_request",
      targetId: deposit.id,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return Response.json({ ok: true, data: deposit }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError) {
      return Response.json(
        { ok: false, error: error.message, code: error.code },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    return handleApiError(error);
  }
}
