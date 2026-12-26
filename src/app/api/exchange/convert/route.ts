import { assertMfaIfEnabled } from "@/lib/auth";
import { handleApiError, readJson, requireApiUser } from "@/lib/http";
import { FxError, executeFxQuote } from "@/modules/exchange/fx";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { notify } from "@/modules/notifications/service";
import { formatMoney } from "@/lib/format";
import { z } from "zod";

const schema = z.object({ quoteId: z.string().uuid() });

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    await assertMfaIfEnabled(user, req.headers.get("x-mfa-code") ?? undefined);
    await checkRateLimit(`fx-convert:${user.id}`, 15, 15 * 60 * 1000);
    const { quoteId } = schema.parse(await readJson(req));
    const result = await executeFxQuote(user.id, quoteId);
    await notify({
      userId: user.id,
      type: "fx.converted",
      title: "Conversion confirmée",
      body: `${formatMoney(result.quote.amountInMinor, "HTG")} → ${formatMoney(result.quote.amountOutMinor, "USD")}`,
      metadata: { transactionId: result.transactionId, quoteId },
    });
    return Response.json({ ok: true, data: result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof FxError) {
      return Response.json(
        { ok: false, error: error.message, code: error.code },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    return handleApiError(error);
  }
}
