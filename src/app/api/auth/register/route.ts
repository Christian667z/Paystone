import crypto from "node:crypto";
import { createSession, hashPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ApiError, handleApiError, ok, readJson } from "@/lib/http";
import type { UserDTO } from "@/lib/types";
import { registerSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const { name, email, password } = registerSchema.parse(await readJson(req));
    const db = getDb();

    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
      throw new ApiError("Un compte existe déjà avec cette adresse e-mail.", 409, {
        email: "Un compte existe déjà avec cette adresse e-mail.",
      });
    }

    const id = crypto.randomUUID();
    const now = Date.now();
    const passwordHash = await hashPassword(password);

    try {
      db.prepare("INSERT INTO users (id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(
        id,
        email,
        name,
        passwordHash,
        now,
      );
    } catch (error) {
      if (/unique/i.test(String((error as Error).message))) {
        throw new ApiError("Un compte existe déjà avec cette adresse e-mail.", 409, {
          email: "Un compte existe déjà avec cette adresse e-mail.",
        });
      }
      throw error;
    }

    await createSession(id);

    const user: UserDTO = { id, email, name, createdAt: new Date(now).toISOString() };
    return ok(user, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
