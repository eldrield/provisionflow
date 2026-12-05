import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const ITEM_ID_1 = "cldddddddddddddddddddddddddd";
const ITEM_ID_2 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";

function makeCtx(role = "ADMIN") {
  const mockPrisma = {
    catalogItem: {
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

describe("catalogItemRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getAll", () => {
    it("returns all items for tenant ordered by type then name", async () => {
      const ctx = makeCtx();
      const mockItems = [
        { id: ITEM_ID_1, name: "Chrome", type: "LOGICIEL", category: "Standard", departments: [], isActive: true, tenantId: TENANT_A, createdById: ADMIN_ID, createdAt: new Date(), updatedAt: new Date() },
        { id: ITEM_ID_2, name: "Windows 11", type: "LOGICIEL", category: "Standard", departments: [], isActive: true, tenantId: TENANT_A, createdById: ADMIN_ID, createdAt: new Date(), updatedAt: new Date() },
      ];
      (ctx.prisma.catalogItem.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockItems);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.catalogItem.getAll();

      expect(ctx.prisma.catalogItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ 
          where: { tenantId: TENANT_A },
          orderBy: [{ type: "asc" }, { name: "asc" }]
        })
      );
      expect(result).toEqual(mockItems);
    });

    it("throws FORBIDDEN for non-ADMIN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.catalogItem.getAll()).rejects.toThrow(TRPCError);
    });
  });

  describe("getActive", () => {
    it("returns only isActive: true items for tenant", async () => {
      const ctx = makeCtx();
      const mockItems = [
        { id: ITEM_ID_1, name: "Chrome", type: "LOGICIEL", category: "Standard", departments: [], isActive: true, tenantId: TENANT_A, createdById: ADMIN_ID, createdAt: new Date(), updatedAt: new Date() },
      ];
      (ctx.prisma.catalogItem.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockItems);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.catalogItem.getActive();

      expect(ctx.prisma.catalogItem.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ 
          where: { tenantId: TENANT_A, isActive: true },
          orderBy: [{ type: "asc" }, { name: "asc" }]
        })
      );
      expect(result).toEqual(mockItems);
    });

    it("throws FORBIDDEN for non-ADMIN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.catalogItem.getActive()).rejects.toThrow(TRPCError);
    });
  });

  describe("create", () => {
    it("creates item with tenantId/createdById and logs CATALOG_ITEM_CREATED", async () => {
      const ctx = makeCtx();
      const newItem = { id: ITEM_ID_1, name: "Chrome", type: "LOGICIEL" as const, category: "Standard", departments: [], isActive: true, tenantId: TENANT_A, createdById: ADMIN_ID, createdAt: new Date(), updatedAt: new Date() };
      (ctx.prisma.catalogItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (ctx.prisma.catalogItem.create as ReturnType<typeof vi.fn>).mockResolvedValue(newItem);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.catalogItem.create({ name: "Chrome", type: "LOGICIEL", category: "Standard" });

      expect(ctx.prisma.catalogItem.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ 
            name: "Chrome", 
            type: "LOGICIEL",
            tenantId: TENANT_A, 
            isActive: true,
            createdById: ADMIN_ID
          }),
        })
      );
      expect(result).toEqual(newItem);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "CATALOG_ITEM_CREATED",
        { type: "CatalogItem", id: ITEM_ID_1 },
        { name: "Chrome", type: "LOGICIEL", category: "Standard" }
      );
    });

    it("throws CONFLICT on duplicate name+type within tenant", async () => {
      const ctx = makeCtx();
      const existing = { id: ITEM_ID_2, name: "Chrome", type: "LOGICIEL", tenantId: TENANT_A };
      (ctx.prisma.catalogItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.catalogItem.create({ name: "Chrome", type: "LOGICIEL" })
      ).rejects.toThrow(TRPCError);
    });

    it("throws FORBIDDEN for non-ADMIN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.catalogItem.create({ name: "Chrome", type: "LOGICIEL" })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("update", () => {
    it("updates item and logs CATALOG_ITEM_UPDATED", async () => {
      const ctx = makeCtx();
      const existing = { id: ITEM_ID_1, name: "Chrome", type: "LOGICIEL", category: "Standard", departments: [], isActive: true, tenantId: TENANT_A, createdById: ADMIN_ID };
      const updated = { ...existing, name: "Firefox" };
      (ctx.prisma.catalogItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
      (ctx.prisma.catalogItem.update as ReturnType<typeof vi.fn>).mockResolvedValue(updated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.catalogItem.update({ id: ITEM_ID_1, name: "Firefox" });

      expect(ctx.prisma.catalogItem.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: ITEM_ID_1 }, data: { name: "Firefox" } })
      );
      expect(result).toEqual(updated);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "CATALOG_ITEM_UPDATED",
        { type: "CatalogItem", id: ITEM_ID_1 },
        { oldValues: { name: "Chrome", type: "LOGICIEL" }, newValues: { name: "Firefox" } }
      );
    });

    it("throws NOT_FOUND when item does not belong to tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.catalogItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.catalogItem.update({ id: ITEM_ID_1, name: "New Name" })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("deactivate", () => {
    it("sets isActive false and logs CATALOG_ITEM_DEACTIVATED", async () => {
      const ctx = makeCtx();
      const existing = { id: ITEM_ID_1, name: "Chrome", type: "LOGICIEL", category: "Standard", departments: [], isActive: true, tenantId: TENANT_A, createdById: ADMIN_ID };
      const deactivated = { ...existing, isActive: false };
      (ctx.prisma.catalogItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
      (ctx.prisma.catalogItem.update as ReturnType<typeof vi.fn>).mockResolvedValue(deactivated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.catalogItem.deactivate({ id: ITEM_ID_1 });

      expect(ctx.prisma.catalogItem.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: ITEM_ID_1 }, data: { isActive: false } })
      );
      expect(result).toEqual(deactivated);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "CATALOG_ITEM_DEACTIVATED",
        { type: "CatalogItem", id: ITEM_ID_1 },
        { name: "Chrome" }
      );
    });

    it("throws NOT_FOUND when item not found", async () => {
      const ctx = makeCtx();
      (ctx.prisma.catalogItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.catalogItem.deactivate({ id: ITEM_ID_1 })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("activate", () => {
    it("sets isActive true and logs CATALOG_ITEM_ACTIVATED", async () => {
      const ctx = makeCtx();
      const existing = { id: ITEM_ID_1, name: "Chrome", type: "LOGICIEL", category: "Standard", departments: [], isActive: false, tenantId: TENANT_A, createdById: ADMIN_ID };
      const activated = { ...existing, isActive: true };
      (ctx.prisma.catalogItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
      (ctx.prisma.catalogItem.update as ReturnType<typeof vi.fn>).mockResolvedValue(activated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.catalogItem.activate({ id: ITEM_ID_1 });

      expect(ctx.prisma.catalogItem.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: ITEM_ID_1 }, data: { isActive: true } })
      );
      expect(result).toEqual(activated);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "CATALOG_ITEM_ACTIVATED",
        { type: "CatalogItem", id: ITEM_ID_1 },
        { name: "Chrome" }
      );
    });

    it("throws NOT_FOUND when item not found", async () => {
      const ctx = makeCtx();
      (ctx.prisma.catalogItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.catalogItem.activate({ id: ITEM_ID_1 })
      ).rejects.toThrow(TRPCError);
    });
  });
});
