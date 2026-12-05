import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminProcedure, adminOrSupervisorProcedure, hrProcedure, managerProcedure, technicianProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";

const createDepartmentInput = z.object({
  name: z.string().min(1).max(100),
  managerId: z.string().cuid().optional(),
  address: z.string().max(200).optional(),
  phone: z.string().max(50).optional(),
  email: z.union([z.string().email(), z.literal("")]).optional().transform((v) => v === "" ? undefined : v),
});

const updateDepartmentInput = createDepartmentInput.partial().extend({
  id: z.string().cuid(),
});

export const departmentRouter = createTRPCRouter({
  getAll: adminOrSupervisorProcedure.query(async ({ ctx }) => {
    return ctx.prisma.department.findMany({
      where: { tenantId: ctx.session.user.tenantId },
      include: {
        manager: {
          select: {
            id: true,
            username: true,
            role: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });
  }),

  create: adminProcedure
    .input(createDepartmentInput)
    .mutation(async ({ ctx, input }) => {
      // Check for duplicate department name within tenant
      const existing = await ctx.prisma.department.findFirst({
        where: { 
          name: input.name, 
          tenantId: ctx.session.user.tenantId 
        },
      });

      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Un département avec ce nom existe déjà.",
        });
      }

      // Validate manager role if provided
      if (input.managerId) {
        const manager = await ctx.prisma.userAccount.findFirst({
          where: { 
            id: input.managerId,
            tenantId: ctx.session.user.tenantId,
            role: "MANAGER",
            isActive: true,
          },
        });

        if (!manager) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "L'utilisateur sélectionné n'est pas un gestionnaire actif.",
          });
        }
      }

      const department = await ctx.prisma.department.create({
        data: {
          ...input,
          tenantId: ctx.session.user.tenantId,
          isActive: true,
        },
        include: {
          manager: {
            select: {
              id: true,
              username: true,
              role: true,
            },
          },
        },
      });

      await logAction(
        ctx,
        "DEPARTMENT_CREATED",
        { type: "Department", id: department.id },
        {
          name: department.name,
          managerId: department.managerId,
        }
      );

      return department;
    }),

  update: adminProcedure
    .input(updateDepartmentInput)
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;

      // Check if department exists and belongs to tenant
      const existing = await ctx.prisma.department.findFirst({
        where: { 
          id, 
          tenantId: ctx.session.user.tenantId 
        },
        include: {
          manager: {
            select: {
              id: true,
              username: true,
              role: true,
            },
          },
        },
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Département non trouvé.",
        });
      }

      // Check for duplicate name (if name is being updated)
      if (data.name && data.name !== existing.name) {
        const duplicate = await ctx.prisma.department.findFirst({
          where: { 
            name: data.name, 
            tenantId: ctx.session.user.tenantId,
            id: { not: id },
          },
        });

        if (duplicate) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Un département avec ce nom existe déjà.",
          });
        }
      }

      // Validate manager role if provided
      if (data.managerId !== undefined) {
        if (data.managerId) {
          const manager = await ctx.prisma.userAccount.findFirst({
            where: { 
              id: data.managerId,
              tenantId: ctx.session.user.tenantId,
              role: "MANAGER",
              isActive: true,
            },
          });

          if (!manager) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "L'utilisateur sélectionné n'est pas un gestionnaire actif.",
            });
          }
        }
      }

      const department = await ctx.prisma.department.update({
        where: { id },
        data,
        include: {
          manager: {
            select: {
              id: true,
              username: true,
              role: true,
            },
          },
        },
      });

      await logAction(
        ctx,
        "DEPARTMENT_UPDATED",
        { type: "Department", id: department.id },
        {
          oldValues: {
            name: existing.name,
            managerId: existing.managerId,
            isActive: existing.isActive,
          },
          newValues: data,
        }
      );

      return department;
    }),

  deactivate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const { id } = input;

      // Check if department exists and belongs to tenant
      const existing = await ctx.prisma.department.findFirst({
        where: { 
          id, 
          tenantId: ctx.session.user.tenantId 
        },
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Département non trouvé.",
        });
      }

      if (!existing.isActive) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce département est déjà désactivé.",
        });
      }

      const department = await ctx.prisma.department.update({
        where: { id },
        data: { isActive: false },
      });

      await logAction(
        ctx,
        "DEPARTMENT_DEACTIVATED",
        { type: "Department", id: department.id },
        {
          name: department.name,
        }
      );

      return department;
    }),

  activate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const { id } = input;

      const existing = await ctx.prisma.department.findFirst({
        where: {
          id,
          tenantId: ctx.session.user.tenantId,
        },
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Département non trouvé.",
        });
      }

      if (existing.isActive) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce département est déjà actif.",
        });
      }

      const department = await ctx.prisma.department.update({
        where: { id },
        data: { isActive: true },
      });

      await logAction(
        ctx,
        "DEPARTMENT_ACTIVATED",
        { type: "Department", id: department.id },
        { name: department.name },
      );

      return department;
    }),

  // Liste minimale (id + nom) pour le personnel TI — utilisée par le formulaire d'employé de l'inventaire
  listActiveNames: technicianProcedure.query(async ({ ctx }) => {
    return ctx.prisma.department.findMany({
      where: { tenantId: ctx.session.user.tenantId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }),

  // Read-only endpoint for HR to get active departments
  getActive: hrProcedure.query(async ({ ctx }) => {
    return ctx.prisma.department.findMany({
      where: { 
        tenantId: ctx.session.user.tenantId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        managerId: true,
        address: true,
        phone: true,
        email: true,
        manager: { select: { username: true } },
      },
      orderBy: { name: "asc" },
    });
  }),

  // Read-only endpoint for managers to get their managed departments
  getForManager: managerProcedure.query(async ({ ctx }) => {
    return ctx.prisma.department.findMany({
      where: {
        managerId: ctx.session.user.id,
        tenantId: ctx.session.user.tenantId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: "asc" },
    });
  }),
});
