import { assertMfaIfEnabled } from "@/lib/auth";
import { handleApiError, readJson, requireApiUser } from "@/lib/http";
import { FxError, createFxQuote } from "@/modules/exchange/fx";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { z } from "zod";

const schema = z.object({ amountHtgMinor: z.number().int().positive().max(1_000_000_000) });

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    await assertMfaIfEnabled(user, req.headers.get("x-mfa-code") ?? undefined);
    await checkRateLimit(`fx-quote:${user.id}`, 30, 15 * 60 * 1000);
    const { amountHtgMinor } = schema.parse(await readJson(req));
    const quote = await createFxQuote(user.id, amountHtgMinor);
    return Response.json({ ok: true, data: quote }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof FxError) return ApiErrorAdapter(error);
    return handleApiError(error);
  }
}

function ApiErrorAdapter(error: FxError) {
  return Response.json(
    { ok: false, error: error.message, code: error.code },
    { status: error.status, headers: { "Cache-Control": "no-store" } },
  );
}
