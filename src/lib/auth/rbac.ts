import { TRPCError } from "@trpc/server";
import { publicProcedure, protectedProcedure } from "~/server/api/trpc";

type Role = "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER";

const makeRoleProcedure = (allowedRoles: Role[]) =>
  protectedProcedure.use(({ ctx, next }) => {
    const role = ctx.session.user.role as Role;
    if (!allowedRoles.includes(role)) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message:
          "Vous n'avez pas les permissions nécessaires pour cette action.",
      });
    }
    return next({ ctx });
  });

// Re-export base procedures for convenience
export { publicProcedure, protectedProcedure };

// Role-specific procedure wrappers
export const technicianProcedure = makeRoleProcedure([
  "TECHNICIAN",
  "SUPERVISOR",
  "ADMIN",
]);

export const supervisorProcedure = makeRoleProcedure(["SUPERVISOR", "ADMIN"]);

export const adminOrSupervisorProcedure = makeRoleProcedure(["SUPERVISOR", "ADMIN"]);

export const hrProcedure = makeRoleProcedure(["HR", "ADMIN"]);

export const managerProcedure = makeRoleProcedure(["MANAGER", "ADMIN"]);

// adminProcedure is extracted from makeRoleProcedure to support isBackupAdmin bypass
export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  const role = ctx.session.user.role as Role;
  const isBackupAdmin = ctx.session.user.isBackupAdmin === true;
  if (role !== "ADMIN" && !isBackupAdmin) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Vous n'avez pas les permissions nécessaires pour cette action.",
    });
  }
  return next({ ctx });
});

// Section-based permission check — open to any authenticated role but gated by section access
export const protectedWithPermission = (section: string) =>
  protectedProcedure.use(({ ctx, next }) => {
    const permissions = (ctx.session.user.permissions as Record<string, boolean> | undefined) ?? {};
    if (permissions[section] !== true) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Vous n'avez pas accès à cette section.",
      });
    }
    return next({ ctx });
  });
