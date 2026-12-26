import { handleApiError, requireApiUser } from "@/lib/http";
import { formatMoney } from "@/lib/format";
import { buildSimplePdf } from "@/lib/pdf";
import { loadPortfolio } from "@/lib/portfolio";
import type { TransactionDTO, TransactionStatus } from "@/lib/types";

const STATUSES: TransactionStatus[] = ["captured", "pending", "declined", "refunded"];

function filterTransactions(txs: TransactionDTO[], params: URLSearchParams): TransactionDTO[] {
  const q = (params.get("q") || "").trim().toLowerCase();
  const cardId = params.get("cardId") || "all";
  const status = params.get("status") || "all";
  const refundsOnly = params.get("refunds") === "1";

  return txs.filter((tx) => {
    if (cardId !== "all" && tx.cardId !== cardId) return false;
    if (status !== "all" && STATUSES.includes(status as TransactionStatus) && tx.status !== status) return false;
    if (refundsOnly && tx.status !== "refunded") return false;
    if (q) {
      const hay = `${tx.merchant} ${tx.cardLabel} ${tx.cardLast4} ${tx.category} ${tx.city ?? ""} ${tx.declineReason ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function csvCell(value: unknown): string {
  const s = String(value ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    const url = new URL(req.url);
    const format = url.searchParams.get("format") === "pdf" ? "pdf" : "csv";
    const { transactions } = await loadPortfolio(user.id);
    const rows = filterTransactions(transactions, url.searchParams);
    const date = new Date().toISOString().slice(0, 10);
    const total = rows
      .filter((t) => t.status === "captured" || t.status === "pending")
      .reduce((sum, t) => sum + t.amount, 0);

    if (format === "csv") {
      const header = ["Date", "Marchand", "Carte", "Catégorie", "Montant", "Devise", "Statut", "Motif", "ID"];
      const lines = [
        header.map(csvCell).join(";"),
        ...rows.map((t) =>
          [
            t.createdAt,
            t.merchant,
            `${t.cardLabel} •••• ${t.cardLast4}`,
            t.category,
            (t.amount / 100).toFixed(2),
            t.currency.toUpperCase(),
            t.status,
            t.declineReason ?? "",
            t.id,
          ]
            .map(csvCell)
            .join(";"),
        ),
      ];
      return new Response("\ufeff" + lines.join("\r\n"), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="paystone-transactions-${date}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const lines = [
      `Export du ${new Date().toLocaleString("fr-FR")} · ${rows.length} opération(s)`,
      `Total acceptées/en attente : ${formatMoney(total, rows[0]?.currency || "EUR")}`,
      "",
      "DATE | MARCHAND | CARTE | MONTANT | STATUT | MOTIF",
      ...rows.map((t) => {
        const d = new Date(t.createdAt).toLocaleString("fr-FR");
        const amount = `${t.status === "captured" ? "-" : ""}${formatMoney(t.amount, t.currency)}`;
        return `${d} | ${t.merchant} | ${t.cardLabel.slice(0, 18)} ****${t.cardLast4} | ${amount} | ${t.status}${t.declineReason ? ` | ${t.declineReason}` : ""}`;
      }),
    ];
    const pdf = buildSimplePdf("PAYSTONE - Centre des transactions", lines);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="paystone-transactions-${date}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
