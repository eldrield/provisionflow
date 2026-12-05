import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { inventoryRouter } from "./inventory";
import { AssetStatus, UnresolvedAssetStatus } from "~/server/db";

vi.mock("~/lib/notifications", () => ({
  dispatch: vi.fn().mockResolvedValue(undefined),
}));

const mockPrisma = {
  asset: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  assetHistory: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  unresolvedAsset: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  auditLog: {
    create: vi.fn().mockResolvedValue({}),
  },
  $transaction: vi.fn(),
};

const mockCtx = {
  headers: new Headers(),
  session: {
    user: {
      id: "admin1",
      role: "ADMIN" as const,
      name: "Admin User",
      tenantId: "tenant1",
      permissions: {},
      isBackupAdmin: false,
    },
    expires: "2025-01-01T00:00:00.000Z",
  },
  prisma: mockPrisma,
};

// Helper functions to create mock data
const mockAsset = (overrides: Record<string, unknown> = {}) => ({
  id: "c1234567890abcdef1234567890abcdef",
  tag: "LAP-001",
  type: "Laptop",
  make: "Dell",
  model: "Latitude",
  serialNumber: null,
  status: AssetStatus.AVAILABLE,
  assignedToId: null,
  site: "Montréal",
  notes: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  assignedTo: null,
  history: [],
  ...overrides,
});

const mockAssetHistory = (overrides: Record<string, unknown> = {}) => ({
  id: "c1234567890abcdef1234567890abcde1",
  assetId: "c1234567890abcdef1234567890abcdef",
  action: "CREATED",
  performedById: "admin1",
  note: null,
  createdAt: new Date(),
  performedBy: { id: "admin1", username: "admin" },
  ...overrides,
});

const mockUnresolvedAsset = (overrides: Record<string, unknown> = {}) => ({
  id: "c1234567890abcdef1234567890abcde2",
  tag: "UNKNOWN-001",
  reportedById: "tech1",
  status: UnresolvedAssetStatus.OPEN,
  reportedAt: new Date(),
  reportedBy: { id: "tech1", username: "technician" },
  ...overrides,
});

describe("inventoryRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getAll", () => {
    it("should return all assets with assignedTo relation", async () => {
      const mockAssets = [
        mockAsset({
          id: "asset1",
          tag: "LAP-001",
          type: "Laptop",
          make: "Dell",
          model: "Latitude",
          status: AssetStatus.AVAILABLE,
          site: "Montréal",
          assignedTo: null,
        }),
        mockAsset({
          id: "asset2",
          tag: "LAP-002",
          type: "Laptop",
          make: "HP",
          model: "EliteBook",
          status: AssetStatus.ASSIGNED,
          site: "Québec",
          assignedTo: { id: "user1", username: "john.doe" },
        }),
      ];

      mockPrisma.asset.findMany.mockResolvedValue(mockAssets);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.getAll();

      expect(mockPrisma.asset.findMany).toHaveBeenCalledWith({
        where: {},
        include: {
          assignedTo: {
            select: {
              id: true,
              username: true,
            },
          },
          employeeAssets: {
            select: {
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      expect(result).toEqual(mockAssets);
    });

    it("should filter assets by status", async () => {
      const mockAssets = [
        mockAsset({
          id: "asset1",
          tag: "LAP-001",
          type: "Laptop",
          make: "Dell",
          model: "Latitude",
          status: AssetStatus.AVAILABLE,
          site: "Montréal",
          assignedTo: null,
        }),
      ];

      mockPrisma.asset.findMany.mockResolvedValue(mockAssets);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.getAll({ status: AssetStatus.AVAILABLE });

      expect(mockPrisma.asset.findMany).toHaveBeenCalledWith({
        where: {
          status: AssetStatus.AVAILABLE,
        },
        include: {
          assignedTo: {
            select: {
              id: true,
              username: true,
            },
          },
          employeeAssets: {
            select: {
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      expect(result).toEqual(mockAssets);
    });
  });

  describe("getById", () => {
    it("should return asset with full history", async () => {
      const mockAssetWithHistory = mockAsset({
        id: "asset1",
        tag: "LAP-001",
        type: "Laptop",
        make: "Dell",
        model: "Latitude",
        status: AssetStatus.AVAILABLE,
        site: "Montréal",
        assignedTo: null,
        history: [
          mockAssetHistory({
            id: "hist1",
            action: "CREATED",
            performedBy: { id: "admin1", username: "admin" },
          }),
        ],
      });

      mockPrisma.asset.findUnique.mockResolvedValue(mockAssetWithHistory);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.getById({ id: "c1234567890abcdef1234567890abcdef" });

      expect(mockPrisma.asset.findUnique).toHaveBeenCalledWith({
        where: { id: "c1234567890abcdef1234567890abcdef" },
        include: {
          history: {
            orderBy: {
              createdAt: "desc",
            },
            include: {
              performedBy: {
                select: {
                  id: true,
                  username: true,
                },
              },
            },
          },
          assignedTo: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      });

      expect(result).toEqual(mockAssetWithHistory);
    });

    it("should throw NOT_FOUND error for non-existent asset", async () => {
      mockPrisma.asset.findUnique.mockResolvedValue(null);

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.getById({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toThrow(TRPCError);
      await expect(caller.getById({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toHaveProperty("code", "NOT_FOUND");
    });
  });

  describe("create", () => {
    it("should create asset with AVAILABLE status and history entry", async () => {
      const input = {
        tag: "LAP-001",
        type: "Laptop",
        make: "Dell",
        model: "Latitude",
        serialNumber: "123ABC",
        site: "Montréal",
        notes: "Test asset",
      };

      const createdAsset = mockAsset({
        ...input,
        id: "c1234567890abcdef1234567890abcdef",
        status: AssetStatus.AVAILABLE,
      });

      const historyEntry = mockAssetHistory({
        id: "c1234567890abcdef1234567890abcde1",
        assetId: "c1234567890abcdef1234567890abcdef",
        action: "CREATED",
        performedById: mockCtx.session.user.id,
      });

      // Mock the transaction
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          asset: {
            create: vi.fn().mockResolvedValue(createdAsset),
          },
          assetHistory: {
            create: vi.fn().mockResolvedValue(historyEntry),
          },
        } as any; // eslint-disable-line @typescript-eslint/no-explicit-any

        return await callback(tx);
      });

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.create(input);

      expect(result).toEqual(createdAsset);
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "ASSET_CREATED",
          targetType: "Asset",
          targetId: "c1234567890abcdef1234567890abcdef",
          tenantId: "tenant1",
          performedById: "admin1",
        }),
      });
    });
  });

  describe("update", () => {
    it("should update asset and append history entry", async () => {
      const existingAsset = mockAsset({
        id: "c1234567890abcdef1234567890abcdef",
        tag: "LAP-001",
        type: "Laptop",
        make: "Dell",
        model: "Latitude",
        status: AssetStatus.AVAILABLE,
        site: "Montréal",
      });

      const input = {
        id: "c1234567890abcdef1234567890abcdef",
        tag: "LAP-001-UPDATED",
        type: "Laptop",
        make: "Dell",
        model: "Latitude 7420",
        site: "Montréal",
      };

      const updatedAsset = mockAsset({
        ...existingAsset,
        ...input,
      });

      const historyEntry = mockAssetHistory({
        id: "c1234567890abcdef1234567890abcde2",
        assetId: "c1234567890abcdef1234567890abcdef",
        action: "UPDATED",
        note: "Actif mis à jour",
        performedById: mockCtx.session.user.id,
      });

      mockPrisma.asset.findUnique.mockResolvedValue(existingAsset);

      // Mock the transaction
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          asset: {
            update: vi.fn().mockResolvedValue(updatedAsset),
          },
          assetHistory: {
            create: vi.fn().mockResolvedValue(historyEntry),
          },
        } as any; // eslint-disable-line @typescript-eslint/no-explicit-any

        return await callback(tx);
      });

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.update(input);

      expect(result).toEqual(updatedAsset);
      expect(mockPrisma.asset.findUnique).toHaveBeenCalledWith({
        where: { id: "c1234567890abcdef1234567890abcdef" },
      });
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "ASSET_UPDATED",
          targetType: "Asset",
          targetId: "c1234567890abcdef1234567890abcdef",
          tenantId: "tenant1",
          performedById: "admin1",
        }),
      });
    });

    it("should throw NOT_FOUND error for non-existent asset", async () => {
      mockPrisma.asset.findUnique.mockResolvedValue(null);

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.update({ id: "c1234567890abcdef1234567890abcdef", tag: "UPDATED" })).rejects.toThrow(TRPCError);
      await expect(caller.update({ id: "c1234567890abcdef1234567890abcdef", tag: "UPDATED" })).rejects.toHaveProperty("code", "NOT_FOUND");
    });
  });

  describe("delete", () => {
    it("should soft delete AVAILABLE asset and append history entry", async () => {
      const availableAsset = mockAsset({
        id: "c1234567890abcdef1234567890abcdef",
        tag: "LAP-001",
        type: "Laptop",
        make: "Dell",
        model: "Latitude",
        status: AssetStatus.AVAILABLE,
        site: "Montréal",
      });

      const retiredAsset = mockAsset({
        ...availableAsset,
        status: AssetStatus.RETIRED,
      });

      const historyEntry = mockAssetHistory({
        id: "c1234567890abcdef1234567890abcde3",
        assetId: "c1234567890abcdef1234567890abcdef",
        action: "RETIRED",
        performedById: mockCtx.session.user.id,
      });

      mockPrisma.asset.findUnique.mockResolvedValue(availableAsset);

      // Mock the transaction
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          asset: {
            update: vi.fn().mockResolvedValue(retiredAsset),
          },
          assetHistory: {
            create: vi.fn().mockResolvedValue(historyEntry),
          },
        } as any; // eslint-disable-line @typescript-eslint/no-explicit-any

        return await callback(tx);
      });

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.delete({ id: "c1234567890abcdef1234567890abcdef" });

      expect(result).toEqual(retiredAsset);
      expect(mockPrisma.asset.findUnique).toHaveBeenCalledWith({
        where: { id: "c1234567890abcdef1234567890abcdef" },
      });
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "ASSET_RETIRED",
          targetType: "Asset",
          targetId: "c1234567890abcdef1234567890abcdef",
          tenantId: "tenant1",
          performedById: "admin1",
        }),
      });
    });

    it("should throw BAD_REQUEST error for ASSIGNED asset", async () => {
      const assignedAsset = mockAsset({
        id: "c1234567890abcdef1234567890abcdef",
        tag: "LAP-001",
        type: "Laptop",
        make: "Dell",
        model: "Latitude",
        status: AssetStatus.ASSIGNED,
        site: "Montréal",
      });

      mockPrisma.asset.findUnique.mockResolvedValue(assignedAsset);

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.delete({ id: "c1234567890abcdef1234567890abcdef" })).rejects.toThrow(TRPCError);
      await expect(caller.delete({ id: "c1234567890abcdef1234567890abcdef" })).rejects.toHaveProperty("code", "BAD_REQUEST");
      await expect(caller.delete({ id: "c1234567890abcdef1234567890abcdef" })).rejects.toHaveProperty("message", "Seuls les actifs disponibles peuvent être retirés.");
    });

    it("should throw NOT_FOUND error for non-existent asset", async () => {
      mockPrisma.asset.findUnique.mockResolvedValue(null);

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.delete({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toThrow(TRPCError);
      await expect(caller.delete({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toHaveProperty("code", "NOT_FOUND");
    });
  });

  describe("assign", () => {
    it("should assign asset: updates status → ASSIGNED, sets assignedToId, appends AssetHistory action: ASSIGNED", async () => {
      const availableAsset = mockAsset({
        id: "c1234567890abcdef1234567890abcdef",
        tag: "LAP-001",
        type: "Laptop",
        make: "Dell",
        model: "Latitude",
        status: AssetStatus.AVAILABLE,
        site: "Montréal",
        assignedToId: null,
      });

      const assignedAsset = mockAsset({
        ...availableAsset,
        status: AssetStatus.ASSIGNED,
        assignedToId: "cl1234567890abcdef1234567890abcde",
        assignedTo: { id: "cl1234567890abcdef1234567890abcde", username: "technician" },
      });

      const historyEntry = mockAssetHistory({
        id: "c1234567890abcdef1234567890abcde4",
        assetId: "c1234567890abcdef1234567890abcdef",
        action: "ASSIGNED",
        performedById: mockCtx.session.user.id,
        note: "Assigné via demande cl1234567890abcdef1234567890abcdef",
      });

      // Capture the transaction object for verification
      const tx: Record<string, unknown> = {
        asset: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUnique: vi.fn().mockResolvedValue(assignedAsset)
        },
        assetHistory: {
          create: vi.fn().mockResolvedValue(historyEntry),
        },
      };

      mockPrisma.$transaction.mockImplementation(async (callback) => {
        return await callback(tx);
      });

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.assign({
        assetId: "c1234567890abcdef1234567890abcdef",
        employeeId: "cl1234567890abcdef1234567890abcde",
        requestId: "cl1234567890abcdef1234567890abcdef",
      });

      expect(result).toEqual(assignedAsset);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((tx as any).asset.findUnique).toHaveBeenCalledWith({
        where: { id: "c1234567890abcdef1234567890abcdef" },
        include: { assignedTo: { select: { id: true, username: true } } },
      });
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "ASSET_ASSIGNED",
          targetType: "Asset",
          targetId: "c1234567890abcdef1234567890abcdef",
          tenantId: "tenant1",
          performedById: "admin1",
          metadata: {
            employeeId: "cl1234567890abcdef1234567890abcde",
            requestId: "cl1234567890abcdef1234567890abcdef",
          },
        }),
      });
    });

    it("should throw NOT_FOUND when asset does not exist", async () => {
      mockPrisma.asset.findUnique.mockResolvedValue(null);

      // Mock the transaction
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          asset: {
            updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            findUnique: vi.fn().mockResolvedValue(null),
          },
          assetHistory: {
            create: vi.fn(),
          },
        } as any; // eslint-disable-line @typescript-eslint/no-explicit-any

        return await callback(tx);
      });

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.assign({
        assetId: "c1234567890abcdef1234567890abcde0",
        employeeId: "cl1234567890abcdef1234567890abcde",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toThrow(TRPCError);
      await expect(caller.assign({
        assetId: "c1234567890abcdef1234567890abcde0",
        employeeId: "cl1234567890abcdef1234567890abcde",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toHaveProperty("code", "NOT_FOUND");
    });

    it("should throw BAD_REQUEST when asset is not AVAILABLE", async () => {
      const assignedAsset = mockAsset({
        id: "c1234567890abcdef1234567890abcdef",
        status: AssetStatus.ASSIGNED,
      });

      mockPrisma.asset.findUnique.mockResolvedValue(assignedAsset);

      // Mock the transaction
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          asset: {
            updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            findUnique: vi.fn().mockResolvedValue(assignedAsset),
          },
          assetHistory: {
            create: vi.fn(),
          },
        } as any; // eslint-disable-line @typescript-eslint/no-explicit-any

        return await callback(tx);
      });

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.assign({
        assetId: "c1234567890abcdef1234567890abcdef",
        employeeId: "cl1234567890abcdef1234567890abcde",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toThrow(TRPCError);
      await expect(caller.assign({
        assetId: "c1234567890abcdef1234567890abcdef",
        employeeId: "cl1234567890abcdef1234567890abcde",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toHaveProperty("code", "BAD_REQUEST");
      await expect(caller.assign({
        assetId: "c1234567890abcdef1234567890abcdef",
        employeeId: "cl1234567890abcdef1234567890abcde",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toHaveProperty("message", "Cet actif n'est pas disponible.");
    });
  });

  describe("getAvailableForSite", () => {
    it("returns only AVAILABLE assets for the given site", async () => {
      const availableAssets = [
        mockAsset({
          id: "asset1",
          tag: "LAP-001",
          type: "Laptop",
          make: "Dell",
          model: "Latitude",
          status: AssetStatus.AVAILABLE,
          site: "Montréal",
        }),
        mockAsset({
          id: "asset2",
          tag: "LAP-002",
          type: "Laptop",
          make: "HP",
          model: "EliteBook",
          status: AssetStatus.AVAILABLE,
          site: "Montréal",
        }),
      ];

      mockPrisma.asset.findMany.mockResolvedValue(availableAssets);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.getAvailableForSite({ site: "Montréal" });

      expect(mockPrisma.asset.findMany).toHaveBeenCalledWith({
        where: {
          status: AssetStatus.AVAILABLE,
          site: "Montréal",
        },
        select: {
          id: true,
          tag: true,
          type: true,
          make: true,
          model: true,
          site: true,
        },
        orderBy: {
          tag: "asc",
        },
      });

      expect(result).toEqual(availableAssets);
    });
  });

  describe("getAssignedByRequest", () => {
    it("returns assets whose AssetHistory has action: ASSIGNED and note containing the requestId", async () => {
      const historyEntries = [
        { assetId: "asset1" },
        { assetId: "asset2" },
      ];

      const assignedAssets = [
        mockAsset({
          id: "asset1",
          tag: "LAP-001",
          type: "Laptop",
          make: "Dell",
          model: "Latitude",
          status: AssetStatus.ASSIGNED,
          site: "Montréal",
        }),
        mockAsset({
          id: "asset2",
          tag: "LAP-002",
          type: "Laptop",
          make: "HP",
          model: "EliteBook",
          status: AssetStatus.ASSIGNED,
          site: "Montréal",
        }),
      ];

      mockPrisma.assetHistory.findMany.mockResolvedValue(historyEntries);
      mockPrisma.asset.findMany.mockResolvedValue(assignedAssets);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.getAssignedByRequest({ requestId: "cl1234567890abcdef1234567890abcdef" });

      expect(mockPrisma.assetHistory.findMany).toHaveBeenCalledWith({
        where: {
          action: "ASSIGNED",
          note: { contains: "cl1234567890abcdef1234567890abcdef" },
        },
        select: { assetId: true },
      });
      expect(mockPrisma.asset.findMany).toHaveBeenCalledWith({
        where: { id: { in: ["asset1", "asset2"] } },
        select: { 
          id: true, 
          tag: true, 
          type: true, 
          make: true, 
          model: true, 
          site: true, 
          status: true 
        },
      });
      expect(result).toEqual(assignedAssets);
    });

    it("returns empty array when no assets assigned for request", async () => {
      mockPrisma.assetHistory.findMany.mockResolvedValue([]);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.getAssignedByRequest({ requestId: "cl1234567890abcdef1234567890abcdef" });

      expect(result).toEqual([]);
      expect(mockPrisma.asset.findMany).not.toHaveBeenCalled();
    });
  });

  describe("unassign", () => {
    it("should unassign asset: updates status → AVAILABLE, sets assignedToId → null, appends AssetHistory action: UNASSIGNED", async () => {
      const assignedAsset = mockAsset({
        id: "c1234567890abcdef1234567890abcdef",
        tag: "LAP-001",
        type: "Laptop",
        make: "Dell",
        model: "Latitude",
        status: AssetStatus.ASSIGNED,
        site: "Montréal",
        assignedToId: "cl1234567890abcdef1234567890abcde",
      });

      const unassignedAsset = mockAsset({
        ...assignedAsset,
        status: AssetStatus.AVAILABLE,
        assignedToId: null,
        assignedTo: null,
      });

      const historyEntry = mockAssetHistory({
        id: "c1234567890abcdef1234567890abcde5",
        assetId: "c1234567890abcdef1234567890abcdef",
        action: "UNASSIGNED",
        performedById: mockCtx.session.user.id,
        note: "Désassigné via demande cl1234567890abcdef1234567890abcdef",
      });

      // Mock the transaction
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          asset: {
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
            findUnique: vi.fn().mockResolvedValue(unassignedAsset),
          },
          assetHistory: {
            create: vi.fn().mockResolvedValue(historyEntry),
          },
        } as any; // eslint-disable-line @typescript-eslint/no-explicit-any

        return await callback(tx);
      });

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.unassign({
        assetId: "c1234567890abcdef1234567890abcdef",
        requestId: "cl1234567890abcdef1234567890abcdef",
      });

      expect(result).toEqual(unassignedAsset);
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "ASSET_UNASSIGNED",
          targetType: "Asset",
          targetId: "c1234567890abcdef1234567890abcdef",
          tenantId: "tenant1",
          performedById: "admin1",
          metadata: {
            requestId: "cl1234567890abcdef1234567890abcdef",
          },
        }),
      });
    });

    it("should throw NOT_FOUND when asset does not exist", async () => {
      // Mock the transaction
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          asset: {
            updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            findUnique: vi.fn().mockResolvedValue(null),
          },
          assetHistory: {
            create: vi.fn(),
          },
        } as any; // eslint-disable-line @typescript-eslint/no-explicit-any

        return await callback(tx);
      });

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.unassign({
        assetId: "c1234567890abcdef1234567890abcde0",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toThrow(TRPCError);
      await expect(caller.unassign({
        assetId: "c1234567890abcdef1234567890abcde0",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toHaveProperty("code", "NOT_FOUND");
      await expect(caller.unassign({
        assetId: "c1234567890abcdef1234567890abcde0",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toHaveProperty("message", "Actif introuvable.");
    });

    it("should throw BAD_REQUEST when asset is not ASSIGNED", async () => {
      const availableAsset = mockAsset({
        id: "c1234567890abcdef1234567890abcdef",
        status: AssetStatus.AVAILABLE,
      });

      // Mock the transaction
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          asset: {
            updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            findUnique: vi.fn().mockResolvedValue(availableAsset),
          },
          assetHistory: {
            create: vi.fn(),
          },
        } as any; // eslint-disable-line @typescript-eslint/no-explicit-any

        return await callback(tx);
      });

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.unassign({
        assetId: "c1234567890abcdef1234567890abcdef",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toThrow(TRPCError);
      await expect(caller.unassign({
        assetId: "c1234567890abcdef1234567890abcdef",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toHaveProperty("code", "BAD_REQUEST");
      await expect(caller.unassign({
        assetId: "c1234567890abcdef1234567890abcdef",
        requestId: "cl1234567890abcdef1234567890abcdef",
      })).rejects.toHaveProperty("message", "Cet actif n'est pas assigné.");
    });
  });

  describe("getAssignedToEmployee", () => {
    it("returns only ASSIGNED assets for the given employeeId", async () => {
      const assignedAssets = [
        mockAsset({
          id: "asset1",
          tag: "LAP-001",
          type: "Laptop",
          make: "Dell",
          model: "Latitude",
          status: AssetStatus.ASSIGNED,
          site: "Montréal",
          assignedToId: "cl1234567890abcdef1234567890abcde",
        }),
        mockAsset({
          id: "asset2",
          tag: "LAP-002",
          type: "Laptop",
          make: "HP",
          model: "EliteBook",
          status: AssetStatus.ASSIGNED,
          site: "Montréal",
          assignedToId: "cl1234567890abcdef1234567890abcde",
        }),
      ];

      mockPrisma.asset.findMany.mockResolvedValue(assignedAssets);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.getAssignedToEmployee({ employeeId: "cl1234567890abcdef1234567890abcde" });

      expect(mockPrisma.asset.findMany).toHaveBeenCalledWith({
        where: {
          assignedToId: "cl1234567890abcdef1234567890abcde",
          status: AssetStatus.ASSIGNED,
        },
        select: {
          id: true,
          tag: true,
          type: true,
          make: true,
          model: true,
          site: true,
          status: true,
        },
        orderBy: {
          tag: "asc",
        },
      });

      expect(result).toEqual(assignedAssets);
    });

    it("returns empty array when no assets assigned to employee", async () => {
      mockPrisma.asset.findMany.mockResolvedValue([]);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.getAssignedToEmployee({ employeeId: "cl1234567890abcdef1234567890abcde" });

      expect(result).toEqual([]);
    });
  });

  describe("scan", () => {
    it("should return { found: true, asset } when asset exists by tag", async () => {
      const existingAsset = mockAsset({
        id: "asset1",
        tag: "LAP-001",
        type: "Laptop",
        make: "Dell",
        model: "Latitude",
        status: AssetStatus.AVAILABLE,
        site: "Montréal",
        assignedTo: { id: "user1", username: "john.doe" },
      });

      mockPrisma.asset.findUnique.mockResolvedValue(existingAsset);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.scan({ tag: "LAP-001" });

      expect(mockPrisma.asset.findUnique).toHaveBeenCalledWith({
        where: { tag: "LAP-001" },
        include: {
          assignedTo: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      });

      expect(result).toEqual({ found: true, asset: existingAsset });
    });

    it("should create UnresolvedAsset and call dispatch when tag not found", async () => {
      const { dispatch } = await import("~/lib/notifications");
      
      const createdUnresolvedAsset = mockUnresolvedAsset({
        id: "c1234567890abcdef1234567890abcde3",
        tag: "UNKNOWN-001",
        reportedById: mockCtx.session.user.id,
        status: UnresolvedAssetStatus.OPEN,
      });

      mockPrisma.asset.findUnique.mockResolvedValue(null);
      mockPrisma.unresolvedAsset.create.mockResolvedValue(createdUnresolvedAsset);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.scan({ tag: "UNKNOWN-001" });

      expect(mockPrisma.asset.findUnique).toHaveBeenCalledWith({
        where: { tag: "UNKNOWN-001" },
        include: {
          assignedTo: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      });

      expect(mockPrisma.unresolvedAsset.create).toHaveBeenCalledWith({
        data: {
          tag: "UNKNOWN-001",
          reportedById: mockCtx.session.user.id,
          status: UnresolvedAssetStatus.OPEN,
        },
      });

      expect(dispatch).toHaveBeenCalledWith("asset.unresolved", { 
        assetTag: "UNKNOWN-001", 
        prisma: mockPrisma 
      });

      expect(result).toEqual({ found: false, unresolvedAssetId: "c1234567890abcdef1234567890abcde3" });
    });
  });

  describe("getUnresolved", () => {
    it("should return only OPEN unresolved assets with reportedBy relation", async () => {
      const mockUnresolvedAssets = [
        mockUnresolvedAsset({
          id: "c1234567890abcdef1234567890abcde4",
          tag: "UNKNOWN-001",
          status: UnresolvedAssetStatus.OPEN,
          reportedBy: { id: "tech1", username: "technician1" },
        }),
        mockUnresolvedAsset({
          id: "c1234567890abcdef1234567890abcde5", 
          tag: "UNKNOWN-002",
          status: UnresolvedAssetStatus.OPEN,
          reportedBy: { id: "tech2", username: "technician2" },
        }),
      ];

      mockPrisma.unresolvedAsset.findMany.mockResolvedValue(mockUnresolvedAssets);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.getUnresolved();

      expect(mockPrisma.unresolvedAsset.findMany).toHaveBeenCalledWith({
        where: { status: UnresolvedAssetStatus.OPEN },
        include: {
          reportedBy: {
            select: {
              id: true,
              username: true,
            },
          },
        },
        orderBy: { reportedAt: "desc" },
      });

      expect(result).toEqual(mockUnresolvedAssets);
    });
  });

  describe("dismissUnresolved", () => {
    it("should transition status to DISMISSED", async () => {
      const existingUnresolvedAsset = mockUnresolvedAsset({
        id: "c1234567890abcdef1234567890abcde6",
        tag: "UNKNOWN-001",
        status: UnresolvedAssetStatus.OPEN,
      });

      const dismissedUnresolvedAsset = mockUnresolvedAsset({
        id: "c1234567890abcdef1234567890abcde6",
        tag: "UNKNOWN-001",
        status: UnresolvedAssetStatus.DISMISSED,
      });

      mockPrisma.unresolvedAsset.findUnique.mockResolvedValue(existingUnresolvedAsset);
      mockPrisma.unresolvedAsset.update.mockResolvedValue(dismissedUnresolvedAsset);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde6" });

      expect(mockPrisma.unresolvedAsset.findUnique).toHaveBeenCalledWith({
        where: { id: "c1234567890abcdef1234567890abcde6" },
      });

      expect(mockPrisma.unresolvedAsset.update).toHaveBeenCalledWith({
        where: { id: "c1234567890abcdef1234567890abcde6" },
        data: { status: UnresolvedAssetStatus.DISMISSED },
      });

      expect(result).toEqual(dismissedUnresolvedAsset);
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "ASSET_UNRESOLVED_DISMISSED",
          targetType: "UnresolvedAsset",
          targetId: "c1234567890abcdef1234567890abcde6",
          tenantId: "tenant1",
          performedById: "admin1",
        }),
      });
    });

    it("should throw NOT_FOUND when id does not exist", async () => {
      mockPrisma.unresolvedAsset.findUnique.mockResolvedValue(null);

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toThrow(TRPCError);
      await expect(caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toHaveProperty("code", "NOT_FOUND");
      await expect(caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toHaveProperty("message", "Actif non résolu introuvable.");
    });

    it("should throw BAD_REQUEST when already DISMISSED", async () => {
      const dismissedUnresolvedAsset = mockUnresolvedAsset({
        id: "c1234567890abcdef1234567890abcde7",
        status: UnresolvedAssetStatus.DISMISSED,
      });

      mockPrisma.unresolvedAsset.findUnique.mockResolvedValue(dismissedUnresolvedAsset);

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde7" })).rejects.toThrow(TRPCError);
      await expect(caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde7" })).rejects.toHaveProperty("code", "BAD_REQUEST");
      await expect(caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde7" })).rejects.toHaveProperty("message", "Cet actif a déjà été traité.");
    });

    it("should throw BAD_REQUEST when already RESOLVED", async () => {
      const resolvedUnresolvedAsset = mockUnresolvedAsset({
        id: "c1234567890abcdef1234567890abcde8",
        status: UnresolvedAssetStatus.RESOLVED,
      });

      mockPrisma.unresolvedAsset.findUnique.mockResolvedValue(resolvedUnresolvedAsset);

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde8" })).rejects.toThrow(TRPCError);
      await expect(caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde8" })).rejects.toHaveProperty("code", "BAD_REQUEST");
      await expect(caller.dismissUnresolved({ id: "c1234567890abcdef1234567890abcde8" })).rejects.toHaveProperty("message", "Cet actif a déjà été traité.");
    });
  });

  describe("resolveUnresolved", () => {
    it("should throw BAD_REQUEST when status is not OPEN", async () => {
      const existingUnresolvedAsset = mockUnresolvedAsset({ status: UnresolvedAssetStatus.DISMISSED });
      mockPrisma.unresolvedAsset.findUnique.mockResolvedValue(existingUnresolvedAsset);

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.resolveUnresolved({ id: existingUnresolvedAsset.id })).rejects.toHaveProperty("code", "BAD_REQUEST");
    });

    it("should transition status to RESOLVED", async () => {
      const existingUnresolvedAsset = mockUnresolvedAsset({
        id: "c1234567890abcdef1234567890abcde9",
        tag: "UNKNOWN-001",
        status: UnresolvedAssetStatus.OPEN,
      });

      const resolvedUnresolvedAsset = mockUnresolvedAsset({
        id: "c1234567890abcdef1234567890abcde9",
        tag: "UNKNOWN-001",
        status: UnresolvedAssetStatus.RESOLVED,
      });

      mockPrisma.unresolvedAsset.findUnique.mockResolvedValue(existingUnresolvedAsset);
      mockPrisma.unresolvedAsset.update.mockResolvedValue(resolvedUnresolvedAsset);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.resolveUnresolved({ id: "c1234567890abcdef1234567890abcde9" });

      expect(mockPrisma.unresolvedAsset.findUnique).toHaveBeenCalledWith({
        where: { id: "c1234567890abcdef1234567890abcde9" },
      });

      expect(mockPrisma.unresolvedAsset.update).toHaveBeenCalledWith({
        where: { id: "c1234567890abcdef1234567890abcde9" },
        data: { status: UnresolvedAssetStatus.RESOLVED },
      });

      expect(result).toEqual(resolvedUnresolvedAsset);
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "ASSET_UNRESOLVED_RESOLVED",
          targetType: "UnresolvedAsset",
          targetId: "c1234567890abcdef1234567890abcde9",
          tenantId: "tenant1",
          performedById: "admin1",
        }),
      });
    });

    it("should throw NOT_FOUND when id does not exist", async () => {
      mockPrisma.unresolvedAsset.findUnique.mockResolvedValue(null);

      const caller = inventoryRouter.createCaller(mockCtx);

      await expect(caller.resolveUnresolved({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toThrow(TRPCError);
      await expect(caller.resolveUnresolved({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toHaveProperty("code", "NOT_FOUND");
      await expect(caller.resolveUnresolved({ id: "c1234567890abcdef1234567890abcde0" })).rejects.toHaveProperty("message", "Actif non résolu introuvable.");
    });
  });

  describe("search", () => {
    it("returns up to 10 assets matching tag substring", async () => {
      const results = [mockAsset({ tag: "PC-001" }), mockAsset({ tag: "PC-002" })];
      mockPrisma.asset.findMany.mockResolvedValue(results);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.search({ query: "PC" });

      expect(mockPrisma.asset.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ OR: expect.arrayContaining([expect.objectContaining({ tag: expect.anything() })]) }),
          take: 10,
        })
      );
      expect(result).toEqual(results);
    });

    it("returns assets matching make or model (case-insensitive)", async () => {
      const results = [mockAsset({ make: "Dell", model: "XPS" })];
      mockPrisma.asset.findMany.mockResolvedValue(results);

      const caller = inventoryRouter.createCaller(mockCtx);
      const result = await caller.search({ query: "dell" });

      expect(mockPrisma.asset.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ make: expect.objectContaining({ mode: "insensitive" }) }),
            ]),
          }),
        })
      );
      expect(result).toEqual(results);
    });

    it("throws FORBIDDEN for HR role", async () => {
      const hrCtx = {
        ...mockCtx,
        session: { ...mockCtx.session, user: { ...mockCtx.session.user, role: "HR" as const } },
      };
      const caller = inventoryRouter.createCaller(hrCtx);
      await expect(caller.search({ query: "test" })).rejects.toThrow(TRPCError);
    });
  });
});
