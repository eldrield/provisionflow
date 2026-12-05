import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

const addBlockInput = z.object({
  templateId: z.string().cuid(),
  type: z.enum(["QUESTION", "TASK_SECTION", "INFO_FIELD", "SUB_TEMPLATE", "EQUIPMENT"]),
  label: z.string().min(1).max(200),
  isRequired: z.boolean().default(false),
  // For QUESTION type:
  question: z.object({
    answerType: z.enum(["RADIO", "TEXT", "AUTOCOMPLETE_EMPLOYEE", "DROPDOWN", "MULTISELECT", "DATE"]),
    options: z.array(z.string()).optional(),
    placeholder: z.string().optional(),
  }).optional(),
  // For TASK_SECTION type:
  catalogItemIds: z.array(z.string().cuid()).optional(),
  // For SUB_TEMPLATE type:
  subTemplateId: z.string().cuid().optional(),
  // For EQUIPMENT type:
  equipment: z.object({
    requiresSerialNumber: z.boolean().default(true),
    requiresPurchasePrice: z.boolean().default(false),
    defaultType: z.string().max(100).optional(),
  }).optional(),
});

const updateBlockInput = z.object({
  blockId: z.string().cuid(),
  label: z.string().min(1).max(200).optional(),
  isRequired: z.boolean().optional(),
  question: z.object({
    answerType: z.enum(["RADIO", "TEXT", "AUTOCOMPLETE_EMPLOYEE", "DROPDOWN", "MULTISELECT", "DATE"]).optional(),
    options: z.array(z.string()).optional(),
    placeholder: z.string().nullish(),
  }).optional(),
  catalogItemIds: z.array(z.string().cuid()).optional(),
  subTemplateId: z.string().cuid().nullish(),
  equipment: z.object({
    requiresSerialNumber: z.boolean().optional(),
    requiresPurchasePrice: z.boolean().optional(),
    defaultType: z.string().max(100).nullish(),
  }).optional(),
});

const setBlockConditionInput = z.object({
  blockId: z.string().cuid(),
  conditionBlockId: z.string().cuid().nullable(),
  conditionValue: z.string().nullable(),
});

const reorderBlocksInput = z.object({
  templateId: z.string().cuid(),
  blockIds: z.array(z.string().cuid()), // ordered array, index+1 = new order
});

export const formTemplateRouter = createTRPCRouter({
  getAll: adminProcedure.query(async ({ ctx }) => {
    const templates = await ctx.prisma.formTemplate.findMany({
      where: { tenantId: ctx.session.user.tenantId },
      include: { _count: { select: { blocks: true } } },
      orderBy: { createdAt: "desc" },
    });
    return templates;
  }),

  getById: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const template = await ctx.prisma.formTemplate.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
        include: {
          blocks: {
            orderBy: { order: "asc" },
            include: {
              question: true,
              taskSection: { include: { catalogItems: true } },
              equipmentBlock: true,
            },
          },
        },
      });
      if (!template) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Template non trouvé." });
      }
      return template;
    }),

  create: adminProcedure
    .input(z.object({
      name: z.string().min(1).max(100),
      description: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const template = await ctx.prisma.formTemplate.create({
        data: {
          name: input.name,
          description: input.description ?? null,
          isActive: false, // always starts as draft
          tenantId: ctx.session.user.tenantId,
          createdById: ctx.session.user.id,
        },
      });
      await logAction(ctx, "TEMPLATE_CREATED", { type: "FormTemplate", id: template.id }, { name: template.name });
      return template;
    }),

  addBlock: adminProcedure
    .input(addBlockInput)
    .mutation(async ({ ctx, input }) => {
      return await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Validate template belongs to tenant
        const template = await tx.formTemplate.findFirst({
          where: { id: input.templateId, tenantId: ctx.session.user.tenantId },
          include: { blocks: { orderBy: { order: "desc" }, take: 1 } },
        });
        if (!template) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Template non trouvé." });
        }

        // Compute next order
        const nextOrder = (template.blocks[0]?.order ?? 0) + 1;

        // Create FormBlock
        const block = await tx.formBlock.create({
          data: {
            templateId: input.templateId,
            order: nextOrder,
            type: input.type,
            label: input.label,
            isRequired: input.isRequired,
            subTemplateId: input.subTemplateId,
          },
        });

        // Create type-specific data
        switch (input.type) {
          case "QUESTION":
            if (input.question) {
              await tx.formBlockQuestion.create({
                data: {
                  blockId: block.id,
                  answerType: input.question.answerType,
                  options: input.question.options ?? [],
                  placeholder: input.question.placeholder ?? null,
                },
              });
            }
            break;

          case "TASK_SECTION":
            if (input.catalogItemIds && input.catalogItemIds.length > 0) {
              await tx.formBlockTaskSection.create({
                data: {
                  blockId: block.id,
                  catalogItems: {
                    connect: input.catalogItemIds.map(id => ({ id })),
                  },
                },
              });
            }
            break;

          case "INFO_FIELD":
          case "SUB_TEMPLATE":
            // No additional table needed for these types
            break;

          case "EQUIPMENT":
            await tx.formBlockEquipment.create({
              data: {
                blockId: block.id,
                requiresSerialNumber: input.equipment?.requiresSerialNumber ?? true,
                requiresPurchasePrice: input.equipment?.requiresPurchasePrice ?? false,
                defaultType: input.equipment?.defaultType ?? null,
              },
            });
            break;
        }

        return block;
      });
    }),

  updateBlock: adminProcedure
    .input(updateBlockInput)
    .mutation(async ({ ctx, input }) => {
      return await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Load block + verify template belongs to tenant
        const block = await tx.formBlock.findFirst({
          where: { id: input.blockId },
          include: { template: true, question: true, taskSection: true, equipmentBlock: true },
        });
        if (!block || block.template.tenantId !== ctx.session.user.tenantId) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Bloc non trouvé." });
        }

        // Update FormBlock fields
        const updateData: Record<string, unknown> = {};
        if (input.label !== undefined) updateData.label = input.label;
        if (input.isRequired !== undefined) updateData.isRequired = input.isRequired;
        if (input.subTemplateId !== undefined) updateData.subTemplateId = input.subTemplateId;

        const updatedBlock = await tx.formBlock.update({
          where: { id: input.blockId },
          data: updateData,
        });

        // Update type-specific data
        if (input.question) {
          await tx.formBlockQuestion.upsert({
            where: { blockId: input.blockId },
            create: {
              blockId: input.blockId,
              // answerType est optionnel en mise à jour, mais obligatoire à la création
              answerType: input.question.answerType ?? "TEXT",
              options: input.question.options ?? [],
              placeholder: input.question.placeholder ?? null,
            },
            update: {
              answerType: input.question.answerType,
              options: input.question.options ?? [],
              placeholder: input.question.placeholder ?? null,
            },
          });
        }

        if (input.catalogItemIds !== undefined) {
          await tx.formBlockTaskSection.upsert({
            where: { blockId: input.blockId },
            create: {
              blockId: input.blockId,
              catalogItems: {
                connect: input.catalogItemIds.map(id => ({ id })),
              },
            },
            update: {
              catalogItems: {
                set: input.catalogItemIds.map(id => ({ id })),
              },
            },
          });
        }

        if (input.equipment !== undefined) {
          await tx.formBlockEquipment.upsert({
            where: { blockId: input.blockId },
            create: {
              blockId: input.blockId,
              requiresSerialNumber: input.equipment.requiresSerialNumber ?? true,
              requiresPurchasePrice: input.equipment.requiresPurchasePrice ?? false,
              defaultType: input.equipment.defaultType ?? null,
            },
            update: {
              requiresSerialNumber: input.equipment.requiresSerialNumber ?? true,
              requiresPurchasePrice: input.equipment.requiresPurchasePrice ?? false,
              defaultType: input.equipment.defaultType ?? null,
            },
          });
        }

        return updatedBlock;
      });
    }),

  deleteBlock: adminProcedure
    .input(z.object({ blockId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Verify template belongs to tenant via block.template.tenantId
        const block = await tx.formBlock.findFirst({
          where: { id: input.blockId },
          include: { template: true },
        });
        if (!block || block.template.tenantId !== ctx.session.user.tenantId) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Bloc non trouvé." });
        }

        // Delete the block (cascades to FormBlockQuestion, FormBlockTaskSection via onDelete: Cascade)
        await tx.formBlock.delete({
          where: { id: input.blockId },
        });

        // Re-normalize order after deletion: update remaining blocks with consecutive integers starting at 1
        const remainingBlocks = await tx.formBlock.findMany({
          where: { templateId: block.templateId },
          orderBy: { order: "asc" },
        });

        for (let i = 0; i < remainingBlocks.length; i++) {
          await tx.formBlock.update({
            where: { id: remainingBlocks[i]!.id },
            data: { order: i + 1 },
          });
        }
      });
    }),

  reorderBlocks: adminProcedure
    .input(reorderBlocksInput)
    .mutation(async ({ ctx, input }) => {
      // Validate all blockIds belong to the specified template before executing
      const template = await ctx.prisma.formTemplate.findFirst({
        where: { id: input.templateId, tenantId: ctx.session.user.tenantId },
        include: { blocks: true },
      });
      if (!template) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Template non trouvé." });
      }

      const templateBlockIds = new Set(template.blocks.map((b: { id: string }) => b.id));
      for (const blockId of input.blockIds) {
        if (!templateBlockIds.has(blockId)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Un bloc n'appartient pas à ce template." });
        }
      }

      // Atomic $transaction implementation
      const updates = input.blockIds.map((blockId, index) =>
        ctx.prisma.formBlock.update({
          where: { id: blockId },
          data: { order: index + 1 },
        })
      );
      const result = await ctx.prisma.$transaction(updates);
      return result;
    }),

  setBlockCondition: adminProcedure
    .input(setBlockConditionInput)
    .mutation(async ({ ctx, input }) => {
      // Load block with template.tenantId (verify tenant ownership)
      const block = await ctx.prisma.formBlock.findFirst({
        where: { id: input.blockId },
        include: { template: true },
      });
      if (!block || block.template.tenantId !== ctx.session.user.tenantId) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Bloc non trouvé." });
      }

      // If conditionBlockId is set: verify target block belongs to the same template AND has type: "QUESTION" AND its order < current block's order
      if (input.conditionBlockId) {
        const conditionBlock = await ctx.prisma.formBlock.findFirst({
          where: { id: input.conditionBlockId },
        });
        if (!conditionBlock || conditionBlock.templateId !== block.templateId || conditionBlock.type !== "QUESTION" || conditionBlock.order >= block.order) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Condition invalide." });
        }
      }

      // Update FormBlock.conditionBlockId and FormBlock.conditionValue
      await ctx.prisma.formBlock.update({
        where: { id: input.blockId },
        data: {
          conditionBlockId: input.conditionBlockId,
          conditionValue: input.conditionValue,
        },
      });
    }),

  activate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // Load template, verify tenant, count blocks
      const template = await ctx.prisma.formTemplate.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
        include: { _count: { select: { blocks: true } } },
      });
      if (!template) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Template non trouvé." });
      }

      // If no blocks: throw BAD_REQUEST "Un template doit contenir au moins un bloc pour être activé."
      if (template._count.blocks === 0) {
        throw new TRPCError({ 
          code: "BAD_REQUEST", 
          message: "Un template doit contenir au moins un bloc pour être activé." 
        });
      }

      // Update isActive: true
      const activated = await ctx.prisma.formTemplate.update({
        where: { id: input.id },
        data: { isActive: true },
      });

      // logAction(ctx, "TEMPLATE_ACTIVATED", { type: "FormTemplate", id }, { name })
      await logAction(ctx, "TEMPLATE_ACTIVATED", { type: "FormTemplate", id: template.id }, { name: template.name });

      return activated;
    }),

  duplicate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Load template with all blocks + question + taskSection.catalogItems (verify tenant)
        const original = await tx.formTemplate.findFirst({
          where: { id: input.id, tenantId: ctx.session.user.tenantId },
          include: {
            blocks: {
              orderBy: { order: "asc" },
              include: {
                question: true,
                taskSection: { include: { catalogItems: true } },
                equipmentBlock: true,
              },
            },
          },
        });
        if (!original) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Template non trouvé." });
        }

        // Create new FormTemplate with name: "${original.name} (copie)", isActive: false
        const newTemplate = await tx.formTemplate.create({
          data: {
            name: `${original.name} (copie)`,
            description: original.description,
            isActive: false,
            tenantId: ctx.session.user.tenantId,
            createdById: ctx.session.user.id,
          },
        });

        // For each block (sorted by order): create FormBlock on new template, then create FormBlockQuestion / FormBlockTaskSection if present
        const oldToNew = new Map<string, string>(); // old blockId → new blockId

        for (const block of original.blocks) {
          const newBlock = await tx.formBlock.create({
            data: {
              templateId: newTemplate.id,
              order: block.order,
              type: block.type,
              label: block.label,
              isRequired: block.isRequired,
              conditionBlockId: null, // deferred
              conditionValue: block.conditionValue,
              subTemplateId: block.subTemplateId,
            },
          });
          oldToNew.set(block.id, newBlock.id);

          // create sub-models...
          if (block.question) {
            await tx.formBlockQuestion.create({
              data: {
                blockId: newBlock.id,
                answerType: block.question.answerType,
                options: block.question.options ?? undefined,
                placeholder: block.question.placeholder,
              },
            });
          }

          if (block.taskSection) {
            await tx.formBlockTaskSection.create({
              data: {
                blockId: newBlock.id,
                catalogItems: {
                  connect: block.taskSection.catalogItems.map((item: { id: string }) => ({ id: item.id })),
                },
              },
            });
          }

          if (block.equipmentBlock) {
            await tx.formBlockEquipment.create({
              data: {
                blockId: newBlock.id,
                requiresSerialNumber: block.equipmentBlock.requiresSerialNumber,
                requiresPurchasePrice: block.equipmentBlock.requiresPurchasePrice,
                defaultType: block.equipmentBlock.defaultType,
              },
            });
          }
        }

        // Step 2: fix conditionBlockId references
        for (const block of original.blocks) {
          if (block.conditionBlockId) {
            const newBlockId = oldToNew.get(block.id)!;
            const newConditionBlockId = oldToNew.get(block.conditionBlockId)!;
            await tx.formBlock.update({
              where: { id: newBlockId },
              data: { conditionBlockId: newConditionBlockId },
            });
          }
        }

        return newTemplate;
      });
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // Verify template belongs to tenant
      const template = await ctx.prisma.formTemplate.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
      });
      if (!template) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Template non trouvé." });
      }

      // Check if any FormResponse exists with requestId in a Request that references this template's blocks
      const responseExists = await ctx.prisma.formResponse.findFirst({
        where: { block: { templateId: input.id } },
      });
      if (responseExists) {
        throw new TRPCError({ 
          code: "BAD_REQUEST", 
          message: "Ce template ne peut pas être supprimé car des réponses y sont associées." 
        });
      }

      // ctx.prisma.formTemplate.delete({ where: { id: input.id } }) — cascades to all FormBlock records
      const deleted = await ctx.prisma.formTemplate.delete({
        where: { id: input.id },
      });

      return deleted;
    }),
});
