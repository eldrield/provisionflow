import type { Prisma, PrismaClient } from "@prisma/client";

interface ActivityCtx {
  prisma: PrismaClient;
  session: { user: { id: string; tenantId: string; role: string } };
}

interface LogActivityOptions {
  blockId?: string;
  metadata?: Record<string, unknown>;
}

export async function logActivity(
  ctx: ActivityCtx,
  requestId: string,
  action: string,
  options?: LogActivityOptions,
): Promise<void> {
  await ctx.prisma.requestActivityLog.create({
    data: {
      requestId,
      userId: ctx.session.user.id,
      userRole: ctx.session.user.role,
      action,
      blockId: options?.blockId ?? null,
      // undefined → NULL en base (valeur par défaut de la colonne)
      metadata: options?.metadata as Prisma.InputJsonValue | undefined,
    },
  });
}
