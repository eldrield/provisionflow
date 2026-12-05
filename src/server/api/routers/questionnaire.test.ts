import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { questionnaireRouter } from "./questionnaire";
import { RequestType, RequestStatus } from "~/server/db";

// Mock dependencies
vi.mock("~/env", () => ({
  env: { QUESTIONNAIRE_SECRET: "test-secret-32-chars-minimum-ok" },
}));

vi.mock("~/server/db", async (importOriginal: () => Promise<typeof import("~/server/db")>) => {
  const actual = await importOriginal();
  return {
    ...actual,
    QuestionnaireToken: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    Request: {
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  };
});

vi.mock("~/lib/auth/token", () => ({
  generateQuestionnaireToken: vi.fn(() => "mock-token"),
  validateTokenSignature: vi.fn(() => true),
  QUESTIONNAIRE_TTL_MS: 7 * 24 * 60 * 60 * 1000,
}));

const mockPrisma = {
  questionnaireToken: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  request: {
    update: vi.fn(),
    findUnique: vi.fn(),
  },
  userAccount: {
    findUnique: vi.fn(),
  },
  auditLog: {
    create: vi.fn().mockResolvedValue({}),
  },
  $transaction: vi.fn(),
};

const mockCtx = {
  headers: new Headers(),
  session: {
    user: {
      id: "user1",
      role: "HR",
      name: "Test User",
    },
    expires: new Date(Date.now() + 1000 * 60 * 60),
  },
  prisma: mockPrisma,
};

describe("questionnaire router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("generateToken", () => {
    it("creates a token with correct expiration", async () => {
      const mockCreate = vi.mocked(mockPrisma.questionnaireToken.create);
      mockCreate.mockResolvedValue({ id: "1", token: "mock-token" } as never);

      const requestId = "clh1234567890abcdefgh1234";
      const managerId = "clh1234567890abcdefgh5678";

      const caller = questionnaireRouter.createCaller(mockCtx as never);
      const result = await caller.generateToken({ requestId, managerId });

      expect(mockCreate).toHaveBeenCalledWith({
        data: {
          token: "mock-token",
          requestId,
          managerId,
          expiresAt: expect.any(Date),
        },
      });

      expect(result).toEqual({ token: "mock-token" });
    });
  });

  describe("getByToken", () => {
    it("returns { status: 'expired' } for expired token row", async () => {
      const expiredDate = new Date(Date.now() - 1000); // 1 second ago
      vi.mocked(mockCtx.prisma.questionnaireToken.findUnique).mockResolvedValue({
        id: "1",
        token: "expired-token",
        requestId: "req1",
        managerId: "mgr1",
        expiresAt: expiredDate,
        usedAt: null,
        createdAt: new Date(),
        request: {
          id: "req1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          employeeSite: "Paris",
          type: RequestType.ONBOARDING,
          dueDate: null,
        },
      } as never);

      const caller = questionnaireRouter.createCaller(mockCtx as never);
      const result = await caller.getByToken({ token: "expired-token" });

      expect(result).toEqual({ status: "expired" });
    });

    it("returns { status: 'used' } for token with usedAt set", async () => {
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      vi.mocked(mockPrisma.questionnaireToken.findUnique).mockResolvedValue({
        id: "1",
        token: "used-token",
        requestId: "req1",
        managerId: "mgr1",
        expiresAt: futureDate,
        usedAt: new Date(),
        createdAt: new Date(),
        request: {
          id: "req1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          employeeSite: "Paris",
          type: RequestType.ONBOARDING,
          dueDate: null,
        },
      } as never);

      const caller = questionnaireRouter.createCaller(mockCtx as never);
      const result = await caller.getByToken({ token: "used-token" });

      expect(result).toEqual({ status: "used" });
    });

    it("returns { status: 'valid', request } for valid token", async () => {
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      vi.mocked(mockPrisma.questionnaireToken.findUnique).mockResolvedValue({
        id: "1",
        token: "valid-token",
        requestId: "req1",
        managerId: "mgr1",
        expiresAt: futureDate,
        usedAt: null,
        createdAt: new Date(),
        request: {
          id: "req1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          employeeSite: "Paris",
          type: RequestType.ONBOARDING,
          dueDate: new Date("2024-01-15"),
        },
      } as never);

      const caller = questionnaireRouter.createCaller(mockCtx as never);
      const result = await caller.getByToken({ token: "valid-token" });

      expect(result).toEqual({
        status: "valid",
        request: {
          id: "req1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          employeeSite: "Paris",
          type: RequestType.ONBOARDING,
          dueDate: new Date("2024-01-15"),
        },
      });
    });

    it("throws NOT_FOUND when token doesn't exist", async () => {
      vi.mocked(mockPrisma.questionnaireToken.findUnique).mockResolvedValue(null);

      const caller = questionnaireRouter.createCaller(mockCtx as never);

      await expect(caller.getByToken({ token: "nonexistent" })).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "Lien invalide.",
        })
      );
    });
  });

  describe("submit", () => {
    it("throws BAD_REQUEST when token is expired", async () => {
      const expiredDate = new Date(Date.now() - 1000);
      vi.mocked(mockPrisma.questionnaireToken.findUnique).mockResolvedValue({
        id: "1",
        token: "expired-token",
        requestId: "req1",
        managerId: "mgr1",
        expiresAt: expiredDate,
        usedAt: null,
        createdAt: new Date(),
      } as never);

      const caller = questionnaireRouter.createCaller(mockCtx as never);

      await expect(
        caller.submit({
          token: "expired-token",
          notes: "Some notes",
          expectedDeliveryDate: "2024-01-15",
        })
      ).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce lien a expiré.",
        })
      );
    });

    it("throws BAD_REQUEST when token is already used", async () => {
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      vi.mocked(mockPrisma.questionnaireToken.findUnique).mockResolvedValue({
        id: "1",
        token: "used-token",
        requestId: "req1",
        managerId: "mgr1",
        expiresAt: futureDate,
        usedAt: new Date(),
        createdAt: new Date(),
      } as never);

      const caller = questionnaireRouter.createCaller(mockCtx as never);

      await expect(
        caller.submit({
          token: "used-token",
          notes: "Some notes",
          expectedDeliveryDate: "2024-01-15",
        })
      ).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce questionnaire a déjà été complété.",
        })
      );
    });

    it("calls $transaction and returns { success: true } on valid token", async () => {
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      vi.mocked(mockPrisma.questionnaireToken.findUnique).mockResolvedValue({
        id: "1",
        token: "valid-token",
        requestId: "req1",
        managerId: "mgr1",
        expiresAt: futureDate,
        usedAt: null,
        createdAt: new Date(),
      } as never);

      const mockRequestUpdate = vi.mocked(mockPrisma.request.update);
      const mockTokenUpdate = vi.mocked(mockPrisma.questionnaireToken.update);
      const mockManagerFindUnique = vi.mocked(mockPrisma.userAccount.findUnique);
      mockRequestUpdate.mockReturnValue("request-update-promise" as never);
      mockTokenUpdate.mockReturnValue("token-update-promise" as never);
      mockManagerFindUnique.mockResolvedValue({ tenantId: "tenant1" } as never);

      const mockTransaction = vi.mocked(mockPrisma.$transaction);
      mockTransaction.mockResolvedValue([{}, {}] as never);

      const caller = questionnaireRouter.createCaller(mockCtx as never);
      const result = await caller.submit({
        token: "valid-token",
        notes: "Some notes",
        expectedDeliveryDate: "2024-01-15",
      });

      expect(mockRequestUpdate).toHaveBeenCalledWith({
        where: { id: "req1" },
        data: {
          notes: "Some notes",
          expectedDeliveryDate: new Date("2024-01-15T00:00:00.000Z"),
          status: RequestStatus.IN_PROGRESS,
        },
      });
      expect(mockTokenUpdate).toHaveBeenCalledWith({
        where: { token: "valid-token" },
        data: { usedAt: expect.any(Date) },
      });
      expect(mockTransaction).toHaveBeenCalledWith([
        "request-update-promise",
        "token-update-promise",
      ]);

      expect(mockManagerFindUnique).toHaveBeenCalledWith({
        where: { id: "mgr1" },
        select: { tenantId: true },
      });

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "QUESTIONNAIRE_SUBMITTED",
          targetType: "Request",
          targetId: "req1",
          tenantId: "tenant1",
          performedById: "mgr1",
          metadata: {
            managerId: "mgr1",
          },
        }),
      });

      expect(result).toEqual({ success: true });
    });

    it("throws NOT_FOUND when token doesn't exist", async () => {
      vi.mocked(mockPrisma.questionnaireToken.findUnique).mockResolvedValue(null);

      const caller = questionnaireRouter.createCaller(mockCtx as never);

      await expect(
        caller.submit({
          token: "nonexistent",
          notes: "Some notes",
          expectedDeliveryDate: "2024-01-15",
        })
      ).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "Lien invalide.",
        })
      );
    });
  });
});
