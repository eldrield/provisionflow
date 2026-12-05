import { z } from "zod";
import { createTRPCRouter } from "~/server/api/trpc";
import { adminProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import type { PrismaClient } from "@prisma/client";

async function getOrCreateSettings(prisma: PrismaClient) {
  return prisma.settings.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      sessionTimeoutMinutes: 30,
      reminderFrequencyDays: 1,
    },
    update: {},
  });
}

export const settingsRouter = createTRPCRouter({
  get: adminProcedure.query(async ({ ctx }) => {
    return getOrCreateSettings(ctx.prisma);
  }),

  update: adminProcedure
    .input(
      z.object({
        sessionTimeoutMinutes: z.coerce
          .number()
          .int()
          .min(5, "La valeur minimale est 5 minutes."),
        reminderFrequencyDays: z.coerce.number().int().min(1),
        emailFrom: z
          .string()
          .email("Adresse email invalide.")
          .or(z.literal(""))
          .optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.prisma.settings.upsert({
        where: { id: "singleton" },
        create: {
          id: "singleton",
          sessionTimeoutMinutes: input.sessionTimeoutMinutes,
          reminderFrequencyDays: input.reminderFrequencyDays,
          emailFrom: input.emailFrom === "" ? null : (input.emailFrom ?? null),
        },
        update: {
          sessionTimeoutMinutes: input.sessionTimeoutMinutes,
          reminderFrequencyDays: input.reminderFrequencyDays,
          emailFrom: input.emailFrom === "" ? null : (input.emailFrom ?? null),
        },
      });
      await logAction(
        ctx,
        "SETTINGS_UPDATED",
        { type: "Settings", id: updated.id },
        {
          sessionTimeoutMinutes: input.sessionTimeoutMinutes,
          reminderFrequencyDays: input.reminderFrequencyDays,
        },
      );
      return updated;
    }),
});
