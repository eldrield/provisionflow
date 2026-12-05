import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { licenseRouter } from "./license";

const mockPrisma = {
  softwareLicense: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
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
      id: "tech1",
      role: "TECHNICIAN" as const,
      name: "Tech User",
      tenantId: "tenant1",
      permissions: {},
      isBackupAdmin: false,
    },
    expires: "2025-01-01T00:00:00.000Z",
  },
  prisma: mockPrisma,
};

// Helper functions to create mock data
const mockLicense = (overrides: Record<string, unknown> = {}) => ({
  id: "cltest1234567890abcdef12345678",
  name: "Microsoft Office",
  licenseKey: "ABCD-1234-EFGH-5678",
  assignedToId: null,
  assignedAssetId: null,
  expiresAt: new Date("2025-12-31"),
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const mockUser = (overrides: Record<string, unknown> = {}) => ({
  id: "cltest1234567890abcdef12345679",
  username: "testuser",
  role: "TECHNICIAN",
  ...overrides,
});

const mockAsset = (overrides: Record<string, unknown> = {}) => ({
  id: "cltest1234567890abcdef12345680",
  tag: "LAP-001",
  ...overrides,
});

describe("licenseRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock $transaction to execute the callback directly with mockPrisma
    mockPrisma.$transaction.mockImplementation(async (callback) => {
      return callback(mockPrisma);
    });
  });

  describe("getUnassigned", () => {
    it("returns only unassigned licenses with masked keys", async () => {
      const licenses = [
        mockLicense({ id: "cltest1234567890abcdef12345678", assignedToId: null, licenseKey: "ABCD-1234-EFGH-5678" }),
        mockLicense({ id: "cltest1234567890abcdef12345679", assignedToId: "cltest1234567890abcdef12345680" }),
        mockLicense({ id: "cltest1234567890abcdef12345681", assignedToId: null, licenseKey: null }),
      ];

      mockPrisma.softwareLicense.findMany.mockResolvedValue(licenses.filter(l => l.assignedToId === null));

      const caller = licenseRouter.createCaller(mockCtx);
      const result = await caller.getUnassigned();

      expect(mockPrisma.softwareLicense.findMany).toHaveBeenCalledWith({
        where: { assignedToId: null },
        select: {
          id: true,
          name: true,
          licenseKey: true,
          assignedToId: true,
          assignedAssetId: true,
          expiresAt: true,
        },
        orderBy: { name: "asc" },
      });
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe("cltest1234567890abcdef12345678");
      expect(result[1].id).toBe("cltest1234567890abcdef12345681");
      // Keys must be masked — raw key must not appear in result
      expect(result[0].licenseKey).toBe("ABCD••••5678");
      expect(result[1].licenseKey).toBeNull();
    });
  });

  describe("getByEmployee", () => {
    it("returns licenses assigned to specific employee", async () => {
      const employeeId = "cltest1234567890abcdef12345680";
      const licenses = [
        mockLicense({ id: "cltest1234567890abcdef12345678", assignedToId: employeeId, assignedAsset: mockAsset({ tag: "LAP-001" }) }),
        mockLicense({ id: "cltest1234567890abcdef12345679", assignedToId: employeeId, assignedAsset: mockAsset({ tag: "LAP-002" }) }),
        mockLicense({ id: "cltest1234567890abcdef12345681", assignedToId: "cltest1234567890abcdef12345682" }),
      ];

      mockPrisma.softwareLicense.findMany.mockResolvedValue(licenses.filter(l => l.assignedToId === employeeId));

      const caller = licenseRouter.createCaller(mockCtx);
      const result = await caller.getByEmployee({ employeeId });

      expect(mockPrisma.softwareLicense.findMany).toHaveBeenCalledWith({
        where: { assignedToId: employeeId },
        include: {
          assignedAsset: {
            select: {
              id: true,
              tag: true,
            },
          },
        },
        orderBy: { name: "asc" },
      });
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe("cltest1234567890abcdef12345678");
      expect(result[1].id).toBe("cltest1234567890abcdef12345679");
    });
  });

  describe("assign", () => {
    it("assigns license to employee successfully", async () => {
      const licenseId = "cltest1234567890abcdef12345678";
      const employeeId = "cltest1234567890abcdef12345680";
      const assetId = "cltest1234567890abcdef12345681";
      const updatedLicense = mockLicense({
        id: licenseId,
        assignedToId: employeeId,
        assignedAssetId: assetId,
        assignedTo: mockUser({ id: employeeId }),
        assignedAsset: mockAsset({ id: assetId }),
      });

      mockPrisma.softwareLicense.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.softwareLicense.findUnique.mockResolvedValue(updatedLicense);

      const caller = licenseRouter.createCaller(mockCtx);
      const result = await caller.assign({ licenseId, employeeId, assetId });

      expect(mockPrisma.softwareLicense.updateMany).toHaveBeenCalledWith({
        where: { id: licenseId, assignedToId: null },
        data: { assignedToId: employeeId, assignedAssetId: assetId },
      });
      expect(result).toEqual(updatedLicense);
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "LICENSE_ASSIGNED",
          targetType: "SoftwareLicense",
          targetId: licenseId,
          tenantId: "tenant1",
          performedById: "tech1",
          metadata: {
            employeeId: employeeId,
            assetId: assetId,
          },
        }),
      });
    });

    it("throws NOT_FOUND when license does not exist", async () => {
      const licenseId = "cltest1234567890abcdef12345699";
      const employeeId = "cltest1234567890abcdef12345680";

      mockPrisma.softwareLicense.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.softwareLicense.findUnique.mockResolvedValue(null);

      const caller = licenseRouter.createCaller(mockCtx);

      await expect(caller.assign({ licenseId, employeeId })).rejects.toThrow(TRPCError);
      await expect(caller.assign({ licenseId, employeeId })).rejects.toThrow("Licence introuvable.");
    });

    it("throws BAD_REQUEST when license already assigned", async () => {
      const licenseId = "cltest1234567890abcdef12345678";
      const employeeId = "cltest1234567890abcdef12345680";
      const existingLicense = mockLicense({ id: licenseId, assignedToId: "cltest1234567890abcdef12345682" });

      mockPrisma.softwareLicense.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.softwareLicense.findUnique.mockResolvedValue(existingLicense);

      const caller = licenseRouter.createCaller(mockCtx);

      await expect(caller.assign({ licenseId, employeeId })).rejects.toThrow(TRPCError);
      await expect(caller.assign({ licenseId, employeeId })).rejects.toThrow("Cette licence est déjà assignée.");
    });

    it("assigns license without asset when assetId not provided", async () => {
      const licenseId = "cltest1234567890abcdef12345678";
      const employeeId = "cltest1234567890abcdef12345680";
      const updatedLicense = mockLicense({
        id: licenseId,
        assignedToId: employeeId,
        assignedAssetId: null,
        assignedTo: mockUser({ id: employeeId }),
        assignedAsset: null,
      });

      mockPrisma.softwareLicense.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.softwareLicense.findUnique.mockResolvedValue(updatedLicense);

      const caller = licenseRouter.createCaller(mockCtx);
      const result = await caller.assign({ licenseId, employeeId });

      expect(mockPrisma.softwareLicense.updateMany).toHaveBeenCalledWith({
        where: { id: licenseId, assignedToId: null },
        data: { assignedToId: employeeId, assignedAssetId: null },
      });
      expect(result).toEqual(updatedLicense);
    });
  });

  describe("revoke", () => {
    it("revokes license successfully", async () => {
      const licenseId = "cltest1234567890abcdef12345678";
      const updatedLicense = mockLicense({
        id: licenseId,
        assignedToId: null,
        assignedAssetId: null,
      });

      mockPrisma.softwareLicense.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.softwareLicense.findUnique.mockResolvedValue(updatedLicense);

      const caller = licenseRouter.createCaller(mockCtx);
      const result = await caller.revoke({ licenseId });

      expect(mockPrisma.softwareLicense.updateMany).toHaveBeenCalledWith({
        where: { id: licenseId, assignedToId: { not: null } },
        data: { assignedToId: null, assignedAssetId: null },
      });
      expect(result).toEqual(updatedLicense);
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "LICENSE_REVOKED",
          targetType: "SoftwareLicense",
          targetId: licenseId,
          tenantId: "tenant1",
          performedById: "tech1",
        }),
      });
    });

    it("throws NOT_FOUND when license does not exist", async () => {
      const licenseId = "cltest1234567890abcdef12345699";

      mockPrisma.softwareLicense.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.softwareLicense.findUnique.mockResolvedValue(null);

      const caller = licenseRouter.createCaller(mockCtx);

      await expect(caller.revoke({ licenseId })).rejects.toThrow(TRPCError);
      await expect(caller.revoke({ licenseId })).rejects.toThrow("Licence introuvable.");
    });

    it("throws BAD_REQUEST when license not assigned", async () => {
      const licenseId = "cltest1234567890abcdef12345678";
      const unassignedLicense = mockLicense({ id: licenseId, assignedToId: null });

      mockPrisma.softwareLicense.updateMany.mockResolvedValue({ count: 0 });
      mockPrisma.softwareLicense.findUnique.mockResolvedValue(unassignedLicense);

      const caller = licenseRouter.createCaller(mockCtx);

      await expect(caller.revoke({ licenseId })).rejects.toThrow(TRPCError);
      await expect(caller.revoke({ licenseId })).rejects.toThrow("Cette licence n'est pas assignée.");
    });
  });

  describe("getAll", () => {
    it("returns all licenses with relations (no licenseKey in select)", async () => {
      // Simulate what Prisma's select returns: no licenseKey field
      const licenses = [
        {
          id: "cltest1234567890abcdef12345678",
          name: "Microsoft Office",
          expiresAt: new Date("2025-12-31"),
          assignedTo: mockUser({ id: "cltest1234567890abcdef12345680", username: "user1" }),
          assignedAsset: mockAsset({ id: "cltest1234567890abcdef12345681", tag: "LAP-001" }),
        },
        {
          id: "cltest1234567890abcdef12345679",
          name: "Adobe CC",
          expiresAt: null,
          assignedTo: null,
          assignedAsset: null,
        },
      ];

      mockPrisma.softwareLicense.findMany.mockResolvedValue(licenses);

      const caller = licenseRouter.createCaller(mockCtx);
      const result = await caller.getAll();

      expect(mockPrisma.softwareLicense.findMany).toHaveBeenCalledWith({
        select: {
          id: true,
          name: true,
          expiresAt: true,
          assignedTo: {
            select: { id: true, username: true },
          },
          assignedAsset: {
            select: { id: true, tag: true },
          },
        },
        orderBy: { name: "asc" },
      });
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe("cltest1234567890abcdef12345678");
      expect(result[1].id).toBe("cltest1234567890abcdef12345679");
    });
  });
});
