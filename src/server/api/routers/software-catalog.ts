import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminOrSupervisorProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";

const createSoftwareCatalogInput = z.object({
  name: z.string().min(1).max(100),
  category: z.string().min(1).max(50),
  licenseType: z.string().max(50).optional(),
});

const updateSoftwareCatalogInput = createSoftwareCatalogInput.partial().extend({
  id: z.string().cuid(),
  isActive: z.boolean().optional(),
});

export const softwareCatalogRouter = createTRPCRouter({
  getAll: adminOrSupervisorProcedure.query(async ({ ctx }) => {
    return ctx.prisma.softwareCatalog.findMany({
      where: { tenantId: ctx.session.user.tenantId },
      orderBy: { name: "asc" },
    });
  }),

  create: adminOrSupervisorProcedure
    .input(createSoftwareCatalogInput)
    .mutation(async ({ ctx, input }) => {
      // Check for duplicate software name within tenant
      const existing = await ctx.prisma.softwareCatalog.findFirst({
        where: { 
          name: input.name, 
          tenantId: ctx.session.user.tenantId 
        },
      });

      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Un logiciel avec ce nom existe déjà.",
        });
      }

      const software = await ctx.prisma.softwareCatalog.create({
        data: {
          ...input,
          tenantId: ctx.session.user.tenantId,
          isActive: true,
        },
      });

      await logAction(
        ctx,
        "CATALOG_SOFTWARE_CREATED",
        { type: "SoftwareCatalog", id: software.id },
        {
          name: software.name,
          category: software.category,
          licenseType: software.licenseType,
        }
      );

      return software;
    }),

  update: adminOrSupervisorProcedure
    .input(updateSoftwareCatalogInput)
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;

      // Check if software exists and belongs to tenant
      const existing = await ctx.prisma.softwareCatalog.findFirst({
        where: { 
          id, 
          tenantId: ctx.session.user.tenantId 
        },
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Logiciel non trouvé.",
        });
      }

      // Check for duplicate name (if name is being updated)
      if (data.name && data.name !== existing.name) {
        const duplicate = await ctx.prisma.softwareCatalog.findFirst({
          where: { 
            name: data.name, 
            tenantId: ctx.session.user.tenantId,
            id: { not: id },
          },
        });

        if (duplicate) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Un logiciel avec ce nom existe déjà.",
          });
        }
      }

      const software = await ctx.prisma.softwareCatalog.update({
        where: { id },
        data,
      });

      await logAction(
        ctx,
        "CATALOG_SOFTWARE_UPDATED",
        { type: "SoftwareCatalog", id: software.id },
        {
          oldValues: {
            name: existing.name,
            category: existing.category,
            licenseType: existing.licenseType,
            isActive: existing.isActive,
          },
          newValues: data,
        }
      );

      return software;
    }),
});
