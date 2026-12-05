import { describe, it, expect, vi } from "vitest";
import { TRPCError } from "@trpc/server";

/**
 * Mock ~/server/api/trpc to avoid the next-auth → next/server dependency chain
 * that breaks Vitest (Node environment, no Next.js runtime).
 *
 * We reproduce the minimal tRPC ProcedureBuilder shape that rbac.ts relies on:
 *   - protectedProcedure.use(fn) → appends fn to _def.middlewares and returns new procedure
 *   - publicProcedure (re-exported as-is by rbac.ts)
 */
vi.mock("~/server/api/trpc", () => {
  function makeProcedure(middlewares: ((opts: unknown) => unknown)[] = []) {
    return {
      _def: { middlewares },
      use(fn: (opts: unknown) => unknown) {
        return makeProcedure([...middlewares, fn]);
      },
    };
  }
  return {
    publicProcedure: makeProcedure(),
    protectedProcedure: makeProcedure(),
  };
});

import {
  technicianProcedure,
  supervisorProcedure,
  hrProcedure,
  managerProcedure,
  adminProcedure,
  protectedWithPermission,
} from "~/lib/auth/rbac";

type Role = "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER";

/**
 * Build a mock tRPC context with a session for the given role.
 * Mirrors the session shape from Story 1.3/1.5.
 */
function makeCtx(
  role: Role,
  options: { isBackupAdmin?: boolean; permissions?: Record<string, boolean> } = {},
) {
  return {
    session: {
      user: {
        id: "user-1",
        role,
        tenantId: "tenant-1",
        permissions: options.permissions ?? {},
        isBackupAdmin: options.isBackupAdmin ?? false,
        name: "Test User",
        email: "test@example.com",
        image: null,
      },
      expires: "2099-01-01",
    },
    prisma: {} as never,
    headers: new Headers(),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFn = (opts: any) => any;

/**
 * Invoke the role-guard middleware (last in chain) directly with a mocked context.
 * Returns allowed=true if next() was called, or allowed=false + the TRPCError if thrown.
 */
async function callRoleGuard(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  procedure: any,
  role: Role,
  options: { isBackupAdmin?: boolean; permissions?: Record<string, boolean> } = {},
): Promise<{ allowed: boolean; error?: TRPCError }> {
  const ctx = makeCtx(role, options);
  const next = vi.fn().mockResolvedValue({ ok: true });
  const middlewares: AnyFn[] = procedure._def.middlewares as AnyFn[];
  const roleGuard = middlewares[middlewares.length - 1] as AnyFn;

  try {
    await roleGuard({ ctx, next });
    return { allowed: true };
  } catch (err) {
    if (err instanceof TRPCError) return { allowed: false, error: err };
    throw err;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PROCEDURES: Record<string, any> = {
  technicianProcedure,
  supervisorProcedure,
  hrProcedure,
  managerProcedure,
  adminProcedure,
};

const EXPECTED_ALLOWED: Record<string, Role[]> = {
  technicianProcedure: ["TECHNICIAN", "SUPERVISOR", "ADMIN"],
  supervisorProcedure: ["SUPERVISOR", "ADMIN"],
  hrProcedure: ["HR", "ADMIN"],
  managerProcedure: ["MANAGER", "ADMIN"],
  adminProcedure: ["ADMIN"],
};

const ALL_ROLES: Role[] = ["ADMIN", "SUPERVISOR", "TECHNICIAN", "HR", "MANAGER"];

describe("RBAC middleware — real rbac.ts role guard tests", () => {
  for (const [name, procedure] of Object.entries(PROCEDURES)) {
    const allowedRoles = EXPECTED_ALLOWED[name]!;
    const forbiddenRoles = ALL_ROLES.filter((r) => !allowedRoles.includes(r));

    describe(name, () => {
      for (const role of allowedRoles) {
        it(`allows ${role}`, async () => {
          const result = await callRoleGuard(procedure, role);
          expect(result.allowed).toBe(true);
        });
      }

      for (const role of forbiddenRoles) {
        it(`throws FORBIDDEN for ${role}`, async () => {
          const result = await callRoleGuard(procedure, role);
          expect(result.allowed).toBe(false);
          expect(result.error).toBeInstanceOf(TRPCError);
          expect(result.error?.code).toBe("FORBIDDEN");
        });

        it(`FORBIDDEN error for ${role} has French message`, async () => {
          const result = await callRoleGuard(procedure, role);
          expect(result.error?.message).toMatch(/vous n'avez pas/i);
        });
      }
    });
  }

  describe("ADMIN bypass", () => {
    it("ADMIN is allowed on all wrappers", async () => {
      for (const [name, procedure] of Object.entries(PROCEDURES)) {
        const result = await callRoleGuard(procedure, "ADMIN");
        expect(result.allowed, `${name} should allow ADMIN`).toBe(true);
      }
    });
  });

  describe("invalid role handling (M1)", () => {
    it("unknown role is rejected with FORBIDDEN, not a crash", async () => {
      const ctx = {
        session: {
          user: {
            id: "u",
            role: "SUPERADMIN" as Role,
            tenantId: "t",
            permissions: {},
            isBackupAdmin: false,
            name: null,
            email: null,
            image: null,
          },
          expires: "2099-01-01",
        },
        prisma: {} as never,
        headers: new Headers(),
      };
      const next = vi.fn();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const middlewares: AnyFn[] = (adminProcedure as any)._def.middlewares as AnyFn[];
      const roleGuard = middlewares[middlewares.length - 1] as AnyFn;
      let caught: unknown;
      try {
        await roleGuard({ ctx, next });
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(TRPCError);
      expect((caught as TRPCError).code).toBe("FORBIDDEN");
    });
  });

  describe("backup admin bypass (Story 1.5)", () => {
    it("isBackupAdmin: true allows adminProcedure regardless of role", async () => {
      const result = await callRoleGuard(adminProcedure, "SUPERVISOR", { isBackupAdmin: true });
      expect(result.allowed).toBe(true);
    });

    it("isBackupAdmin: true with TECHNICIAN role allows adminProcedure", async () => {
      const result = await callRoleGuard(adminProcedure, "TECHNICIAN", { isBackupAdmin: true });
      expect(result.allowed).toBe(true);
    });

    it("isBackupAdmin: true with HR role allows adminProcedure", async () => {
      const result = await callRoleGuard(adminProcedure, "HR", { isBackupAdmin: true });
      expect(result.allowed).toBe(true);
    });

    it("isBackupAdmin: false with SUPERVISOR role is still denied adminProcedure", async () => {
      const result = await callRoleGuard(adminProcedure, "SUPERVISOR", { isBackupAdmin: false });
      expect(result.allowed).toBe(false);
      expect(result.error?.code).toBe("FORBIDDEN");
    });

    it("isBackupAdmin: true does NOT affect other role procedures (still subject to role check)", async () => {
      // supervisorProcedure uses makeRoleProcedure — no backup admin bypass there
      // MANAGER + isBackupAdmin=true should still be blocked by supervisorProcedure
      const result = await callRoleGuard(supervisorProcedure, "MANAGER", { isBackupAdmin: true });
      expect(result.allowed).toBe(false);
    });
  });
});

describe("protectedWithPermission (Story 1.5)", () => {
  async function callPermissionGuard(
    section: string,
    permissions: Record<string, boolean>,
    role: Role = "TECHNICIAN",
  ): Promise<{ allowed: boolean; error?: TRPCError }> {
    const procedure = protectedWithPermission(section);
    const ctx = makeCtx(role, { permissions });
    const next = vi.fn().mockResolvedValue({ ok: true });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const middlewares: AnyFn[] = (procedure as any)._def.middlewares as AnyFn[];
    const guard = middlewares[middlewares.length - 1] as AnyFn;
    try {
      await guard({ ctx, next });
      return { allowed: true };
    } catch (err) {
      if (err instanceof TRPCError) return { allowed: false, error: err };
      throw err;
    }
  }

  it("allows when section permission is true", async () => {
    const result = await callPermissionGuard("INVENTORY", { INVENTORY: true });
    expect(result.allowed).toBe(true);
  });

  it("denies with FORBIDDEN when section permission is false", async () => {
    const result = await callPermissionGuard("INVENTORY", { INVENTORY: false });
    expect(result.allowed).toBe(false);
    expect(result.error?.code).toBe("FORBIDDEN");
  });

  it("FORBIDDEN error message is in French", async () => {
    const result = await callPermissionGuard("INVENTORY", { INVENTORY: false });
    expect(result.error?.message).toMatch(/vous n'avez pas/i);
  });

  it("denies when section is missing from permissions (fail-closed: undefined ≠ true)", async () => {
    const result = await callPermissionGuard("INVENTORY", {});
    expect(result.allowed).toBe(false);
    expect(result.error?.code).toBe("FORBIDDEN");
  });

  it("denies ADMIN section when permission is false", async () => {
    const result = await callPermissionGuard("ADMIN", { ADMIN: false }, "SUPERVISOR");
    expect(result.allowed).toBe(false);
    expect(result.error?.code).toBe("FORBIDDEN");
  });

  it("allows when multiple permissions present and the checked one is true", async () => {
    const result = await callPermissionGuard("DASHBOARD", {
      REQUESTS: true,
      INVENTORY: false,
      DASHBOARD: true,
    });
    expect(result.allowed).toBe(true);
  });
});
