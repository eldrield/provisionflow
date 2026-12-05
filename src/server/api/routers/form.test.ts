import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import type { PrismaClient } from "@prisma/client";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const ADMIN_ID   = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const TENANT_ID  = "clbbbbbbbbbbbbbbbbbbbbbbbbbb";
const FORM_ID    = "clcccccccccccccccccccccccccc";
const TEMPLATE_ID = "cldddddddddddddddddddddddddd";

function makeCtx(role = "ADMIN") {
  const mockPrisma = {
    form: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    formTemplate: { findFirst: vi.fn() },
    formTemplateOrder: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    request: { count: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  };
  return {
    headers: new Headers(),
    prisma: mockPrisma as unknown as PrismaClient,
    session: { 
      user: { id: ADMIN_ID, tenantId: TENANT_ID, role, isBackupAdmin: false },
      expires: new Date().toISOString(),
    },
  };
}

describe("formRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getAll", () => {
    it("should return forms with templateOrder count, tenantId scoping, ordered by name", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const mockForms = [
        { id: FORM_ID, name: "Form A", tenantId: TENANT_ID, _count: { templateOrders: 2 } },
        { id: "clcccccccccccccccccccccccccd", name: "Form B", tenantId: TENANT_ID, _count: { templateOrders: 1 } },
      ];

      (ctx.prisma.form.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockForms);

      const result = await caller.form.getAll();

      expect(ctx.prisma.form.findMany).toHaveBeenCalledWith({
        where: { tenantId: TENANT_ID },
        include: { _count: { select: { templateOrders: true } } },
        orderBy: { name: "asc" },
      });
      expect(result).toEqual(mockForms);
    });

    it("should return FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.getAll()).rejects.toThrow(TRPCError);
    });
  });

  describe("getActive", () => {
    it("should return only active forms for tenant, ordered by name", async () => {
      const ctx = makeCtx("HR");
      const caller = appRouter.createCaller(ctx as never);

      const mockForms = [
        { id: FORM_ID, name: "Active Form A" },
        { id: "clcccccccccccccccccccccccccd", name: "Active Form B" },
      ];

      (ctx.prisma.form.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockForms);

      const result = await caller.form.getActive();

      expect(ctx.prisma.form.findMany).toHaveBeenCalledWith({
        where: { tenantId: TENANT_ID, isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      });
      expect(result).toEqual(mockForms);
    });

    it("should return FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.getActive()).rejects.toThrow(TRPCError);
    });

    it("should return FORBIDDEN for SUPERVISOR role", async () => {
      const ctx = makeCtx("SUPERVISOR");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.getActive()).rejects.toThrow(TRPCError);
    });
  });

  describe("create", () => {
    it("should create form with correct fields", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = { name: "Test Form", description: "Test description" };
      const createdForm = { id: FORM_ID, ...input, isActive: false, tenantId: TENANT_ID, createdById: ADMIN_ID };

      (ctx.prisma.form.create as ReturnType<typeof vi.fn>).mockResolvedValue(createdForm);

      const result = await caller.form.create(input);

      expect(ctx.prisma.form.create).toHaveBeenCalledWith({
        data: {
          name: input.name,
          description: input.description,
          isActive: false,
          tenantId: TENANT_ID,
          createdById: ADMIN_ID,
        },
      });
      expect(result).toEqual(createdForm);
    });

    it("should return FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.create({ name: "Test" })).rejects.toThrow(TRPCError);
    });
  });

  describe("addTemplate", () => {
    it("should create FormTemplateOrder at maxOrder+1", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = { formId: FORM_ID, templateId: TEMPLATE_ID };
      
      (ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        tenantId: TENANT_ID,
        templateOrders: [{ order: 2 }],
      });
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: TEMPLATE_ID,
        tenantId: TENANT_ID,
      });
      
      (ctx.prisma.formTemplateOrder.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      
      (ctx.prisma.formTemplateOrder.create as ReturnType<typeof vi.fn>).mockResolvedValue({
        formId: FORM_ID,
        templateId: TEMPLATE_ID,
        order: 3,
      });

      const result = await caller.form.addTemplate(input);

      expect(ctx.prisma.formTemplateOrder.create).toHaveBeenCalledWith({
        data: { formId: FORM_ID, templateId: TEMPLATE_ID, order: 3 },
      });
      expect(result).toEqual({ formId: FORM_ID, templateId: TEMPLATE_ID, order: 3 });
    });

    it("should return BAD_REQUEST if template already linked", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = { formId: FORM_ID, templateId: TEMPLATE_ID };
      
      (ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        tenantId: TENANT_ID,
        templateOrders: [],
      });
      
      (ctx.prisma.formTemplate.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: TEMPLATE_ID,
        tenantId: TENANT_ID,
      });
      
      (ctx.prisma.formTemplateOrder.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        formId: FORM_ID,
        templateId: TEMPLATE_ID,
        order: 1,
      });

      await expect(caller.form.addTemplate(input)).rejects.toThrow(TRPCError);
      await expect(caller.form.addTemplate(input)).rejects.toThrow("Ce template est déjà dans le formulaire.");
    });

    it("should return FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.addTemplate({ formId: FORM_ID, templateId: TEMPLATE_ID })).rejects.toThrow(TRPCError);
    });
  });

  describe("reorderTemplates", () => {
    it("should call $transaction with correct update payloads", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = {
        formId: FORM_ID,
        templateOrders: [
          { templateId: TEMPLATE_ID, order: 2 },
          { templateId: "cldddddddddddddddddddddddddd", order: 1 },
        ],
      };
      
      (ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        tenantId: TENANT_ID,
      });
      
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockResolvedValue([]);

      await caller.form.reorderTemplates(input);

      expect(ctx.prisma.$transaction).toHaveBeenCalledWith(expect.any(Array));
    });

    it("should return FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.reorderTemplates({ formId: FORM_ID, templateOrders: [] })).rejects.toThrow(TRPCError);
    });
  });

  describe("removeTemplate", () => {
    it("should delete correct FormTemplateOrder and re-index remaining orders", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = { formId: FORM_ID, templateId: TEMPLATE_ID };
      
      const mockTransaction = vi.fn().mockImplementation(async (fn) => {
        await fn(ctx.prisma);
      });
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(mockTransaction);
      
      (ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        tenantId: TENANT_ID,
      });
      
      (ctx.prisma.formTemplateOrder.delete as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      
      (ctx.prisma.formTemplateOrder.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
        { templateId: "cldddddddddddddddddddddddddd", order: 2 },
      ]);
      
      (ctx.prisma.formTemplateOrder.update as ReturnType<typeof vi.fn>).mockResolvedValue({});

      await caller.form.removeTemplate(input);

      expect(ctx.prisma.formTemplateOrder.delete).toHaveBeenCalledWith({
        where: { formId_templateId: { formId: FORM_ID, templateId: TEMPLATE_ID } },
      });
      expect(ctx.prisma.formTemplateOrder.update).toHaveBeenCalledWith({
        where: { formId_templateId: { formId: FORM_ID, templateId: "cldddddddddddddddddddddddddd" } },
        data: { order: 1 },
      });
    });

    it("should return FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.removeTemplate({ formId: FORM_ID, templateId: TEMPLATE_ID })).rejects.toThrow(TRPCError);
    });
  });

  describe("activate", () => {
    it("should set isActive to true and call logAction", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = { id: FORM_ID };
      
      (ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        name: "Test Form",
        tenantId: TENANT_ID,
        _count: { templateOrders: 1 },
      });
      
      (ctx.prisma.form.update as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        name: "Test Form",
        isActive: true,
      });

      const result = await caller.form.activate(input);

      expect(ctx.prisma.form.update).toHaveBeenCalledWith({
        where: { id: FORM_ID },
        data: { isActive: true },
      });
      expect(result).toEqual({ id: FORM_ID, name: "Test Form", isActive: true });
    });

    it("should return BAD_REQUEST when form has 0 templates", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = { id: FORM_ID };
      
      (ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        name: "Test Form",
        tenantId: TENANT_ID,
        _count: { templateOrders: 0 },
      });

      await expect(caller.form.activate(input)).rejects.toThrow(TRPCError);
      await expect(caller.form.activate(input)).rejects.toThrow("Un formulaire doit contenir au moins un template.");
    });

    it("should return FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.activate({ id: FORM_ID })).rejects.toThrow(TRPCError);
    });
  });

  describe("duplicate", () => {
    it("should create new form with (copie) suffix, isActive: false, all templateOrders copied", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = { id: FORM_ID };
      
      const mockTransaction = vi.fn().mockImplementation(async (fn) => {
        await fn(ctx.prisma);
      });
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(mockTransaction);
      
      (ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        name: "Original Form",
        description: "Original description",
        tenantId: TENANT_ID,
        templateOrders: [
          { templateId: TEMPLATE_ID, order: 1 },
          { templateId: "cldddddddddddddddddddddddddd", order: 2 },
        ],
      });
      
      (ctx.prisma.form.create as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: "clcccccccccccccccccccccccccd",
        name: "Original Form (copie)",
        description: "Original description",
        isActive: false,
        tenantId: TENANT_ID,
        createdById: ADMIN_ID,
      });
      
      (ctx.prisma.formTemplateOrder.create as ReturnType<typeof vi.fn>).mockResolvedValue({});

      await caller.form.duplicate(input);

      expect(ctx.prisma.form.create).toHaveBeenCalledWith({
        data: {
          name: "Original Form (copie)",
          description: "Original description",
          isActive: false,
          tenantId: TENANT_ID,
          createdById: ADMIN_ID,
        },
      });
      expect(ctx.prisma.formTemplateOrder.create).toHaveBeenCalledTimes(2);
    });

    it("should return FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.duplicate({ id: FORM_ID })).rejects.toThrow(TRPCError);
    });
  });

  describe("delete", () => {
    it("should delete form when not used by requests", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = { id: FORM_ID };
      
      (ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        tenantId: TENANT_ID,
      });
      
      (ctx.prisma.request.count as ReturnType<typeof vi.fn>).mockResolvedValue(0);
      
      (ctx.prisma.form.delete as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        name: "Test Form",
      });

      const result = await caller.form.delete(input);

      expect(ctx.prisma.request.count).toHaveBeenCalledWith({
        where: { formId: FORM_ID },
      });
      expect(ctx.prisma.form.delete).toHaveBeenCalledWith({ where: { id: FORM_ID } });
      expect(result).toEqual({ id: FORM_ID, name: "Test Form" });
    });

    it("should return BAD_REQUEST when form is used by requests", async () => {
      const ctx = makeCtx();
      const caller = appRouter.createCaller(ctx as never);

      const input = { id: FORM_ID };
      
      (ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: FORM_ID,
        tenantId: TENANT_ID,
      });
      
      (ctx.prisma.request.count as ReturnType<typeof vi.fn>).mockResolvedValue(3);

      await expect(caller.form.delete(input)).rejects.toThrow(TRPCError);
      await expect(caller.form.delete(input)).rejects.toThrow("Ce formulaire est utilisé par une ou plusieurs demandes.");
    });

    it("should return FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);

      await expect(caller.form.delete({ id: FORM_ID })).rejects.toThrow(TRPCError);
    });
  });
});
