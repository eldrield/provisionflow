import { describe, it, expect, beforeEach, vi } from "vitest";
import { logAction } from "~/lib/audit/logger";

describe("audit logger", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls prisma.auditLog.create with correct parameters", async () => {
    const mockPrisma = {
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit1" }),
      },
    };

    const ctx = {
      prisma: mockPrisma,
      session: {
        user: {
          id: "user1",
          tenantId: "tenant1",
        },
      },
    };

    const target = {
      type: "UserAccount",
      id: "user2",
    };

    const metadata = {
      field: "value",
    };

    await logAction(ctx, "USER_CREATED", target, metadata);

    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        tenantId: "tenant1",
        action: "USER_CREATED",
        performedById: "user1",
        targetType: "UserAccount",
        targetId: "user2",
        metadata: metadata,
      },
    });
  });

  it("leaves metadata undefined (NULL in DB) when not provided", async () => {
    const mockPrisma = {
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit1" }),
      },
    };

    const ctx = {
      prisma: mockPrisma,
      session: {
        user: {
          id: "user1",
          tenantId: "tenant1",
        },
      },
    };

    const target = {
      type: "UserAccount",
      id: "user2",
    };

    await logAction(ctx, "USER_DELETED", target);

    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        tenantId: "tenant1",
        action: "USER_DELETED",
        performedById: "user1",
        targetType: "UserAccount",
        targetId: "user2",
        metadata: undefined,
      },
    });
  });

  it("does not set createdAt in the create data", async () => {
    const mockPrisma = {
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit1" }),
      },
    };

    const ctx = {
      prisma: mockPrisma,
      session: {
        user: {
          id: "user1",
          tenantId: "tenant1",
        },
      },
    };

    const target = {
      type: "UserAccount",
      id: "user2",
    };

    await logAction(ctx, "USER_UPDATED", target);

    const createCall = mockPrisma.auditLog.create.mock.calls[0][0];
    expect(createCall.data).not.toHaveProperty("createdAt");
  });
});
