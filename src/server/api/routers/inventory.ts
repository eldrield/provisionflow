import { createTRPCRouter } from "~/server/api/trpc";
import type { Prisma } from "@prisma/client";
import { technicianProcedure, adminProcedure } from "~/lib/auth/rbac";
import { AssetStatus, UnresolvedAssetStatus } from "~/server/db";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { dispatch } from "~/lib/notifications";
import { logAction } from "~/lib/audit/logger";

// Input schema for asset filters
const assetFilters = z.object({
  status: z.nativeEnum(AssetStatus).optional(),
  assignedToId: z.string().cuid().optional(),
  site: z.string().optional(),
});

export const inventoryRouter = createTRPCRouter({
  getAll: technicianProcedure
    .input(assetFilters.optional())
    .query(async ({ ctx, input }) => {
      const assets = await ctx.prisma.asset.findMany({
        where: {
          status: input?.status,
          assignedToId: input?.assignedToId,
          site: input?.site,
        },
        include: {
          assignedTo: {
            select: {
              id: true,
              username: true,
            },
          },
          // Employé de l'annuaire à qui l'actif est assigné (voir story 11.6)
          employeeAssets: {
            select: {
              employee: { select: { firstName: true, lastName: true } },
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      return assets;
    }),

  getById: technicianProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const asset = await ctx.prisma.asset.findUnique({
        where: { id: input.id },
        include: {
          history: {
            orderBy: {
              createdAt: "desc",
            },
            include: {
              performedBy: {
                select: {
                  id: true,
                  username: true,
                },
              },
            },
          },
          assignedTo: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      });

      if (!asset) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Actif introuvable.",
        });
      }

      return asset;
    }),

  create: adminProcedure
    .input(z.object({
      tag: z.string().min(1),
      type: z.string().min(1),
      make: z.string().min(1),
      model: z.string().min(1),
      serialNumber: z.string().optional(),
      site: z.string().min(1),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const asset = await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const created = await tx.asset.create({
          data: {
            ...input,
            status: AssetStatus.AVAILABLE,
          },
        });

        await tx.assetHistory.create({
          data: {
            assetId: created.id,
            action: "CREATED",
            performedById: ctx.session.user.id,
          },
        });

        return created;
      });

      await logAction(ctx, "ASSET_CREATED", { type: "Asset", id: asset.id });

      return asset;
    }),

  update: adminProcedure
    .input(z.object({
      id: z.string().cuid(),
      tag: z.string().min(1).optional(),
      type: z.string().min(1).optional(),
      make: z.string().min(1).optional(),
      model: z.string().min(1).optional(),
      serialNumber: z.string().nullable().optional(),
      site: z.string().min(1).optional(),
      notes: z.string().nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...updateData } = input;

      // Verify asset exists
      const existingAsset = await ctx.prisma.asset.findUnique({
        where: { id },
      });

      if (!existingAsset) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Actif introuvable.",
        });
      }

      const asset = await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const updated = await tx.asset.update({
          where: { id },
          data: updateData,
        });

        await tx.assetHistory.create({
          data: {
            assetId: updated.id,
            action: "UPDATED",
            note: "Actif mis à jour",
            performedById: ctx.session.user.id,
          },
        });

        return updated;
      });

      await logAction(ctx, "ASSET_UPDATED", { type: "Asset", id: asset.id });

      return asset;
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // Fetch asset to check status
      const asset = await ctx.prisma.asset.findUnique({
        where: { id: input.id },
      });

      if (!asset) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Actif introuvable.",
        });
      }

      // Guard against deleting assets that are not AVAILABLE
      if (asset.status !== AssetStatus.AVAILABLE) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Seuls les actifs disponibles peuvent être retirés.",
        });
      }

      // Soft delete - transition to RETIRED status
      const updatedAsset = await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const updated = await tx.asset.update({
          where: { id: input.id },
          data: {
            status: AssetStatus.RETIRED,
          },
        });

        await tx.assetHistory.create({
          data: {
            assetId: updated.id,
            action: "RETIRED",
            performedById: ctx.session.user.id,
          },
        });

        return updated;
      });

      await logAction(ctx, "ASSET_RETIRED", { type: "Asset", id: updatedAsset.id });

      return updatedAsset;
    }),

  assign: technicianProcedure
    .input(z.object({
      assetId: z.string().cuid(),
      employeeId: z.string().cuid(),
      requestId: z.string().cuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { assetId, employeeId, requestId } = input;

      return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Guard + update in one atomic statement: ensures asset is still AVAILABLE when we claim it
        const updateResult = await tx.asset.updateMany({
          where: { id: assetId, status: AssetStatus.AVAILABLE },
          data: { status: AssetStatus.ASSIGNED, assignedToId: employeeId },
        });

        if (updateResult.count === 0) {
          // Either asset does not exist or was already assigned concurrently
          const exists = await tx.asset.findUnique({ where: { id: assetId }, select: { id: true } });
          if (!exists) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Actif introuvable." });
          }
          throw new TRPCError({ code: "BAD_REQUEST", message: "Cet actif n'est pas disponible." });
        }

        // Fetch updated asset with relation
        const updated = await tx.asset.findUnique({
          where: { id: assetId },
          include: { assignedTo: { select: { id: true, username: true } } },
        });

        await tx.assetHistory.create({
          data: {
            assetId,
            action: "ASSIGNED",
            performedById: ctx.session.user.id,
            note: `Assigné via demande ${requestId}`,
          },
        });

        await logAction(ctx, "ASSET_ASSIGNED", { type: "Asset", id: assetId }, { employeeId, requestId });

        return updated as NonNullable<typeof updated>;
      });
    }),

  getAvailableForSite: technicianProcedure
    .input(z.object({ site: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const assets = await ctx.prisma.asset.findMany({
        where: {
          status: AssetStatus.AVAILABLE,
          site: input.site,
        },
        select: {
          id: true,
          tag: true,
          type: true,
          make: true,
          model: true,
          site: true,
        },
        orderBy: {
          tag: "asc",
        },
      });

      return assets;
    }),

  getAssignedByRequest: technicianProcedure
    .input(z.object({ requestId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const historyEntries = await ctx.prisma.assetHistory.findMany({
        where: {
          action: "ASSIGNED",
          note: { contains: input.requestId },
        },
        select: { assetId: true },
      });
      if (historyEntries.length === 0) return [];
      const assetIds = historyEntries.map((h: { assetId: string }) => h.assetId);
      return ctx.prisma.asset.findMany({
        where: { id: { in: assetIds } },
        select: { 
          id: true, 
          tag: true, 
          type: true, 
          make: true, 
          model: true, 
          site: true, 
          status: true 
        },
      });
    }),

  unassign: technicianProcedure
    .input(z.object({
      assetId: z.string().cuid(),
      requestId: z.string().cuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { assetId, requestId } = input;

      return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Atomic guard: only unassign if currently ASSIGNED
        const updateResult = await tx.asset.updateMany({
          where: { id: assetId, status: AssetStatus.ASSIGNED },
          data: { status: AssetStatus.AVAILABLE, assignedToId: null },
        });

        if (updateResult.count === 0) {
          const exists = await tx.asset.findUnique({ where: { id: assetId }, select: { id: true } });
          if (!exists) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Actif introuvable." });
          }
          throw new TRPCError({ code: "BAD_REQUEST", message: "Cet actif n'est pas assigné." });
        }

        const updated = await tx.asset.findUnique({
          where: { id: assetId },
          include: { assignedTo: { select: { id: true, username: true } } },
        });

        await tx.assetHistory.create({
          data: {
            assetId,
            action: "UNASSIGNED",
            performedById: ctx.session.user.id,
            note: `Désassigné via demande ${requestId}`,
          },
        });

        await logAction(ctx, "ASSET_UNASSIGNED", { type: "Asset", id: assetId }, { requestId });

        return updated as NonNullable<typeof updated>;
      });
    }),

  getAssignedToEmployee: technicianProcedure
    .input(z.object({ employeeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.asset.findMany({
        where: {
          assignedToId: input.employeeId,
          status: AssetStatus.ASSIGNED,
        },
        select: {
          id: true,
          tag: true,
          type: true,
          make: true,
          model: true,
          site: true,
          status: true,
        },
        orderBy: { tag: "asc" },
      });
    }),

  scan: technicianProcedure
    .input(z.object({ tag: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      // Look up Asset by tag
      const asset = await ctx.prisma.asset.findUnique({
        where: { tag: input.tag },
        include: {
          assignedTo: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      });

      if (asset) {
        // Asset found
        return { found: true as const, asset };
      }

      // Asset not found – check if an OPEN unresolved entry already exists for this tag
      const existingUnresolved = await ctx.prisma.unresolvedAsset.findFirst({
        where: { tag: input.tag, status: UnresolvedAssetStatus.OPEN },
      });

      if (existingUnresolved) {
        // No duplicate row, no duplicate email
        return { found: false as const, unresolvedAssetId: existingUnresolved.id };
      }

      // Create new unresolved entry and notify admins
      const created = await ctx.prisma.unresolvedAsset.create({
        data: {
          tag: input.tag,
          reportedById: ctx.session.user.id,
          status: UnresolvedAssetStatus.OPEN,
        },
      });

      // Fire notification (fire-and-forget) only for the first occurrence
      void dispatch("asset.unresolved", { assetTag: input.tag, prisma: ctx.prisma });

      return { found: false as const, unresolvedAssetId: created.id };
    }),

  getUnresolved: adminProcedure
    .query(async ({ ctx }) => {
      const unresolvedAssets = await ctx.prisma.unresolvedAsset.findMany({
        where: { status: UnresolvedAssetStatus.OPEN },
        include: {
          reportedBy: {
            select: {
              id: true,
              username: true,
            },
          },
        },
        orderBy: { reportedAt: "desc" },
      });

      return unresolvedAssets;
    }),

  dismissUnresolved: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // Verify existence and current status
      const existing = await ctx.prisma.unresolvedAsset.findUnique({
        where: { id: input.id },
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Actif non résolu introuvable.",
        });
      }

      if (existing.status !== UnresolvedAssetStatus.OPEN) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cet actif a déjà été traité.",
        });
      }

      const updated = await ctx.prisma.unresolvedAsset.update({
        where: { id: input.id },
        data: { status: UnresolvedAssetStatus.DISMISSED },
      });

      await logAction(ctx, "ASSET_UNRESOLVED_DISMISSED", { type: "UnresolvedAsset", id: updated.id });

      return updated;
    }),

  resolveUnresolved: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // Verify existence & status
      const existing = await ctx.prisma.unresolvedAsset.findUnique({
        where: { id: input.id },
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Actif non résolu introuvable.",
        });
      }

      if (existing.status !== UnresolvedAssetStatus.OPEN) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cet actif a déjà été traité.",
        });
      }

      const updated = await ctx.prisma.unresolvedAsset.update({
        where: { id: input.id },
        data: { status: UnresolvedAssetStatus.RESOLVED },
      });

      await logAction(ctx, "ASSET_UNRESOLVED_RESOLVED", { type: "UnresolvedAsset", id: updated.id });

      return updated;
    }),

  search: technicianProcedure
    .input(z.object({ query: z.string().min(1).max(100) }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.asset.findMany({
        where: {
          OR: [
            { tag: { contains: input.query, mode: "insensitive" } },
            { make: { contains: input.query, mode: "insensitive" } },
            { model: { contains: input.query, mode: "insensitive" } },
          ],
        },
        take: 10,
        select: { 
          id: true, 
          tag: true, 
          make: true, 
          model: true, 
          status: true, 
          site: true 
        },
      });
    }),
});
