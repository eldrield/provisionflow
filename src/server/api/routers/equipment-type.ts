import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminOrSupervisorProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";

const createEquipmentTypeInput = z.object({
  name: z.string().min(1).max(100),
  make: z.string().max(50).optional(),
  model: z.string().max(50).optional(),
  serialNumber: z.string().max(50).optional(),
});

const updateEquipmentTypeInput = createEquipmentTypeInput.partial().extend({
  id: z.string().cuid(),
  isActive: z.boolean().optional(),
});

export const equipmentTypeRouter = createTRPCRouter({
  getAll: adminOrSupervisorProcedure.query(async ({ ctx }) => {
    return ctx.prisma.equipmentType.findMany({
      where: { tenantId: ctx.session.user.tenantId },
      orderBy: { name: "asc" },
    });
  }),

  create: adminOrSupervisorProcedure
    .input(createEquipmentTypeInput)
    .mutation(async ({ ctx, input }) => {
      // Check for duplicate equipment type name within tenant
      const existing = await ctx.prisma.equipmentType.findFirst({
        where: { 
          name: input.name, 
          tenantId: ctx.session.user.tenantId 
        },
      });

      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Un type d'équipement avec ce nom existe déjà.",
        });
      }

      const equipmentType = await ctx.prisma.equipmentType.create({
        data: {
          ...input,
          tenantId: ctx.session.user.tenantId,
          isActive: true,
        },
      });

      await logAction(
        ctx,
        "CATALOG_EQUIPMENT_CREATED",
        { type: "EquipmentType", id: equipmentType.id },
        {
          name: equipmentType.name,
          make: equipmentType.make,
          model: equipmentType.model,
          serialNumber: equipmentType.serialNumber,
        }
      );

      return equipmentType;
    }),

  update: adminOrSupervisorProcedure
    .input(updateEquipmentTypeInput)
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;

      // Check if equipment type exists and belongs to tenant
      const existing = await ctx.prisma.equipmentType.findFirst({
        where: { 
          id, 
          tenantId: ctx.session.user.tenantId 
        },
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Type d'équipement non trouvé.",
        });
      }

      // Check for duplicate name (if name is being updated)
      if (data.name && data.name !== existing.name) {
        const duplicate = await ctx.prisma.equipmentType.findFirst({
          where: { 
            name: data.name, 
            tenantId: ctx.session.user.tenantId,
            id: { not: id },
          },
        });

        if (duplicate) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Un type d'équipement avec ce nom existe déjà.",
          });
        }
      }

      const equipmentType = await ctx.prisma.equipmentType.update({
        where: { id },
        data,
      });

      await logAction(
        ctx,
        "CATALOG_EQUIPMENT_UPDATED",
        { type: "EquipmentType", id: equipmentType.id },
        {
          oldValues: {
            name: existing.name,
            make: existing.make,
            model: existing.model,
            serialNumber: existing.serialNumber,
            isActive: existing.isActive,
          },
          newValues: data,
        }
      );

      return equipmentType;
    }),
});
