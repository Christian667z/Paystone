import crypto from "node:crypto";
import { getSessionUserUncached } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ApiError, handleApiError, readJson, requireApiUser } from "@/lib/http";
import { encryptText } from "@/lib/security/crypto";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { z } from "zod";

const schema = z.object({
  fullName: z.string().trim().min(3).max(80),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  country: z.string().trim().length(2).regex(/^[A-Z]{2}$/),
  idType: z.enum(["national_id", "passport", "driver_license"]),
  idNumber: z.string().trim().min(4).max(40),
  addressLine: z.string().trim().min(5).max(120),
  city: z.string().trim().min(2).max(60),
});

interface KycRow {
  id: string;
  status: string;
  rejection_reason: string | null;
  submitted_at: number;
  updated_at: number;
}

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    const db = await getDb();
    const row = await db
      .prepare("SELECT id, status, rejection_reason, submitted_at, updated_at FROM kyc_cases WHERE user_id = ? ORDER BY submitted_at DESC LIMIT 1")
      .get<KycRow>(user.id);
    return Response.json({
      ok: true,
      data: row
        ? { id: row.id, status: row.status, rejectionReason: row.rejection_reason, submittedAt: new Date(row.submitted_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString() }
        : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * Dépôt d'un dossier KYC : chiffré au repos, statut « pending_review ».
 * Aucune vérification d'identité ni conformité réglementaire n'est effectuée
 * automatiquement : ce dossier nécessite une revue par un prestataire agréé.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const user = await getSessionUserUncached();
    if (!user) throw new ApiError("Authentification requise.", 401);
    await checkRateLimit(`kyc:${user.id}`, 3, 24 * 60 * 60 * 1000);
    const input = schema.parse(await readJson(req));
    const now = Date.now();
    const id = crypto.randomUUID();
    const db = await getDb();
    await db
      .prepare(
        `INSERT INTO kyc_cases (id, user_id, status, payload_enc, submitted_at, updated_at)
         VALUES (?, ?, 'pending_review', ?, ?, ?)`,
      )
      .run(id, user.id, await encryptText(JSON.stringify(input)), now, now);
    await recordAudit({
      actorUserId: user.id,
      action: "kyc.submitted",
      targetType: "kyc_case",
      targetId: id,
      ip: clientIp(req),
      userAgent: req.headers.get("user-agent"),
    });
    return Response.json(
      {
        ok: true,
        data: {
          id,
          status: "pending_review",
          warning:
            "Dossier chiffré et enregistré en attente de revue. Aucune vérification d'identité ni validation réglementaire n'est effectuée par cette application.",
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
