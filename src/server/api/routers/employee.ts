import { createTRPCRouter } from "~/server/api/trpc";
import { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { supervisorProcedure, technicianProcedure } from "~/lib/auth/rbac";
import { z } from "zod";
import { EmployeeAssetType } from "~/server/db";
import { logAction } from "~/lib/audit/logger";

type EaWithAsset = {
  employeeId: string;
  assetId: string;
  assetType: string;
  assignedAt: Date;
  asset: { id: string; notes: string | null; [key: string]: unknown };
};

const createEmployeeInput = z.object({
  firstName: z.string().min(1, "Prénom requis"),
  lastName: z.string().min(1, "Nom requis"),
  title: z.string().optional(),
  email: z.union([z.string().email("Email invalide"), z.literal("")]).optional().transform(v => v === "" ? undefined : v),
  site: z.string().optional(),
  departmentId: z.string().cuid().optional().nullable(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notes: z.string().optional(),
  assets: z.array(z.object({
    assetId: z.string().cuid(),
    assetType: z.nativeEnum(EmployeeAssetType),
  })).optional().default([]),
});

const updateEmployeeInput = createEmployeeInput.partial().omit({ assets: true }).extend({
  id: z.string().cuid(),
});

export const employeeRouter = createTRPCRouter({
  getAll: technicianProcedure
    .query(async ({ ctx }) => {
      return await ctx.prisma.employee.findMany({
        where: { 
          tenantId: ctx.session.user.tenantId 
        },
        include: {
          department: { 
            select: { id: true, name: true } 
          },
          employeeAssets: { 
            include: { 
              asset: { 
                select: { 
                  id: true, 
                  tag: true, 
                  make: true, 
                  model: true, 
                  status: true,
                  serialNumber: true,
                } 
              } 
            } 
          }
        },
        orderBy: [
          { lastName: "asc" }, 
          { firstName: "asc" }
        ]
      });
    }),

  getById: technicianProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const employee = await ctx.prisma.employee.findFirst({
        where: { 
          id: input.id, 
          tenantId: ctx.session.user.tenantId 
        },
        include: {
          department: { 
            select: { id: true, name: true } 
          },
          employeeAssets: { 
            include: { 
              asset: { 
                select: { 
                  id: true, 
                  tag: true, 
                  make: true, 
                  model: true, 
                  status: true,
                  serialNumber: true,
                  site: true,
                  notes: true
                } 
              } 
            } 
          }
        }
      });

      if (!employee) {
        throw new TRPCError({ 
          code: "NOT_FOUND", 
          message: "Employé non trouvé." 
        });
      }

      return employee;
    }),

  getByUserAccountId: technicianProcedure
    .input(z.object({ userAccountId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      // Get the UserAccount first
      const userAccount = await ctx.prisma.userAccount.findUnique({
        where: { id: input.userAccountId },
        select: { email: true, username: true }
      });

      if (!userAccount) {
        return null;
      }

      // Try to find employee by email first
      let employee = null;
      if (userAccount.email) {
        employee = await ctx.prisma.employee.findFirst({
          where: { 
            email: userAccount.email, 
            tenantId: ctx.session.user.tenantId
          },
          include: {
            employeeAssets: {
              include: {
                asset: { select: { id: true, tag: true, make: true, model: true, status: true, serialNumber: true } },
              },
            },
          },
        });
      }

      // If not found by email, try by username split into firstName/lastName
      if (!employee && userAccount.username) {
        const nameParts = userAccount.username.split(' ');
        if (nameParts.length >= 2) {
          const firstName = nameParts[0];
          const lastName = nameParts.slice(1).join(' ');
          employee = await ctx.prisma.employee.findFirst({
            where: { 
              firstName: { 
                equals: firstName, 
                mode: "insensitive" 
              },
              lastName: { 
                equals: lastName, 
                mode: "insensitive" 
              },
              tenantId: ctx.session.user.tenantId 
            },
            include: {
              employeeAssets: {
                include: {
                  asset: { select: { id: true, tag: true, make: true, model: true, status: true, serialNumber: true } },
                },
              },
            },
          });
        }
      }

      return employee;
    }),

  create: supervisorProcedure
    .input(createEmployeeInput)
    .mutation(async ({ ctx, input }) => {
      // Validate department if provided
      if (input.departmentId) {
        const dept = await ctx.prisma.department.findFirst({
          where: {
            id: input.departmentId,
            tenantId: ctx.session.user.tenantId,
            isActive: true
          }
        });
        if (!dept) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Département invalide ou inactif."
          });
        }
      }

      // Check for email conflict
      if (input.email) {
        const existing = await ctx.prisma.employee.findFirst({
          where: {
            email: input.email,
            tenantId: ctx.session.user.tenantId,
            isActive: true
          }
        });
        if (existing) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Un employé avec cet email existe déjà."
          });
        }
      }

      const { assets, ...employeeData } = input;

      const result = await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Create employee
        const employee = await tx.employee.create({
          data: {
            ...employeeData,
            startDate: employeeData.startDate ? new Date(employeeData.startDate) : null,
            tenantId: ctx.session.user.tenantId,
          },
          include: {
            department: { select: { id: true, name: true } },
            employeeAssets: {
              include: {
                asset: { select: { id: true, tag: true, make: true, model: true, status: true, serialNumber: true } }
              }
            }
          }
        });

        // Create employee assets if provided
        if (assets && assets.length > 0) {
          await tx.employeeAsset.createMany({
            data: assets.map(asset => ({
              employeeId: employee.id,
              assetId: asset.assetId,
              assetType: asset.assetType,
            }))
          });
        }

        return employee;
      });

      await logAction(ctx, "EMPLOYEE_CREATED", { type: "Employee", id: result.id }, {
        firstName: result.firstName,
        lastName: result.lastName,
        email: result.email
      });

      return result;
    }),

  update: supervisorProcedure
    .input(updateEmployeeInput)
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.employee.findFirst({
        where: { 
          id: input.id, 
          tenantId: ctx.session.user.tenantId 
        }
      });

      if (!existing) {
        throw new TRPCError({ 
          code: "NOT_FOUND", 
          message: "Employé non trouvé." 
        });
      }

      // Validate department if provided
      if (input.departmentId) {
        const dept = await ctx.prisma.department.findFirst({
          where: {
            id: input.departmentId,
            tenantId: ctx.session.user.tenantId,
            isActive: true
          }
        });
        if (!dept) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Département invalide ou inactif."
          });
        }
      }

      // Check for email conflict (excluding current employee)
      if (input.email && input.email !== existing.email) {
        const conflict = await ctx.prisma.employee.findFirst({
          where: {
            email: input.email,
            tenantId: ctx.session.user.tenantId,
            isActive: true,
            id: { not: input.id }
          }
        });
        if (conflict) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Un employé avec cet email existe déjà."
          });
        }
      }

      const employee = await ctx.prisma.employee.update({
        where: { id: input.id },
        data: {
          ...input,
          startDate: input.startDate ? new Date(input.startDate) : null,
        },
        include: {
          department: { select: { id: true, name: true } },
          employeeAssets: {
            include: {
              asset: { select: { id: true, tag: true, make: true, model: true, status: true, serialNumber: true } }
            }
          }
        }
      });

      await logAction(ctx, "EMPLOYEE_UPDATED", { type: "Employee", id: employee.id }, {
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email
      });

      return employee;
    }),

  addAsset: supervisorProcedure
    .input(z.object({
      employeeId: z.string().cuid(),
      assetId: z.string().cuid(),
      assetType: z.nativeEnum(EmployeeAssetType),
    }))
    .mutation(async ({ ctx, input }) => {
      // Validate employee
      const employee = await ctx.prisma.employee.findFirst({
        where: { 
          id: input.employeeId, 
          tenantId: ctx.session.user.tenantId 
        }
      });
      if (!employee) {
        throw new TRPCError({ 
          code: "NOT_FOUND", 
          message: "Employé non trouvé." 
        });
      }

      // Validate asset (Asset has no tenantId — DB-per-tenant isolation via connection)
      const asset = await ctx.prisma.asset.findFirst({
        where: { 
          id: input.assetId
        }
      });
      if (!asset) {
        throw new TRPCError({ 
          code: "NOT_FOUND", 
          message: "Actif non trouvé." 
        });
      }

      try {
        await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
          // Create employee asset relationship
          await tx.employeeAsset.create({
            data: {
              employeeId: input.employeeId,
              assetId: input.assetId,
              assetType: input.assetType,
            }
          });

          // Update asset assignment
          await tx.asset.update({
            where: { id: input.assetId },
            data: {
              assignedToId: ctx.session.user.id,
              status: "ASSIGNED"
            }
          });
        });
      } catch (error) {
        const isP2002 = typeof error === "object" && error !== null && "code" in error && (error as { code: string }).code === "P2002";
        if (isP2002) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Cet actif est déjà assigné à cet employé."
          });
        }
        throw error;
      }

      // Return updated employee
      return await ctx.prisma.employee.findFirst({
        where: { id: input.employeeId },
        include: {
          department: { select: { id: true, name: true } },
          employeeAssets: {
            include: {
              asset: { select: { id: true, tag: true, make: true, model: true, status: true, serialNumber: true } }
            }
          }
        }
      });
    }),

  removeAsset: supervisorProcedure
    .input(z.object({
      employeeId: z.string().cuid(),
      assetId: z.string().cuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Find and delete the employee asset relationship
      const employeeAsset = await ctx.prisma.employeeAsset.findFirst({
        where: {
          employeeId: input.employeeId,
          assetId: input.assetId,
        }
      });

      if (!employeeAsset) {
        throw new TRPCError({ 
          code: "NOT_FOUND", 
          message: "Cette assignation d'actif n'existe pas." 
        });
      }

      await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Delete employee asset relationship
        await tx.employeeAsset.delete({
          where: {
            employeeId_assetId: {
              employeeId: input.employeeId,
              assetId: input.assetId
            }
          }
        });

        // Update asset to be unassigned
        await tx.asset.update({
          where: { id: input.assetId },
          data: {
            assignedToId: null,
            status: "AVAILABLE"
          }
        });

        // Record asset history
        await tx.assetHistory.create({
          data: {
            assetId: input.assetId,
            action: "UNASSIGNED_DEPARTURE",
            performedById: ctx.session.user.id,
          }
        });
      });

      // Return updated employee
      return await ctx.prisma.employee.findFirst({
        where: { id: input.employeeId },
        include: {
          department: { select: { id: true, name: true } },
          employeeAssets: {
            include: {
              asset: { select: { id: true, tag: true, make: true, model: true, status: true, serialNumber: true } }
            }
          }
        }
      });
    }),

  deactivate: supervisorProcedure
    .input(z.object({
      employeeId: z.string().cuid(),
      assetAction: z.enum(["AVAILABLE", "VACANT", "RETIRE"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const employee = await ctx.prisma.employee.findFirst({
        where: { 
          id: input.employeeId, 
          tenantId: ctx.session.user.tenantId 
        },
        include: {
          employeeAssets: {
            include: {
              asset: true
            }
          }
        }
      });

      if (!employee) {
        throw new TRPCError({ 
          code: "NOT_FOUND", 
          message: "Employé non trouvé." 
        });
      }

      await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // 1. Mark employee as inactive
        await tx.employee.update({
          where: { id: input.employeeId },
          data: { isActive: false }
        });

        // 2. Delete all employee asset relationships
        await tx.employeeAsset.deleteMany({
          where: { employeeId: input.employeeId }
        });

        // 3. Update assets based on chosen action (per-asset loop for note appending + history)
        for (const ea of employee.employeeAssets as EaWithAsset[]) {
          if (input.assetAction === "AVAILABLE") {
            await tx.asset.update({
              where: { id: ea.assetId },
              data: { assignedToId: null, status: "AVAILABLE" }
            });
            await tx.assetHistory.create({
              data: { assetId: ea.assetId, action: "UNASSIGNED_DEPARTURE", performedById: ctx.session.user.id }
            });
          } else if (input.assetAction === "VACANT") {
            const append = `Vacant — ancien : ${employee.firstName} ${employee.lastName}`;
            await tx.asset.update({
              where: { id: ea.assetId },
              data: {
                assignedToId: null,
                status: "AVAILABLE",
                notes: ea.asset.notes ? `${ea.asset.notes}\n${append}` : append,
              }
            });
            await tx.assetHistory.create({
              data: { assetId: ea.assetId, action: "UNASSIGNED_DEPARTURE", performedById: ctx.session.user.id }
            });
          } else {
            await tx.asset.update({
              where: { id: ea.assetId },
              data: { status: "RETIRED" }
            });
            await tx.assetHistory.create({
              data: { assetId: ea.assetId, action: "MARKED_FOR_DELETION", performedById: ctx.session.user.id }
            });
          }
        }
      });

      // 4. Audit log (outside transaction to use ctx.prisma)
      await logAction(ctx, "EMPLOYEE_DEACTIVATED", { type: "Employee", id: input.employeeId }, { 
        employeeId: input.employeeId, 
        assetAction: input.assetAction, 
        assetIds: (employee.employeeAssets as EaWithAsset[]).map((ea) => ea.assetId)
      });

      return { success: true };
    }),
});
