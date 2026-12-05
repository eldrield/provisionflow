import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const SW_ID_1 = "cldddddddddddddddddddddddddd";
const SW_ID_2 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";

function makeCtx(role = "ADMIN") {
  const mockPrisma = {
    softwareCatalog: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
  };

  return {
    prisma: mockPrisma,
    session: {
      user: {
        id: ADMIN_ID,
        tenantId: TENANT_A,
        role,
        isBackupAdmin: false,
        permissions: {},
      },
    },
  };
}

describe("softwareCatalogRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getAll", () => {
    it("returns only software for ctx.session.user.tenantId", async () => {
      const ctx = makeCtx();
      const mockSoftware = [
        { id: SW_ID_1, name: "Office 365", category: "Productivity", licenseType: "Annual", isActive: true, tenantId: TENANT_A, createdAt: new Date(), updatedAt: new Date() },
      ];
      (ctx.prisma.softwareCatalog.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockSoftware);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.softwareCatalog.getAll();

      expect(ctx.prisma.softwareCatalog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId: TENANT_A } })
      );
      expect(result).toEqual(mockSoftware);
    });

    it("throws FORBIDDEN for non-admin/supervisor roles", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.softwareCatalog.getAll()).rejects.toThrow(TRPCError);
    });
  });

  describe("create", () => {
    it("creates software and logs audit action", async () => {
      const ctx = makeCtx();
      const newSoftware = { id: SW_ID_1, name: "Slack", category: "Communication", licenseType: null, isActive: true, tenantId: TENANT_A, createdAt: new Date(), updatedAt: new Date() };
      (ctx.prisma.softwareCatalog.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (ctx.prisma.softwareCatalog.create as ReturnType<typeof vi.fn>).mockResolvedValue(newSoftware);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.softwareCatalog.create({ name: "Slack", category: "Communication" });

      expect(ctx.prisma.softwareCatalog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ name: "Slack", tenantId: TENANT_A, isActive: true }),
        })
      );
      expect(result).toEqual(newSoftware);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "CATALOG_SOFTWARE_CREATED",
        { type: "SoftwareCatalog", id: SW_ID_1 },
        expect.anything(),
      );
    });

    it("throws CONFLICT on duplicate name within tenant", async () => {
      const ctx = makeCtx();
      const existing = { id: SW_ID_2, name: "Slack", tenantId: TENANT_A };
      (ctx.prisma.softwareCatalog.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.softwareCatalog.create({ name: "Slack", category: "Communication" })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("update", () => {
    it("updates software and logs audit action", async () => {
      const ctx = makeCtx();
      const existing = { id: SW_ID_1, name: "Slack", category: "Communication", licenseType: null, isActive: true, tenantId: TENANT_A };
      const updated = { ...existing, isActive: false };
      (ctx.prisma.softwareCatalog.findFirst as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(existing) // first call: check exists
        .mockResolvedValueOnce(null);    // second call: check duplicate
      (ctx.prisma.softwareCatalog.update as ReturnType<typeof vi.fn>).mockResolvedValue(updated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.softwareCatalog.update({ id: SW_ID_1, isActive: false });

      expect(ctx.prisma.softwareCatalog.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: SW_ID_1 } })
      );
      expect(result).toEqual(updated);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "CATALOG_SOFTWARE_UPDATED",
        { type: "SoftwareCatalog", id: SW_ID_1 },
        expect.anything(),
      );
    });

    it("throws NOT_FOUND when software does not belong to tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.softwareCatalog.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.softwareCatalog.update({ id: SW_ID_1, name: "New Name" })
      ).rejects.toThrow(TRPCError);
    });

    it("throws CONFLICT on duplicate name during update", async () => {
      const ctx = makeCtx();
      const existing = { id: SW_ID_1, name: "Slack", category: "Communication", licenseType: null, isActive: true, tenantId: TENANT_A };
      const duplicate = { id: SW_ID_2, name: "Teams", tenantId: TENANT_A };
      (ctx.prisma.softwareCatalog.findFirst as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(duplicate);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.softwareCatalog.update({ id: SW_ID_1, name: "Teams" })
      ).rejects.toThrow(TRPCError);
    });
  });
});
