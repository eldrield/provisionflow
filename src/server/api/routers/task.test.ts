import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  ONBOARDING_TASKS,
  DEPARTURE_TASKS,
  TASK_TEMPLATES,
} from "./taskTemplates";
import { RequestType } from "~/server/db";
import { appRouter } from "~/server/api/root";
import type { PrismaClient } from "@prisma/client";

vi.mock("~/lib/activity/logger", () => ({
  logActivity: vi.fn().mockResolvedValue(undefined),
}));

describe("Task Templates", () => {
  it("ONBOARDING_TASKS has 5 entries with sequential order 1-5", () => {
    expect(ONBOARDING_TASKS).toHaveLength(5);
    ONBOARDING_TASKS.forEach((task, index) => {
      expect(task.order).toBe(index + 1);
    });
  });

  it("DEPARTURE_TASKS has 4 entries with sequential order 1-4", () => {
    expect(DEPARTURE_TASKS).toHaveLength(4);
    DEPARTURE_TASKS.forEach((task, index) => {
      expect(task.order).toBe(index + 1);
    });
  });

  it("TASK_TEMPLATES[ONBOARDING] resolves to ONBOARDING_TASKS", () => {
    expect(TASK_TEMPLATES[RequestType.ONBOARDING]).toBe(ONBOARDING_TASKS);
  });

  it("TASK_TEMPLATES[DEPARTURE] resolves to DEPARTURE_TASKS", () => {
    expect(TASK_TEMPLATES[RequestType.DEPARTURE]).toBe(DEPARTURE_TASKS);
  });
});

// Test constants for router tests
const TECH_ID = "claaaaaaaaaaaaaaaaaaaaaaaaaa"; // 28 ✓
const TENANT_ID = "clbbbbbbbbbbbbbbbbbbbbbbbbbb"; // 28 ✓
const REQUEST_ID = "clcccccccccccccccccccccccccc"; // 28 ✓
const TASK_ID = "cldddddddddddddddddddddddddd"; // 28 ✓

function makeTaskCtx() {
  const mockPrisma = {
    taskItem: { findUnique: vi.fn(), update: vi.fn() },
    request: { findUnique: vi.fn() },
    asset: { count: vi.fn() },
  };
  return {
    prisma: mockPrisma as unknown as PrismaClient,
    session: {
      user: {
        id: TECH_ID,
        tenantId: TENANT_ID,
        role: "TECHNICIAN",
        isBackupAdmin: false,
      },
    },
  };
}

describe("taskRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls logActivity with TASK_COMPLETED after markComplete", async () => {
    const ctx = makeTaskCtx();
    const mockTask = {
      id: TASK_ID,
      requestId: REQUEST_ID,
      title: "Installation des logiciels",
      order: 2,
      status: "COMPLETE",
      completedAt: new Date(),
      completedById: TECH_ID,
      completedBy: { id: TECH_ID, username: "jsmith" },
    };

    (
      ctx.prisma.taskItem.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue({
      id: TASK_ID,
      requestId: REQUEST_ID,
      title: "Installation des logiciels",
      order: 2,
    });
    (
      ctx.prisma.request.findUnique as ReturnType<typeof vi.fn>
    ).mockResolvedValue({
      id: REQUEST_ID,
      type: "ONBOARDING",
      createdById: TECH_ID,
      assignedTechnicianId: null,
    });
    (ctx.prisma.taskItem.update as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockTask,
    );

    const caller = appRouter.createCaller(ctx as never);
    await caller.task.markComplete({ taskId: TASK_ID });

    const { logActivity } = await import("~/lib/activity/logger");
    expect(logActivity).toHaveBeenCalledWith(
      ctx,
      REQUEST_ID,
      "TASK_COMPLETED",
      expect.objectContaining({
        metadata: { taskName: "Installation des logiciels" },
      }),
    );
  });
});
