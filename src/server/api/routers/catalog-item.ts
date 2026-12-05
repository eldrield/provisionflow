import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";

const createCatalogItemInput = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(["LOGICIEL", "EQUIPEMENT", "TACHE_SYSTEME"]),
  category: z.string().max(100).optional(),
  departments: z.array(z.string()).optional(),
});

const updateCatalogItemInput = z.object({
  id: z.string().cuid(),
  name: z.string().min(1).max(100).optional(),
  type: z.enum(["LOGICIEL", "EQUIPEMENT", "TACHE_SYSTEME"]).optional(),
  category: z.string().max(100).nullish(),
  departments: z.array(z.string()).optional(),
});

export const catalogItemRouter = createTRPCRouter({
  getAll: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.catalogItem.findMany({
      where: { tenantId: ctx.session.user.tenantId },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });
  }),

  getActive: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.catalogItem.findMany({
      where: { tenantId: ctx.session.user.tenantId, isActive: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });
  }),

  create: adminProcedure
    .input(createCatalogItemInput)
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.catalogItem.findFirst({
        where: { name: input.name, type: input.type, tenantId: ctx.session.user.tenantId },
      });
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Un élément avec ce nom et ce type existe déjà.",
        });
      }
      const item = await ctx.prisma.catalogItem.create({
        data: {
          ...input,
          departments: input.departments ?? [],
          isActive: true,
          tenantId: ctx.session.user.tenantId,
          createdById: ctx.session.user.id,
        },
      });
      await logAction(
        ctx,
        "CATALOG_ITEM_CREATED",
        { type: "CatalogItem", id: item.id },
        { name: item.name, type: item.type, category: item.category }
      );
      return item;
    }),

  update: adminProcedure
    .input(updateCatalogItemInput)
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const existing = await ctx.prisma.catalogItem.findFirst({
        where: { id, tenantId: ctx.session.user.tenantId },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Élément non trouvé." });
      }
      const item = await ctx.prisma.catalogItem.update({
        where: { id },
        data,
      });
      await logAction(
        ctx,
        "CATALOG_ITEM_UPDATED",
        { type: "CatalogItem", id: item.id },
        { oldValues: { name: existing.name, type: existing.type }, newValues: data }
      );
      return item;
    }),

  deactivate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.catalogItem.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Élément non trouvé." });
      }
      const item = await ctx.prisma.catalogItem.update({
        where: { id: input.id },
        data: { isActive: false },
      });
      await logAction(
        ctx,
        "CATALOG_ITEM_DEACTIVATED",
        { type: "CatalogItem", id: item.id },
        { name: item.name }
      );
      return item;
    }),

  activate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.catalogItem.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
      });
      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Élément non trouvé." });
      }
      const item = await ctx.prisma.catalogItem.update({
        where: { id: input.id },
        data: { isActive: true },
      });
      await logAction(
        ctx,
        "CATALOG_ITEM_ACTIVATED",
        { type: "CatalogItem", id: item.id },
        { name: item.name }
      );
      return item;
    }),
});
