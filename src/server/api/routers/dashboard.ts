import { createTRPCRouter } from "~/server/api/trpc";
import { technicianProcedure } from "~/lib/auth/rbac";
import { RequestStatus, AssetStatus } from "~/server/db";

export const dashboardRouter = createTRPCRouter({
  getSummary: technicianProcedure.query(async ({ ctx }) => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [activeCount, overdueCount, completedThisMonth, availableAssets] =
      await Promise.all([
        ctx.prisma.request.count({
          where: { status: { not: RequestStatus.COMPLETE } },
        }),
        ctx.prisma.request.count({
          where: {
            status: { not: RequestStatus.COMPLETE },
            dueDate: { lt: now },
          },
        }),
        ctx.prisma.request.count({
          where: {
            status: RequestStatus.COMPLETE,
            updatedAt: { gte: startOfMonth },
          },
        }),
        ctx.prisma.asset.count({
          where: { status: AssetStatus.AVAILABLE },
        }),
      ]);

    return { activeCount, overdueCount, completedThisMonth, availableAssets };
  }),

  getActivityFeed: technicianProcedure.query(async ({ ctx }) => {
    return ctx.prisma.assetHistory.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        asset: { select: { id: true, tag: true } },
        performedBy: { select: { id: true, username: true } },
      },
    });
  }),
});
