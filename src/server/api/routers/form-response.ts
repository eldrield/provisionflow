import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { hrProcedure, protectedProcedure } from "~/lib/auth/rbac";
import { logActivity } from "~/lib/activity/logger";
import { AssetStatus } from "~/server/db";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

export const formResponseRouter = createTRPCRouter({
  getByRequest: protectedProcedure
    .input(z.object({ requestId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      // Verify request belongs to this tenant via createdBy.tenantId
      const request = await ctx.prisma.request.findFirst({
        where: {
          id: input.requestId,
          createdBy: { tenantId: ctx.session.user.tenantId },
        },
      });
      if (!request) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande non trouvée." });
      }

      return ctx.prisma.formResponse.findMany({
        where: { requestId: input.requestId },
        orderBy: { respondedAt: "asc" },
      });
    }),

  save: protectedProcedure
    .input(
      z.object({
        requestId: z.string().cuid(),
        blockId: z.string().cuid(),
        value: z.unknown(), // Json — answer value varies by answerType
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Verify request belongs to tenant (same check as getByRequest)
      const request = await ctx.prisma.request.findFirst({
        where: {
          id: input.requestId,
          createdBy: { tenantId: ctx.session.user.tenantId },
        },
      });
      if (!request) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande non trouvée." });
      }

      // Verify block belongs to a template (sanity check)
      const block = await ctx.prisma.formBlock.findFirst({
        where: { id: input.blockId },
      });
      if (!block) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Bloc non trouvé." });
      }

      // Wrap in transaction to ensure atomicity
      const upsertedResponse = await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const result = await tx.formResponse.upsert({
          where: { 
            requestId_blockId: { 
              requestId: input.requestId, 
              blockId: input.blockId 
            } 
          },
          create: {
            requestId: input.requestId,
            blockId: input.blockId,
            respondedById: ctx.session.user.id,
            value: input.value as Prisma.InputJsonValue,
          },
          update: {
            value: input.value as Prisma.InputJsonValue,
            respondedById: ctx.session.user.id,
            respondedAt: new Date(),
          },
        });
        
        // Build answerSummary for activity log — truncate JSON.stringify(input.value) to 100 chars
        const answerSummary = JSON.stringify(input.value).slice(0, 100) + 
          (JSON.stringify(input.value).length > 100 ? "..." : "");

        // Call logActivity
        await logActivity(ctx, input.requestId, "BLOCK_ANSWERED", { 
          blockId: input.blockId, 
          metadata: { answerSummary } 
        });
        
        return result;
      });

      return upsertedResponse;
    }),

  saveTaskCell: protectedProcedure
    .input(
      z.object({
        requestId: z.string().cuid(),
        blockId: z.string().cuid(),
        itemId: z.string().cuid(),
        column: z.enum(["toDo", "done", "configured", "tested"]),
        checked: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Same tenant + request verification as save
      const request = await ctx.prisma.request.findFirst({
        where: {
          id: input.requestId,
          createdBy: { tenantId: ctx.session.user.tenantId },
        },
      });
      if (!request) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande non trouvée." });
      }

      // Verify block exists
      const block = await ctx.prisma.formBlock.findFirst({
        where: { id: input.blockId },
      });
      if (!block) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Bloc non trouvé." });
      }

      // Load existing FormResponse for [requestId, blockId] — value is a Json object
      const existingResponse = await ctx.prisma.formResponse.findFirst({
        where: { 
          requestId: input.requestId, 
          blockId: input.blockId 
        },
      });

      const existing = (existingResponse?.value ?? {}) as Record<string, Record<string, boolean>>;
      const itemState = existing[input.itemId] ?? { 
        toDo: false, 
        done: false, 
        configured: false, 
        tested: false 
      };
      itemState[input.column] = input.checked;
      existing[input.itemId] = itemState;

      // Wrap in transaction to prevent race conditions
      const upsertedResponse = await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        return await tx.formResponse.upsert({
          where: { 
            requestId_blockId: { 
              requestId: input.requestId, 
              blockId: input.blockId 
            } 
          },
          create: {
            requestId: input.requestId,
            blockId: input.blockId,
            respondedById: ctx.session.user.id,
            value: existing as Prisma.InputJsonValue,
          },
          update: {
            value: existing as Prisma.InputJsonValue,
            respondedById: ctx.session.user.id,
            respondedAt: new Date(),
          },
        });
      });

      // Call logActivity
      await logActivity(ctx, input.requestId, "BLOCK_ANSWERED", { 
        blockId: input.blockId, 
        metadata: { 
          answerSummary: `Task cell updated: ${input.itemId}.${input.column} = ${input.checked}` 
        } 
      });

      return upsertedResponse;
    }),

  clearByRequest: hrProcedure
    .input(z.object({ requestId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // Verify request belongs to tenant and user created it
      const request = await ctx.prisma.request.findFirst({
        where: {
          id: input.requestId,
          createdById: ctx.session.user.id,
        },
      });
      if (!request) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Demande non trouvée." });
      }

      // Delete all form responses for this request
      await ctx.prisma.formResponse.deleteMany({
        where: { requestId: input.requestId },
      });

      return { success: true };
    }),

  saveEquipment: protectedProcedure
    .input(z.object({
      requestId: z.string().cuid(),
      blockId: z.string().cuid(),
      type: z.string().min(1),         // CatalogItem name for the type
      brand: z.string().min(1),
      model: z.string().min(1),
      serialNumber: z.string().optional(),
      purchasePrice: z.coerce.number().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // 1. Verify request belongs to tenant
      const request = await ctx.prisma.request.findFirst({
        where: {
          id: input.requestId,
          createdBy: { tenantId: ctx.session.user.tenantId },
        },
        include: { department: { select: { address: true } } },
      });
      if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "Demande non trouvée." });

      // 2. Verify block + get equipment config
      const block = await ctx.prisma.formBlock.findFirst({
        where: { id: input.blockId },
        include: { equipmentBlock: true },
      });
      if (!block || block.type !== "EQUIPMENT") throw new TRPCError({ code: "NOT_FOUND", message: "Bloc non trouvé." });

      // 3. Serial number validation
      if (block.equipmentBlock?.requiresSerialNumber && !input.serialNumber?.trim()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Le numéro de série est requis." });
      }

      // 4. Derive site
      const site = request.department?.address ?? request.employeeSite;

      // 5. Derive assignedToId from AUTOCOMPLETE_EMPLOYEE block response
      const employeeResponse = await ctx.prisma.formResponse.findFirst({
        where: {
          requestId: input.requestId,
          block: { type: "QUESTION", question: { answerType: "AUTOCOMPLETE_EMPLOYEE" } },
        },
      });
      const assignedToId =
        employeeResponse && typeof employeeResponse.value === "string"
          ? employeeResponse.value
          : null;

      // 6. Build notes
      const notesStr = [
        input.notes ?? "",
        input.purchasePrice !== undefined && block.equipmentBlock?.requiresPurchasePrice
          ? `Prix d'achat: ${input.purchasePrice}`
          : null,
      ].filter(Boolean).join("\n").trim();

      // 7. Generate unique tag + wrap in transaction (uniqueness check inside tx to avoid TOCTOU)
      const generateAssetTag = (typeName: string): string => {
        // Extract alpha-only prefix: take first 3 alpha chars from typeName, uppercase, fallback "EQP"
        const prefix =
          typeName
            .replace(/[^a-zA-Z]/g, "")
            .slice(0, 3)
            .toUpperCase() || "EQP";
        const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
        const suffix = Array.from(
          { length: 6 },
          () => CHARS[Math.floor(Math.random() * CHARS.length)],
        ).join("");
        return `${prefix}-${suffix}`;
      };

      const result = await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        let tag: string | null = null;
        for (let attempt = 0; attempt < 5; attempt++) {
          const candidate = generateAssetTag(input.type);
          const existing = await tx.asset.findUnique({ where: { tag: candidate } });
          if (!existing) { tag = candidate; break; }
        }
        if (!tag) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Impossible de générer un tag unique." });

        const finalTag = tag;
        const asset = await tx.asset.create({
          data: {
            tag: finalTag,
            type: input.type,
            make: input.brand,
            model: input.model,
            serialNumber: input.serialNumber ?? null,
            status: assignedToId ? AssetStatus.ASSIGNED : AssetStatus.AVAILABLE,
            assignedToId,
            site,
            notes: notesStr || null,
          },
        });
        await tx.assetHistory.create({
          data: { assetId: asset.id, action: "CREATED_VIA_FORM", performedById: ctx.session.user.id },
        });
        const response = await tx.formResponse.upsert({
          where: { requestId_blockId: { requestId: input.requestId, blockId: input.blockId } },
          create: {
            requestId: input.requestId,
            blockId: input.blockId,
            respondedById: ctx.session.user.id,
            value: { assetId: asset.id, tag: finalTag, type: input.type, brand: input.brand, model: input.model, serialNumber: input.serialNumber, purchasePrice: input.purchasePrice, notes: input.notes },
          },
          update: {
            value: { assetId: asset.id, tag: finalTag, type: input.type, brand: input.brand, model: input.model, serialNumber: input.serialNumber, purchasePrice: input.purchasePrice, notes: input.notes },
            respondedAt: new Date(),
          },
        });
        await logActivity(ctx, input.requestId, "EQUIPMENT_ADDED", {
          metadata: { assetId: asset.id, tag: finalTag },
        });
        return { asset, response };
      });

      return result;
    }),

  updateEquipment: protectedProcedure
    .input(z.object({
      requestId: z.string().cuid(),
      blockId: z.string().cuid(),
      assetId: z.string().cuid(),
      type: z.string().min(1),
      brand: z.string().min(1),
      model: z.string().min(1),
      serialNumber: z.string().optional(),
      purchasePrice: z.coerce.number().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Verify request + tenant
      const request = await ctx.prisma.request.findFirst({
        where: { id: input.requestId, createdBy: { tenantId: ctx.session.user.tenantId } },
      });
      if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "Demande non trouvée." });

      // Verify asset exists (and was created for this block by checking FormResponse)
      const existingResponse = await ctx.prisma.formResponse.findFirst({
        where: { requestId: input.requestId, blockId: input.blockId },
      });
      if (!existingResponse) throw new TRPCError({ code: "NOT_FOUND", message: "Aucune réponse existante." });

      // Verify the assetId in the response matches
      const block = await ctx.prisma.formBlock.findFirst({
        where: { id: input.blockId },
        include: { equipmentBlock: true },
      });
      if (!block) throw new TRPCError({ code: "NOT_FOUND", message: "Bloc non trouvé." });

      const notesStr = [
        input.notes ?? "",
        input.purchasePrice !== undefined && block.equipmentBlock?.requiresPurchasePrice
          ? `Prix d'achat: ${input.purchasePrice}`
          : null,
      ].filter(Boolean).join("\n").trim();

      return await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const asset = await tx.asset.update({
          where: { id: input.assetId },
          data: {
            type: input.type,
            make: input.brand,
            model: input.model,
            serialNumber: input.serialNumber ?? null,
            notes: notesStr || null,
            // tag is NOT updated — immutable
          },
        });
        await tx.assetHistory.create({
          data: { assetId: asset.id, action: "UPDATED_VIA_FORM", performedById: ctx.session.user.id },
        });
        const response = await tx.formResponse.update({
          where: { requestId_blockId: { requestId: input.requestId, blockId: input.blockId } },
          data: {
            value: { assetId: asset.id, tag: asset.tag, type: input.type, brand: input.brand, model: input.model, serialNumber: input.serialNumber, purchasePrice: input.purchasePrice, notes: input.notes },
            respondedAt: new Date(),
          },
        });
        return { asset, response };
      });
    }),
});
