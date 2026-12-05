import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { protectedProcedure } from "~/lib/auth/rbac";
import { z } from "zod";

export const requestActivityRouter = createTRPCRouter({
  getByRequest: protectedProcedure
    .input(z.object({ requestId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      // Enforce tenantId scoping via request.createdBy.tenantId
      const request = await ctx.prisma.request.findFirst({
        where: {
          id: input.requestId,
          createdBy: { tenantId: ctx.session.user.tenantId },
        },
      });
      if (!request) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Demande non trouvée.",
        });
      }

      return ctx.prisma.requestActivityLog.findMany({
        where: { requestId: input.requestId },
        orderBy: { createdAt: "asc" },
        include: {
          user: {
            select: { id: true, username: true },
          },
        },
      });
    }),
  // NOTE: No update or delete procedures — RequestActivityLog is INSERT/SELECT only (AC8, NFR9)
});
