import { vi } from "vitest";

import type { createTRPCContext } from "~/server/api/trpc";

type Context = Awaited<ReturnType<typeof createTRPCContext>>;

export function createMockContext(overrides: Partial<Context> = {}) {
  return {
    prisma: {
      request: {
        findUnique: vi.fn(),
        update: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
      },
      taskItem: {
        findMany: vi.fn(),
        create: vi.fn(),
        createMany: vi.fn(),
        update: vi.fn(),
      },
      userAccount: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
      $transaction: vi.fn(),
    },
    session: {
      user: {
        id: "test-user-id",
        role: "TECHNICIAN",
        name: "Test User",
      },
    },
    headers: new Headers(),
    ...overrides,
  };
}
