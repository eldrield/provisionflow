import type { Prisma } from "@prisma/client";
import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";

export const complianceRouter = createTRPCRouter({
  search: adminProcedure
    .input(z.object({ name: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.request.findMany({
        where: {
          employeeName: { contains: input.name, mode: "insensitive" },
          createdBy: { tenantId: ctx.session.user.tenantId },
        },
        include: {
          _count: { select: { tasks: true } },
          tasks: { select: { status: true } },
        },
        orderBy: { createdAt: "desc" },
      });
    }),

  anonymize: adminProcedure
    .input(z.object({ requestId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // 1. Verify request is in this tenant
      const existing = await ctx.prisma.request.findUnique({
        where: { id: input.requestId },
        select: { employeeName: true, createdBy: { select: { tenantId: true } } },
      });
      if (!existing || existing.createdBy.tenantId !== ctx.session.user.tenantId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
      }

      // 2. Overwrite PII in transaction + audit log inside same transaction
      await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.request.update({
          where: { id: input.requestId },
          data: {
            employeeName: "Anonymisé",
            employeeDepartment: "N/A",
            employeeSite: "N/A",
            // Texte libre : peut contenir des données personnelles
            notes: null,
          },
        });

        await logAction(
          ctx,
          "DATA_ANONYMIZED",
          { type: "Request", id: input.requestId },
          // Ne jamais recopier la donnée effacée dans le journal d'audit :
          // on trace QUI a anonymisé QUOI et QUAND, pas le nom de la personne.
          {
            initiatedBy: ctx.session.user.id,
            timestamp: new Date().toISOString(),
          },
        );
      });

      return { success: true };
    }),

  delete: adminProcedure
    .input(z.object({ requestId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // 1. Verify request is in this tenant
      const existing = await ctx.prisma.request.findUnique({
        where: { id: input.requestId },
        select: { createdBy: { select: { tenantId: true } } },
      });
      if (!existing || existing.createdBy.tenantId !== ctx.session.user.tenantId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
      }

      // 2. Delete in transaction — cascades handle TaskItems, tokens, reminder logs
      await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.request.delete({ where: { id: input.requestId } });

        await logAction(
          ctx,
          "DATA_DELETED",
          { type: "Request", id: input.requestId },
          {
            initiatedBy: ctx.session.user.id,
            timestamp: new Date().toISOString(),
          },
        );
      });

      return { success: true };
    }),

  auditLog: {
    getAll: adminProcedure
      .input(z.object({
        actionType: z.string().optional(),
        dateFrom: z.string().optional(),
        dateTo: z.string().optional(),
      }))
      .query(async ({ ctx, input }) => {
        const where: Prisma.AuditLogWhereInput = { tenantId: ctx.session.user.tenantId };

        if (input.actionType) {
          where.action = input.actionType;
        }

        if (input.dateFrom || input.dateTo) {
          const createdAt: Prisma.DateTimeFilter = {};
          if (input.dateFrom) createdAt.gte = new Date(input.dateFrom);
          if (input.dateTo) createdAt.lte = new Date(input.dateTo);
          where.createdAt = createdAt;
        }
        
        return ctx.prisma.auditLog.findMany({
          where,
          include: {
            performedBy: {
              select: { username: true, role: true },
            },
          },
          orderBy: { createdAt: "desc" },
        });
      }),
  },
});
