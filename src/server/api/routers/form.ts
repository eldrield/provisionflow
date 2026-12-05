import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminProcedure, hrProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

export const formRouter = createTRPCRouter({
  getAll: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.form.findMany({
      where: { tenantId: ctx.session.user.tenantId },
      include: { _count: { select: { templateOrders: true } } },
      orderBy: { name: "asc" },
    });
  }),

  getActive: hrProcedure.query(async ({ ctx }) => {
    return ctx.prisma.form.findMany({
      where: { tenantId: ctx.session.user.tenantId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }),

  getActiveWithTemplates: hrProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId, isActive: true },
        include: {
          templateOrders: {
            orderBy: { order: "asc" },
            include: { template: { select: { id: true, name: true } } },
          },
        },
      });
      if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire introuvable." });
      return form;
    }),

  getById: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
        include: {
          templateOrders: {
            orderBy: { order: "asc" },
            include: {
              template: {
                include: {
                  blocks: {
                    orderBy: { order: "asc" },
                    include: { question: true, taskSection: { include: { catalogItems: true } } },
                  },
                },
              },
            },
          },
        },
      });
      if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire non trouvé." });
      return form;
    }),

  create: adminProcedure
    .input(z.object({
      name: z.string().min(1).max(100),
      description: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.form.create({
        data: {
          name: input.name,
          description: input.description ?? null,
          isActive: false,
          tenantId: ctx.session.user.tenantId,
          createdById: ctx.session.user.id,
        },
      });
    }),

  addTemplate: adminProcedure
    .input(z.object({
      formId: z.string().cuid(),
      templateId: z.string().cuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Validate form belongs to tenant
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.formId, tenantId: ctx.session.user.tenantId },
        include: { templateOrders: { orderBy: { order: "desc" }, take: 1 } },
      });
      if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire non trouvé." });

      // Validate template belongs to tenant
      const template = await ctx.prisma.formTemplate.findFirst({
        where: { id: input.templateId, tenantId: ctx.session.user.tenantId },
      });
      if (!template) throw new TRPCError({ code: "NOT_FOUND", message: "Template non trouvé." });

      // Check for duplicate
      const existing = await ctx.prisma.formTemplateOrder.findUnique({
        where: { formId_templateId: { formId: input.formId, templateId: input.templateId } },
      });
      if (existing) throw new TRPCError({ code: "BAD_REQUEST", message: "Ce template est déjà dans le formulaire." });

      const nextOrder = (form.templateOrders[0]?.order ?? 0) + 1;
      return ctx.prisma.formTemplateOrder.create({
        data: { formId: input.formId, templateId: input.templateId, order: nextOrder },
      });
    }),

  reorderTemplates: adminProcedure
    .input(z.object({
      formId: z.string().cuid(),
      templateOrders: z.array(z.object({
        templateId: z.string().cuid(),
        order: z.number().int().positive(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.formId, tenantId: ctx.session.user.tenantId },
      });
      if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire non trouvé." });

      const updates = input.templateOrders.map(({ templateId, order }) =>
        ctx.prisma.formTemplateOrder.update({
          where: { formId_templateId: { formId: input.formId, templateId } },
          data: { order },
        })
      );
      return ctx.prisma.$transaction(updates);
    }),

  removeTemplate: adminProcedure
    .input(z.object({ formId: z.string().cuid(), templateId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const form = await tx.form.findFirst({
          where: { id: input.formId, tenantId: ctx.session.user.tenantId },
        });
        if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire non trouvé." });

        await tx.formTemplateOrder.delete({
          where: { formId_templateId: { formId: input.formId, templateId: input.templateId } },
        });

        // Re-index remaining orders
        const remaining = await tx.formTemplateOrder.findMany({
          where: { formId: input.formId },
          orderBy: { order: "asc" },
        });
        for (let i = 0; i < remaining.length; i++) {
          await tx.formTemplateOrder.update({
            where: { formId_templateId: { formId: input.formId, templateId: remaining[i]!.templateId } },
            data: { order: i + 1 },
          });
        }
      });
    }),

  activate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
        include: { _count: { select: { templateOrders: true } } },
      });
      if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire non trouvé." });
      if (form._count.templateOrders === 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Un formulaire doit contenir au moins un template." });
      }
      const activated = await ctx.prisma.form.update({
        where: { id: input.id },
        data: { isActive: true },
      });
      await logAction(ctx, "FORM_ACTIVATED", { type: "Form", id: form.id }, { name: form.name });
      return activated;
    }),

  duplicate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const original = await tx.form.findFirst({
          where: { id: input.id, tenantId: ctx.session.user.tenantId },
          include: { templateOrders: { orderBy: { order: "asc" } } },
        });
        if (!original) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire non trouvé." });

        const copy = await tx.form.create({
          data: {
            name: `${original.name} (copie)`,
            description: original.description,
            isActive: false,
            tenantId: ctx.session.user.tenantId,
            createdById: ctx.session.user.id,
          },
        });

        for (const order of original.templateOrders) {
          await tx.formTemplateOrder.create({
            data: { formId: copy.id, templateId: order.templateId, order: order.order },
          });
        }
        return copy;
      });
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
      });
      if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire non trouvé." });

      // Check for references from Request table
      const usageCount = await ctx.prisma.request.count({
        where: { formId: input.id },
      });
      if (usageCount > 0)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce formulaire est utilisé par une ou plusieurs demandes.",
        });

      return ctx.prisma.form.delete({ where: { id: input.id } });
    }),
});
