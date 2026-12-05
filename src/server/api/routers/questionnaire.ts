import { createTRPCRouter } from "~/server/api/trpc";
import { publicProcedure, protectedProcedure } from "~/lib/auth/rbac";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { RequestStatus } from "~/server/db";
import {
  generateQuestionnaireToken,
  validateTokenSignature,
  QUESTIONNAIRE_TTL_MS,
} from "~/lib/auth/token";
import { logAction } from "~/lib/audit/logger";

export const questionnaireRouter = createTRPCRouter({
  generateToken: protectedProcedure
    .input(
      z.object({
        requestId: z.string().cuid(),
        managerId: z.string().cuid(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const expiresAtMs = Date.now() + QUESTIONNAIRE_TTL_MS;
      const token = generateQuestionnaireToken(
        input.requestId,
        input.managerId,
        expiresAtMs,
      );

      await ctx.prisma.questionnaireToken.create({
        data: {
          token,
          requestId: input.requestId,
          managerId: input.managerId,
          expiresAt: new Date(expiresAtMs),
        },
      });

      return { token };
    }),

  getByToken: publicProcedure
    .input(
      z.object({
        token: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const tokenRow = await ctx.prisma.questionnaireToken.findUnique({
        where: { token: input.token },
        include: { request: true },
      });

      if (!tokenRow) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Lien invalide.",
        });
      }

      if (tokenRow.expiresAt < new Date()) {
        return { status: "expired" as const };
      }

      if (tokenRow.usedAt !== null) {
        return { status: "used" as const };
      }

      // Verify signature matches DB payload
      const payload = {
        requestId: tokenRow.requestId,
        managerId: tokenRow.managerId,
        expiresAt: tokenRow.expiresAt.getTime(),
      } as const;

      if (!validateTokenSignature(input.token, payload)) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Lien invalide.",
        });
      }

      // Return only the fields needed for the questionnaire form
      const { request } = tokenRow;
      return {
        status: "valid" as const,
        request: {
          id: request.id,
          employeeName: request.employeeName,
          employeeDepartment: request.employeeDepartment,
          employeeSite: request.employeeSite,
          type: request.type,
          dueDate: request.dueDate,
        },
      };
    }),

  submit: publicProcedure
    .input(
      z.object({
        token: z.string(),
        notes: z.string().min(1, "Ce champ est requis"),
        expectedDeliveryDate: z.string().regex(
          /^\d{4}-\d{2}-\d{2}$/,
          "Format de date invalide"
        ),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const tokenRow = await ctx.prisma.questionnaireToken.findUnique({
        where: { token: input.token },
      });

      if (!tokenRow) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Lien invalide.",
        });
      }

      if (tokenRow.expiresAt < new Date()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce lien a expiré.",
        });
      }

      if (tokenRow.usedAt !== null) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce questionnaire a déjà été complété.",
        });
      }

      // Verify signature before mutating
      const payload = {
        requestId: tokenRow.requestId,
        managerId: tokenRow.managerId,
        expiresAt: tokenRow.expiresAt.getTime(),
      } as const;

      if (!validateTokenSignature(input.token, payload)) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Lien invalide." });
      }

      // Convert YYYY-MM-DD (client) to UTC midnight date object
      const expectedDate = new Date(`${input.expectedDeliveryDate}T00:00:00.000Z`);

      await ctx.prisma.$transaction([
        ctx.prisma.request.update({
          where: { id: tokenRow.requestId },
          data: {
            notes: input.notes,
            expectedDeliveryDate: expectedDate,
            status: RequestStatus.IN_PROGRESS,
          },
        }),
        ctx.prisma.questionnaireToken.update({
          where: { token: input.token },
          data: { usedAt: new Date() },
        }),
      ]);

      // Le modèle Request n'a pas de tenantId : on prend celui du compte du gestionnaire
      const managerAccount = await ctx.prisma.userAccount.findUnique({
        where: { id: tokenRow.managerId },
        select: { tenantId: true },
      });

      if (managerAccount) {
        await logAction(
          {
            prisma: ctx.prisma,
            session: {
              user: {
                id: tokenRow.managerId,
                tenantId: managerAccount.tenantId,
              },
            },
          },
          "QUESTIONNAIRE_SUBMITTED",
          { type: "Request", id: tokenRow.requestId },
          { managerId: tokenRow.managerId },
        );
      }

      return { success: true as const };
    }),
});
