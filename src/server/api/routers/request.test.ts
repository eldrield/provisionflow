import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { RequestType } from "~/server/db";

// Extract the task templates from the request router for testing
const TASK_TEMPLATES = {
  [RequestType.ONBOARDING]: [
    { title: "Création du compte utilisateur", description: "Créer le compte Active Directory et l'adresse email" },
    { title: "Installation des logiciels", description: "Installer la suite Office, les navigateurs web et les outils de communication" },
    { title: "Configuration du matériel", description: "Configurer l'ordinateur portable, les moniteurs et les périphériques" },
    { title: "Configuration des périphériques", description: "Connecter et configurer imprimante, téléphone et autres équipements" },
    { title: "Configuration du badge", description: "Générer et configurer le badge d'accès" },
  ],
  [RequestType.DEPARTURE]: [
    { title: "Désactivation du compte", description: "Désactiver le compte Active Directory et l'adresse email" },
    { title: "Révocation des logiciels", description: "Révoquer les licences logicielles et l'accès aux applications" },
    { title: "Retour du matériel", description: "Récupérer l'ordinateur portable, les moniteurs et les périphériques" },
    { title: "Désactivation du badge", description: "Désactiver le badge d'accès et récupérer l'équipement" },
  ],
} as const;

vi.mock("~/lib/notifications", () => ({
  dispatch: vi.fn().mockResolvedValue(undefined),
}));

const mockPrisma = {
  userAccount: {
    findUnique: vi.fn(),
  },
  request: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  taskItem: {
    createMany: vi.fn(),
  },
  department: {
    findFirst: vi.fn(),
  },
  taskTemplate: {
    findMany: vi.fn(),
  },
  auditLog: {
    create: vi.fn().mockResolvedValue({}),
  },
  $transaction: vi.fn(),
};

describe("Task Templates", () => {
  describe("ONBOARDING request type", () => {
    it("should have exactly 5 tasks", () => {
      expect(TASK_TEMPLATES[RequestType.ONBOARDING]).toHaveLength(5);
    });

    it("should have tasks in the correct order", () => {
      const tasks = TASK_TEMPLATES[RequestType.ONBOARDING];
      expect(tasks[0].title).toBe("Création du compte utilisateur");
      expect(tasks[1].title).toBe("Installation des logiciels");
      expect(tasks[2].title).toBe("Configuration du matériel");
      expect(tasks[3].title).toBe("Configuration des périphériques");
      expect(tasks[4].title).toBe("Configuration du badge");
    });

    it("should have all required fields", () => {
      const tasks = TASK_TEMPLATES[RequestType.ONBOARDING];
      tasks.forEach((task) => {
        expect(task).toHaveProperty("title");
        expect(task).toHaveProperty("description");
        expect(typeof task.title).toBe("string");
        expect(typeof task.description).toBe("string");
        expect(task.title.length).toBeGreaterThan(0);
        expect(task.description.length).toBeGreaterThan(0);
      });
    });
  });

  describe("DEPARTURE request type", () => {
    it("should have exactly 4 tasks", () => {
      expect(TASK_TEMPLATES[RequestType.DEPARTURE]).toHaveLength(4);
    });

    it("should have tasks in the correct order", () => {
      const tasks = TASK_TEMPLATES[RequestType.DEPARTURE];
      expect(tasks[0].title).toBe("Désactivation du compte");
      expect(tasks[1].title).toBe("Révocation des logiciels");
      expect(tasks[2].title).toBe("Retour du matériel");
      expect(tasks[3].title).toBe("Désactivation du badge");
    });

    it("should have all required fields", () => {
      const tasks = TASK_TEMPLATES[RequestType.DEPARTURE];
      tasks.forEach((task) => {
        expect(task).toHaveProperty("title");
        expect(task).toHaveProperty("description");
        expect(typeof task.title).toBe("string");
        expect(typeof task.description).toBe("string");
        expect(task.title.length).toBeGreaterThan(0);
        expect(task.description.length).toBeGreaterThan(0);
      });
    });
  });

  describe("Task generation logic", () => {
    it("should generate tasks with correct structure for database insertion", () => {
      const requestId = "test-request-id";
      const onboardingTasks = TASK_TEMPLATES[RequestType.ONBOARDING].map((task, index) => ({
        requestId,
        title: task.title,
        description: task.description,
        order: index + 1,
        status: "PENDING" as const,
      }));

      expect(onboardingTasks).toHaveLength(5);
      expect(onboardingTasks[0]?.order).toBe(1);
      expect(onboardingTasks[4]?.order).toBe(5);
      expect(onboardingTasks.every((task) => task.requestId === requestId)).toBe(true);
      expect(onboardingTasks.every((task) => task.status === "PENDING")).toBe(true);
    });
  });
});

const HR_USER_ID = "clhruserrrrrrrrrrrrrrrrrrrrr";
const TENANT_ID_1 = "cltenant11111111111111111111";

describe("request.list procedure", () => {
  const mockPrisma = {
    request: {
      findMany: vi.fn(),
    },
  };

  const mockCtx = {
    headers: new Headers(),
    session: {
      user: {
        id: HR_USER_ID,
        role: "HR" as const,
        name: "HR User",
        tenantId: TENANT_ID_1,
        permissions: {},
        isBackupAdmin: false,
      },
      expires: "2025-01-01T00:00:00.000Z",
    },
    prisma: mockPrisma,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should call findMany with correct parameters", async () => {
    const REQUEST_ID_1 = "clrequest11111111111111111111";
    const mockRequests = [
      {
        id: REQUEST_ID_1,
        createdById: HR_USER_ID,
        employeeName: "John Doe",
        type: "ONBOARDING",
        status: "PENDING",
        priority: "STANDARD",
        createdAt: new Date("2026-03-15"),
        updatedAt: new Date("2026-03-15"),
        _count: { tasks: 5 },
        tasks: [
          { status: "PENDING" },
          { status: "PENDING" },
          { status: "COMPLETE" },
          { status: "PENDING" },
          { status: "PENDING" },
        ],
      },
    ];

    mockPrisma.request.findMany.mockResolvedValue(mockRequests);

    // Import and call the actual procedure
    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockCtx);
    const result = await caller.list();

    // Verify the correct parameters were passed
    expect(mockPrisma.request.findMany).toHaveBeenCalledWith({
      where: { createdById: HR_USER_ID },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { tasks: true } },
        tasks: { select: { status: true } },
      },
    });

    // Verify the result matches what Prisma returned
    expect(result).toEqual(mockRequests);
  });

  it("should include tasks array with status objects", async () => {
    const REQUEST_ID_1 = "clrequest11111111111111111111";
    const mockRequests = [
      {
        id: REQUEST_ID_1,
        createdById: HR_USER_ID,
        _count: { tasks: 3 },
        tasks: [
          { status: "PENDING" },
          { status: "COMPLETE" },
          { status: "PENDING" },
        ],
      },
    ];

    mockPrisma.request.findMany.mockResolvedValue(mockRequests);

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockCtx);
    const result = await caller.list();

    expect(mockPrisma.request.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          tasks: { select: { status: true } },
        }),
      })
    );

    expect(result[0]?.tasks).toEqual([
      { status: "PENDING" },
      { status: "COMPLETE" },
      { status: "PENDING" },
    ]);
  });

  it("should include _count.tasks with total task count", async () => {
    const REQUEST_ID_1 = "clrequest11111111111111111111";
    const mockRequests = [
      {
        id: REQUEST_ID_1,
        createdById: HR_USER_ID,
        _count: { tasks: 5 },
        tasks: [],
      },
    ];

    mockPrisma.request.findMany.mockResolvedValue(mockRequests);

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockCtx);
    const result = await caller.list();

    expect(mockPrisma.request.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          _count: { select: { tasks: true } },
        }),
      })
    );

    expect(result[0]?._count.tasks).toBe(5);
  });

  it("should return results ordered by createdAt descending", async () => {
    mockPrisma.request.findMany.mockResolvedValue([]);

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockCtx);
    await caller.list();

    expect(mockPrisma.request.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: "desc" },
      })
    );
  });
});

// Shared helper — mirrors the actual computeEffectiveStatus in RequestListPanel.tsx
function computeEffectiveStatus(req: { status: string; dueDate: Date | null }): string {
  if (
    req.status !== "COMPLETE" &&
    req.dueDate &&
    new Date(req.dueDate) < new Date()
  ) {
    return "OVERDUE";
  }
  return req.status;
}

describe("Overdue Detection Logic", () => {
  it("should detect overdue request when dueDate is in the past and status is not COMPLETE", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 5);
    expect(computeEffectiveStatus({ status: "PENDING", dueDate: pastDate })).toBe("OVERDUE");
  });

  it("should not detect overdue when status is COMPLETE regardless of dueDate", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 5);
    expect(computeEffectiveStatus({ status: "COMPLETE", dueDate: pastDate })).toBe("COMPLETE");
  });

  it("should not detect overdue when dueDate is in the future", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);
    expect(computeEffectiveStatus({ status: "PENDING", dueDate: futureDate })).toBe("PENDING");
  });

  it("should not detect overdue when dueDate is null", () => {
    expect(computeEffectiveStatus({ status: "PENDING", dueDate: null })).toBe("PENDING");
  });
});

describe("Manager Procedures", () => {
  const MANAGER_CTX_ID = "clmmmmmmmmmmmmmmmmmmmmmmmmmm";
  const TENANT_ID = "cltttttttttttttttttttttttttt";
  const REQUEST_ID = "clrrrrrrrrrrrrrrrrrrrrrrrrrr";

  function makeManagerCtx() {
    return {
      headers: new Headers(),
      session: {
        user: {
          id: MANAGER_CTX_ID,
          role: "MANAGER" as const,
          name: "Manager User",
          tenantId: TENANT_ID,
          permissions: {},
          isBackupAdmin: false,
        },
        expires: "2025-01-01T00:00:00.000Z",
      },
      prisma: mockPrisma,
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getByDepartment", () => {
    it("returns requests filtered to manager's department", async () => {
      const ctx = makeManagerCtx();
      mockPrisma.userAccount.findUnique.mockResolvedValue({ department: "Informatique" });
      const mockRequests = [
        {
          id: REQUEST_ID,
          employeeName: "John Doe",
          employeeDepartment: "Informatique",
          type: "ONBOARDING",
          status: "PENDING",
          createdAt: new Date(),
          _count: { tasks: 5 },
          tasks: [{ status: "PENDING" }],
          assignedTechnician: { id: "clmmmmmmmmmmmmmmmmmmmmmmmmmm", username: "tech1" },
        },
      ];
      mockPrisma.request.findMany.mockResolvedValue(mockRequests);

      const { requestRouter } = await import("./request");
      const caller = requestRouter.createCaller(ctx);
      const result = await caller.getByDepartment();

      expect(mockPrisma.userAccount.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: MANAGER_CTX_ID } })
      );
      expect(mockPrisma.request.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ employeeDepartment: "Informatique" }),
        })
      );
      expect(result).toEqual(mockRequests);
    });

    it("returns empty array when manager has no department assigned", async () => {
      const ctx = makeManagerCtx();
      mockPrisma.userAccount.findUnique.mockResolvedValue({ department: null });

      const { requestRouter } = await import("./request");
      const caller = requestRouter.createCaller(ctx);
      const result = await caller.getByDepartment();

      expect(result).toEqual([]);
      expect(mockPrisma.request.findMany).not.toHaveBeenCalled();
    });
  });

  describe("getByIdReadOnly", () => {
    it("returns request with full details for manager in same department", async () => {
      const ctx = makeManagerCtx();
      mockPrisma.userAccount.findUnique.mockResolvedValue({ department: "Informatique" });
      const mockRequest = {
        id: REQUEST_ID,
        employeeName: "John Doe",
        employeeDepartment: "Informatique",
        type: "ONBOARDING",
        status: "PENDING",
        createdAt: new Date(),
        dueDate: new Date("2026-03-25"),
        assignedTechnician: { id: "clmmmmmmmmmmmmmmmmmmmmmmmmmm", username: "tech1" },
        createdBy: { id: "clhhhhhhhhhhhhhhhhhhhhhhhhhh", username: "hr1", tenantId: TENANT_ID },
        tasks: [
          { id: "cltask1111111111111111111111", title: "Task 1", status: "COMPLETE", completedAt: new Date() },
        ],
        _count: { tasks: 1 },
        questionnaireTokens: [],
      };
      mockPrisma.request.findUnique.mockResolvedValue(mockRequest);

      const { requestRouter } = await import("./request");
      const caller = requestRouter.createCaller(ctx);
      const result = await caller.getByIdReadOnly({ id: REQUEST_ID });

      expect(result).toEqual(mockRequest);
    });

    it("throws NOT_FOUND for non-existent request", async () => {
      const ctx = makeManagerCtx();
      mockPrisma.userAccount.findUnique.mockResolvedValue({ department: "Informatique" });
      mockPrisma.request.findUnique.mockResolvedValue(null);

      const { requestRouter } = await import("./request");
      const caller = requestRouter.createCaller(ctx);
      await expect(caller.getByIdReadOnly({ id: REQUEST_ID })).rejects.toThrow(TRPCError);
    });

    it("throws FORBIDDEN when request department differs from manager's department", async () => {
      const ctx = makeManagerCtx();
      mockPrisma.userAccount.findUnique.mockResolvedValue({ department: "Informatique" });
      mockPrisma.request.findUnique.mockResolvedValue({
        id: REQUEST_ID,
        employeeDepartment: "RH",
        createdBy: { id: "clhhhhhhhhhhhhhhhhhhhhhhhhhh", username: "hr1", tenantId: TENANT_ID },
        tasks: [],
        _count: { tasks: 0 },
        questionnaireTokens: [],
      });

      const { requestRouter } = await import("./request");
      const caller = requestRouter.createCaller(ctx);
      await expect(caller.getByIdReadOnly({ id: REQUEST_ID })).rejects.toThrow(TRPCError);
    });
  });
});

describe("request.create procedure", () => {
  const mockPrisma = {
    request: {
      create: vi.fn(),
    },
    taskItem: {
      createMany: vi.fn(),
    },
    department: {
      findFirst: vi.fn(),
    },
    taskTemplate: {
      findMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn().mockResolvedValue({}),
    },
    $transaction: vi.fn(),
  };

  const CREATE_HR_USER_ID = "clhrcreaterrrrrrrrrrrrrrrrrr";
  const CREATE_TENANT_ID = "cltenantcreate11111111111111";

  const mockCtx = {
    headers: new Headers(),
    session: {
      user: {
        id: CREATE_HR_USER_ID,
        role: "HR" as const,
        name: "HR User",
        tenantId: CREATE_TENANT_ID,
        permissions: {},
        isBackupAdmin: false,
      },
      expires: "2025-01-01T00:00:00.000Z",
    },
    prisma: mockPrisma,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should create request with audit log entry", async () => {
    const CREATED_REQUEST_ID = "clreqcreated1111111111111111";
    const input = {
      employeeName: "John Doe",
      employeeDepartment: "IT",
      employeeSite: "Montréal",
      type: "ONBOARDING" as const,
      priority: "STANDARD" as const,
      dueDate: "2026-03-25T00:00:00.000Z",
    };

    const createdRequest = {
      id: CREATED_REQUEST_ID,
      ...input,
      status: "PENDING",
      createdById: CREATE_HR_USER_ID,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // H2 fix: mock outer department.findFirst to return null (active dept / no record)
    // so the AC4 validation passes, and assert it was called with correct tenantId
    (mockPrisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    // Mock the transaction
    mockPrisma.$transaction.mockImplementation(async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
      const mockTx = {
        request: {
          create: vi.fn().mockResolvedValue(createdRequest),
        },
        taskItem: {
          createMany: vi.fn().mockResolvedValue({ count: 5 }),
        },
        department: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
        taskTemplate: {
          findMany: vi.fn().mockResolvedValue([]),
        },
      };

      return await callback(mockTx as unknown as Record<string, unknown>);
    });

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockCtx);
    const result = await caller.create(input);

    expect(result).toEqual(createdRequest);

    // H2: verify the AC4 department validation was called with correct tenantId scoping
    expect(mockPrisma.department.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: CREATE_TENANT_ID }),
      }),
    );

    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: "REQUEST_CREATED",
        targetType: "Request",
        targetId: CREATED_REQUEST_ID,
        tenantId: CREATE_TENANT_ID,
        performedById: CREATE_HR_USER_ID,
        metadata: {
          type: "ONBOARDING",
          employeeName: "John Doe",
        },
      }),
    });
  });

  it("should create request with departmentId and formId", async () => {
    const CREATED_REQUEST_ID = "clreqcreated2222222222222222";
    const DEPT_ID = "cldeptttttttttttttttttttttttt";
    const FORM_ID = "clformmmmmmmmmmmmmmmmmmmmmmmm";
    const input = {
      employeeName: "Jane Smith",
      employeeDepartment: "HR",
      employeeSite: "Québec",
      type: "DEPARTURE" as const,
      priority: "URGENT" as const,
      dueDate: "2026-04-01T00:00:00.000Z",
      departmentId: DEPT_ID,
      formId: FORM_ID,
    };

    const createdRequest = {
      id: CREATED_REQUEST_ID,
      ...input,
      status: "PENDING",
      createdById: CREATE_HR_USER_ID,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Mock the transaction
    mockPrisma.$transaction.mockImplementation(async (callback: (tx: Record<string, unknown>) => Promise<unknown>) => {
      const mockTx2 = {
        request: {
          create: vi.fn().mockResolvedValue(createdRequest),
        },
        taskItem: {
          createMany: vi.fn().mockResolvedValue({ count: 4 }),
        },
        department: {
          findFirst: vi.fn().mockResolvedValue(null), // No department-specific templates
        },
        taskTemplate: {
          findMany: vi.fn().mockResolvedValue([]), // No templates found
        },
      };

      return await callback(mockTx2 as unknown as Record<string, unknown>);
    });

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockCtx);
    const result = await caller.create(input);

    expect(result).toEqual(createdRequest);

    // Verify the request.create was called with departmentId and formId
    expect(mockPrisma.$transaction).toHaveBeenCalled();
    const transactionCallback = mockPrisma.$transaction.mock.calls[0][0];
    
    // Verify the created request includes the new fields
    const tx = {
      request: {
        create: vi.fn().mockResolvedValue(createdRequest),
      },
      taskItem: {
        createMany: vi.fn().mockResolvedValue({ count: 4 }),
      },
      department: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      taskTemplate: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };

    await transactionCallback(tx as typeof tx);
    expect(tx.request.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          departmentId: DEPT_ID,
          formId: FORM_ID,
        }),
      }),
    );
  });

  it("throws BAD_REQUEST when department is inactive", async () => {
    const input = {
      employeeName: "Jane Doe",
      employeeDepartment: "IT",
      employeeSite: "Montréal",
      type: "ONBOARDING" as const,
      priority: "STANDARD" as const,
    };

    // Mock outer department.findFirst (before transaction) to return inactive department
    (mockPrisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
      isActive: false,
    });

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockCtx);
    
    await expect(caller.create(input)).rejects.toThrow(TRPCError);
    
    // Verify the department lookup was called with correct parameters
    expect(mockPrisma.department.findFirst).toHaveBeenCalledWith({
      where: {
        name: "IT",
        tenantId: CREATE_TENANT_ID,
      },
      select: { isActive: true },
    });
  });
});

describe("request.createDraft procedure", () => {
  const DRAFT_HR_USER_ID = "clhrdraftttttttttttttttttttt";
  const DRAFT_TENANT_ID  = "cltenantdraft111111111111111";
  const DRAFT_DEPT_ID    = "cldraftdeptttttttttttttttttt";
  const DRAFT_FORM_ID    = "cldraftformmmmmmmmmmmmmmmmmm";
  const DRAFT_REQ_ID     = "cldrftreqqqqqqqqqqqqqqqqqqqq";

  const mockDraftPrisma = {
    department: { findFirst: vi.fn() },
    form: { findFirst: vi.fn() },
    request: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    taskItem: { createMany: vi.fn() },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
  };

  const mockDraftCtx = {
    headers: new Headers(),
    session: {
      user: {
        id: DRAFT_HR_USER_ID,
        role: "HR" as const,
        name: "HR Draft User",
        tenantId: DRAFT_TENANT_ID,
        permissions: {},
        isBackupAdmin: false,
      },
      expires: "2025-01-01T00:00:00.000Z",
    },
    prisma: mockDraftPrisma,
  };

  beforeEach(() => { vi.clearAllMocks(); });

  it("creates a draft request with placeholder fields and returns id", async () => {
    mockDraftPrisma.department.findFirst.mockResolvedValue({
      id: DRAFT_DEPT_ID,
      name: "Informatique",
      tenantId: DRAFT_TENANT_ID,
    });
    mockDraftPrisma.form.findFirst.mockResolvedValue({
      id: DRAFT_FORM_ID,
      name: "Formulaire onboarding",
      isActive: true,
    });
    mockDraftPrisma.request.create.mockResolvedValue({ id: DRAFT_REQ_ID });

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockDraftCtx);
    const result = await caller.createDraft({
      departmentId: DRAFT_DEPT_ID,
      formId: DRAFT_FORM_ID,
    });

    expect(result).toEqual({ id: DRAFT_REQ_ID });
    expect(mockDraftPrisma.request.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          departmentId: DRAFT_DEPT_ID,
          formId: DRAFT_FORM_ID,
          createdById: DRAFT_HR_USER_ID,
          employeeName: "__draft__",
          employeeSite: "__draft__",
        }),
      })
    );
  });

  it("throws NOT_FOUND when department does not belong to tenant", async () => {
    mockDraftPrisma.department.findFirst.mockResolvedValue(null);

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockDraftCtx);
    await expect(
      caller.createDraft({ departmentId: DRAFT_DEPT_ID, formId: DRAFT_FORM_ID })
    ).rejects.toThrow(TRPCError);
  });

  it("throws NOT_FOUND when form is inactive or missing", async () => {
    mockDraftPrisma.department.findFirst.mockResolvedValue({
      id: DRAFT_DEPT_ID,
      name: "Informatique",
    });
    mockDraftPrisma.form.findFirst.mockResolvedValue(null);

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockDraftCtx);
    await expect(
      caller.createDraft({ departmentId: DRAFT_DEPT_ID, formId: DRAFT_FORM_ID })
    ).rejects.toThrow(TRPCError);
  });

  it("throws FORBIDDEN for TECHNICIAN role", async () => {
    const techCtx = {
      ...mockDraftCtx,
      session: {
        ...mockDraftCtx.session,
        user: { ...mockDraftCtx.session.user, role: "TECHNICIAN" as const },
      },
    };
    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(techCtx);
    await expect(
      caller.createDraft({ departmentId: DRAFT_DEPT_ID, formId: DRAFT_FORM_ID })
    ).rejects.toThrow(TRPCError);
  });
});

describe("request.finalizeDraft procedure", () => {
  const FIN_HR_USER_ID  = "clhrfinalizeeeeeeeeeeeeeeeee";
  const FIN_TENANT_ID   = "cltenantfinalize111111111111";
  const FIN_DRAFT_ID    = "clfinaldraftrrrrrrrrrrrrrrrr";

  const mockFinPrisma = {
    request: { findFirst: vi.fn(), update: vi.fn() },
    taskItem: { createMany: vi.fn() },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
  };

  const mockFinCtx = {
    headers: new Headers(),
    session: {
      user: {
        id: FIN_HR_USER_ID,
        role: "HR" as const,
        name: "HR Finalize User",
        tenantId: FIN_TENANT_ID,
        permissions: {},
        isBackupAdmin: false,
      },
      expires: "2025-01-01T00:00:00.000Z",
    },
    prisma: mockFinPrisma,
  };

  beforeEach(() => { vi.clearAllMocks(); });

  it("updates draft with employee fields and generates tasks", async () => {
    const mockDraft = {
      id: FIN_DRAFT_ID,
      createdById: FIN_HR_USER_ID,
      type: "ONBOARDING",
    };
    const mockUpdated = {
      id: FIN_DRAFT_ID,
      employeeName: "Alice Martin",
      employeeSite: "Paris",
      type: "ONBOARDING",
      priority: "STANDARD",
      dueDate: null,
      assignedTechnicianId: null,
      createdById: FIN_HR_USER_ID,
      employeeDepartment: "Informatique",
    };
    mockFinPrisma.request.findFirst.mockResolvedValue(mockDraft);
    mockFinPrisma.request.update.mockResolvedValue(mockUpdated);
    mockFinPrisma.taskItem.createMany.mockResolvedValue({ count: 5 });

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockFinCtx);
    const result = await caller.finalizeDraft({
      draftId: FIN_DRAFT_ID,
      employeeName: "Alice Martin",
      employeeSite: "Paris",
      type: "ONBOARDING" as const,
      priority: "STANDARD" as const,
    });

    expect(result).toEqual(mockUpdated);
    expect(mockFinPrisma.request.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: FIN_DRAFT_ID },
        data: expect.objectContaining({
          employeeName: "Alice Martin",
          employeeSite: "Paris",
          type: "ONBOARDING",
        }),
      })
    );
    expect(mockFinPrisma.taskItem.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ requestId: FIN_DRAFT_ID }),
        ]),
      })
    );
    expect(mockFinPrisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "REQUEST_CREATED",
          targetId: FIN_DRAFT_ID,
        }),
      })
    );
  });

  it("throws NOT_FOUND when draft does not belong to caller", async () => {
    mockFinPrisma.request.findFirst.mockResolvedValue(null);

    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(mockFinCtx);
    await expect(
      caller.finalizeDraft({
        draftId: FIN_DRAFT_ID,
        employeeName: "Alice Martin",
        employeeSite: "Paris",
        type: "ONBOARDING" as const,
        priority: "STANDARD" as const,
      })
    ).rejects.toThrow(TRPCError);
  });

  it("throws FORBIDDEN for TECHNICIAN role", async () => {
    const techCtx = {
      ...mockFinCtx,
      session: {
        ...mockFinCtx.session,
        user: { ...mockFinCtx.session.user, role: "TECHNICIAN" as const },
      },
    };
    const { requestRouter } = await import("./request");
    const caller = requestRouter.createCaller(techCtx);
    await expect(
      caller.finalizeDraft({
        draftId: FIN_DRAFT_ID,
        employeeName: "Alice Martin",
        employeeSite: "Paris",
        type: "ONBOARDING" as const,
        priority: "STANDARD" as const,
      })
    ).rejects.toThrow(TRPCError);
  });
});
