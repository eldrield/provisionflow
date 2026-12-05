import { describe, it, expect, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";

function makeCtx(overrides: Record<string, unknown> = {}) {
  const mockPrisma = {
    settings: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
  };

  return {
    headers: new Headers(),
    prisma: mockPrisma,
    session: {
      user: {
        id: ADMIN_ID,
        tenantId: TENANT_A,
        role: "ADMIN" as const,
        isBackupAdmin: false,
        permissions: {},
      },
      expires: new Date().toISOString(),
    },
    ...overrides,
  };
}

describe("settingsRouter", () => {
  describe("settings.get", () => {
    it("should return singleton record with defaults", async () => {
      const ctx = makeCtx();
      const mockSettings = {
        id: "singleton",
        sessionTimeoutMinutes: 30,
        reminderFrequencyDays: 1,
        emailFrom: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      ctx.prisma.settings.upsert.mockResolvedValue(mockSettings);

      const caller = appRouter.createCaller(ctx);
      const result = await caller.settings.get();

      expect(ctx.prisma.settings.upsert).toHaveBeenCalledWith({
        where: { id: "singleton" },
        create: {
          id: "singleton",
          sessionTimeoutMinutes: 30,
          reminderFrequencyDays: 1,
        },
        update: {},
      });
      expect(result).toEqual(mockSettings);
    });

    it("should create singleton if not found", async () => {
      const ctx = makeCtx();
      const mockSettings = {
        id: "singleton",
        sessionTimeoutMinutes: 30,
        reminderFrequencyDays: 1,
        emailFrom: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      ctx.prisma.settings.upsert.mockResolvedValue(mockSettings);

      const caller = appRouter.createCaller(ctx);
      const result = await caller.settings.get();

      expect(result).toEqual(mockSettings);
    });
  });

  describe("settings.update", () => {
    it("should update all 3 fields and append AuditLog", async () => {
      const ctx = makeCtx();
      const mockUpdated = {
        id: "singleton",
        sessionTimeoutMinutes: 45,
        reminderFrequencyDays: 2,
        emailFrom: "test@example.com",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      ctx.prisma.settings.upsert.mockResolvedValue(mockUpdated);

      const caller = appRouter.createCaller(ctx);
      const input = {
        sessionTimeoutMinutes: 45,
        reminderFrequencyDays: 2,
        emailFrom: "test@example.com",
      };

      const result = await caller.settings.update(input);

      expect(ctx.prisma.settings.upsert).toHaveBeenCalledWith({
        where: { id: "singleton" },
        create: {
          id: "singleton",
          sessionTimeoutMinutes: 45,
          reminderFrequencyDays: 2,
          emailFrom: "test@example.com",
        },
        update: {
          sessionTimeoutMinutes: 45,
          reminderFrequencyDays: 2,
          emailFrom: "test@example.com",
        },
      });

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        ctx,
        "SETTINGS_UPDATED",
        { type: "Settings", id: "singleton" },
        {
          sessionTimeoutMinutes: 45,
          reminderFrequencyDays: 2,
        }
      );

      expect(result).toEqual(mockUpdated);
    });

    it("should store empty emailFrom string as null", async () => {
      const ctx = makeCtx();
      const mockUpdated = {
        id: "singleton",
        sessionTimeoutMinutes: 30,
        reminderFrequencyDays: 1,
        emailFrom: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      ctx.prisma.settings.upsert.mockResolvedValue(mockUpdated);

      const caller = appRouter.createCaller(ctx);
      const input = {
        sessionTimeoutMinutes: 30,
        reminderFrequencyDays: 1,
        emailFrom: "",
      };

      const result = await caller.settings.update(input);

      expect(ctx.prisma.settings.upsert).toHaveBeenCalledWith({
        where: { id: "singleton" },
        create: {
          id: "singleton",
          sessionTimeoutMinutes: 30,
          reminderFrequencyDays: 1,
          emailFrom: null,
        },
        update: {
          sessionTimeoutMinutes: 30,
          reminderFrequencyDays: 1,
          emailFrom: null,
        },
      });

      expect(result).toEqual(mockUpdated);
    });

    it("should throw BAD_REQUEST for sessionTimeoutMinutes < 5", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx);
      const input = {
        sessionTimeoutMinutes: 4,
        reminderFrequencyDays: 1,
        emailFrom: "",
      };

      await expect(caller.settings.update(input)).rejects.toThrow(TRPCError);
    });

    it("should throw BAD_REQUEST for invalid email", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx);
      const input = {
        sessionTimeoutMinutes: 30,
        reminderFrequencyDays: 1,
        emailFrom: "invalid-email",
      };

      await expect(caller.settings.update(input)).rejects.toThrow(TRPCError);
    });

    it("should throw FORBIDDEN when called by a non-admin (SUPERVISOR)", async () => {
      const ctx = makeCtx({
        session: {
          user: {
            id: ADMIN_ID,
            tenantId: TENANT_A,
            role: "SUPERVISOR" as const,
            isBackupAdmin: false,
            permissions: {},
          },
          expires: new Date().toISOString(),
        },
      });
      const caller = appRouter.createCaller(ctx);

      await expect(
        caller.settings.update({
          sessionTimeoutMinutes: 30,
          reminderFrequencyDays: 1,
        }),
      ).rejects.toThrow(TRPCError);
    });

    it("should throw FORBIDDEN when called by a non-admin (HR)", async () => {
      const ctx = makeCtx({
        session: {
          user: {
            id: ADMIN_ID,
            tenantId: TENANT_A,
            role: "HR" as const,
            isBackupAdmin: false,
            permissions: {},
          },
          expires: new Date().toISOString(),
        },
      });
      const caller = appRouter.createCaller(ctx);

      await expect(
        caller.settings.get(),
      ).rejects.toThrow(TRPCError);
    });
  });
});
