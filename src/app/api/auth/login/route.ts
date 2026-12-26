import { createSession, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ApiError, handleApiError, ok, readJson } from "@/lib/http";
import type { UserDTO } from "@/lib/types";
import { loginSchema } from "@/lib/validation";

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: number;
}

export async function POST(req: Request) {
  try {
    const { email, password } = loginSchema.parse(await readJson(req));
    const row = getDb()
      .prepare("SELECT id, email, name, password_hash, created_at FROM users WHERE email = ?")
      .get(email) as unknown as UserRow | undefined;

    if (!row || !(await verifyPassword(password, row.password_hash))) {
      throw new ApiError("Adresse e-mail ou mot de passe incorrect.", 401);
    }

    await createSession(row.id);

    const user: UserDTO = {
      id: row.id,
      email: row.email,
      name: row.name,
      createdAt: new Date(row.created_at).toISOString(),
    };
    return ok(user);
  } catch (error) {
    return handleApiError(error);
  }
}
