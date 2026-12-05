import { createTRPCRouter } from "~/server/api/trpc";
import type { Prisma } from "@prisma/client";
import { technicianProcedure } from "~/lib/auth/rbac";
import { z } from "zod";
import { maskLicenseKey } from "~/lib/license";
import { TRPCError } from "@trpc/server";
import { logAction } from "~/lib/audit/logger";

export const licenseRouter = createTRPCRouter({
  getUnassigned: technicianProcedure.query(async ({ ctx }) => {
    const rawLicenses = await ctx.prisma.softwareLicense.findMany({
      where: { assignedToId: null },
      select: {
        id: true,
        name: true,
        licenseKey: true,
        assignedToId: true,
        assignedAssetId: true,
        expiresAt: true,
      },
      orderBy: { name: "asc" },
    });

    // Mask the license keys before sending to client
    return rawLicenses.map((l: typeof rawLicenses[number]) => ({
      ...l,
      licenseKey: l.licenseKey ? maskLicenseKey(l.licenseKey) : null,
    }));
  }),

  getByEmployee: technicianProcedure
    .input(z.object({ employeeId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const licenses = await ctx.prisma.softwareLicense.findMany({
        where: { assignedToId: input.employeeId },
        include: {
          assignedAsset: {
            select: {
              id: true,
              tag: true,
            },
          },
        },
        orderBy: { name: "asc" },
      });

      return licenses;
    }),

  assign: technicianProcedure
    .input(z.object({
      licenseId: z.string().cuid(),
      employeeId: z.string().cuid(),
      assetId: z.string().cuid().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { licenseId, employeeId, assetId } = input;

      return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const updateResult = await tx.softwareLicense.updateMany({
          where: { id: licenseId, assignedToId: null },
          data: { assignedToId: employeeId, assignedAssetId: assetId ?? null },
        });

        if (updateResult.count === 0) {
          const exists = await tx.softwareLicense.findUnique({ 
            where: { id: licenseId }, 
            select: { id: true } 
          });
          if (!exists) {
            throw new TRPCError({ 
              code: "NOT_FOUND", 
              message: "Licence introuvable." 
            });
          }
          throw new TRPCError({ 
            code: "BAD_REQUEST", 
            message: "Cette licence est déjà assignée." 
          });
        }

        await logAction(ctx, "LICENSE_ASSIGNED", { type: "SoftwareLicense", id: licenseId }, { employeeId, assetId });

        return tx.softwareLicense.findUnique({
          where: { id: licenseId },
          include: {
            assignedTo: { select: { id: true, username: true } },
            assignedAsset: { select: { id: true, tag: true } },
          },
        });
      });
    }),

  revoke: technicianProcedure
    .input(z.object({ licenseId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const updateResult = await tx.softwareLicense.updateMany({
          where: { id: input.licenseId, assignedToId: { not: null } },
          data: { assignedToId: null, assignedAssetId: null },
        });

        if (updateResult.count === 0) {
          const exists = await tx.softwareLicense.findUnique({ 
            where: { id: input.licenseId }, 
            select: { id: true } 
          });
          if (!exists) {
            throw new TRPCError({ 
              code: "NOT_FOUND", 
              message: "Licence introuvable." 
            });
          }
          throw new TRPCError({ 
            code: "BAD_REQUEST", 
            message: "Cette licence n'est pas assignée." 
          });
        }

        await logAction(ctx, "LICENSE_REVOKED", { type: "SoftwareLicense", id: input.licenseId });

        return tx.softwareLicense.findUnique({ where: { id: input.licenseId } });
      });
    }),

  getAll: technicianProcedure.query(async ({ ctx }) => {
    const licenses = await ctx.prisma.softwareLicense.findMany({
      select: {
        id: true,
        name: true,
        expiresAt: true,
        assignedTo: {
          select: { id: true, username: true },
        },
        assignedAsset: {
          select: { id: true, tag: true },
        },
      },
      orderBy: { name: "asc" },
    });

    return licenses;
  }),
});
