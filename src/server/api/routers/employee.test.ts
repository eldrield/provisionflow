import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clbbbbbbbbbbbbbbbbbbbbbbbbbb";
const SUPERVISOR_ID = "clcccccccccccccccccccccccccc";
const TECH_ID = "cldddddddddddddddddddddddddd";
const HR_ID = "cleeeeeeeeeeeeeeeeeeeeeeeeee";
const EMP_ID_1 = "clfffffffffffffffffffffffff1";
const EMP_ID_2 = "clggggggggggggggggggggggggg2";
const ASSET_ID_1 = "clhhhhhhhhhhhhhhhhhhhhhhhhh1";
const DEPT_ID_1 = "cliiiiiiiiiiiiiiiiiiiiiiiii1";

function makeCtx(role = "ADMIN") {
  const userId = role === "SUPERVISOR" ? SUPERVISOR_ID
    : role === "TECHNICIAN" ? TECH_ID
    : role === "HR" ? HR_ID
    : ADMIN_ID;

  const mockPrisma = {
    employee: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    employeeAsset: {
      findFirst: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    asset: {
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    assetHistory: {
      createMany: vi.fn(),
    },
    department: {
      findFirst: vi.fn(),
    },
    userAccount: {
      findUnique: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn({
      employee: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      employeeAsset: {
        findFirst: vi.fn(),
        create: vi.fn(),
        createMany: vi.fn(),
        delete: vi.fn(),
        deleteMany: vi.fn(),
      },
      asset: {
        findFirst: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      assetHistory: {
        createMany: vi.fn(),
      },
      auditLog: { create: vi.fn() },
    })),
  };

  return {
    prisma: mockPrisma,
    session: {
      user: { id: userId, tenantId: TENANT_A, role, isBackupAdmin: false, permissions: {} },
    },
  };
}

const mockEmployee = {
  id: EMP_ID_1,
  firstName: "Alice",
  lastName: "Dupont",
  title: "Développeuse",
  email: "alice@example.com",
  site: "Paris",
  departmentId: DEPT_ID_1,
  startDate: new Date("2024-01-01"),
  notes: null,
  isActive: true,
  tenantId: TENANT_A,
  createdAt: new Date(),
  updatedAt: new Date(),
  department: { id: DEPT_ID_1, name: "IT" },
  employeeAssets: [],
};

describe("employeeRouter", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  describe("getAll", () => {
    it("returns employees ordered by lastName/firstName for tenant", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const mock = [mockEmployee];
      (ctx.prisma.employee.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(mock);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.employee.getAll();

      expect(ctx.prisma.employee.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId: TENANT_A }),
          orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        })
      );
      expect(result).toEqual(mock);
    });

    it("throws FORBIDDEN for HR role", async () => {
      const ctx = makeCtx("HR");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.employee.getAll()).rejects.toThrow(TRPCError);
    });
  });

  describe("create", () => {
    const createInput = {
      firstName: "Bob",
      lastName: "Martin",
      email: "bob@example.com",
      assets: [],
    };

    it("happy path — creates employee in transaction", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null); // no conflict
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const createdEmployee = { ...mockEmployee, id: EMP_ID_2, firstName: "Bob", lastName: "Martin" };
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
        async (fn: (tx: { employee: { create: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> }; employeeAsset: { createMany: ReturnType<typeof vi.fn> }; asset: { updateMany: ReturnType<typeof vi.fn> }; auditLog: { create: ReturnType<typeof vi.fn> } }) => Promise<unknown>) => {
          const txMock = {
            employee: { create: vi.fn().mockResolvedValue(createdEmployee), findMany: vi.fn() },
            employeeAsset: { createMany: vi.fn() },
            asset: { updateMany: vi.fn() },
            auditLog: { create: vi.fn() },
          };
          return fn(txMock);
        }
      );

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.employee.create(createInput);

      expect(result).toEqual(createdEmployee);
    });

    it("throws CONFLICT when email already taken in tenant", async () => {
      const ctx = makeCtx("SUPERVISOR");
      // No dept provided, but email conflict exists
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(mockEmployee);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.employee.create(createInput)).rejects.toThrow(TRPCError);
      const err = await caller.employee.create(createInput).catch((e: TRPCError) => e);
      expect((err as TRPCError).code).toBe("CONFLICT");
    });

    it("throws FORBIDDEN for HR role", async () => {
      const ctx = makeCtx("HR");
      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.employee.create(createInput)).rejects.toThrow(TRPCError);
    });
  });

  describe("update", () => {
    it("updates fields without touching EmployeeAsset records", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(mockEmployee);
      (ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({ id: DEPT_ID_1, name: "IT" });
      const updatedEmployee = { ...mockEmployee, title: "Architecte" };
      (ctx.prisma.employee.update as ReturnType<typeof vi.fn>).mockResolvedValue(updatedEmployee);

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.employee.update({ id: EMP_ID_1, title: "Architecte" });

      expect(result.title).toBe("Architecte");
      // employeeAsset should NOT have been touched
      expect(ctx.prisma.employeeAsset.createMany).not.toHaveBeenCalled();
      expect(ctx.prisma.employeeAsset.deleteMany).not.toHaveBeenCalled();
    });

    it("throws NOT_FOUND for cross-tenant employee", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.employee.update({ id: EMP_ID_1, title: "Test" })).rejects.toThrow(TRPCError);
      const err = await caller.employee.update({ id: EMP_ID_1, title: "Test" }).catch((e: TRPCError) => e);
      expect((err as TRPCError).code).toBe("NOT_FOUND");
    });
  });

  describe("addAsset", () => {
    const mockAsset = { id: ASSET_ID_1, tag: "PC-001", make: "Dell", model: "XPS", status: "AVAILABLE", tenantId: TENANT_A };

    it("creates EmployeeAsset record", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(mockEmployee);
      (ctx.prisma.asset.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(mockAsset);
      const returnedEmployee = { ...mockEmployee, employeeAssets: [{ employeeId: EMP_ID_1, assetId: ASSET_ID_1, assetType: "LAPTOP", asset: mockAsset }] };
      // mock $transaction
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(mockEmployee)  // first call for validation
        .mockResolvedValueOnce(returnedEmployee); // second call for return

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.employee.addAsset({ employeeId: EMP_ID_1, assetId: ASSET_ID_1, assetType: "LAPTOP" });

      expect(ctx.prisma.$transaction).toHaveBeenCalled();
      expect(result).toEqual(returnedEmployee);
    });

    it("throws NOT_FOUND when employee not in tenant", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.employee.addAsset({ employeeId: EMP_ID_1, assetId: ASSET_ID_1, assetType: "LAPTOP" })).rejects.toThrow(TRPCError);
    });
  });

  describe("removeAsset", () => {
    it("deletes EmployeeAsset record", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employeeAsset.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({ employeeId: EMP_ID_1, assetId: ASSET_ID_1 });
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(mockEmployee);

      const caller = appRouter.createCaller(ctx as never);
      await caller.employee.removeAsset({ employeeId: EMP_ID_1, assetId: ASSET_ID_1 });

      expect(ctx.prisma.$transaction).toHaveBeenCalled();
    });

    it("throws NOT_FOUND when record missing", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employeeAsset.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      await expect(caller.employee.removeAsset({ employeeId: EMP_ID_1, assetId: ASSET_ID_1 })).rejects.toThrow(TRPCError);
    });
  });

  describe("deactivate", () => {
    const employeeWithAssets = {
      ...mockEmployee,
      employeeAssets: [{
        employeeId: EMP_ID_1,
        assetId: ASSET_ID_1,
        assetType: "LAPTOP",
        asset: { id: ASSET_ID_1, tag: "PC-001", make: "Dell", model: "XPS", status: "AVAILABLE", notes: null },
      }],
    };

    it("happy path AVAILABLE — sets isActive false, deletes EmployeeAssets, updates asset to AVAILABLE, creates AssetHistory", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(employeeWithAssets);

      let capturedTx: Record<string, { update?: ReturnType<typeof vi.fn>; deleteMany?: ReturnType<typeof vi.fn>; create?: ReturnType<typeof vi.fn> }> = {};
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) => {
          capturedTx = {
            employee: { update: vi.fn() },
            employeeAsset: { deleteMany: vi.fn() },
            asset: { update: vi.fn() },
            assetHistory: { create: vi.fn() },
            auditLog: { create: vi.fn() },
          };
          return fn(capturedTx);
        }
      );

      const caller = appRouter.createCaller(ctx as never);
      const result = await caller.employee.deactivate({ employeeId: EMP_ID_1, assetAction: "AVAILABLE" });

      expect(result).toEqual({ success: true });
      expect(capturedTx.employee?.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { isActive: false } })
      );
      expect(capturedTx.asset?.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: "AVAILABLE" }) })
      );
      expect(capturedTx.assetHistory?.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: "UNASSIGNED_DEPARTURE" }) })
      );
    });

    it("happy path RETIRE — assets set to RETIRED, creates AssetHistory with MARKED_FOR_DELETION", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(employeeWithAssets);

      let capturedTx: Record<string, { update?: ReturnType<typeof vi.fn>; deleteMany?: ReturnType<typeof vi.fn>; create?: ReturnType<typeof vi.fn> }> = {};
      (ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) => {
          capturedTx = {
            employee: { update: vi.fn() },
            employeeAsset: { deleteMany: vi.fn() },
            asset: { update: vi.fn() },
            assetHistory: { create: vi.fn() },
            auditLog: { create: vi.fn() },
          };
          return fn(capturedTx);
        }
      );

      const caller = appRouter.createCaller(ctx as never);
      await caller.employee.deactivate({ employeeId: EMP_ID_1, assetAction: "RETIRE" });

      expect(capturedTx.asset?.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: "RETIRED" }) })
      );
      expect(capturedTx.assetHistory?.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: "MARKED_FOR_DELETION" }) })
      );
    });

    it("throws FORBIDDEN for TECHNICIAN role", async () => {
      const ctx = makeCtx("TECHNICIAN");
      const caller = appRouter.createCaller(ctx as never);
      await expect(
        caller.employee.deactivate({ employeeId: EMP_ID_1, assetAction: "AVAILABLE" })
      ).rejects.toThrow(TRPCError);
    });

    it("throws NOT_FOUND for cross-tenant employee", async () => {
      const ctx = makeCtx("SUPERVISOR");
      (ctx.prisma.employee.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const caller = appRouter.createCaller(ctx as never);
      const err = await caller.employee.deactivate({ employeeId: EMP_ID_1, assetAction: "AVAILABLE" }).catch((e: TRPCError) => e);
      expect((err as TRPCError).code).toBe("NOT_FOUND");
    });
  });
});
