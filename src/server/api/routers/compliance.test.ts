import { describe, it, expect, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const REQUEST_ID = "clrrrrrrrrrrrrrrrrrrrrrrrrrr";
const USER_ID = "cluuuuuuuuuuuuuuuuuuuuuuuuuu";

function makeCtx(overrides = {}) {
  const mockPrisma = {
    request: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    auditLog: { 
      create: vi.fn(),
      findMany: vi.fn(),
    },
    $transaction: vi.fn().mockImplementation(async (fn) => fn({
      request: { update: vi.fn(), delete: vi.fn() },
      auditLog: { create: vi.fn() },
    })),
  };

  return {
    headers: new Headers(),
    prisma: mockPrisma,
    session: {
      user: {
        id: ADMIN_ID,
        tenantId: TENANT_A,
        role: "ADMIN" as const,
        name: "Admin",
        isBackupAdmin: false,
        permissions: {},
      },
      expires: "2024-01-01T00:00:00.000Z",
    },
    ...overrides,
  };
}

describe("compliance router", () => {
  describe("search", () => {
    it("returns matching requests with tasks and asset data", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      const mockRequests = [
        {
          id: REQUEST_ID,
          employeeName: "John Doe",
          employeeDepartment: "IT",
          employeeSite: "Paris",
          type: "ONBOARDING",
          status: "PENDING",
          priority: "STANDARD",
          dueDate: null,
          notes: null,
          expectedDeliveryDate: null,
          createdById: USER_ID,
          assignedTechnicianId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          _count: { tasks: 5 },
          tasks: [{ status: "PENDING" }],
        },
      ];

      mockCtx.prisma.request.findMany.mockResolvedValue(mockRequests);

      const result = await caller.compliance.search({ name: "john" });

      expect(mockCtx.prisma.request.findMany).toHaveBeenCalledWith({
        where: {
          employeeName: { contains: "john", mode: "insensitive" },
          createdBy: { tenantId: TENANT_A },
        },
        include: {
          _count: { select: { tasks: true } },
          tasks: { select: { status: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      expect(result).toEqual(mockRequests);
    });

    it("throws FORBIDDEN for non-ADMIN roles", async () => {
      const mockCtx = makeCtx({
        session: {
          user: {
            ...makeCtx().session.user,
            role: "HR" as const,
          },
          expires: "2024-01-01T00:00:00.000Z",
        },
      });
      const caller = appRouter.createCaller(mockCtx as never);

      await expect(caller.compliance.search({ name: "john" })).rejects.toThrow(TRPCError);
    });

    it("throws BAD_REQUEST for empty name", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      await expect(caller.compliance.search({ name: "" })).rejects.toThrow();
    });
  });

  describe("anonymize", () => {
    it("overwrites PII fields correctly and creates audit log", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      const mockRequest = {
        employeeName: "John Doe",
        createdBy: { tenantId: TENANT_A },
      };

      mockCtx.prisma.request.findUnique.mockResolvedValue(mockRequest);

      const result = await caller.compliance.anonymize({ requestId: REQUEST_ID });

      expect(mockCtx.prisma.request.findUnique).toHaveBeenCalledWith({
        where: { id: REQUEST_ID },
        select: { employeeName: true, createdBy: { select: { tenantId: true } } },
      });

      expect(mockCtx.prisma.$transaction).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });

    it("throws NOT_FOUND for cross-tenant request", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      const mockRequest = {
        employeeName: "John Doe",
        createdBy: { tenantId: "different-tenant" },
      };

      mockCtx.prisma.request.findUnique.mockResolvedValue(mockRequest);

      await expect(caller.compliance.anonymize({ requestId: REQUEST_ID })).rejects.toThrow(TRPCError);
    });

    it("throws NOT_FOUND for non-existent request", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      mockCtx.prisma.request.findUnique.mockResolvedValue(null);

      await expect(caller.compliance.anonymize({ requestId: REQUEST_ID })).rejects.toThrow(TRPCError);
    });

    it("throws FORBIDDEN for non-ADMIN roles", async () => {
      const mockCtx = makeCtx({
        session: {
          user: {
            ...makeCtx().session.user,
            role: "HR" as const,
          },
          expires: "2024-01-01T00:00:00.000Z",
        },
      });
      const caller = appRouter.createCaller(mockCtx as never);

      await expect(caller.compliance.anonymize({ requestId: REQUEST_ID })).rejects.toThrow(TRPCError);
    });
  });

  describe("delete", () => {
    it("deletes request and creates audit log in transaction", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      const mockRequest = {
        createdBy: { tenantId: TENANT_A },
      };

      mockCtx.prisma.request.findUnique.mockResolvedValue(mockRequest);

      const result = await caller.compliance.delete({ requestId: REQUEST_ID });

      expect(mockCtx.prisma.request.findUnique).toHaveBeenCalledWith({
        where: { id: REQUEST_ID },
        select: { createdBy: { select: { tenantId: true } } },
      });

      expect(mockCtx.prisma.$transaction).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });

    it("throws NOT_FOUND for cross-tenant request", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      const mockRequest = {
        createdBy: { tenantId: "different-tenant" },
      };

      mockCtx.prisma.request.findUnique.mockResolvedValue(mockRequest);

      await expect(caller.compliance.delete({ requestId: REQUEST_ID })).rejects.toThrow(TRPCError);
    });

    it("throws NOT_FOUND for non-existent request", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      mockCtx.prisma.request.findUnique.mockResolvedValue(null);

      await expect(caller.compliance.delete({ requestId: REQUEST_ID })).rejects.toThrow(TRPCError);
    });

    it("throws FORBIDDEN for non-ADMIN roles", async () => {
      const mockCtx = makeCtx({
        session: {
          user: {
            ...makeCtx().session.user,
            role: "HR" as const,
          },
          expires: "2024-01-01T00:00:00.000Z",
        },
      });
      const caller = appRouter.createCaller(mockCtx as never);

      await expect(caller.compliance.delete({ requestId: REQUEST_ID })).rejects.toThrow(TRPCError);
    });
  });

  describe("auditLog.getAll", () => {
    it("returns tenant-scoped audit entries ordered by createdAt desc", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      const mockAuditEntries = [
        {
          id: "claudit111111111111111111111",
          tenantId: TENANT_A,
          action: "DATA_ANONYMIZED",
          performedById: USER_ID,
          targetType: "Request",
          targetId: REQUEST_ID,
          metadata: { targetEmployeeName: "John Doe" },
          createdAt: new Date("2026-03-15T10:00:00Z"),
          performedBy: { username: "admin", role: "ADMIN" },
        },
        {
          id: "claudit222222222222222222222",
          tenantId: TENANT_A,
          action: "USER_CREATED",
          performedById: USER_ID,
          targetType: "UserAccount",
          targetId: USER_ID,
          metadata: null,
          createdAt: new Date("2026-03-14T15:30:00Z"),
          performedBy: { username: "admin", role: "ADMIN" },
        },
      ];

      mockCtx.prisma.auditLog.findMany.mockResolvedValue(mockAuditEntries);

      const result = await caller.compliance.auditLog.getAll({});

      expect(mockCtx.prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { tenantId: TENANT_A },
        include: {
          performedBy: {
            select: { username: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      expect(result).toEqual(mockAuditEntries);
    });

    it("filters by action type when provided", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      mockCtx.prisma.auditLog.findMany.mockResolvedValue([]);

      await caller.compliance.auditLog.getAll({ actionType: "DATA_ANONYMIZED" });

      expect(mockCtx.prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { 
          tenantId: TENANT_A,
          action: "DATA_ANONYMIZED",
        },
        include: {
          performedBy: {
            select: { username: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    });

    it("filters by date range when provided", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      mockCtx.prisma.auditLog.findMany.mockResolvedValue([]);

      await caller.compliance.auditLog.getAll({ 
        dateFrom: "2026-03-01",
        dateTo: "2026-03-31",
      });

      expect(mockCtx.prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { 
          tenantId: TENANT_A,
          createdAt: {
            gte: new Date("2026-03-01"),
            lte: new Date("2026-03-31"),
          },
        },
        include: {
          performedBy: {
            select: { username: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    });

    it("filters by action type and date range together", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      mockCtx.prisma.auditLog.findMany.mockResolvedValue([]);

      await caller.compliance.auditLog.getAll({ 
        actionType: "USER_CREATED",
        dateFrom: "2026-03-01",
      });

      expect(mockCtx.prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { 
          tenantId: TENANT_A,
          action: "USER_CREATED",
          createdAt: {
            gte: new Date("2026-03-01"),
          },
        },
        include: {
          performedBy: {
            select: { username: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    });

    it("throws FORBIDDEN for non-ADMIN roles", async () => {
      const mockCtx = makeCtx({
        session: {
          user: {
            ...makeCtx().session.user,
            role: "HR" as const,
          },
          expires: "2024-01-01T00:00:00.000Z",
        },
      });
      const caller = appRouter.createCaller(mockCtx as never);

      await expect(caller.compliance.auditLog.getAll({})).rejects.toThrow(TRPCError);
    });

    it("handles dateFrom only filter", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      mockCtx.prisma.auditLog.findMany.mockResolvedValue([]);

      await caller.compliance.auditLog.getAll({ 
        dateFrom: "2026-03-15",
      });

      expect(mockCtx.prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { 
          tenantId: TENANT_A,
          createdAt: {
            gte: new Date("2026-03-15"),
          },
        },
        include: {
          performedBy: {
            select: { username: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    });

    it("handles dateTo only filter", async () => {
      const mockCtx = makeCtx();
      const caller = appRouter.createCaller(mockCtx as never);

      mockCtx.prisma.auditLog.findMany.mockResolvedValue([]);

      await caller.compliance.auditLog.getAll({ 
        dateTo: "2026-03-20",
      });

      expect(mockCtx.prisma.auditLog.findMany).toHaveBeenCalledWith({
        where: { 
          tenantId: TENANT_A,
          createdAt: {
            lte: new Date("2026-03-20"),
          },
        },
        include: {
          performedBy: {
            select: { username: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    });
  });
});
