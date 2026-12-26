import crypto from "node:crypto";
import { createSession, hashPassword } from "@/lib/auth";
import { ensureUserWallets, getDb, withTransaction } from "@/lib/db";
import { ApiError, handleApiError, ok, readJson } from "@/lib/http";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { recordAudit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import type { UserDTO } from "@/lib/types";
import { registerSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const ip = clientIp(req);
    const userAgent = req.headers.get("user-agent")?.trim() || "Paystone";
    await checkRateLimit(`register:${ip}`, 5, 60 * 60 * 1000);

    const { name, email, password } = registerSchema.parse(await readJson(req));
    const db = await getDb();

    const existing = await db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
      throw new ApiError("Un compte existe déjà avec cette adresse e-mail.", 409, {
        email: "Un compte existe déjà avec cette adresse e-mail.",
      });
    }

    const id = crypto.randomUUID();
    const now = Date.now();
    const passwordHash = await hashPassword(password);

    try {
      await withTransaction(async () => {
        await db.prepare("INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(
          id,
          email,
          name,
          passwordHash,
          now,
        );
        await ensureUserWallets(id);
      });
    } catch (error) {
      if (/unique/i.test(String((error as Error).message))) {
        throw new ApiError("Un compte existe déjà avec cette adresse e-mail.", 409, {
          email: "Un compte existe déjà avec cette adresse e-mail.",
        });
      }
      throw error;
    }

    await createSession(id, { ip, userAgent });
    await recordAudit({ actorUserId: id, action: "auth.register", targetType: "user", targetId: id, ip, userAgent });

    const user: UserDTO = {
      id,
      email,
      name,
      createdAt: new Date(now).toISOString(),
      role: "user",
      emailVerifiedAt: null,
      mfaEnabled: false,
    };
    return ok(user, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
