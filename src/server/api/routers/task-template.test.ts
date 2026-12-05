import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const DEPT_ID = "cldddddddddddddddddddddddddd";
const TMPL_ID_1 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";
const TMPL_ID_2 = "clfffffffffffffffffffffffffffg";

function makeCtx(role = "ADMIN") {
  const mockPrisma = {
    department: { findFirst: vi.fn() },
    taskTemplate: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      return fn({
        taskTemplate: { update: vi.fn() },
      });
    }),
  };

  return {
    prisma: mockPrisma,
    session: {
      user: { id: ADMIN_ID, tenantId: TENANT_A, role, isBackupAdmin: false, permissions: {} },
    },
  };
}

describe("taskTemplateRouter", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  describe("getByDepartment", () => {
    it("returns templates ordered by order field", async () => {
      const ctx = makeCtx();
      const dept = { id: DEPT_ID, name: "IT", tenantId: TENANT_A };
      const templates = [
        { id: TMPL_ID_1, departmentId: DEPT_ID, requestType: "ONBOARDING", title: "Setup PC", description: null, order: 1, tenantId: TENANT_A, createdAt: new Date(), updatedAt: new Date() },
        { id: TMPL_ID_2, departmentId: DEPT_ID, requestType: "ONBOARDING", title: "Create accounts", description: null, order: 2, tenantId: TENANT_A, createdAt: new Date(), updatedAt: new Date() },
      ];
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(dept);
      (ctx.prisma.taskTemplate.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(templates);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.taskTemplate.getByDepartment({ departmentId: DEPT_ID, requestType: "ONBOARDING" });

      expect(ctx.prisma.taskTemplate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { order: "asc" } })
      );
      expect(result).toEqual(templates);
    });

    it("throws NOT_FOUND when department does not belong to tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.taskTemplate.getByDepartment({ departmentId: DEPT_ID, requestType: "ONBOARDING" })
      ).rejects.toThrow(TRPCError);
    });

    it("throws FORBIDDEN for HR role", async () => {
      const ctx = makeCtx("HR");
      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.taskTemplate.getByDepartment({ departmentId: DEPT_ID, requestType: "ONBOARDING" })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("upsert (create)", () => {
    it("creates template when no id provided", async () => {
      const ctx = makeCtx();
      const dept = { id: DEPT_ID, name: "IT", tenantId: TENANT_A };
      const created = { id: TMPL_ID_1, departmentId: DEPT_ID, requestType: "ONBOARDING", title: "Setup PC", description: null, order: 1, tenantId: TENANT_A, createdAt: new Date(), updatedAt: new Date() };
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(dept);
      (ctx.prisma.taskTemplate.create as ReturnType<typeof vi.fn>).mockResolvedValue(created);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.taskTemplate.upsert({
        departmentId: DEPT_ID, requestType: "ONBOARDING", title: "Setup PC", order: 1,
      });

      expect(ctx.prisma.taskTemplate.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ title: "Setup PC", tenantId: TENANT_A }),
        })
      );
      expect(result).toEqual(created);
    });

    it("throws NOT_FOUND when department does not belong to tenant on create", async () => {
      const ctx = makeCtx();
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.taskTemplate.upsert({ departmentId: DEPT_ID, requestType: "ONBOARDING", title: "Task", order: 1 })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("upsert (update)", () => {
    it("updates template when id provided", async () => {
      const ctx = makeCtx();
      const existing = { id: TMPL_ID_1, departmentId: DEPT_ID, requestType: "ONBOARDING", title: "Setup PC", description: null, order: 1, tenantId: TENANT_A, department: { id: DEPT_ID } };
      const updated = { ...existing, title: "Setup Workstation" };
      (ctx.prisma.taskTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
      (ctx.prisma.taskTemplate.update as ReturnType<typeof vi.fn>).mockResolvedValue(updated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.taskTemplate.upsert({ id: TMPL_ID_1, title: "Setup Workstation" });

      expect(ctx.prisma.taskTemplate.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: TMPL_ID_1 } })
      );
      expect(result).toEqual(updated);
    });

    it("throws NOT_FOUND when template does not belong to tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.taskTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.taskTemplate.upsert({ id: TMPL_ID_1, title: "New" })).rejects.toThrow(TRPCError);
    });
  });

  describe("delete", () => {
    it("deletes template and logs audit action", async () => {
      const ctx = makeCtx();
      const existing = { id: TMPL_ID_1, title: "Setup PC", order: 1, departmentId: DEPT_ID, requestType: "ONBOARDING", tenantId: TENANT_A, department: { id: DEPT_ID } };
      (ctx.prisma.taskTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
      (ctx.prisma.taskTemplate.delete as ReturnType<typeof vi.fn>).mockResolvedValue(existing);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.taskTemplate.delete({ id: TMPL_ID_1 });

      expect(ctx.prisma.taskTemplate.delete).toHaveBeenCalledWith({ where: { id: TMPL_ID_1 } });
      expect(result).toEqual({ success: true });

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(), "TASK_TEMPLATE_UPDATED", { type: "TaskTemplate", id: TMPL_ID_1 }, expect.anything()
      );
    });

    it("throws NOT_FOUND when template does not belong to tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.taskTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.taskTemplate.delete({ id: TMPL_ID_1 })).rejects.toThrow(TRPCError);
    });
  });
});
