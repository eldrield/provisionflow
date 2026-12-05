import { describe, expect, it, vi } from "vitest";
import { dashboardRouter } from "./dashboard";
import { RequestStatus, AssetStatus } from "~/server/db";

const mockPrisma = {
  request: {
    count: vi.fn(),
  },
  asset: {
    count: vi.fn(),
  },
  assetHistory: {
    findMany: vi.fn(),
  },
};

const mockCtx = {
  headers: new Headers(),
  session: {
    user: {
      id: "supervisor1",
      role: "SUPERVISOR" as const,
      name: "Supervisor User",
      tenantId: "tenant1",
      permissions: {},
      isBackupAdmin: false,
    },
    expires: "2025-01-01T00:00:00.000Z",
  },
  prisma: mockPrisma,
};

describe("dashboard router", () => {
  describe("getSummary", () => {
    it("returns correct counts using mocked Prisma count calls", async () => {
      mockPrisma.request.count
        .mockResolvedValueOnce(10) // activeCount
        .mockResolvedValueOnce(3)  // overdueCount
        .mockResolvedValueOnce(25); // completedThisMonth
      mockPrisma.asset.count.mockResolvedValueOnce(15); // availableAssets

      const caller = dashboardRouter.createCaller(mockCtx);
      const result = await caller.getSummary();
      
      expect(result).toEqual({
        activeCount: 10,
        overdueCount: 3,
        completedThisMonth: 25,
        availableAssets: 15,
      });
    });

    it("uses RequestStatus.COMPLETE correctly for active vs completed counts", async () => {
      mockPrisma.request.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(12);
      mockPrisma.asset.count.mockResolvedValueOnce(8);

      const caller = dashboardRouter.createCaller(mockCtx);
      const result = await caller.getSummary();
      
      expect(mockPrisma.request.count).toHaveBeenCalledWith({
        where: { status: { not: RequestStatus.COMPLETE } },
      });
      expect(result.activeCount).toBe(5);
    });

    it("overdueCount counts only non-COMPLETE requests with dueDate < now", async () => {
      mockPrisma.request.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(12);
      mockPrisma.asset.count.mockResolvedValueOnce(8);

      const caller = dashboardRouter.createCaller(mockCtx);
      await caller.getSummary();
      
      // Check that the second call (overdueCount) has the correct where clause
      const overdueCall = mockPrisma.request.count.mock.calls[1];
      expect(overdueCall?.[0]).toEqual({
        where: {
          status: { not: RequestStatus.COMPLETE },
          dueDate: { lt: expect.any(Date) },
        },
      });
    });

    it("availableAssets uses AssetStatus.AVAILABLE", async () => {
      mockPrisma.request.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(12);
      mockPrisma.asset.count.mockResolvedValueOnce(8);

      const caller = dashboardRouter.createCaller(mockCtx);
      await caller.getSummary();
      
      expect(mockPrisma.asset.count).toHaveBeenCalledWith({
        where: { status: AssetStatus.AVAILABLE },
      });
    });
  });

  describe("getActivityFeed", () => {
    it("returns 10 most recent AssetHistory records ordered by createdAt desc", async () => {
      const mockEvents = [
        {
          id: "history1",
          action: "Actif créé",
          createdAt: new Date("2025-01-15T10:00:00Z"),
          asset: { id: "asset1", tag: "PC001" },
          performedBy: { id: "user1", username: "technician1" },
        },
        {
          id: "history2", 
          action: "Actif assigné",
          createdAt: new Date("2025-01-14T15:30:00Z"),
          asset: { id: "asset2", tag: "PC002" },
          performedBy: { id: "user2", username: "technician2" },
        },
      ];

      mockPrisma.assetHistory.findMany.mockResolvedValue(mockEvents);

      const caller = dashboardRouter.createCaller(mockCtx);
      const result = await caller.getActivityFeed();
      
      expect(mockPrisma.assetHistory.findMany).toHaveBeenCalledWith({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          asset: { select: { id: true, tag: true } },
          performedBy: { select: { id: true, username: true } },
        },
      });
      expect(result).toEqual(mockEvents);
    });

    it("returns empty array when no AssetHistory records exist", async () => {
      mockPrisma.assetHistory.findMany.mockResolvedValue([]);

      const caller = dashboardRouter.createCaller(mockCtx);
      const result = await caller.getActivityFeed();
      
      expect(result).toEqual([]);
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
