import crypto from "node:crypto";
import { getSessionUserUncached } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { handleApiError, readJson } from "@/lib/http";
import { assertSameOrigin } from "@/lib/security/origin";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { z } from "zod";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  subject: z.string().trim().min(3).max(120),
  body: z.string().trim().min(10).max(3000),
});

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await checkRateLimit(`support:${clientIp(req)}`, 5, 60 * 60 * 1000);
    const { email, subject, body } = schema.parse(await readJson(req));
    const user = await getSessionUserUncached();
    const id = crypto.randomUUID();
    const db = await getDb();
    await db
      .prepare(
        `INSERT INTO support_tickets (id, user_id, email, subject, body, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'open', ?)`,
      )
      .run(id, user?.id ?? null, email, subject, body, Date.now());
    return Response.json(
      {
        ok: true,
        data: {
          id,
          warning:
            "Votre demande est enregistrée localement. Aucun canal de support humain ni d'e-mail n'est encore configuré : elle n'est pas transmise à une équipe.",
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
