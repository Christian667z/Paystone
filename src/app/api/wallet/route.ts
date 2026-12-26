import { handleApiError, requireApiUser } from "@/lib/http";
import { getActiveFxRate } from "@/modules/exchange/fx";
import { listFeeConfigs } from "@/modules/pricing/pricing";
import { getUserWallets } from "@/modules/wallet/wallet";
import { listWalletEntries } from "@/modules/ledger/ledger";

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    const wallets = await getUserWallets(user.id);
    return Response.json(
      {
        ok: true,
        data: {
          wallets,
          activeFxRate: await getActiveFxRate(),
          fees: await listFeeConfigs(),
          entries: (await Promise.all(wallets.map((w) => listWalletEntries(w.id, 20).then((rows) => rows.map((e) => ({ ...e, walletCurrency: w.currency })))))).flat(),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
