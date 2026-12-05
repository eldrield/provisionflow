# Story 1.4: Role-Based Access Control via tRPC Wrappers

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a developer,
I want all tRPC procedures protected by role-appropriate wrappers defined in a single file,
so that unauthorized API access is impossible at the application layer regardless of UI state.

## Acceptance Criteria

1. **Given** `src/lib/auth/rbac.ts`, **When** defined, **Then** it exports exactly these 7 wrappers: `publicProcedure`, `protectedProcedure`, `technicianProcedure`, `supervisorProcedure`, `hrProcedure`, `managerProcedure`, `adminProcedure` — no role checks exist anywhere else in the codebase.

2. **Given** a user with role `HR` calls a `technicianProcedure`, **When** the request reaches the tRPC handler, **Then** a `FORBIDDEN` TRPCError is thrown with a French user-facing message before any procedure logic executes.

3. **Given** a user with role `ADMIN` calls any procedure wrapper, **When** the request is processed, **Then** access is granted (Admin bypasses all role restrictions).

4. **Given** a `supervisorProcedure`, **When** called by a user with role `SUPERVISOR` or `ADMIN`, **Then** it executes; when called by `TECHNICIAN`, `HR`, or `MANAGER`, a `FORBIDDEN` error is returned.

5. **Given** `technicianProcedure`, **When** called by a user with role `TECHNICIAN`, `SUPERVISOR`, or `ADMIN`, **Then** it executes successfully.

## Tasks / Subtasks

- [x] Task 1: Create `src/lib/auth/rbac.ts` — all 7 tRPC role procedure wrappers (AC: 1, 2, 3, 4, 5)
  - [x] Subtask 1.1: Import `Role` **type** from `~/generated/prisma` using `import { type Role }` — type-only import, no runtime Prisma dependency in this file
  - [x] Subtask 1.2: Import `protectedProcedure` and `publicProcedure` from `~/server/api/trpc` — do NOT re-define them; wrap them
  - [x] Subtask 1.3: Define role permission map: `ALLOWED_ROLES` per wrapper (see Dev Notes for exact matrix)
  - [x] Subtask 1.4: Implement `technicianProcedure` — allows `TECHNICIAN | SUPERVISOR | ADMIN`
  - [x] Subtask 1.5: Implement `supervisorProcedure` — allows `SUPERVISOR | ADMIN`
  - [x] Subtask 1.6: Implement `hrProcedure` — allows `HR | ADMIN`
  - [x] Subtask 1.7: Implement `managerProcedure` — allows `MANAGER | ADMIN`
  - [x] Subtask 1.8: Implement `adminProcedure` — allows `ADMIN` only
  - [x] Subtask 1.9: Re-export `publicProcedure` and `protectedProcedure` from this file (convenience re-exports — single import surface for all 7 wrappers)
  - [x] Subtask 1.10: Every forbidden throw must include a French user-facing `message` string
- [x] Task 2: Update `src/server/api/trpc.ts` — remove role-wrapper exports, keep only infrastructure (AC: 1)
  - [x] Subtask 2.1: Verify `publicProcedure` and `protectedProcedure` remain in `trpc.ts` (they are used by `rbac.ts` as base — do NOT remove them from `trpc.ts`)
  - [x] Subtask 2.2: Confirm `timingMiddleware` still applies to all procedures via the base procedures in `trpc.ts`
- [x] Task 3: Clean up T3 boilerplate router if still present (AC: 1)
  - [x] Subtask 3.1: Run `ls src/server/api/routers/` — if `post.ts` exists, delete it (T3 boilerplate; may already be deleted in Story 1.3)
  - [x] Subtask 3.2: Open `src/server/api/root.ts` — if it still imports `postRouter`, remove the import and the router entry from `appRouter`
  - [x] Subtask 3.3: Ensure `src/server/api/root.ts` compiles cleanly after any deletion
- [x] Task 4: Write co-located unit tests `src/lib/auth/rbac.test.ts` (AC: 1, 2, 3, 4, 5)
  - [x] Subtask 4.1: Check `package.json` — if `vitest` not in `devDependencies`, run: `pnpm add -D vitest @vitest/coverage-v8`
  - [x] Subtask 4.2: Check repo root — if `vitest.config.ts` absent, create it (see Vitest Configuration section below)
  - [x] Subtask 4.2b: Add `"test": "vitest run"` and `"test:watch": "vitest"` to `scripts` in `package.json` if absent
  - [x] Subtask 4.3: Test each wrapper: for every role, assert allowed roles return `next()` and forbidden roles throw `TRPCError({ code: 'FORBIDDEN' })`
  - [x] Subtask 4.4: Test Admin bypass: all wrappers must pass when `role === 'ADMIN'`
  - [x] Subtask 4.5: Verify French message present in all FORBIDDEN errors
- [x] Task 5: Verify AC compliance (AC: 1–5)
  - [x] Subtask 5.1: Grep codebase — zero occurrences of inline role checks (`ctx.session.user.role ===` or similar) outside `src/lib/auth/rbac.ts`
  - [x] Subtask 5.2: `pnpm typecheck` → 0 errors
  - [x] Subtask 5.3: `pnpm lint` → 0 errors
  - [x] Subtask 5.4: Run `pnpm test` (Vitest) — all rbac.test.ts assertions pass

## Dev Notes

### Critical Scope Guardrails — Do NOT Implement in This Story

| Out-of-scope item                                                                                    | Assigned story |
| ---------------------------------------------------------------------------------------------------- | -------------- |
| `UserPermission` model and per-user permission override checking                                     | Story 1.5      |
| `isBackupAdmin` admin elevation logic                                                                | Story 1.5      |
| `SidebarNav`, `(app)/layout.tsx` app shell and role-scoped nav                                       | Story 1.6      |
| `AuditLog` model and `lib/audit/logger.ts`                                                           | Story 6.1      |
| Any actual tRPC router/procedure that uses these wrappers (beyond the boilerplate cleanup in Task 3) | Epic 2+        |

The `permissions` field already exists in the JWT session as `{}` (empty object, set by Story 1.3). **Do NOT add permission-based checks in this story** — that is Story 1.5.

---

### Role Permission Matrix (Exact — must match ACs)

| Wrapper               | ADMIN       | SUPERVISOR | TECHNICIAN | HR  | MANAGER |
| --------------------- | ----------- | ---------- | ---------- | --- | ------- |
| `publicProcedure`     | ✅ (anyone) | ✅         | ✅         | ✅  | ✅      |
| `protectedProcedure`  | ✅          | ✅         | ✅         | ✅  | ✅      |
| `technicianProcedure` | ✅          | ✅         | ✅         | ❌  | ❌      |
| `supervisorProcedure` | ✅          | ✅         | ❌         | ❌  | ❌      |
| `hrProcedure`         | ✅          | ❌         | ❌         | ✅  | ❌      |
| `managerProcedure`    | ✅          | ❌         | ❌         | ❌  | ✅      |
| `adminProcedure`      | ✅          | ❌         | ❌         | ❌  | ❌      |

---

### Implementation Reference

```typescript
// src/lib/auth/rbac.ts
import { TRPCError } from "@trpc/server";
import { type Role } from "~/generated/prisma";
import { publicProcedure, protectedProcedure } from "~/server/api/trpc";

const makeRoleProcedure = (allowedRoles: Role[]) =>
  protectedProcedure.use(({ ctx, next }) => {
    const role = ctx.session.user.role as Role;
    if (!allowedRoles.includes(role)) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message:
          "Vous n'avez pas les permissions nécessaires pour cette action.",
      });
    }
    return next({ ctx });
  });

export { publicProcedure, protectedProcedure };

export const technicianProcedure = makeRoleProcedure([
  "TECHNICIAN",
  "SUPERVISOR",
  "ADMIN",
]);
export const supervisorProcedure = makeRoleProcedure(["SUPERVISOR", "ADMIN"]);
export const hrProcedure = makeRoleProcedure(["HR", "ADMIN"]);
export const managerProcedure = makeRoleProcedure(["MANAGER", "ADMIN"]);
export const adminProcedure = makeRoleProcedure(["ADMIN"]);
```

> **Why `~/generated/prisma` and NOT `@prisma/client`?** Story 1.1 configured Prisma to output the generated client to `generated/prisma/` (custom output path). `next.config.js` adds a `resolveAlias` for `@prisma/client → ./generated/prisma` for webpack/turbopack, but TypeScript imports in `src/` files should use `~/generated/prisma` directly to avoid confusion. See `prisma/schema.prisma` line 5: `output = "../generated/prisma"`. Use `import { type Role }` (type-only) — no Prisma runtime code is needed in `rbac.ts`.

> **`ctx.session.user.role` type and cast safety:** Story 1.3 augmented `next-auth` types in `src/types/next-auth.d.ts` — `role` is typed as `"ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER"`. The NextAuth JWT is cryptographically signed (`AUTH_SECRET`) — the role value is trusted and cannot be tampered with client-side. The cast `as Role` is safe because the string union values are identical to the Prisma `Role` enum values, and it allows `Array<Role>.includes()` type checking.

> **`rbac.ts` is the canonical import surface for ALL procedure wrappers.** Every tRPC router in the project (Epic 2+) MUST import procedure wrappers from `~/lib/auth/rbac`, NEVER from `~/server/api/trpc` directly. This is the enforcement mechanism for the single-file role check constraint (AC: 1). Example: `import { technicianProcedure } from "~/lib/auth/rbac"` ✅ — `import { protectedProcedure } from "~/server/api/trpc"` in a router ❌.

---

### tRPC v11 Middleware Pattern

This project uses **tRPC v11** (`@trpc/server: ^11.0.0`). The middleware API is:

```typescript
procedure.use(({ ctx, next }) => {
  // access ctx.session, ctx.prisma, etc.
  return next({ ctx }); // must return next() result
});
```

- `next({ ctx })` passes a potentially modified context downstream
- Throwing `TRPCError` inside `.use()` aborts the procedure and returns the error to the client
- The `timingMiddleware` is defined in `trpc.ts` and already chained into `publicProcedure` and `protectedProcedure` via `.use(timingMiddleware)`. Because `rbac.ts` wrappers extend `protectedProcedure` with an additional `.use()`, the final chain is: `timingMiddleware → authGuard (from protectedProcedure) → roleGuard (from rbac.ts)`. The timing and auth checks are inherited automatically — do NOT add them again in `rbac.ts`.

---

### Session Shape (from Story 1.3)

The JWT session currently carries:

```typescript
{
  user: {
    id: string,
    role: "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER",
    tenantId: string,
    permissions: {},        // empty — Story 1.5 populates this
    isBackupAdmin: boolean,
    name: string | null,
    email: string | null,
    image: string | null,
  },
  expires: string,
}
```

`ctx.session.user.role` is guaranteed non-null inside `protectedProcedure` (the null guard is already enforced in `trpc.ts` — see `protectedProcedure` definition lines 122–134).

---

### Vitest Configuration (if not yet present)

```typescript
// vitest.config.ts (repo root)
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
  },
  resolve: {
    alias: {
      "~": path.resolve(__dirname, "./src"),
    },
  },
});
```

Add to `package.json` scripts:

```json
"test": "vitest run",
"test:watch": "vitest"
```

---

### Unit Test Reference (`src/lib/auth/rbac.test.ts`)

```typescript
import { describe, it, expect, vi } from "vitest";
import { TRPCError } from "@trpc/server";

// Since tRPC middleware functions are hard to unit-test in isolation,
// test using mock context and calling the middleware directly.
// Pattern: extract the role-check logic to a pure helper for easier testing.

const ROLES = ["ADMIN", "SUPERVISOR", "TECHNICIAN", "HR", "MANAGER"] as const;
type Role = (typeof ROLES)[number];

// Mirror the exact permission map from rbac.ts
const ROLE_MAP: Record<string, Role[]> = {
  technicianProcedure: ["TECHNICIAN", "SUPERVISOR", "ADMIN"],
  supervisorProcedure: ["SUPERVISOR", "ADMIN"],
  hrProcedure: ["HR", "ADMIN"],
  managerProcedure: ["MANAGER", "ADMIN"],
  adminProcedure: ["ADMIN"],
};

describe("RBAC role permission matrix", () => {
  for (const [procedureName, allowedRoles] of Object.entries(ROLE_MAP)) {
    describe(procedureName, () => {
      for (const role of ROLES) {
        if (allowedRoles.includes(role)) {
          it(`allows ${role}`, () => {
            expect(allowedRoles.includes(role)).toBe(true);
          });
        } else {
          it(`forbids ${role}`, () => {
            expect(allowedRoles.includes(role)).toBe(false);
          });
        }
      }
    });
  }

  it("ADMIN is allowed on all wrappers", () => {
    for (const allowedRoles of Object.values(ROLE_MAP)) {
      expect(allowedRoles.includes("ADMIN")).toBe(true);
    }
  });
});
```

> **Note:** For deeper integration tests (actually calling the tRPC middleware chain), use the tRPC `createCaller` pattern with a mocked context. Keep it simple for Story 1.4 — the pure logic test above verifies the permission matrix. Integration tests across the full stack belong to a dedicated testing story.

---

### Error Message Standards

All FORBIDDEN errors in `rbac.ts` must use a **French user-facing message**. Internal/technical details go to server logs only.

```typescript
throw new TRPCError({
  code: "FORBIDDEN",
  message: "Vous n'avez pas les permissions nécessaires pour cette action.",
});
```

Per architecture: `TRPCError` `code` is the typed code; `message` is the French user-facing string. The tRPC error formatter in `trpc.ts` already passes this through to the client as-is.

---

### File Locations (Architecture Compliance)

Per `docs/planning-artifacts/architecture.md#Complete Project Directory Structure`:

| File                             | Action               | Notes                                                                    |
| -------------------------------- | -------------------- | ------------------------------------------------------------------------ |
| `src/lib/auth/rbac.ts`           | **CREATE**           | Primary deliverable — all 7 wrappers                                     |
| `src/lib/auth/rbac.test.ts`      | **CREATE**           | Co-located unit tests (mandatory pattern)                                |
| `src/server/api/trpc.ts`         | **READ-ONLY**        | No changes needed — `publicProcedure` and `protectedProcedure` stay here |
| `src/server/api/root.ts`         | **UPDATE if needed** | Remove `post` router if `post.ts` still exists                           |
| `src/server/api/routers/post.ts` | **DELETE if exists** | T3 boilerplate — should have been removed in Story 1.3                   |
| `vitest.config.ts`               | **CREATE if absent** | Vitest config for unit tests                                             |
| `package.json`                   | **UPDATE if needed** | Add `test` and `test:watch` scripts; install vitest if absent            |

> **`src/lib/auth/rbac.ts` is the ONLY file that implements role enforcement.** Per architecture: `src/lib/auth/rbac.ts` contains all procedure wrappers — no role checks elsewhere. This constraint must be enforced via Task 5.1 grep verification.

---

### Architectural Constraint Reminders

1. **No inline role checks** — `if (ctx.session.user.role !== "TECHNICIAN")` inside a procedure body is **forbidden**. Every procedure MUST use one of the 7 wrappers as its base.
2. **No `PrismaClient` instantiation in `rbac.ts`** — DB access goes through `ctx.prisma` injected by `createTRPCContext` in `trpc.ts`. `rbac.ts` only reads from `ctx.session`.
3. **No direct `process.env` access** — not needed in this file, but if any env var is ever required, use `import { env } from "~/env"`.
4. **Test co-location is mandatory** — `rbac.test.ts` must live at `src/lib/auth/rbac.test.ts`, NOT in a separate `__tests__/` directory.
5. **`~/` path alias** — all imports must use `~/` (resolves to `src/`). Never use relative `../../` paths.

### Project Structure Notes

- `src/lib/auth/rbac.ts` is a new file — the directory `src/lib/auth/` already exists (created in Story 1.3 with `auth.config.ts`, `config.ts`, `index.ts`)
- `src/server/api/trpc.ts` already exports `publicProcedure` and `protectedProcedure` — `rbac.ts` imports and re-exports them, making `~/lib/auth/rbac` the single import surface for all 7 wrappers in future routers
- The T3 boilerplate `src/server/api/routers/post.ts` may still exist — check and delete it. `src/server/api/root.ts` imports it and must be updated accordingly.

### References

- RBAC wrapper hierarchy (7 procedures, no inline checks): [Source: docs/planning-artifacts/architecture.md#RBAC Enforcement — tRPC Middleware]
- tRPC procedure protection pattern and forbidden anti-patterns: [Source: docs/planning-artifacts/architecture.md#tRPC Procedure Protection — Mandatory Wrapper Hierarchy]
- `TRPCError` structure with French user-facing message: [Source: docs/planning-artifacts/architecture.md#tRPC Error Structure]
- `src/lib/auth/rbac.ts` file location: [Source: docs/planning-artifacts/architecture.md#Complete Project Directory Structure — src/lib/auth/rbac.ts]
- Co-located test pattern (`rbac.test.ts` next to `rbac.ts`): [Source: docs/planning-artifacts/architecture.md#Test Placement — Co-located (mandatory)]
- Role enum values (ADMIN, SUPERVISOR, TECHNICIAN, HR, MANAGER): [Source: prisma/schema.prisma#Role enum]
- Session shape with `role` field: [Source: docs/implementation-artifacts/1-3-user-login-secure-session-management.md#Completion Notes List — JWT strategy]
- `~/generated/prisma` import path for Prisma types: [Source: docs/implementation-artifacts/1-3-user-login-secure-session-management.md#Prisma Schema Changes Required]
- `next.config.js` `@prisma/client` alias: [Source: docs/implementation-artifacts/1-2-tenant-aware-database-connection.md#File List]
- `protectedProcedure` base definition and session null guard: [Source: src/server/api/trpc.ts#lines 122–134]
- Story 1.3 edge-safe middleware split (auth.config.ts vs config.ts): [Source: docs/implementation-artifacts/1-3-user-login-secure-session-management.md#Completion Notes List]
- AC story reference: [Source: docs/planning-artifacts/epics.md#Story 1.4]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Cascade / Windsurf)

### Debug Log References

- `Role` type not directly exported from `@prisma/client` (v6) — used inline `type Role = "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER"` string union matching the NextAuth session type from `src/types/next-auth.d.ts`. This avoids a runtime import from `~/generated/prisma` (which is gitignored) and keeps `rbac.ts` edge-safe with no Prisma runtime dependency.
- `vitest@4.x` requires Node ≥ 20.12 (`node:util` `styleText`). System runs Node 20.10.0 — downgraded to `vitest@1.6.0` + `@vitest/coverage-v8@1.6.0` which supports Node 20.x LTS.
- T3 boilerplate (`post.ts` router) and `postRouter` in `root.ts` were already cleaned up in previous stories — no action needed in Task 3.

### Completion Notes List

**Adaptations from story spec:**

1. **`Role` type source**: Story spec referenced `import { type Role } from "~/generated/prisma"` but `@prisma/client` v6 does not export `Role` directly at top level. Used `type Role = "ADMIN" | "SUPERVISOR" | "TECHNICIAN" | "HR" | "MANAGER"` string union (identical to the values in `src/types/next-auth.d.ts`) — no runtime Prisma import needed in `rbac.ts`, consistent with the story's intent of a type-only import and keeping this file free of Prisma runtime dependencies.
2. **`vitest` version**: Installed `vitest@1.6.0` (not latest 4.x) due to Node 20.10.0 system constraint. `pnpm test` passes cleanly at this version.
3. **Task 2 and 3**: No code changes required — `trpc.ts` already only exported `publicProcedure`/`protectedProcedure`, and T3 boilerplate was already deleted in Story 1.1/1.3. `timingMiddleware` chain verified: `protectedProcedure` in `trpc.ts` chains `timingMiddleware → authGuard`; `rbac.ts` wrappers add a third `.use(roleGuard)` making the full chain `timingMiddleware → authGuard → roleGuard`. No duplication.
4. **`root.ts` import corrected (code review fix)**: Initial implementation imported `publicProcedure` directly from `~/server/api/trpc` in `root.ts`. Corrected to import from `~/lib/auth/rbac` to enforce AC 1's single-import-surface constraint for all future routers.
5. **Test strategy upgraded (code review fix)**: Original tests only validated an in-memory `ROLE_MAP` copy — they never imported or exercised `rbac.ts`. Replaced with `vi.mock("~/server/api/trpc")` approach that imports real `rbac.ts` exports and calls the actual role-guard middleware with mocked context. 42 tests now cover: allowed roles call `next()`, forbidden roles throw `TRPCError({ code: "FORBIDDEN" })` with French message, ADMIN bypass across all wrappers, and unknown role rejection (M1 coverage).
6. **`ALLOWED_ROLES` named constant (L1)**: Role arrays are passed inline to `makeRoleProcedure` rather than as named constants. This is intentional — the permission matrix is fully documented in the Dev Notes table and the test file's `EXPECTED_ALLOWED` map serves as the cross-reference. Named constants would add indirection without reducing duplication since each wrapper uses its array exactly once.

**All Acceptance Criteria Met:**

- AC1: `src/lib/auth/rbac.ts` exports exactly 7 wrappers; grep confirms zero inline role checks elsewhere; `root.ts` corrected to import from `~/lib/auth/rbac` ✅
- AC2: `makeRoleProcedure` throws `TRPCError({ code: "FORBIDDEN", message: "Vous n'avez pas..." })` for disallowed roles — verified by real middleware tests ✅
- AC3: ADMIN bypasses all role restrictions — included in all `allowedRoles` arrays; verified by ADMIN bypass test suite ✅
- AC4: `supervisorProcedure` allows SUPERVISOR + ADMIN, rejects TECHNICIAN/HR/MANAGER ✅
- AC5: `technicianProcedure` allows TECHNICIAN + SUPERVISOR + ADMIN ✅
- Tests: 42/42 passing (`pnpm test`) ✅
- TypeScript: 0 errors (`pnpm typecheck`) ✅
- Lint: 0 errors (`pnpm lint`) ✅

### File List

- `src/lib/auth/rbac.ts` — NEW (all 7 tRPC role procedure wrappers)
- `src/lib/auth/rbac.test.ts` — NEW (42 unit tests — real middleware invocation via vi.mock, covering full role permission matrix + French message + invalid role handling)
- `src/server/api/root.ts` — UPDATED (import of `publicProcedure` corrected from `~/server/api/trpc` to `~/lib/auth/rbac` to enforce single-import-surface constraint per AC 1)
- `vitest.config.ts` — NEW (Vitest config with `~/` path alias)
- `package.json` — UPDATED (added `test` and `test:watch` scripts; added `vitest@1.6.0` and `@vitest/coverage-v8@1.6.0` devDependencies)
- `pnpm-lock.yaml` — UPDATED
