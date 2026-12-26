import { handleApiError, readJson, requireApiUser, requireRole } from "@/lib/http";
import { recordAudit } from "@/lib/security/audit";
import { enqueueJob, listJobs } from "@/modules/platform/jobs";
import { runPendingJobs } from "@/modules/platform/job-handlers";
import { z } from "zod";

const schema = z.object({ type: z.literal("stripe.sync_cardholder"), cardholderId: z.string().min(3) });

export async function GET(req: Request) {
  try {
    const user = await requireApiUser(req);
    requireRole(user, ["admin"]);
    return Response.json({ ok: true, data: { jobs: await listJobs() } });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireApiUser(req);
    requireRole(user, ["admin"]);
    const input = schema.parse(await readJson(req));
    const id = await enqueueJob(input.type, { cardholderId: input.cardholderId });
    const result = await runPendingJobs(10);
    await recordAudit({
      actorUserId: user.id,
      action: "admin.access",
      targetType: "job",
      targetId: id,
      metadata: { type: input.type, ...result },
    });
    return Response.json({ ok: true, data: { id, ...result } });
  } catch (error) {
    return handleApiError(error);
  }
}
