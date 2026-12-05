import { createTRPCRouter } from "~/server/api/trpc";
import type { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { hrProcedure, managerProcedure, protectedProcedure, supervisorProcedure, technicianProcedure } from "~/lib/auth/rbac";
import { z } from "zod";
import { TASK_TEMPLATES } from "~/server/api/routers/task";
import { createRequestInput } from "~/server/api/schemas/request";
import { RequestStatus, RequestType, TaskStatus, Priority } from "~/server/db";
import { dispatch } from "~/lib/notifications";
import { logAction } from "~/lib/audit/logger";

export const requestRouter = createTRPCRouter({
  getCurrentUser: protectedProcedure.query(async ({ ctx }) => {
    return {
      id: ctx.session.user.id,
      role: ctx.session.user.role,
      username: ctx.session.user.name,
    };
  }),

  create: hrProcedure
    .input(createRequestInput)
    .mutation(async ({ ctx, input }) => {
      // Validate department is active if it exists in the Department table
      if (input.employeeDepartment) {
        const dept = await ctx.prisma.department.findFirst({
          where: {
            name: input.employeeDepartment,
            tenantId: ctx.session.user.tenantId,
          },
          select: { isActive: true },
        });
        if (dept && !dept.isActive) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Ce département est inactif. Veuillez en sélectionner un autre.",
          });
        }
      }

      const request = await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const req = await tx.request.create({
          data: {
            ...input,
            dueDate: input.dueDate ? new Date(input.dueDate) : null,
            createdById: ctx.session.user.id,
          },
        });

        // Try to find department-specific templates first
        let taskTemplates = null;
        
        if (input.employeeDepartment) {
          // Look for a department with matching name
          const department = await tx.department.findFirst({
            where: {
              name: input.employeeDepartment,
              tenantId: ctx.session.user.tenantId,
              isActive: true,
            },
          });

          if (department) {
            // Get templates for this department and request type
            const templates = await tx.taskTemplate.findMany({
              where: {
                departmentId: department.id,
                requestType: input.type,
                tenantId: ctx.session.user.tenantId,
              },
              orderBy: { order: "asc" },
            });

            if (templates.length > 0) {
              taskTemplates = templates;
            }
          }
        }

        // Use department templates if found, otherwise fall back to hardcoded templates
        let tasks;
        if (taskTemplates) {
          // Use department templates
          tasks = taskTemplates.map((template: { title: string; description: string | null; order: number }) => ({
            requestId: req.id,
            title: template.title,
            description: template.description,
            order: template.order,
          }));
        } else {
          // Fall back to hardcoded templates
          const taskTemplate = TASK_TEMPLATES[input.type];
          if (taskTemplate) {
            tasks = taskTemplate.map((task) => ({
              requestId: req.id,
              title: task.title,
              description: task.description,
              order: task.order,
            }));
          }
        }

        // Create tasks if we have any
        if (tasks && tasks.length > 0) {
          // Create all tasks in a single transaction
          await tx.taskItem.createMany({
            data: tasks,
          });
        }

        return req;
      });

      await logAction(
        ctx,
        "REQUEST_CREATED",
        { type: "Request", id: request.id },
        { type: input.type, employeeName: input.employeeName },
      );

      // After transaction completes, fire notification (non-blocking)
      void dispatch("request.created", {
        request: {
          id: request.id,
          employeeName: request.employeeName,
          employeeDepartment: request.employeeDepartment,
          type: request.type,
          priority: request.priority,
          dueDate: request.dueDate,
          createdById: request.createdById,
          createdBy: {
            id: ctx.session.user.id,
            username: ctx.session.user.name ?? "",
          },
        },
        prisma: ctx.prisma,
      });

      return request;
    }),

  list: hrProcedure.query(async ({ ctx }) => {
    return ctx.prisma.request.findMany({
      where: { createdById: ctx.session.user.id },
      orderBy: { createdAt: "desc" },
      include: { 
        _count: { select: { tasks: true } },
        tasks: { select: { status: true } },
      },
    });
  }),

  getById: technicianProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const request = await ctx.prisma.request.findUnique({
        where: { id: input.id },
        include: {
          assignedTechnician: { select: { id: true, username: true } },
          createdBy: { select: { id: true, username: true } },
          department: { select: { id: true, name: true } },
          form: { select: { id: true, name: true } },
        },
      });
      if (!request) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
      }
      return request;
    }),

  listForTechnician: technicianProcedure.query(async ({ ctx }) => {
    return ctx.prisma.request.findMany({
      orderBy: [
        { createdAt: "desc" },
      ],
      include: { _count: { select: { tasks: true } } },
    });
  }),

  close: technicianProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // Verify request exists
      const request = await ctx.prisma.request.findUnique({
        where: { id: input.id },
        include: { tasks: { select: { status: true } } },
      });

      if (!request) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
      }

      // For departure requests, ensure all tasks are complete
      if (request.type === RequestType.DEPARTURE) {
        const incompleteTasks = request.tasks.filter((task: { status: string }) => task.status !== TaskStatus.COMPLETE);
        if (incompleteTasks.length > 0) {
          throw new TRPCError({ 
            code: "BAD_REQUEST", 
            message: `${incompleteTasks.length} tâche(s) non complétée(s).` 
          });
        }
      }

      // Update request status to COMPLETE
      const updatedRequest = await ctx.prisma.request.update({
        where: { id: input.id },
        data: { status: RequestStatus.COMPLETE },
      });

      // Fire request completed notification (non-blocking)
      void dispatch("request.completed", {
        request: {
          id: updatedRequest.id,
          employeeName: request.employeeName, // from the earlier findUnique
          employeeDepartment: request.employeeDepartment,
          type: request.type,
          priority: request.priority,
          dueDate: request.dueDate,
          createdById: request.createdById,
        },
        prisma: ctx.prisma,
      });

      return updatedRequest;
    }),

  // Lecture seule, aussi utilisée par le tableau de bord des techniciens (la réassignation reste superviseur)
  getAll: technicianProcedure.query(async ({ ctx }) => {
    return ctx.prisma.request.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        _count: { select: { tasks: true } },
        assignedTechnician: { select: { id: true, username: true } },
        createdBy: { select: { id: true, username: true } },
      },
    });
  }),

  reassign: supervisorProcedure
    .input(z.object({
      requestId: z.string().cuid(),
      technicianId: z.string().cuid().nullable(),
    }))
    .mutation(async ({ ctx, input }) => {
      const request = await ctx.prisma.request.findUnique({
        where: { id: input.requestId },
      });

      if (!request) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
      }

      return ctx.prisma.request.update({
        where: { id: input.requestId },
        data: { assignedTechnicianId: input.technicianId },
      });
    }),

  getByDepartment: managerProcedure.query(async ({ ctx }) => {
    // Look up manager's department from UserAccount
    const manager = await ctx.prisma.userAccount.findUnique({
      where: { id: ctx.session.user.id },
      select: { department: true },
    });
    if (!manager?.department) {
      return []; // Manager without department sees no requests
    }
    return ctx.prisma.request.findMany({
      where: {
        employeeDepartment: manager.department,
        // Multi-tenant safety: only fetch requests within the current tenant
        createdBy: { tenantId: ctx.session.user.tenantId },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        _count: { select: { tasks: true } },
        tasks: { select: { status: true } },
        assignedTechnician: { select: { id: true, username: true } },
      },
    });
  }),

  getByIdReadOnly: managerProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      // Verify manager owns this department
      const manager = await ctx.prisma.userAccount.findUnique({
        where: { id: ctx.session.user.id },
        select: { department: true },
      });
      const request = await ctx.prisma.request.findUnique({
        where: { id: input.id },
        include: {
          assignedTechnician: { select: { id: true, username: true } },
          createdBy: { select: { id: true, username: true, tenantId: true } },
          tasks: { select: { id: true, title: true, status: true, completedAt: true } },
          _count: { select: { tasks: true } },
          questionnaireTokens: {
            select: { usedAt: true },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });
      if (!request) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
      }
      // Enforce department & tenant scoping
      if (
        (manager?.department && request.employeeDepartment !== manager.department) ||
        request.createdBy.tenantId !== ctx.session.user.tenantId
      ) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Vous n'avez pas accès à cette demande." });
      }
      return request;
    }),

  createDraft: hrProcedure
    .input(z.object({
      departmentId: z.string().cuid(),
      formId: z.string().cuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Validate department and form belong to tenant
      const dept = await ctx.prisma.department.findFirst({
        where: { id: input.departmentId, tenantId: ctx.session.user.tenantId },
      });
      if (!dept) throw new TRPCError({ code: "NOT_FOUND", message: "Département introuvable." });

      const form = await ctx.prisma.form.findFirst({
        where: { id: input.formId, tenantId: ctx.session.user.tenantId, isActive: true },
      });
      if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire introuvable." });

      // Create minimal draft — employee fields will be updated at finalize
      const draft = await ctx.prisma.request.create({
        data: {
          type: "ONBOARDING",          // placeholder, overridden at finalize
          status: "PENDING",
          priority: "STANDARD",
          employeeName: "__draft__",   // placeholder
          employeeDepartment: dept.name,
          employeeSite: "__draft__",   // placeholder
          departmentId: input.departmentId,
          formId: input.formId,
          createdById: ctx.session.user.id,
        },
      });
      return { id: draft.id };
    }),

  finalizeDraft: hrProcedure
    .input(z.object({
      draftId: z.string().cuid(),
      employeeName: z.string().min(1),
      employeeSite: z.string().min(1),
      type: z.nativeEnum(RequestType),
      priority: z.nativeEnum(Priority).default(Priority.STANDARD),
      dueDate: z.string().datetime().optional().nullable(),
      assignedTechnicianId: z.string().cuid().optional().nullable(),
    }))
    .mutation(async ({ ctx, input }) => {
      const draft = await ctx.prisma.request.findFirst({
        where: { id: input.draftId, createdById: ctx.session.user.id },
      });
      if (!draft) throw new TRPCError({ code: "NOT_FOUND", message: "Brouillon introuvable." });

      const updated = await ctx.prisma.request.update({
        where: { id: input.draftId },
        data: {
          employeeName: input.employeeName,
          employeeSite: input.employeeSite,
          type: input.type,
          priority: input.priority,
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          assignedTechnicianId: input.assignedTechnicianId ?? null,
        },
      });

      // Run task generation based on final type — same logic as request.create
      const taskTemplate = TASK_TEMPLATES[input.type];
      if (taskTemplate) {
        await ctx.prisma.taskItem.createMany({
          data: taskTemplate.map((task) => ({
            requestId: input.draftId,
            title: task.title,
            description: task.description,
            order: task.order,
          })),
        });
      }

      await logAction(ctx, "REQUEST_CREATED", { type: "Request", id: updated.id }, {
        type: input.type,
        employeeName: input.employeeName,
      });

      void dispatch("request.created", {
        request: {
          id: updated.id,
          employeeName: updated.employeeName,
          employeeDepartment: updated.employeeDepartment,
          type: updated.type,
          priority: updated.priority,
          dueDate: updated.dueDate,
          createdById: updated.createdById,
          createdBy: {
            id: ctx.session.user.id,
            username: ctx.session.user.name ?? "",
          },
        },
        prisma: ctx.prisma,
      });

      return updated;
    }),

  getByEmployeeContext: technicianProcedure
    .input(z.object({ employeeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      // Get the employee to extract email and name
      const employee = await ctx.prisma.employee.findFirst({
        where: { 
          id: input.employeeId, 
          tenantId: ctx.session.user.tenantId 
        }
      });

      if (!employee) {
        return []; // Return empty if employee not found
      }

      // Find UserAccount with matching email (if employee has email)
      let userAccountId = null;
      if (employee.email) {
        const userAccount = await ctx.prisma.userAccount.findFirst({
          where: { 
            email: employee.email,
            tenantId: ctx.session.user.tenantId 
          },
          select: { id: true }
        });
        userAccountId = userAccount?.id ?? null;
      }

      // Get all form responses for AUTOCOMPLETE_EMPLOYEE blocks
      const formResponses = await ctx.prisma.formResponse.findMany({
        where: {
          block: {
            question: {
              answerType: "AUTOCOMPLETE_EMPLOYEE"
            }
          },
          request: {
            createdBy: {
              tenantId: ctx.session.user.tenantId
            }
          }
        },
        include: {
          request: {
            select: {
              id: true,
              type: true,
              status: true,
              createdAt: true,
              employeeName: true
            }
          }
        }
      });

      // Filter responses that match this employee (by UserAccount ID or name)
      const matchingRequestIds = new Set<string>();
      for (const response of formResponses) {
        const responseValue = String(response.value);
        
        // Match by UserAccount ID if we have it
        if (userAccountId && responseValue === userAccountId) {
          matchingRequestIds.add(response.requestId);
        }
        // Also match by employee name (fallback)
        else if (responseValue === `${employee.firstName} ${employee.lastName}` ||
                 responseValue === employee.email) {
          matchingRequestIds.add(response.requestId);
        }
      }

      // Get the unique requests
      type RequestSummary = (typeof formResponses)[number]["request"];
      const requests = Array.from(matchingRequestIds)
        .map((requestId) => formResponses.find((fr: (typeof formResponses)[number]) => fr.requestId === requestId)?.request)
        .filter((r): r is RequestSummary => r !== undefined);

      // Sort by creation date descending
      requests.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return requests;
    }),
});
