import { ApiError, handleApiError } from "@/lib/http";
import { processProviderWebhook } from "@/modules/payments/service";
import { ProviderNotConfiguredError } from "@/modules/payments/providers/types";

interface RouteContext {
  params: Promise<{ provider: string }>;
}

/** Webhook prestataire : signature vérifiée + anti-rejeu + confirmation fournisseur obligatoires. */
export async function POST(req: Request, { params }: RouteContext) {
  try {
    const { provider } = await params;
    const result = await processProviderWebhook(provider, req);
    return Response.json({ ok: true, data: result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError) {
      return Response.json(
        { ok: false, error: error.message, code: error.code },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (error instanceof ApiError) {
      return Response.json(
        { ok: false, error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    return handleApiError(error);
  }
}
