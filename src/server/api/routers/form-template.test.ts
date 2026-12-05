import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import type { PrismaClient } from "@prisma/client";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const ADMIN_ID    = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const TENANT_ID   = "clbbbbbbbbbbbbbbbbbbbbbbbbbb";
const TEMPLATE_ID = "clcccccccccccccccccccccccccc";
const BLOCK_ID    = "cldddddddddddddddddddddddddd";
const BLOCK_ID_2  = "cleeeeeeeeeeeeeeeeeeeeeeeeee";
const ITEM_ID     = "clgggggggggggggggggggggggggg";

function makeCtx(role: string = "ADMIN") {
  const mockPrisma = { 
    formTemplate: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    formBlock: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    formBlockQuestion: {
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    formBlockTaskSection: {
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    formBlockEquipment: {
      create: vi.fn(),
      update: vi.fn(),
      upsert: vi.fn(),
      delete: vi.fn(),
    },
    formResponse: {
      findFirst: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  return {
    prisma: mockPrisma as unknown as PrismaClient,
    session: { user: { id: ADMIN_ID, tenantId: TENANT_ID, role, isBackupAdmin: false } },
  };
}

describe("formTemplateRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getAll", () => {
    it("returns templates with block count for tenant", async () => {
      const ctx = makeCtx();
      const mockTemplates = [
        { id: TEMPLATE_ID, name: "Onboarding IT", description: "Template standard", isActive: true, createdAt: new Date(), updatedAt: new Date(), tenantId: TENANT_ID, createdById: ADMIN_ID, _count: { blocks: 5 } },
      ];
      (ctx.prisma.formTemplate.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockTemplates);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.getAll();

      expect(ctx.prisma.formTemplate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ 
          where: { tenantId: TENANT_ID },
          include: { _count: { select: { blocks: true } } },
          orderBy: { createdAt: "desc" }
        })
      );
      expect(result).toEqual(mockTemplates);
    });

    it("TECHNICIAN → FORBIDDEN", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.formTemplate.getAll()).rejects.toThrow(TRPCError);
    });
  });

  describe("create", () => {
    it("creates draft template (isActive: false)", async () => {
      const ctx = makeCtx();
      const newTemplate = { id: TEMPLATE_ID, name: "Test Template", description: null, isActive: false, createdAt: new Date(), updatedAt: new Date(), tenantId: TENANT_ID, createdById: ADMIN_ID };
      (ctx.prisma.formTemplate.create as ReturnType<typeof vi.fn>).mockResolvedValue(newTemplate);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.create({ name: "Test Template", description: undefined });

      expect(ctx.prisma.formTemplate.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ 
            name: "Test Template", 
            description: null,
            isActive: false,
            tenantId: TENANT_ID,
            createdById: ADMIN_ID
          }),
        })
      );
      expect(result).toEqual(newTemplate);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "TEMPLATE_CREATED",
        { type: "FormTemplate", id: TEMPLATE_ID },
        { name: "Test Template" }
      );
    });

    it("TECHNICIAN → FORBIDDEN", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.formTemplate.create({ name: "Test Template" })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("activate", () => {
    it("sets isActive: true and logs TEMPLATE_ACTIVATED", async () => {
      const ctx = makeCtx();
      const template = { id: TEMPLATE_ID, name: "Test Template", isActive: false, tenantId: TENANT_ID, _count: { blocks: 1 } };
      const activated = { ...template, isActive: true };
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(template);
      (ctx.prisma.formTemplate.update as ReturnType<typeof vi.fn>).mockResolvedValue(activated);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.activate({ id: TEMPLATE_ID });

      expect(ctx.prisma.formTemplate.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: TEMPLATE_ID }, data: { isActive: true } })
      );
      expect(result).toEqual(activated);

      const { logAction } = await import("~/lib/audit/logger");
      expect(logAction).toHaveBeenCalledWith(
        expect.anything(),
        "TEMPLATE_ACTIVATED",
        { type: "FormTemplate", id: TEMPLATE_ID },
        { name: "Test Template" }
      );
    });

    it("throws BAD_REQUEST if template has no blocks", async () => {
      const ctx = makeCtx();
      const template = { id: TEMPLATE_ID, name: "Test Template", isActive: false, tenantId: TENANT_ID, _count: { blocks: 0 } };
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(template);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.formTemplate.activate({ id: TEMPLATE_ID })).rejects.toThrow(TRPCError);
    });

    it("TECHNICIAN → FORBIDDEN", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.formTemplate.activate({ id: TEMPLATE_ID })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("delete", () => {
    it("TECHNICIAN → FORBIDDEN", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.formTemplate.delete({ id: TEMPLATE_ID })
      ).rejects.toThrow(TRPCError);
    });

    it("hard-deletes template", async () => {
      const ctx = makeCtx();
      const template = { id: TEMPLATE_ID, name: "Test Template", tenantId: TENANT_ID };
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(template);
      (ctx.prisma.formResponse.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (ctx.prisma.formTemplate.delete as ReturnType<typeof vi.fn>).mockResolvedValue(template);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.delete({ id: TEMPLATE_ID });

      expect(ctx.prisma.formTemplate.delete).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: TEMPLATE_ID } })
      );
      expect(result).toEqual(template);
    });

    it("throws BAD_REQUEST if FormResponse exists for template blocks", async () => {
      const ctx = makeCtx();
      const template = { id: TEMPLATE_ID, name: "Test Template", tenantId: TENANT_ID };
      const response = { id: "response1", blockId: BLOCK_ID };
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(template);
      (ctx.prisma.formResponse.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(response);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.formTemplate.delete({ id: TEMPLATE_ID })).rejects.toThrow(TRPCError);
    });
  });

  describe("reorderBlocks", () => {
    it("updates order atomically via $transaction", async () => {
      const ctx = makeCtx();
      const template = { id: TEMPLATE_ID, tenantId: TENANT_ID, blocks: [
        { id: BLOCK_ID, templateId: TEMPLATE_ID },
        { id: BLOCK_ID_2, templateId: TEMPLATE_ID }
      ]};
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(template);
      
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockResolvedValue([
        { id: BLOCK_ID_2, order: 1 },
        { id: BLOCK_ID, order: 2 }
      ]);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.reorderBlocks({ 
        templateId: TEMPLATE_ID, 
        blockIds: [BLOCK_ID_2, BLOCK_ID] 
      });

      expect(ctx.prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Array)
      );
      expect(result).toEqual([
        { id: BLOCK_ID_2, order: 1 },
        { id: BLOCK_ID, order: 2 }
      ]);
    });
  });

  describe("addBlock", () => {
    it("creates QUESTION block with FormBlockQuestion", async () => {
      const ctx = makeCtx();
      const template = { id: TEMPLATE_ID, tenantId: TENANT_ID, blocks: [] };
      const newBlock = { id: BLOCK_ID, templateId: TEMPLATE_ID, order: 1, type: "QUESTION", label: "Test Question", isRequired: false };
      const questionBlock = { id: "question1", blockId: BLOCK_ID, answerType: "RADIO", options: ["Yes", "No"] };
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(template);
      
      // Mock the individual create calls
      const createBlockMock = vi.fn().mockResolvedValue(newBlock);
      const createQuestionMock = vi.fn().mockResolvedValue(questionBlock);
      (ctx.prisma.formBlock.create as ReturnType<typeof vi.fn>).mockImplementation(createBlockMock);
      (ctx.prisma.formBlockQuestion.create as ReturnType<typeof vi.fn>).mockImplementation(createQuestionMock);
      
      // Mock $transaction to execute the callback
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (callback) => {
        return await callback(ctx.prisma);
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.addBlock({
        templateId: TEMPLATE_ID,
        type: "QUESTION",
        label: "Test Question",
        isRequired: false,
        question: {
          answerType: "RADIO",
          options: ["Yes", "No"]
        }
      });

      expect(ctx.prisma.$transaction).toHaveBeenCalled();
      expect(createBlockMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: "QUESTION", label: "Test Question", templateId: TEMPLATE_ID }),
        })
      );
      expect(createQuestionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ answerType: "RADIO", blockId: BLOCK_ID }),
        })
      );
      expect(result).toEqual(expect.objectContaining({ type: "QUESTION", label: "Test Question" }));
    });

    it("creates TASK_SECTION block with FormBlockTaskSection and catalogItems", async () => {
      const ctx = makeCtx();
      const template = { id: TEMPLATE_ID, tenantId: TENANT_ID, blocks: [] };
      const newBlock = { id: BLOCK_ID, templateId: TEMPLATE_ID, order: 1, type: "TASK_SECTION", label: "Tasks", isRequired: false };
      const taskSection = { id: "task1", blockId: BLOCK_ID, catalogItems: [{ id: ITEM_ID, name: "Test Item" }] };
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(template);
      
      // Mock the individual create calls
      const createBlockMock = vi.fn().mockResolvedValue(newBlock);
      const createTaskSectionMock = vi.fn().mockResolvedValue(taskSection);
      (ctx.prisma.formBlock.create as ReturnType<typeof vi.fn>).mockImplementation(createBlockMock);
      (ctx.prisma.formBlockTaskSection.create as ReturnType<typeof vi.fn>).mockImplementation(createTaskSectionMock);
      
      // Mock $transaction to execute the callback
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (callback) => {
        return await callback(ctx.prisma);
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.addBlock({
        templateId: TEMPLATE_ID,
        type: "TASK_SECTION",
        label: "Tasks",
        isRequired: false,
        catalogItemIds: [ITEM_ID]
      });

      expect(ctx.prisma.$transaction).toHaveBeenCalled();
      expect(createBlockMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: "TASK_SECTION", label: "Tasks", templateId: TEMPLATE_ID }),
        })
      );
      expect(createTaskSectionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ blockId: BLOCK_ID }),
        })
      );
      expect(result).toEqual(expect.objectContaining({ type: "TASK_SECTION", label: "Tasks" }));
    });

    it("creates EQUIPMENT block with FormBlockEquipment and default config", async () => {
      const ctx = makeCtx();
      const template = { id: TEMPLATE_ID, tenantId: TENANT_ID, blocks: [] };
      const newBlock = { id: BLOCK_ID, templateId: TEMPLATE_ID, order: 1, type: "EQUIPMENT", label: "Equipment", isRequired: false };
      const equipmentBlock = { id: "eq1", blockId: BLOCK_ID, requiresSerialNumber: true, requiresPurchasePrice: false, defaultType: null };
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(template);
      
      // Mock the individual create calls
      const createBlockMock = vi.fn().mockResolvedValue(newBlock);
      const createEquipmentMock = vi.fn().mockResolvedValue(equipmentBlock);
      (ctx.prisma.formBlock.create as ReturnType<typeof vi.fn>).mockImplementation(createBlockMock);
      (ctx.prisma.formBlockEquipment.create as ReturnType<typeof vi.fn>).mockImplementation(createEquipmentMock);
      
      // Mock $transaction to execute the callback
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (callback) => {
        return await callback(ctx.prisma);
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.addBlock({
        templateId: TEMPLATE_ID,
        type: "EQUIPMENT",
        label: "Equipment",
        isRequired: false,
      });

      expect(ctx.prisma.$transaction).toHaveBeenCalled();
      expect(createBlockMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: "EQUIPMENT", label: "Equipment", templateId: TEMPLATE_ID }),
        })
      );
      expect(createEquipmentMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            blockId: BLOCK_ID,
            requiresSerialNumber: true,
            requiresPurchasePrice: false,
            defaultType: null,
          }),
        })
      );
      expect(result).toEqual(expect.objectContaining({ type: "EQUIPMENT", label: "Equipment" }));
    });

    it("creates EQUIPMENT block with custom equipment config", async () => {
      const ctx = makeCtx();
      const template = { id: TEMPLATE_ID, tenantId: TENANT_ID, blocks: [] };
      const newBlock = { id: BLOCK_ID, templateId: TEMPLATE_ID, order: 1, type: "EQUIPMENT", label: "Equipment", isRequired: false };
      const equipmentBlock = { id: "eq1", blockId: BLOCK_ID, requiresSerialNumber: false, requiresPurchasePrice: true, defaultType: "Laptop" };
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(template);
      
      // Mock the individual create calls
      const createBlockMock = vi.fn().mockResolvedValue(newBlock);
      const createEquipmentMock = vi.fn().mockResolvedValue(equipmentBlock);
      (ctx.prisma.formBlock.create as ReturnType<typeof vi.fn>).mockImplementation(createBlockMock);
      (ctx.prisma.formBlockEquipment.create as ReturnType<typeof vi.fn>).mockImplementation(createEquipmentMock);
      
      // Mock $transaction to execute the callback
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (callback) => {
        return await callback(ctx.prisma);
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.addBlock({
        templateId: TEMPLATE_ID,
        type: "EQUIPMENT",
        label: "Equipment",
        isRequired: false,
        equipment: {
          requiresSerialNumber: false,
          requiresPurchasePrice: true,
          defaultType: "Laptop",
        },
      });

      expect(ctx.prisma.$transaction).toHaveBeenCalled();
      expect(createBlockMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: "EQUIPMENT", label: "Equipment", templateId: TEMPLATE_ID }),
        })
      );
      expect(createEquipmentMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            blockId: BLOCK_ID,
            requiresSerialNumber: false,
            requiresPurchasePrice: true,
            defaultType: "Laptop",
          }),
        })
      );
      expect(result).toEqual(expect.objectContaining({ type: "EQUIPMENT", label: "Equipment" }));
    });

    it("TECHNICIAN → FORBIDDEN on addBlock with EQUIPMENT type", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      
      await expect(
        caller.formTemplate.addBlock({
          templateId: TEMPLATE_ID,
          type: "EQUIPMENT",
          label: "Equipment",
          isRequired: false,
        })
      ).rejects.toThrow(TRPCError);
    });

    it("updateBlock upserts EQUIPMENT block config", async () => {
      const ctx = makeCtx();
      const existingBlock = { id: BLOCK_ID, templateId: TEMPLATE_ID, order: 1, type: "EQUIPMENT", label: "Equipment", isRequired: false, template: { tenantId: TENANT_ID } };
      const updatedBlock = { id: BLOCK_ID, templateId: TEMPLATE_ID, order: 1, type: "EQUIPMENT", label: "Updated Equipment", isRequired: false };
      const equipmentBlock = { id: "eq1", blockId: BLOCK_ID, requiresSerialNumber: false, requiresPurchasePrice: true, defaultType: "Monitor" };
      
      (ctx.prisma.formBlock.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existingBlock);
      
      // Mock the individual calls
      const updateBlockMock = vi.fn().mockResolvedValue(updatedBlock);
      const upsertEquipmentMock = vi.fn().mockResolvedValue(equipmentBlock);
      (ctx.prisma.formBlock.update as ReturnType<typeof vi.fn>).mockImplementation(updateBlockMock);
      (ctx.prisma.formBlockEquipment.upsert as ReturnType<typeof vi.fn>).mockImplementation(upsertEquipmentMock);
      
      // Mock $transaction to execute the callback
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (callback) => {
        return await callback(ctx.prisma);
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formTemplate.updateBlock({
        blockId: BLOCK_ID,
        label: "Updated Equipment",
        equipment: {
          requiresSerialNumber: false,
          requiresPurchasePrice: true,
          defaultType: "Monitor",
        },
      });

      expect(ctx.prisma.$transaction).toHaveBeenCalled();
      expect(updateBlockMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: BLOCK_ID },
          data: expect.objectContaining({ label: "Updated Equipment" }),
        })
      );
      expect(upsertEquipmentMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { blockId: BLOCK_ID },
          create: expect.objectContaining({
            blockId: BLOCK_ID,
            requiresSerialNumber: false,
            requiresPurchasePrice: true,
            defaultType: "Monitor",
          }),
          update: expect.objectContaining({
            requiresSerialNumber: false,
            requiresPurchasePrice: true,
            defaultType: "Monitor",
          }),
        })
      );
      expect(result).toEqual(expect.objectContaining({ label: "Updated Equipment" }));
    });
  });
});
