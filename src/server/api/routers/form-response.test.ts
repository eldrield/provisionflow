import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";
import { PrismaClient, type Prisma } from "@prisma/client";

vi.mock("~/lib/activity/logger", () => ({
  logActivity: vi.fn().mockResolvedValue(undefined),
}));

const TECH_ID     = "claaaaaaaaaaaaaaaaaaaaaaaaaa"; // 28 ✓
const TENANT_ID   = "clbbbbbbbbbbbbbbbbbbbbbbbbbb"; // 28 ✓
const REQUEST_ID  = "clcccccccccccccccccccccccccc"; // 28 ✓
const BLOCK_ID    = "cldddddddddddddddddddddddddd"; // 28 ✓
const ITEM_ID     = "cleeeeeeeeeeeeeeeeeeeeeeeeee"; // 28 ✓
const RESPONSE_ID = "clgggggggggggggggggggggggggg"; // 28 ✓
const ASSET_ID    = "clhhhhhhhhhhhhhhhhhhhhhhhhh1"; // 28 ✓
const EMPLOYEE_ID = "clhhhhhhhhhhhhhhhhhhhhhhhhh2"; // 28 ✓

function makeCtx(role: string = "TECHNICIAN") {
  const mockPrisma = {
    request: { findFirst: vi.fn() },
    formResponse: { findMany: vi.fn(), upsert: vi.fn(), findFirst: vi.fn() },
    formBlock: { findFirst: vi.fn() },
    requestActivityLog: { create: vi.fn() },
    asset: { create: vi.fn(), update: vi.fn(), findUnique: vi.fn() },
    assetHistory: { create: vi.fn() },
    $transaction: vi.fn().mockImplementation(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
      return fn({
        formResponse: { upsert: vi.fn() },
        asset: { create: vi.fn(), update: vi.fn() },
        assetHistory: { create: vi.fn() },
      });
    }),
  };
  return {
    prisma: mockPrisma as unknown as PrismaClient,
    session: { user: { id: TECH_ID, tenantId: TENANT_ID, role, isBackupAdmin: false } },
  };
}

describe("formResponseRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getByRequest", () => {
    it("returns responses for request (tenant scoped)", async () => {
      const ctx = makeCtx();
      const mockResponses = [
        { id: RESPONSE_ID, requestId: REQUEST_ID, blockId: BLOCK_ID, value: "answer" },
      ];
      
      (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: REQUEST_ID,
        createdBy: { tenantId: TENANT_ID },
      });
      (ctx.prisma.formResponse.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mockResponses);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formResponse.getByRequest({ requestId: REQUEST_ID });

      expect(ctx.prisma.request.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: REQUEST_ID,
            createdBy: { tenantId: TENANT_ID },
          }),
        }),
      );
      expect(ctx.prisma.formResponse.findMany).toHaveBeenCalledWith({
        where: { requestId: REQUEST_ID },
        orderBy: { respondedAt: "asc" },
      });
      expect(result).toEqual(mockResponses);
    });

    it("throws NOT_FOUND when request belongs to different tenant", async () => {
      const ctx = makeCtx();
      (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      
      await expect(
        caller.formResponse.getByRequest({ requestId: REQUEST_ID })
      ).rejects.toThrow(TRPCError);
    });
  });

  describe("save", () => {
    it("upserts FormResponse and calls logActivity with BLOCK_ANSWERED", async () => {
      const ctx = makeCtx();
      const mockResponse = {
        id: RESPONSE_ID,
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        respondedById: TECH_ID,
        respondedAt: new Date(),
        value: "some answer",
      };

      (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: REQUEST_ID,
        createdBy: { tenantId: TENANT_ID },
      });
      (ctx.prisma.formBlock.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: BLOCK_ID,
      });
      
      const mockTxUpsert = vi.fn().mockResolvedValue(mockResponse);
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
        return fn({ formResponse: { upsert: mockTxUpsert } });
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formResponse.save({
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        value: "some answer",
      });

      expect(mockTxUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { requestId_blockId: { requestId: REQUEST_ID, blockId: BLOCK_ID } },
        })
      );
      const { logActivity } = await import("~/lib/activity/logger");
      expect(logActivity).toHaveBeenCalledWith(
        ctx,
        REQUEST_ID,
        "BLOCK_ANSWERED",
        expect.objectContaining({ blockId: BLOCK_ID }),
      );
      expect(result).toMatchObject({ requestId: REQUEST_ID, blockId: BLOCK_ID });
    });

    it("updates existing response when called twice for same block", async () => {
      const ctx = makeCtx();
      const mockResponse = {
        id: RESPONSE_ID,
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        respondedById: TECH_ID,
        respondedAt: new Date(),
        value: "updated answer",
      };

      (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: REQUEST_ID,
        createdBy: { tenantId: TENANT_ID },
      });
      (ctx.prisma.formBlock.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: BLOCK_ID,
      });
      
      const mockTxUpsert = vi.fn().mockResolvedValue(mockResponse);
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
        return fn({ formResponse: { upsert: mockTxUpsert } });
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formResponse.save({
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        value: "updated answer",
      });

      expect(mockTxUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({
            value: "updated answer",
            respondedById: TECH_ID,
            respondedAt: expect.any(Date),
          }),
        })
      );
      expect(result).toEqual(mockResponse);
    });
  });

  describe("saveTaskCell", () => {
    it("merges checkbox into existing Json value", async () => {
      const ctx = makeCtx();
      const existingResponse = {
        id: RESPONSE_ID,
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        value: { [ITEM_ID]: { toDo: true, done: false, configured: false, tested: false } },
      };
      const updatedResponse = {
        ...existingResponse,
        value: { [ITEM_ID]: { toDo: true, done: true, configured: false, tested: false } },
      };

      (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: REQUEST_ID,
        createdBy: { tenantId: TENANT_ID },
      });
      (ctx.prisma.formBlock.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: BLOCK_ID,
      });
      (ctx.prisma.formResponse.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(existingResponse);
      
      const mockTxUpsert = vi.fn().mockResolvedValue(updatedResponse);
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
        return fn({ formResponse: { upsert: mockTxUpsert } });
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formResponse.saveTaskCell({
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        itemId: ITEM_ID,
        column: "done",
        checked: true,
      });

      expect(mockTxUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { requestId_blockId: { requestId: REQUEST_ID, blockId: BLOCK_ID } },
          update: expect.objectContaining({
            value: { [ITEM_ID]: { toDo: true, done: true, configured: false, tested: false } },
          }),
        })
      );
      expect(result).toEqual(updatedResponse);
    });

    it("creates new Json entry when no prior response", async () => {
      const ctx = makeCtx();
      const newResponse = {
        id: RESPONSE_ID,
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        value: { [ITEM_ID]: { toDo: false, done: true, configured: false, tested: false } },
      };

      (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: REQUEST_ID,
        createdBy: { tenantId: TENANT_ID },
      });
      (ctx.prisma.formBlock.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: BLOCK_ID,
      });
      (ctx.prisma.formResponse.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      
      const mockTxUpsert = vi.fn().mockResolvedValue(newResponse);
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
        return fn({ formResponse: { upsert: mockTxUpsert } });
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formResponse.saveTaskCell({
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        itemId: ITEM_ID,
        column: "done",
        checked: true,
      });

      expect(mockTxUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            value: { [ITEM_ID]: { toDo: false, done: true, configured: false, tested: false } },
          }),
        })
      );
      expect(result).toEqual(newResponse);
    });
  });

  describe("saveEquipment", () => {
    it("creates Asset record with generated tag", async () => {
      const ctx = makeCtx();
      const request = { id: REQUEST_ID, employeeSite: "Site A" };
      const block = { id: BLOCK_ID, type: "EQUIPMENT" };
      const equipmentBlock = { requiresSerialNumber: false, requiresPurchasePrice: false };
      const asset = { id: ASSET_ID, tag: "EQP-ABC123", type: "Laptop", make: "Dell", model: "XPS 13" };
      const response = { id: RESPONSE_ID, requestId: REQUEST_ID, blockId: BLOCK_ID, value: { assetId: asset.id, tag: asset.tag } };
      
      (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(request);
      (ctx.prisma.formBlock.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({ ...block, equipmentBlock });
      (ctx.prisma.formResponse.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      
      const mockTxAssetCreate = vi.fn().mockResolvedValue(asset);
      const mockTxAssetHistoryCreate = vi.fn().mockResolvedValue({});
      const mockTxResponseUpsert = vi.fn().mockResolvedValue(response);
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
        return fn({
          asset: { create: mockTxAssetCreate, findUnique: vi.fn().mockResolvedValue(null) },
          assetHistory: { create: mockTxAssetHistoryCreate },
          formResponse: { upsert: mockTxResponseUpsert },
        });
      });

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.formResponse.saveEquipment({
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        type: "Laptop",
        brand: "Dell",
        model: "XPS 13",
      });

      expect(mockTxAssetCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: "Laptop",
            make: "Dell",
            model: "XPS 13",
            status: "AVAILABLE",
            site: "Site A",
            tag: expect.stringMatching(/^[A-Z]{3}-[A-Z0-9]{6}$/),
          }),
        })
      );
      expect(mockTxAssetHistoryCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            assetId: asset.id,
            action: "CREATED_VIA_FORM",
            performedById: TECH_ID,
          }),
        })
      );
      expect(result).toEqual({ asset, response });
    });

    it("creates Asset with ASSIGNED status when employee exists", async () => {
      const ctx = makeCtx();
      const request = { id: REQUEST_ID, employeeSite: "Site A" };
      const block = { id: BLOCK_ID, type: "EQUIPMENT" };
      const equipmentBlock = { requiresSerialNumber: false, requiresPurchasePrice: false };
      const employeeResponse = { value: EMPLOYEE_ID };
      const asset = { id: ASSET_ID, tag: "EQP-ABC123", type: "Laptop", make: "Dell", model: "XPS 13" };
      const response = { id: RESPONSE_ID, requestId: REQUEST_ID, blockId: BLOCK_ID, value: { assetId: asset.id, tag: asset.tag } };
      
      (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(request);
      (ctx.prisma.formBlock.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({ ...block, equipmentBlock });
      (ctx.prisma.formResponse.findFirst as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(employeeResponse) // Employee response
        .mockResolvedValueOnce(null); // No existing equipment response
      
      const mockTxAssetCreate = vi.fn().mockResolvedValue(asset);
      const mockTxAssetHistoryCreate = vi.fn().mockResolvedValue({});
      const mockTxResponseUpsert = vi.fn().mockResolvedValue(response);
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(async (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
        return fn({
          asset: { create: mockTxAssetCreate, findUnique: vi.fn().mockResolvedValue(null) },
          assetHistory: { create: mockTxAssetHistoryCreate },
          formResponse: { upsert: mockTxResponseUpsert },
        });
      });

      const caller = appRouter.createCaller(ctx as never);
      await caller.formResponse.saveEquipment({
        requestId: REQUEST_ID,
        blockId: BLOCK_ID,
        type: "Laptop",
        brand: "Dell",
        model: "XPS 13",
      });

      expect(mockTxAssetCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            assignedToId: EMPLOYEE_ID,
            status: "ASSIGNED",
          }),
        })
      );
    });

    it("throws BAD_REQUEST when serial required but missing", async () => {
      const ctx = makeCtx();
      const request = { id: REQUEST_ID, employeeSite: "Site A" };
      const block = { id: BLOCK_ID, type: "EQUIPMENT" };
      const equipmentBlock = { requiresSerialNumber: true, requiresPurchasePrice: false };
      
      (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(request);
      (ctx.prisma.formBlock.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({ ...block, equipmentBlock });
      (ctx.prisma.formResponse.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      
      await expect(
        caller.formResponse.saveEquipment({
          requestId: REQUEST_ID,
          blockId: BLOCK_ID,
          type: "Laptop",
          brand: "Dell",
          model: "XPS 13",
          serialNumber: "", // Empty when required
        })
      ).rejects.toThrow(TRPCError);
    });
  });
});
