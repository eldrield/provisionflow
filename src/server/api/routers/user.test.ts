import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("bcryptjs", () => ({
  default: {
    hash: vi.fn().mockResolvedValue("hashed_password"),
    compare: vi.fn().mockResolvedValue(true),
  },
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const TENANT_B = "clbbbbbbbbbbbbbbbbbbbbbbbbbb";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const USER_ID_1 = "cldddddddddddddddddddddddddd";
const USER_ID_2 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";

function makeCtx(overrides: Record<string, unknown> = {}) {
  const mockPrisma = {
    userAccount: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    userPermission: {
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
    session: {
      deleteMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
      return fn({
        userAccount: {
          update: vi.fn(),
        },
        session: {
          deleteMany: vi.fn(),
        },
        auditLog: {
          create: vi.fn(),
        },
      });
    }),
  };

  return {
    prisma: mockPrisma,
    session: {
      user: {
        id: ADMIN_ID,
        tenantId: TENANT_A,
        role: "ADMIN",
        isBackupAdmin: false,
        permissions: {},
      },
    },
    ...overrides,
  };
}

describe("userRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getAll", () => {
    it("returns only users for ctx.session.user.tenantId", async () => {
      const ctx = makeCtx();
      const mockUsers = [
        {
          id: USER_ID_1,
          username: "alice",
          email: "alice@example.com",
          role: "ADMIN",
          isActive: true,
          isBackupAdmin: false,
          lastLoginAt: null,
          createdAt: new Date(),
        },
      ];
      (ctx.prisma.userAccount.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockUsers);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.getAll();

      expect(ctx.prisma.userAccount.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: TENANT_A },
        }),
      );
      expect(result).toEqual(mockUsers);
    });

    it("excludes passwordHash from select", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);

      const caller = appRouter.createCaller(ctx as never);
      await caller.user.getAll();

      const callArg = (ctx.prisma.userAccount.findMany as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as Record<string, unknown>;
      expect(callArg?.select).toBeDefined();
      expect((callArg?.select as Record<string, unknown>)?.passwordHash).toBeUndefined();
    });

    it("returns correct fields: username, email, role, isActive, lastLoginAt", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);

      const caller = appRouter.createCaller(ctx as never);
      await caller.user.getAll();

      const callArg = (ctx.prisma.userAccount.findMany as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as Record<string, unknown>;
      expect(callArg?.select).toMatchObject({
        id: true,
        username: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
      });
    });
  });

  describe("create", () => {
    it("creates user with isActive: true and bcrypt-hashed password", async () => {
      const bcrypt = await import("bcryptjs");
      const ctx = makeCtx();
      const createdUser = {
        id: USER_ID_1,
        username: "newuser",
        email: "new@example.com",
        role: "TECHNICIAN",
        isActive: true,
        isBackupAdmin: false,
        passwordHash: "hashed_password",
        tenantId: TENANT_A,
        department: null,
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      (ctx.prisma.userAccount.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (ctx.prisma.userAccount.create as ReturnType<typeof vi.fn>).mockResolvedValue(createdUser);

      const caller = appRouter.createCaller(ctx as never);
      await caller.user.create({
        username: "newuser",
        email: "new@example.com",
        role: "TECHNICIAN",
        password: "securepass",
      });

      expect(bcrypt.default.hash).toHaveBeenCalledWith("securepass", 10);
      expect(ctx.prisma.userAccount.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isActive: true,
            passwordHash: "hashed_password",
            tenantId: TENANT_A,
          }),
        }),
      );
    });

    it("appends AuditLog entry action: USER_CREATED", async () => {
      const { logAction } = await import("~/lib/audit/logger");
      const ctx = makeCtx();
      const createdUser = { id: USER_ID_1 };
      (ctx.prisma.userAccount.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (ctx.prisma.userAccount.create as ReturnType<typeof vi.fn>).mockResolvedValue(createdUser);

      const caller = appRouter.createCaller(ctx as never);
      await caller.user.create({
        username: "newuser",
        role: "TECHNICIAN",
        password: "securepass",
      });

      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "USER_CREATED",
        { type: "UserAccount", id: USER_ID_1 },
      );
    });

    it("throws CONFLICT on duplicate email within same tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: USER_ID_2,
        email: "dup@example.com",
      });

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.create({
          username: "anotheruser",
          email: "dup@example.com",
          role: "TECHNICIAN",
          password: "securepass",
        }),
      ).rejects.toThrow(TRPCError);
    });

    it("CONFLICT error has correct code and French message", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: USER_ID_2,
      });

      const caller = appRouter.createCaller(ctx as never);
      let caughtError: TRPCError | null = null;
      try {
        await caller.user.create({
          username: "anotheruser",
          email: "dup@example.com",
          role: "TECHNICIAN",
          password: "securepass",
        });
      } catch (e) {
        caughtError = e as TRPCError;
      }

      expect(caughtError?.code).toBe("CONFLICT");
      expect(caughtError?.message).toBe("Un compte avec cet email existe déjà.");
    });
  });

  describe("update", () => {
    it("updates username/email successfully", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });
      const updatedUser = {
        id: USER_ID_1,
        username: "updated",
        email: "updated@example.com",
        role: "TECHNICIAN",
        isActive: true,
        tenantId: TENANT_A,
      };
      (ctx.prisma.userAccount.update as ReturnType<typeof vi.fn>).mockResolvedValue(updatedUser);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.update({
        id: USER_ID_1,
        username: "updated",
        email: "updated@example.com",
      });

      expect(ctx.prisma.userAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: USER_ID_1 },
          data: expect.objectContaining({ username: "updated" }),
        }),
      );
      expect(result).toEqual(updatedUser);
    });

    it("appends AuditLog entry action: USER_UPDATED", async () => {
      const { logAction } = await import("~/lib/audit/logger");
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });
      (ctx.prisma.userAccount.update as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: USER_ID_1,
      });

      const caller = appRouter.createCaller(ctx as never);
      await caller.user.update({ id: USER_ID_1, username: "newname" });

      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "USER_UPDATED",
        { type: "UserAccount", id: USER_ID_1 },
      );
    });

    it("throws NOT_FOUND when target user is in different tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_B,
      });

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.update({ id: USER_ID_1, username: "hacked" }),
      ).rejects.toThrow(TRPCError);
    });

    it("throws NOT_FOUND when target user does not exist", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.update({ id: USER_ID_1, username: "hacked" }),
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("deactivate", () => {
    it("wraps deactivate + session deletion in a transaction", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.deactivate({ id: USER_ID_1 });

      expect(ctx.prisma.$transaction).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });

    it("appends AuditLog entry action: USER_DEACTIVATED", async () => {
      const { logAction } = await import("~/lib/audit/logger");
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });

      const caller = appRouter.createCaller(ctx as never);
      await caller.user.deactivate({ id: USER_ID_1 });

      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "USER_DEACTIVATED",
        { type: "UserAccount", id: USER_ID_1 },
      );
    });

    it("throws NOT_FOUND when target is in different tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_B,
      });

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.deactivate({ id: USER_ID_1 }),
      ).rejects.toThrow(TRPCError);
    });

    it("throws NOT_FOUND when user does not exist", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.deactivate({ id: USER_ID_1 }),
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("getTechnicians", () => {
    it("returns only TECHNICIAN users scoped to the caller's tenant", async () => {
      const ctx = makeCtx({
        session: {
          user: {
            id: ADMIN_ID,
            tenantId: TENANT_A,
            role: "SUPERVISOR",
            isBackupAdmin: false,
            permissions: {},
          },
        },
      });
      const mockTechnicians = [
        { id: USER_ID_1, username: "tech1" },
      ];
      (ctx.prisma.userAccount.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockTechnicians);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.getTechnicians();

      expect(ctx.prisma.userAccount.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            role: "TECHNICIAN",
            tenantId: TENANT_A,
          }),
        }),
      );
      expect(result).toEqual(mockTechnicians);
    });
  });

  describe("setRole", () => {
    it("updates UserAccount.role and invalidates sessions", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });
      (ctx.prisma.userAccount.update as ReturnType<typeof vi.fn>).mockResolvedValue({});

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.setRole({
        id: USER_ID_1,
        role: "TECHNICIAN",
      });

      expect(ctx.prisma.userAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: USER_ID_1 },
          data: { role: "TECHNICIAN" },
        }),
      );
      expect(ctx.prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { userId: USER_ID_1 },
      });
      expect(result).toEqual({ success: true });
    });

    it("appends AuditLog entry action: ROLE_CHANGED with metadata", async () => {
      const { logAction } = await import("~/lib/audit/logger");
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });
      (ctx.prisma.userAccount.update as ReturnType<typeof vi.fn>).mockResolvedValue({});

      const caller = appRouter.createCaller(ctx as never);
      await caller.user.setRole({
        id: USER_ID_1,
        role: "ADMIN",
      });

      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "ROLE_CHANGED",
        { type: "UserAccount", id: USER_ID_1 },
        { newRole: "ADMIN" },
      );
    });

    it("throws NOT_FOUND when target user is in different tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_B,
      });

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.setRole({ id: USER_ID_1, role: "ADMIN" }),
      ).rejects.toThrow(TRPCError);
    });

    it("throws NOT_FOUND when target user does not exist", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.setRole({ id: USER_ID_1, role: "ADMIN" }),
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("setPermission", () => {
    it("upserts UserPermission with correct fields and invalidates sessions", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });
      (ctx.prisma.userPermission.upsert as ReturnType<typeof vi.fn>).mockResolvedValue({});

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.setPermission({
        userId: USER_ID_1,
        section: "REQUESTS",
        canAccess: true,
      });

      expect(ctx.prisma.userPermission.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_section: { userId: USER_ID_1, section: "REQUESTS" } },
          create: expect.objectContaining({
            userId: USER_ID_1,
            section: "REQUESTS",
            canAccess: true,
            grantedBy: ADMIN_ID,
          }),
          update: expect.objectContaining({
            canAccess: true,
            grantedBy: ADMIN_ID,
          }),
        }),
      );
      expect(ctx.prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { userId: USER_ID_1 },
      });
      expect(result).toEqual({ success: true });
    });

    it("appends AuditLog entry action: PERMISSION_CHANGED with metadata", async () => {
      const { logAction } = await import("~/lib/audit/logger");
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });
      (ctx.prisma.userPermission.upsert as ReturnType<typeof vi.fn>).mockResolvedValue({});

      const caller = appRouter.createCaller(ctx as never);
      await caller.user.setPermission({
        userId: USER_ID_1,
        section: "ADMIN",
        canAccess: false,
      });

      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "PERMISSION_CHANGED",
        { type: "UserPermission", id: USER_ID_1 },
        { section: "ADMIN", canAccess: false },
      );
    });

    it("throws NOT_FOUND when target user is in different tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_B,
      });

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.setPermission({ userId: USER_ID_1, section: "REQUESTS", canAccess: true }),
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("getPermissions", () => {
    it("returns role and overrides for specified userId", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
        role: "TECHNICIAN",
      });
      const mockOverrides = [
        { section: "ADMIN", canAccess: true },
        { section: "COMPLIANCE", canAccess: false },
      ];
      (ctx.prisma.userPermission.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockOverrides);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.getPermissions({ userId: USER_ID_1 });

      expect(ctx.prisma.userAccount.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: USER_ID_1 },
          select: { tenantId: true, role: true },
        }),
      );
      expect(ctx.prisma.userPermission.findMany).toHaveBeenCalledWith({
        where: { userId: USER_ID_1 },
        select: { section: true, canAccess: true },
      });
      expect(result).toEqual({ role: "TECHNICIAN", overrides: mockOverrides });
    });

    it("throws NOT_FOUND when target user is in different tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_B,
      });

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.getPermissions({ userId: USER_ID_1 }),
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("setBackupAdmin", () => {
    it("sets UserAccount.isBackupAdmin and invalidates sessions", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });
      (ctx.prisma.userAccount.update as ReturnType<typeof vi.fn>).mockResolvedValue({});

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.setBackupAdmin({
        id: USER_ID_1,
        isBackupAdmin: true,
      });

      expect(ctx.prisma.userAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: USER_ID_1 },
          data: { isBackupAdmin: true },
        }),
      );
      expect(ctx.prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { userId: USER_ID_1 },
      });
      expect(result).toEqual({ success: true });
    });

    it("appends AuditLog entry action: ROLE_CHANGED with isBackupAdmin metadata", async () => {
      const { logAction } = await import("~/lib/audit/logger");
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_A,
      });
      (ctx.prisma.userAccount.update as ReturnType<typeof vi.fn>).mockResolvedValue({});

      const caller = appRouter.createCaller(ctx as never);
      await caller.user.setBackupAdmin({
        id: USER_ID_1,
        isBackupAdmin: false,
      });

      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "ROLE_CHANGED",
        { type: "UserAccount", id: USER_ID_1 },
        { isBackupAdmin: false },
      );
    });

    it("throws NOT_FOUND when target user is in different tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.userAccount.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        tenantId: TENANT_B,
      });

      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.user.setBackupAdmin({ id: USER_ID_1, isBackupAdmin: true }),
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("searchEmployees", () => {
    it("returns matching users with tenantId scope and correct fields", async () => {
      const ctx = makeCtx({
        session: {
          user: {
            id: USER_ID_1,
            tenantId: TENANT_A,
            role: "TECHNICIAN",
            isBackupAdmin: false,
            permissions: {},
          },
        },
      });
      const mockEmployees = [
        { id: USER_ID_1, username: "alice", department: "IT" },
        { id: USER_ID_2, username: "alex", department: "HR" },
      ];
      (ctx.prisma.userAccount.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockEmployees);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.searchEmployees({ query: "al" });

      expect(ctx.prisma.userAccount.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: TENANT_A,
            isActive: true,
            username: { contains: "al", mode: "insensitive" },
          }),
          select: { id: true, username: true, department: true },
          orderBy: { username: "asc" },
          take: 10,
        }),
      );
      expect(result).toEqual(mockEmployees);
    });

    it("allows TECHNICIAN role access (protectedProcedure)", async () => {
      const ctx = makeCtx({
        session: {
          user: {
            id: USER_ID_1,
            tenantId: TENANT_A,
            role: "TECHNICIAN",
            isBackupAdmin: false,
            permissions: {},
          },
        },
      });
      (ctx.prisma.userAccount.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);

      const caller = appRouter.createCaller(ctx as never);
      
      // Should not throw - TECHNICIAN has access to protectedProcedure
      await expect(caller.user.searchEmployees({ query: "test" })).resolves.toBeDefined();
    });

    it("returns empty array when no users match query", async () => {
      const ctx = makeCtx({
        session: {
          user: {
            id: USER_ID_1,
            tenantId: TENANT_A,
            role: "HR",
            isBackupAdmin: false,
            permissions: {},
          },
        },
      });
      (ctx.prisma.userAccount.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.user.searchEmployees({ query: "nonexistent" });

      expect(result).toEqual([]);
      expect(ctx.prisma.userAccount.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            username: { contains: "nonexistent", mode: "insensitive" },
          }),
        }),
      );
    });
  });
});
