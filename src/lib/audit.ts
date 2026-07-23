import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";

/**
 * Records a sensitive action. Metadata must only contain ids, counts and
 * enum-like values — never resume body text, contact values or job
 * description content.
 */
export async function audit(
  userId: string,
  action: string,
  entity?: { type: string; id: string },
  metadata?: Prisma.InputJsonValue,
): Promise<void> {
  try {
    await prisma.auditEvent.create({
      data: {
        userId,
        action,
        entityType: entity?.type,
        entityId: entity?.id,
        metadata,
      },
    });
  } catch (err) {
    // Auditing must never break the main operation.
    console.error("[audit] failed to record event", action, err);
  }
}
