import { handleApiError, requireApiUser } from "@/lib/http";
import { getActiveFxRate } from "@/modules/exchange/fx";
import { listFeeConfigs } from "@/modules/pricing/pricing";
import { getUserWallets } from "@/modules/wallet/wallet";
import { listWalletEntries } from "@/modules/ledger/ledger";

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    const wallets = getUserWallets(user.id);
    return Response.json(
      {
        ok: true,
        data: {
          wallets,
          activeFxRate: getActiveFxRate(),
          fees: listFeeConfigs(),
          entries: wallets.flatMap((w) => listWalletEntries(w.id, 20).map((e) => ({ ...e, walletCurrency: w.currency }))),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
