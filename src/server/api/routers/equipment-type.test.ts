import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const ET_ID_1 = "cldddddddddddddddddddddddddd";
const ET_ID_2 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";

function makeCtx(role = "ADMIN") {
  const mockPrisma = {
    equipmentType: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    auditLog: { create: vi.fn() },
  };

  return {
    prisma: mockPrisma,
    session: {
      user: { id: ADMIN_ID, tenantId: TENANT_A, role, isBackupAdmin: false, permissions: {} },
    },
  };
}

describe("equipmentTypeRouter", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  describe("getAll", () => {
    it("returns only equipment types for tenant", async () => {
      const ctx = makeCtx();
      const mock = [{ id: ET_ID_1, name: "Laptop", make: "Dell", model: "XPS", serialNumber: null, isActive: true, tenantId: TENANT_A, createdAt: new Date(), updatedAt: new Date() }];
      (ctx.prisma.equipmentType.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mock);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.equipmentType.getAll();

      expect(ctx.prisma.equipmentType.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId: TENANT_A } })
      );
      expect(result).toEqual(mock);
    });

    it("throws FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.equipmentType.getAll()).rejects.toThrow(TRPCError);
    });
  });

  describe("create", () => {
    it("creates equipment type and logs audit action", async () => {
      const ctx = makeCtx();
      const created = { id: ET_ID_1, name: "Laptop", make: "Dell", model: null, serialNumber: null, isActive: true, tenantId: TENANT_A, createdAt: new Date(), updatedAt: new Date() };
      (ctx.prisma.equipmentType.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (ctx.prisma.equipmentType.create as ReturnType<typeof vi.fn>).mockResolvedValue(created);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.equipmentType.create({ name: "Laptop", make: "Dell" });

      expect(ctx.prisma.equipmentType.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ name: "Laptop", tenantId: TENANT_A }) })
      );
      expect(result).toEqual(created);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(), "CATALOG_EQUIPMENT_CREATED", { type: "EquipmentType", id: ET_ID_1 }, expect.anything()
      );
    });

    it("throws CONFLICT on duplicate name within tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.equipmentType.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({ id: ET_ID_2, name: "Laptop" });

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.equipmentType.create({ name: "Laptop" })).rejects.toThrow(TRPCError);
    });
  });

  describe("update", () => {
    it("updates equipment type and logs audit action", async () => {
      const ctx = makeCtx();
      const existing = { id: ET_ID_1, name: "Laptop", make: "Dell", model: null, serialNumber: null, isActive: true, tenantId: TENANT_A };
      const updated = { ...existing, isActive: false };
      (ctx.prisma.equipmentType.findFirst as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(null);
      (ctx.prisma.equipmentType.update as ReturnType<typeof vi.fn>).mockResolvedValue(updated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.equipmentType.update({ id: ET_ID_1, isActive: false });

      expect(result).toEqual(updated);
      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(), "CATALOG_EQUIPMENT_UPDATED", { type: "EquipmentType", id: ET_ID_1 }, expect.anything()
      );
    });

    it("throws NOT_FOUND when equipment type does not belong to tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.equipmentType.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.equipmentType.update({ id: ET_ID_1, name: "New" })).rejects.toThrow(TRPCError);
    });
  });
});
