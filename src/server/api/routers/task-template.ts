import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminOrSupervisorProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

const createTaskTemplateInput = z.object({
  departmentId: z.string().cuid(),
  requestType: z.enum(["ONBOARDING", "DEPARTURE"]),
  title: z.string().min(1).max(200),
  description: z.string().max(500).optional(),
  order: z.number().int().min(1),
});

const updateTaskTemplateInput = createTaskTemplateInput.partial().extend({
  id: z.string().cuid(),
});

export const taskTemplateRouter = createTRPCRouter({
  getByDepartment: adminOrSupervisorProcedure
    .input(z.object({ 
      departmentId: z.string().cuid(),
      requestType: z.enum(["ONBOARDING", "DEPARTURE"]),
    }))
    .query(async ({ ctx, input }) => {
      // Verify department belongs to tenant
      const department = await ctx.prisma.department.findFirst({
        where: { 
          id: input.departmentId,
          tenantId: ctx.session.user.tenantId 
        },
      });

      if (!department) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Département non trouvé.",
        });
      }

      return ctx.prisma.taskTemplate.findMany({
        where: {
          departmentId: input.departmentId,
          requestType: input.requestType,
          tenantId: ctx.session.user.tenantId,
        },
        orderBy: { order: "asc" },
      });
    }),

  upsert: adminOrSupervisorProcedure
    .input(z.union([
      createTaskTemplateInput,
      updateTaskTemplateInput,
    ]))
    .mutation(async ({ ctx, input }) => {
      const isUpdate = "id" in input;
      
      if (isUpdate) {
        const { id, ...data } = input as typeof updateTaskTemplateInput._type;

        // Check if task template exists and belongs to tenant
        const existing = await ctx.prisma.taskTemplate.findFirst({
          where: { 
            id, 
            tenantId: ctx.session.user.tenantId 
          },
          include: {
            department: true,
          },
        });

        if (!existing) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Modèle de tâche non trouvé.",
          });
        }

        // Verify department belongs to tenant if changing department
        if (data.departmentId && data.departmentId !== existing.departmentId) {
          const department = await ctx.prisma.department.findFirst({
            where: { 
              id: data.departmentId,
              tenantId: ctx.session.user.tenantId 
            },
          });

          if (!department) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "Département non trouvé.",
            });
          }
        }

        const taskTemplate = await ctx.prisma.taskTemplate.update({
          where: { id },
          data,
        });

        await logAction(
          ctx,
          "TASK_TEMPLATE_UPDATED",
          { type: "TaskTemplate", id: taskTemplate.id },
          {
            oldValues: {
              title: existing.title,
              description: existing.description,
              order: existing.order,
              departmentId: existing.departmentId,
              requestType: existing.requestType,
            },
            newValues: data,
          }
        );

        return taskTemplate;
      } else {
        // Create new task template
        const data = input as typeof createTaskTemplateInput._type;

        // Verify department belongs to tenant
        const department = await ctx.prisma.department.findFirst({
          where: { 
            id: data.departmentId,
            tenantId: ctx.session.user.tenantId 
          },
        });

        if (!department) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Département non trouvé.",
          });
        }

        const taskTemplate = await ctx.prisma.taskTemplate.create({
          data: {
            ...data,
            tenantId: ctx.session.user.tenantId,
          },
        });

        await logAction(
          ctx,
          "TASK_TEMPLATE_UPDATED",
          { type: "TaskTemplate", id: taskTemplate.id },
          {
            action: "created",
            newValues: data,
          }
        );

        return taskTemplate;
      }
    }),

  delete: adminOrSupervisorProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const { id } = input;

      // Check if task template exists and belongs to tenant
      const existing = await ctx.prisma.taskTemplate.findFirst({
        where: { 
          id, 
          tenantId: ctx.session.user.tenantId 
        },
        include: {
          department: true,
        },
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Modèle de tâche non trouvé.",
        });
      }

      await ctx.prisma.taskTemplate.delete({
        where: { id },
      });

      await logAction(
        ctx,
        "TASK_TEMPLATE_UPDATED",
        { type: "TaskTemplate", id },
        {
          action: "deleted",
          oldValues: {
            title: existing.title,
            description: existing.description,
            order: existing.order,
            departmentId: existing.departmentId,
            requestType: existing.requestType,
          },
        }
      );

      return { success: true };
    }),

  reorder: adminOrSupervisorProcedure
    .input(z.object({
      departmentId: z.string().cuid(),
      requestType: z.enum(["ONBOARDING", "DEPARTURE"]),
      templateIds: z.array(z.string().cuid()),
    }))
    .mutation(async ({ ctx, input }) => {
      const { departmentId, requestType, templateIds } = input;

      // Verify department belongs to tenant
      const department = await ctx.prisma.department.findFirst({
        where: { 
          id: departmentId,
          tenantId: ctx.session.user.tenantId 
        },
      });

      if (!department) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Département non trouvé.",
        });
      }

      // Verify all templates exist and belong to the department/tenant
      const templates = await ctx.prisma.taskTemplate.findMany({
        where: {
          id: { in: templateIds },
          departmentId,
          requestType,
          tenantId: ctx.session.user.tenantId,
        },
      });

      if (templates.length !== templateIds.length) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Un ou plusieurs modèles de tâche sont invalides.",
        });
      }

      // Update order for all templates in a transaction
      await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        for (let i = 0; i < templateIds.length; i++) {
          await tx.taskTemplate.update({
            where: { id: templateIds[i] },
            data: { order: i + 1 },
          });
        }
      });

      await logAction(
        ctx,
        "TASK_TEMPLATE_UPDATED",
        { type: "TaskTemplate", id: departmentId },
        {
          action: "reordered",
          departmentId,
          requestType,
          templateIds,
        }
      );

      return { success: true };
    }),
});
