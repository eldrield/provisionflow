import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const DEPT_ID_1 = "cldddddddddddddddddddddddddd";
const DEPT_ID_2 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";
const MANAGER_ID = "clgggggggggggggggggggggggggg";

function makeCtx(role = "ADMIN") {
  const mockPrisma = {
    department: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    userAccount: {
      findFirst: vi.fn(),
    },
    auditLog: { create: vi.fn() },
  };

  const userId = role === "MANAGER" ? MANAGER_ID : ADMIN_ID;

  return {
    prisma: mockPrisma,
    session: {
      user: { id: userId, tenantId: TENANT_A, role, isBackupAdmin: false, permissions: {} },
    },
  };
}

describe("departmentRouter", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  describe("getAll", () => {
    it("returns departments for tenant with manager info", async () => {
      const ctx = makeCtx();
      const mock = [{
        id: DEPT_ID_1, name: "IT", isActive: true, managerId: MANAGER_ID, tenantId: TENANT_A,
        createdAt: new Date(), updatedAt: new Date(),
        manager: { id: MANAGER_ID, username: "bob", role: "MANAGER" },
      }];
      (ctx.prisma.department.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mock);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.getAll();

      expect(ctx.prisma.department.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId: TENANT_A } })
      );
      expect(result).toEqual(mock);
    });

    it("throws FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.getAll()).rejects.toThrow(TRPCError);
    });

    it("returns departments for SUPERVISOR role", async () => {
      const ctx = makeCtx("SUPERVISOR");
      const mock = [{
        id: DEPT_ID_1, name: "IT", isActive: true, managerId: MANAGER_ID, tenantId: TENANT_A,
        createdAt: new Date(), updatedAt: new Date(),
        manager: { id: MANAGER_ID, username: "bob", role: "MANAGER" },
      }];
      (ctx.prisma.department.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mock);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.getAll();

      expect(ctx.prisma.department.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId: TENANT_A } })
      );
      expect(result).toEqual(mock);
    });
  });

  describe("getActive", () => {
    it("returns active departments for HR role with manager relation", async () => {
      const ctx = makeCtx("HR");
      const mock = [{ id: DEPT_ID_1, name: "IT", managerId: MANAGER_ID, address: null, phone: null, email: null, manager: { username: "manager1" } }];
      (ctx.prisma.department.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mock);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.getActive();

      expect(ctx.prisma.department.findMany).toHaveBeenCalledWith({
        where: { tenantId: TENANT_A, isActive: true },
        select: {
          id: true,
          name: true,
          managerId: true,
          address: true,
          phone: true,
          email: true,
          manager: { select: { username: true } },
        },
        orderBy: { name: "asc" },
      });
      expect(result).toEqual(mock);
    });

    it("returns active departments for ADMIN role with manager relation", async () => {
      const ctx = makeCtx("ADMIN");
      const mock = [{ id: DEPT_ID_1, name: "IT", managerId: MANAGER_ID, address: null, phone: null, email: null, manager: { username: "manager1" } }];
      (ctx.prisma.department.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mock);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.getActive();

      expect(ctx.prisma.department.findMany).toHaveBeenCalledWith({
        where: { tenantId: TENANT_A, isActive: true },
        select: {
          id: true,
          name: true,
          managerId: true,
          address: true,
          phone: true,
          email: true,
          manager: { select: { username: true } },
        },
        orderBy: { name: "asc" },
      });
      expect(result).toEqual(mock);
    });

    it("throws FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.getActive()).rejects.toThrow(TRPCError);
    });

    it("throws FORBIDDEN for SUPERVISOR role", async () => {
      const ctx = makeCtx("SUPERVISOR");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.getActive()).rejects.toThrow(TRPCError);
    });
  });

  describe("create", () => {
    it("creates department and logs audit action", async () => {
      const ctx = makeCtx();
      const created = {
        id: DEPT_ID_1, name: "IT", isActive: true, managerId: null, tenantId: TENANT_A,
        createdAt: new Date(), updatedAt: new Date(), manager: null,
      };
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (ctx.prisma.department.create as ReturnType<typeof vi.fn>).mockResolvedValue(created);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.create({ name: "IT" });

      expect(ctx.prisma.department.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ name: "IT", tenantId: TENANT_A }) })
      );
      expect(result).toEqual(created);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(), "DEPARTMENT_CREATED", { type: "Department", id: DEPT_ID_1 }, expect.anything()
      );
    });

    it("throws CONFLICT on duplicate department name within tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({ id: DEPT_ID_2, name: "IT" });

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.create({ name: "IT" })).rejects.toThrow(TRPCError);
    });

    it("throws BAD_REQUEST when managerId is not a MANAGER role", async () => {
      const ctx = makeCtx();
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (ctx.prisma.userAccount.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.department.create({ name: "IT", managerId: MANAGER_ID })
      ).rejects.toThrow(TRPCError);
    });

    it("persists address, phone, and email when provided", async () => {
      const ctx = makeCtx();
      const created = {
        id: DEPT_ID_1, 
        name: "IT", 
        isActive: true, 
        managerId: null, 
        address: "123 Rue Example",
        phone: "514-555-0001",
        email: "it@example.com",
        tenantId: TENANT_A,
        createdAt: new Date(), 
        updatedAt: new Date(), 
        manager: null,
      };
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (ctx.prisma.department.create as ReturnType<typeof vi.fn>).mockResolvedValue(created);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.create({ 
        name: "IT", 
        address: "123 Rue Example",
        phone: "514-555-0001", 
        email: "it@example.com" 
      });

      expect(ctx.prisma.department.create).toHaveBeenCalledWith(
        expect.objectContaining({ 
          data: expect.objectContaining({ 
            name: "IT", 
            address: "123 Rue Example",
            phone: "514-555-0001", 
            email: "it@example.com",
            tenantId: TENANT_A 
          }) 
        })
      );
      expect(result).toEqual(created);
    });
  });

  describe("update", () => {
    it("updates department and logs audit action", async () => {
      const ctx = makeCtx();
      const existing = {
        id: DEPT_ID_1, name: "IT", isActive: true, managerId: null, tenantId: TENANT_A,
        createdAt: new Date(), updatedAt: new Date(), manager: null,
      };
      const updated = { ...existing, name: "IT Updated", address: "123 Rue", phone: null, email: null, manager: null };
      // findFirst called twice: (1) existence check → existing, (2) duplicate-name check → null
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce(null);
      (ctx.prisma.department.update as ReturnType<typeof vi.fn>).mockResolvedValue(updated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.update({ id: DEPT_ID_1, name: "IT Updated", address: "123 Rue" });

      expect(ctx.prisma.department.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: DEPT_ID_1 } })
      );
      expect(result.name).toBe("IT Updated");

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(), "DEPARTMENT_UPDATED", { type: "Department", id: DEPT_ID_1 }, expect.anything()
      );
    });

    it("persists address, phone, and email on update", async () => {
      const ctx = makeCtx();
      const existing = {
        id: DEPT_ID_1, name: "IT", isActive: true, managerId: null, tenantId: TENANT_A,
        createdAt: new Date(), updatedAt: new Date(), manager: null,
      };
      const updated = {
        ...existing, address: "456 Ave", phone: "514-000-0001", email: "dept@example.com", manager: null,
      };
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
      (ctx.prisma.department.update as ReturnType<typeof vi.fn>).mockResolvedValue(updated);

      const caller = appRouter.createCaller(ctx as never);
      await caller.department.update({
        id: DEPT_ID_1,
        address: "456 Ave",
        phone: "514-000-0001",
        email: "dept@example.com",
      });

      expect(ctx.prisma.department.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            address: "456 Ave",
            phone: "514-000-0001",
            email: "dept@example.com",
          }),
        })
      );
    });

    it("throws NOT_FOUND when department does not belong to tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.update({ id: DEPT_ID_1, name: "X" })).rejects.toThrow(TRPCError);
    });

    it("throws CONFLICT when name already exists in tenant", async () => {
      const ctx = makeCtx();
      const existing = { id: DEPT_ID_1, name: "IT", isActive: true, managerId: null, tenantId: TENANT_A };
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce({ id: DEPT_ID_2, name: "HR" });

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.update({ id: DEPT_ID_1, name: "HR" })).rejects.toThrow(TRPCError);
    });

    it("throws FORBIDDEN for SUPERVISOR role", async () => {
      const ctx = makeCtx("SUPERVISOR");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.update({ id: DEPT_ID_1, name: "X" })).rejects.toThrow(TRPCError);
    });
  });

  describe("deactivate", () => {
    it("deactivates department and logs audit action", async () => {
      const ctx = makeCtx();
      const existing = { id: DEPT_ID_1, name: "IT", isActive: true, tenantId: TENANT_A };
      const deactivated = { ...existing, isActive: false };
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
      (ctx.prisma.department.update as ReturnType<typeof vi.fn>).mockResolvedValue(deactivated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.deactivate({ id: DEPT_ID_1 });

      expect(ctx.prisma.department.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: DEPT_ID_1 }, data: { isActive: false } })
      );
      expect(result.isActive).toBe(false);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(), "DEPARTMENT_DEACTIVATED", { type: "Department", id: DEPT_ID_1 }, expect.objectContaining({ name: "IT" })
      );
    });

    it("throws NOT_FOUND when department does not belong to tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.deactivate({ id: DEPT_ID_1 })).rejects.toThrow(TRPCError);
    });

    it("throws BAD_REQUEST when department is already inactive", async () => {
      const ctx = makeCtx();
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: DEPT_ID_1, name: "IT", isActive: false, tenantId: TENANT_A,
      });

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.deactivate({ id: DEPT_ID_1 })).rejects.toThrow(TRPCError);
    });
  });

  describe("activate", () => {
    it("activates inactive department and logs audit action", async () => {
      const ctx = makeCtx();
      const existing = { id: DEPT_ID_1, name: "IT", isActive: false, tenantId: TENANT_A };
      const activated = { ...existing, isActive: true };
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
      (ctx.prisma.department.update as ReturnType<typeof vi.fn>).mockResolvedValue(activated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.activate({ id: DEPT_ID_1 });

      expect(ctx.prisma.department.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: DEPT_ID_1 }, data: { isActive: true } })
      );
      expect(result.isActive).toBe(true);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(), "DEPARTMENT_ACTIVATED", { type: "Department", id: DEPT_ID_1 }, expect.objectContaining({ name: "IT" })
      );
    });

    it("throws BAD_REQUEST when department is already active", async () => {
      const ctx = makeCtx();
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: DEPT_ID_1, name: "IT", isActive: true, tenantId: TENANT_A,
      });

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.activate({ id: DEPT_ID_1 })).rejects.toThrow(TRPCError);
    });

    it("throws NOT_FOUND when department does not belong to tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.activate({ id: DEPT_ID_1 })).rejects.toThrow(TRPCError);
    });

    it("throws FORBIDDEN for SUPERVISOR role", async () => {
      const ctx = makeCtx("SUPERVISOR");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.activate({ id: DEPT_ID_1 })).rejects.toThrow(TRPCError);
    });
  });

  describe("getForManager", () => {
    it("returns managed departments for MANAGER role", async () => {
      const ctx = makeCtx("MANAGER");
      const mock = [{ id: DEPT_ID_1, name: "IT" }];
      (ctx.prisma.department.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mock);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.getForManager();

      expect(ctx.prisma.department.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ 
            managerId: MANAGER_ID,
            tenantId: TENANT_A,
            isActive: true,
          }),
        })
      );
      expect(result).toEqual(mock);
    });

    it("returns departments where ADMIN is manager", async () => {
      const ctx = makeCtx("ADMIN");
      const mock = [{ id: DEPT_ID_1, name: "IT" }];
      (ctx.prisma.department.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mock);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.department.getForManager();

      expect(ctx.prisma.department.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ 
            managerId: ctx.session.user.id,
            tenantId: TENANT_A,
            isActive: true,
          }),
        })
      );
      expect(result).toEqual(mock);
    });

    it("throws FORBIDDEN for SUPERVISOR role", async () => {
      const ctx = makeCtx("SUPERVISOR");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.department.getForManager()).rejects.toThrow(TRPCError);
    });
  });
});
