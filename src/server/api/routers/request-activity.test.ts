import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "~/server/api/root";
import type { PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";

// Required test constants (28-char CUIDs)
const TECH_ID = "claaaaaaaaaaaaaaaaaaaaaaaaaa"; // 28 ✓
const TENANT_ID = "clbbbbbbbbbbbbbbbbbbbbbbbbbb"; // 28 ✓
const REQUEST_ID = "clcccccccccccccccccccccccccc"; // 28 ✓
const BLOCK_ID = "cldddddddddddddddddddddddddd"; // 28 ✓
const ACTIVITY_ID = "cleeeeeeeeeeeeeeeeeeeeeeeeee"; // 28 ✓

function makeCtx(role: string = "TECHNICIAN") {
  const mockPrisma = {
    request: { findFirst: vi.fn() },
    requestActivityLog: { findMany: vi.fn() },
  };
  return {
    prisma: mockPrisma as unknown as PrismaClient,
    session: {
      user: { id: TECH_ID, tenantId: TENANT_ID, role, isBackupAdmin: false },
    },
  };
}

describe("requestActivity.getByRequest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns activity logs for request (tenant scoped), ordered createdAt ASC", async () => {
    const ctx = makeCtx();
    const mockLogs = [
      {
        id: ACTIVITY_ID,
        requestId: REQUEST_ID,
        userId: TECH_ID,
        userRole: "TECHNICIAN",
        action: "BLOCK_ANSWERED",
        blockId: BLOCK_ID,
        metadata: { answerSummary: "IT" },
        createdAt: new Date("2026-03-22T10:00:00Z"),
        user: { id: TECH_ID, username: "jsmith" },
      },
    ];

    (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: REQUEST_ID,
      createdBy: { tenantId: TENANT_ID },
    });
    (
      ctx.prisma.requestActivityLog.findMany as ReturnType<typeof vi.fn>
    ).mockResolvedValue(mockLogs);

    const caller = appRouter.createCaller(ctx as never);
    const result = await caller.requestActivity.getByRequest({
      requestId: REQUEST_ID,
    });

    expect(ctx.prisma.request.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: REQUEST_ID,
          createdBy: { tenantId: TENANT_ID },
        }),
      }),
    );
    expect(ctx.prisma.requestActivityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { requestId: REQUEST_ID },
        orderBy: { createdAt: "asc" },
      }),
    );
    expect(result).toEqual(mockLogs);
  });

  it("throws NOT_FOUND when request belongs to different tenant", async () => {
    const ctx = makeCtx();
    (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );

    const caller = appRouter.createCaller(ctx as never);
    await expect(
      caller.requestActivity.getByRequest({ requestId: REQUEST_ID }),
    ).rejects.toThrow(TRPCError);
  });

  it("SUPERVISOR role succeeds (protectedProcedure)", async () => {
    const ctx = makeCtx("SUPERVISOR");
    const mockLogs = [
      {
        id: ACTIVITY_ID,
        requestId: REQUEST_ID,
        userId: TECH_ID,
        userRole: "TECHNICIAN",
        action: "TASK_COMPLETED",
        blockId: null,
        metadata: { taskName: "Test task" },
        createdAt: new Date("2026-03-22T10:00:00Z"),
        user: { id: TECH_ID, username: "jsmith" },
      },
    ];

    (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: REQUEST_ID,
      createdBy: { tenantId: TENANT_ID },
    });
    (
      ctx.prisma.requestActivityLog.findMany as ReturnType<typeof vi.fn>
    ).mockResolvedValue(mockLogs);

    const caller = appRouter.createCaller(ctx as never);
    const result = await caller.requestActivity.getByRequest({
      requestId: REQUEST_ID,
    });

    expect(result).toEqual(mockLogs);
  });

  it("HR role succeeds (protectedProcedure)", async () => {
    const ctx = makeCtx("HR");
    const mockLogs = [
      {
        id: ACTIVITY_ID,
        requestId: REQUEST_ID,
        userId: TECH_ID,
        userRole: "TECHNICIAN",
        action: "REQUEST_CREATED",
        blockId: null,
        metadata: null,
        createdAt: new Date("2026-03-22T10:00:00Z"),
        user: { id: TECH_ID, username: "jsmith" },
      },
    ];

    (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: REQUEST_ID,
      createdBy: { tenantId: TENANT_ID },
    });
    (
      ctx.prisma.requestActivityLog.findMany as ReturnType<typeof vi.fn>
    ).mockResolvedValue(mockLogs);

    const caller = appRouter.createCaller(ctx as never);
    const result = await caller.requestActivity.getByRequest({
      requestId: REQUEST_ID,
    });

    expect(result).toEqual(mockLogs);
  });

  it("ADMIN role succeeds (protectedProcedure)", async () => {
    const ctx = makeCtx("ADMIN");
    const mockLogs = [
      {
        id: ACTIVITY_ID,
        requestId: REQUEST_ID,
        userId: TECH_ID,
        userRole: "ADMIN",
        action: "REQUEST_CLOSED",
        blockId: null,
        metadata: null,
        createdAt: new Date("2026-03-22T11:00:00Z"),
        user: { id: TECH_ID, username: "adminuser" },
      },
    ];

    (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: REQUEST_ID,
      createdBy: { tenantId: TENANT_ID },
    });
    (
      ctx.prisma.requestActivityLog.findMany as ReturnType<typeof vi.fn>
    ).mockResolvedValue(mockLogs);

    const caller = appRouter.createCaller(ctx as never);
    const result = await caller.requestActivity.getByRequest({
      requestId: REQUEST_ID,
    });

    expect(result).toEqual(mockLogs);
  });
});
