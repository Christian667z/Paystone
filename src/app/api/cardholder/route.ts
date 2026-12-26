import { handleApiError, ok, readJson, requireApiUser } from "@/lib/http";
import { createCardholder } from "@/lib/issuing/service";
import { recordAudit } from "@/lib/security/audit";
import { checkRateLimit, clientIp } from "@/lib/security/rate-limit";
import { cardholderSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    const ip = clientIp(req);
    await checkRateLimit(`cardholder:${user.id}`, 5, 60 * 60 * 1000);
    const data = cardholderSchema.parse(await readJson(req));
    const [year, month, day] = data.dob.split("-").map(Number);

    const userAgent = req.headers.get("user-agent")?.trim() || "Paystone";

    const cardholder = await createCardholder(
      user.id,
      {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email || user.email,
        phone: data.phone,
        dob: { day, month, year },
        address: {
          line1: data.line1,
          ...(data.line2 ? { line2: data.line2 } : {}),
          city: data.city,
          ...(data.state ? { state: data.state } : {}),
          postalCode: data.postalCode,
          country: data.country,
        },
        acceptTerms: true,
      },
      { ip, userAgent },
    );

    await recordAudit({
      actorUserId: user.id,
      action: "cardholder.created",
      targetType: "cardholder",
      targetId: cardholder.id,
      ip,
      userAgent,
    });
    return ok(cardholder, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
