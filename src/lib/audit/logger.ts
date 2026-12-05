import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * NFR9: AuditLog records are INSERT/SELECT only at the application layer.
 * No prisma.auditLog.update or prisma.auditLog.delete operations should exist.
 * Audit logs must be immutable and append-only for tamper-evident trail.
 */

interface AuditTarget {
  type: string;
  id: string;
}

interface AuditCtx {
  prisma: PrismaClient;
  session: { user: { id: string; tenantId: string } };
}

export async function logAction(
  ctx: AuditCtx,
  action: string,
  target: AuditTarget,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await ctx.prisma.auditLog.create({
    data: {
      tenantId: ctx.session.user.tenantId,
      action,
      performedById: ctx.session.user.id,
      targetType: target.type,
      targetId: target.id,
      // undefined → NULL en base (valeur par défaut de la colonne)
      metadata: metadata as Prisma.InputJsonValue | undefined,
    },
  });
}
