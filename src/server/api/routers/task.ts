import { createTRPCRouter } from "~/server/api/trpc";
import { TaskStatus, RequestType } from "~/server/db";
import { TRPCError } from "@trpc/server";
import { technicianProcedure } from "~/lib/auth/rbac";
import { z } from "zod";
import { dispatch } from "~/lib/notifications";
import { logActivity } from "~/lib/activity/logger";

import {
  TASK_TEMPLATES,
  ONBOARDING_TASKS,
  DEPARTURE_TASKS,
} from "./taskTemplates";

export { TASK_TEMPLATES, ONBOARDING_TASKS, DEPARTURE_TASKS };

export const taskRouter = createTRPCRouter({
  getByRequest: technicianProcedure
    .input(z.object({ requestId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.taskItem.findMany({
        where: { requestId: input.requestId },
        orderBy: { order: "asc" },
        include: {
          completedBy: { select: { id: true, username: true } },
        },
      });
    }),

  markComplete: technicianProcedure
    .input(z.object({
      taskId: z.string().cuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { taskId } = input;
      
      // Verify task exists
      const existingTask = await ctx.prisma.taskItem.findUnique({
        where: { id: taskId },
      });
      
      if (!existingTask) {
        throw new TRPCError({ 
          code: "NOT_FOUND", 
          message: "Tâche introuvable." 
        });
      }

      // Business rule AC5: In DEPARTURE requests the "Retour du matériel" task
      // cannot be completed while the employee still has assigned assets.
      const relatedRequest = await ctx.prisma.request.findUnique({
        where: { id: existingTask.requestId },
        select: {
          id: true,
          type: true,
          createdById: true,
          assignedTechnicianId: true,
        },
      });

      if (
        relatedRequest?.type === RequestType.DEPARTURE &&
        existingTask.title.includes("Retour du matériel")
      ) {
        // Determine the employeeId convention (Story 4.3 & 4.4):
        const employeeId =
          relatedRequest.assignedTechnicianId ?? relatedRequest.createdById;

        const stillAssigned = await ctx.prisma.asset.count({
          where: {
            assignedToId: employeeId,
            status: "ASSIGNED",
          },
        });

        if (stillAssigned > 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Impossible de compléter cette tâche tant que des actifs sont encore assignés.",
          });
        }
      }

      // Update task status
      const updatedTask = await ctx.prisma.taskItem.update({
        where: { id: taskId },
        data: {
          status: TaskStatus.COMPLETE,
          completedAt: new Date(),
          completedById: ctx.session.user.id,
        },
        include: {
          completedBy: { select: { id: true, username: true } },
        },
      });

      // Log task completion activity
      await logActivity(ctx, updatedTask.requestId, "TASK_COMPLETED", {
        metadata: { taskName: updatedTask.title },
      });

      // After update completes, check if this is the badge access task (order 5 of ONBOARDING template)
      if (updatedTask.order === 5) {
        const request = await ctx.prisma.request.findUnique({
          where: { id: updatedTask.requestId },
          select: {
            id: true,
            employeeName: true,
            employeeDepartment: true,
            type: true,
            priority: true,
            dueDate: true,
            createdById: true,
          },
        });

        if (request && request.type === RequestType.ONBOARDING) {
          void dispatch("badge.configured", {
            request,
            prisma: ctx.prisma,
          });
        }
      }

      return updatedTask;
    }),
});
