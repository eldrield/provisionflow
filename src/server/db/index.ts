import { PrismaClient } from "@prisma/client";

// Re-export Prisma-generated enum values and types for application use
// Using value export (not `export type`) so enums are available at runtime (e.g., Zod schemas, query filters)
export {
  RequestType,
  RequestStatus,
  Priority,
  TaskStatus,
  Role,
  AssetStatus,
  UnresolvedAssetStatus,
  EmployeeAssetType,
  CatalogItemType,
  FormBlockType,
  FormAnswerType,
} from "../../../generated/prisma";

// Singleton Prisma client to avoid exhausting connection pool in serverless/edge runtime
declare global {
   
  var prisma: PrismaClient | undefined;
}

function createClient(): PrismaClient {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });
}

// Lazy singleton – only instantiated on first access so test module mocks work correctly
let _db: PrismaClient | undefined;

export function getDb(): PrismaClient {
  if (_db) return _db;
  if (process.env.NODE_ENV === "production") {
    _db = createClient();
    return _db;
  }
  if (!global.prisma) {
    global.prisma = createClient();
  }
  _db = global.prisma;
  return _db;
}

// Backwards-compatible named export used by page.tsx and other non-test callers
export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    return (getDb() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export function getPrismaClient(_datasourceUrl?: string): PrismaClient {
  return db;
}
