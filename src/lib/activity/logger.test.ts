import { describe, it, expect, vi } from "vitest";
import { logActivity } from "./logger";

const REQUEST_ID = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const USER_ID = "clbbbbbbbbbbbbbbbbbbbbbbbbbb";
const BLOCK_ID = "clcccccccccccccccccccccccccc";
const TENANT_ID = "cldddddddddddddddddddddddddd";

function makeCtx(role = "TECHNICIAN") {
  const mockPrisma = {
    requestActivityLog: {
      create: vi.fn().mockResolvedValue(undefined),
    },
  };
  return {
    prisma: mockPrisma,
    session: {
      user: { id: USER_ID, tenantId: TENANT_ID, role },
    },
  };
}

describe("logActivity", () => {
  it("creates RequestActivityLog with requestId, userId, userRole, action", async () => {
    const ctx = makeCtx("TECHNICIAN");
    await logActivity(ctx as never, REQUEST_ID, "BLOCK_ANSWERED");
    expect(ctx.prisma.requestActivityLog.create).toHaveBeenCalledWith({
      data: {
        requestId: REQUEST_ID,
        userId: USER_ID,
        userRole: "TECHNICIAN",
        action: "BLOCK_ANSWERED",
        blockId: null,
        metadata: undefined,
      },
    });
  });

  it("sets blockId from options when provided", async () => {
    const ctx = makeCtx("HR");
    await logActivity(ctx as never, REQUEST_ID, "TASK_COMPLETED", { blockId: BLOCK_ID });
    expect(ctx.prisma.requestActivityLog.create).toHaveBeenCalledWith({
      data: {
        requestId: REQUEST_ID,
        userId: USER_ID,
        userRole: "HR",
        action: "TASK_COMPLETED",
        blockId: BLOCK_ID,
        metadata: undefined,
      },
    });
  });

  it("sets metadata from options when provided", async () => {
    const ctx = makeCtx("ADMIN");
    const metadata = { oldValue: "A", newValue: "B" };
    await logActivity(ctx as never, REQUEST_ID, "REQUEST_UPDATED", { metadata });
    expect(ctx.prisma.requestActivityLog.create).toHaveBeenCalledWith({
      data: {
        requestId: REQUEST_ID,
        userId: USER_ID,
        userRole: "ADMIN",
        action: "REQUEST_UPDATED",
        blockId: null,
        metadata,
      },
    });
  });

  it("sets blockId and metadata to null when options not provided", async () => {
    const ctx = makeCtx("MANAGER");
    await logActivity(ctx as never, REQUEST_ID, "REQUEST_CREATED");
    expect(ctx.prisma.requestActivityLog.create).toHaveBeenCalledWith({
      data: {
        requestId: REQUEST_ID,
        userId: USER_ID,
        userRole: "MANAGER",
        action: "REQUEST_CREATED",
        blockId: null,
        metadata: undefined,
      },
    });
  });

  it("propagates error when prisma.requestActivityLog.create rejects", async () => {
    const ctx = makeCtx("TECHNICIAN");
    const dbError = new Error("Foreign key constraint failed");
    ctx.prisma.requestActivityLog.create = vi.fn().mockRejectedValue(dbError);
    await expect(
      logActivity(ctx as never, REQUEST_ID, "BLOCK_ANSWERED"),
    ).rejects.toThrow("Foreign key constraint failed");
  });
});
