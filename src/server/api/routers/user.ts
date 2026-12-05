import type { Prisma } from "@prisma/client";
import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminProcedure, supervisorProcedure, protectedProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { assertDemoAccountEditable } from "~/server/demo/guard";
import bcrypt from "bcryptjs";
import { z } from "zod";

export const userRouter = createTRPCRouter({
  getAll: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.userAccount.findMany({
      where: { tenantId: ctx.session.user.tenantId },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        isActive: true,
        isBackupAdmin: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { username: "asc" },
    });
  }),

  create: adminProcedure
    .input(
      z.object({
        username: z.string().min(2).max(50),
        email: z.string().email().optional(),
        role: z.enum(["ADMIN", "SUPERVISOR", "TECHNICIAN", "HR", "MANAGER"]),
        password: z.string().min(8),
        department: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Check for duplicate email within tenant
      if (input.email) {
        const existing = await ctx.prisma.userAccount.findFirst({
          where: { email: input.email, tenantId: ctx.session.user.tenantId },
        });
        if (existing) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Un compte avec cet email existe déjà.",
          });
        }
      }
      const passwordHash = await bcrypt.hash(input.password, 10);
      const user = await ctx.prisma.userAccount.create({
        data: {
          username: input.username,
          email: input.email ?? null,
          role: input.role,
          passwordHash,
          tenantId: ctx.session.user.tenantId,
          isActive: true,
          isBackupAdmin: false,
          department: input.department ?? null,
        },
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          isActive: true,
          isBackupAdmin: true,
          lastLoginAt: true,
          createdAt: true,
        },
      });
      await logAction(ctx, "USER_CREATED", { type: "UserAccount", id: user.id });
      return user;
    }),

  update: adminProcedure
    .input(
      z.object({
        id: z.string().cuid(),
        username: z.string().min(2).max(50).optional(),
        email: z.string().email().nullable().optional(),
        department: z.string().nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Verify target user is in same tenant
      const existing = await ctx.prisma.userAccount.findUnique({
        where: { id: input.id },
        select: { tenantId: true },
      });
      if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
      }
      await assertDemoAccountEditable(ctx.prisma, input.id);
      const { id, ...data } = input;
      const user = await ctx.prisma.userAccount.update({
        where: { id },
        data,
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          isActive: true,
          isBackupAdmin: true,
          lastLoginAt: true,
          createdAt: true,
        },
      });
      await logAction(ctx, "USER_UPDATED", { type: "UserAccount", id });
      return user;
    }),

  deactivate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // Verify target user is in same tenant
      const existing = await ctx.prisma.userAccount.findUnique({
        where: { id: input.id },
        select: { tenantId: true },
      });
      if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
      }
      await assertDemoAccountEditable(ctx.prisma, input.id);
      // Atomic: deactivate + session invalidation in one transaction
      await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.userAccount.update({
          where: { id: input.id },
          data: { isActive: false },
        });
        // Invalidate all active sessions — NextAuth.js database sessions are stored in Session table
        await tx.session.deleteMany({
          where: { userId: input.id },
        });
      });
      await logAction(ctx, "USER_DEACTIVATED", { type: "UserAccount", id: input.id });
      return { success: true };
    }),

  getTechnicians: supervisorProcedure.query(async ({ ctx }) => {
    return ctx.prisma.userAccount.findMany({
      where: { role: "TECHNICIAN", tenantId: ctx.session.user.tenantId },
      select: { id: true, username: true },
      orderBy: { username: "asc" },
    });
  }),

  setRole: adminProcedure
    .input(
      z.object({
        id: z.string().cuid(),
        role: z.enum(["ADMIN", "SUPERVISOR", "TECHNICIAN", "HR", "MANAGER"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Verify target user is in same tenant
      const existing = await ctx.prisma.userAccount.findUnique({
        where: { id: input.id },
        select: { tenantId: true },
      });
      if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
      }
      await assertDemoAccountEditable(ctx.prisma, input.id);
      await ctx.prisma.userAccount.update({
        where: { id: input.id },
        data: { role: input.role },
      });
      // Invalidate all active sessions — forces re-login to get new session shape
      await ctx.prisma.session.deleteMany({ where: { userId: input.id } });
      await logAction(ctx, "ROLE_CHANGED", { type: "UserAccount", id: input.id }, { newRole: input.role });
      return { success: true };
    }),

  setPermission: adminProcedure
    .input(
      z.object({
        userId: z.string().cuid(),
        section: z.enum(["REQUESTS", "INVENTORY", "DASHBOARD", "ADMIN", "COMPLIANCE"]),
        canAccess: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Verify target user is in same tenant
      const existing = await ctx.prisma.userAccount.findUnique({
        where: { id: input.userId },
        select: { tenantId: true },
      });
      if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
      }
      await assertDemoAccountEditable(ctx.prisma, input.userId);
      await ctx.prisma.userPermission.upsert({
        where: { userId_section: { userId: input.userId, section: input.section } },
        create: {
          userId: input.userId,
          section: input.section,
          canAccess: input.canAccess,
          grantedBy: ctx.session.user.id,
        },
        update: {
          canAccess: input.canAccess,
          grantedBy: ctx.session.user.id,
        },
      });
      // Invalidate all active sessions — permissions are embedded in session token
      await ctx.prisma.session.deleteMany({ where: { userId: input.userId } });
      await logAction(ctx, "PERMISSION_CHANGED", { type: "UserPermission", id: input.userId }, {
        section: input.section,
        canAccess: input.canAccess,
      });
      return { success: true };
    }),

  getPermissions: adminProcedure
    .input(z.object({ userId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      // Verify target user is in same tenant
      const existing = await ctx.prisma.userAccount.findUnique({
        where: { id: input.userId },
        select: { tenantId: true, role: true },
      });
      if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
      }
      const overrides = await ctx.prisma.userPermission.findMany({
        where: { userId: input.userId },
        select: { section: true, canAccess: true },
      });
      return { role: existing.role, overrides };
    }),

  setBackupAdmin: adminProcedure
    .input(
      z.object({
        id: z.string().cuid(),
        isBackupAdmin: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Verify target user is in same tenant
      const existing = await ctx.prisma.userAccount.findUnique({
        where: { id: input.id },
        select: { tenantId: true },
      });
      if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
      }
      await assertDemoAccountEditable(ctx.prisma, input.id);
      await ctx.prisma.userAccount.update({
        where: { id: input.id },
        data: { isBackupAdmin: input.isBackupAdmin },
      });
      // Invalidate sessions — isBackupAdmin is embedded in session token
      await ctx.prisma.session.deleteMany({ where: { userId: input.id } });
      await logAction(ctx, "ROLE_CHANGED", { type: "UserAccount", id: input.id }, {
        isBackupAdmin: input.isBackupAdmin,
      });
      return { success: true };
    }),

  searchEmployees: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(100) }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.userAccount.findMany({
        where: {
          tenantId: ctx.session.user.tenantId,
          isActive: true,
          username: { contains: input.query, mode: "insensitive" },
        },
        select: { id: true, username: true, department: true },
        orderBy: { username: "asc" },
        take: 10,
      });
    }),
});
