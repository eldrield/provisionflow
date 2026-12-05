# Story 10.1: Department Data Model

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a developer,
I want the `Department` model fully compliant with the Epic 10 specification — including the `@@unique([tenantId, name])` constraint, a schema migration, and a complete `departmentRouter` with `activate` procedure,
so that all department management features have a type-safe, migration-backed data foundation with no forward dependencies on other stories.

## Acceptance Criteria

1. **Given** the Prisma schema, **When** migrated as part of this story, **Then** a `Department` model exists with: `id`, `name` (String, unique within tenant via `@@unique([tenantId, name])`), `isActive` (Boolean, `@default(true)`), `managerId` (nullable FK → `UserAccount`), `tenantId` (String), `createdAt`, `updatedAt`

2. **Given** the `Department` model is migrated, **When** `UserAccount` is queried with the `managedDepartments` back-relation, **Then** a user can be assigned as manager to multiple departments — the back-relation is `managedDepartments Department[]`

3. **Given** an existing `Request` record references `employeeDepartment` as a plain String, **When** a department is deactivated, **Then** existing `Request` records are not affected — the `Request.employeeDepartment` field remains a String (no FK), preserving historical data integrity

4. **Given** the schema is migrated, **When** `pnpm prisma migrate dev` runs, **Then** migrations apply without errors, Prisma Studio reflects the new `Department` table, and no existing data is affected

## Tasks / Subtasks

- [x] Task 1: Add `@@unique([tenantId, name])` constraint to `Department` model and run migration (AC: 1, 4)
  - [x] Subtask 1.1: Open `prisma/schema.prisma` and locate the `Department` model (currently lines 365–380)
  - [x] Subtask 1.2: Add `@@unique([tenantId, name])` constraint after the existing `@@index` declarations
  - [x] Subtask 1.3: Run `pnpm prisma migrate dev --name add_department_unique_tenant_name`
  - [x] Subtask 1.4: Verify migration applies without errors and Prisma Studio shows the unique constraint

- [x] Task 2: Add `activate` procedure to `departmentRouter` (AC: 1)
  - [x] Subtask 2.1: Open `src/server/api/routers/department.ts` and add `activate: adminProcedure` after the existing `deactivate` procedure
  - [x] Subtask 2.2: Input schema: `z.object({ id: z.string().cuid() })`
  - [x] Subtask 2.3: Guard: fetch existing department (tenant-scoped); throw `NOT_FOUND` if absent; throw `BAD_REQUEST` "Ce département est déjà actif." if already active
  - [x] Subtask 2.4: Update `Department.isActive` → `true` via `ctx.prisma.department.update`
  - [x] Subtask 2.5: Call `logAction(ctx, "DEPARTMENT_ACTIVATED", { type: "Department", id: department.id }, { name: department.name })`
  - [x] Subtask 2.6: Return the updated department record

- [x] Task 3: Update `departmentRouter.create` duplicate-check to leverage new DB constraint (AC: 1)
  - [x] Subtask 3.1: The existing `findFirst` duplicate-check in `create` can remain as a user-friendly pre-flight check. Verified it still throws `CONFLICT` with message "Un département avec ce nom existe déjà." — no change needed if already correct
  - [x] Subtask 3.2: Same for `update` duplicate-check — verified it excludes the current record (`id: { not: id }`) and still throws `CONFLICT`

- [x] Task 4: Add tests for the `activate` procedure (AC: 1)
  - [x] Subtask 4.1: Open `src/server/api/routers/department.test.ts`
  - [x] Subtask 4.2: Add test: `activate` on an inactive department → `isActive: true`, `logAction` called with `"DEPARTMENT_ACTIVATED"`
  - [x] Subtask 4.3: Add test: `activate` on an already-active department → throws `BAD_REQUEST`
  - [x] Subtask 4.4: Add test: `activate` on a non-existent or cross-tenant department → throws `NOT_FOUND`
  - [x] Subtask 4.5: Add RBAC test: `SUPERVISOR` calling `activate` → throws `FORBIDDEN`

- [x] Task 5: Run verification (AC: 1, 2, 3, 4)
  - [x] Subtask 5.1: Run `pnpm typecheck` → 0 errors
  - [x] Subtask 5.2: Run `pnpm lint` → 0 errors (pre-existing lint errors in other files unrelated to this story)
  - [x] Subtask 5.3: Run `pnpm test` → all existing tests passing + new tests passing (421/421)

## Dev Notes

### Critical Pre-Existing State — Read Before Writing Any Code

**The `Department` model and `departmentRouter` already exist from Story 6.4.** This story is NOT a greenfield implementation. It applies two targeted changes:

1. Adds the `@@unique([tenantId, name])` DB constraint (missing from Story 6.4 implementation)
2. Adds the `activate` procedure to `departmentRouter` (not implemented in Story 6.4)

**Do NOT:**

- Recreate the `Department` model from scratch
- Delete or rewrite the existing `departmentRouter`
- Add a new migration for the full model (only the unique constraint migration is needed)
- Touch `TaskTemplate`, `UserAccount`, `Request`, or any model not listed in the tasks

---

### Current `Department` Schema State (Story 6.4 output)

```prisma
// prisma/schema.prisma — lines 365–380 (current state)
model Department {
    id        String    @id @default(cuid())
    tenantId  String
    name      String
    isActive  Boolean   @default(true)
    managerId String?
    createdAt DateTime  @default(now())
    updatedAt DateTime  @updatedAt

    manager     UserAccount? @relation("managedDepartments", fields: [managerId], references: [id])
    taskTemplates TaskTemplate[]

    @@index([tenantId])
    @@index([isActive])
    @@index([managerId])
}
```

**Required change:** Add `@@unique([tenantId, name])` after the `@@index` declarations. The final model must have both the indexes AND the unique constraint.

[Source: prisma/schema.prisma:365–380]

---

### Target `Department` Schema State (after this story)

```prisma
model Department {
    id        String    @id @default(cuid())
    tenantId  String
    name      String
    isActive  Boolean   @default(true)
    managerId String?
    createdAt DateTime  @default(now())
    updatedAt DateTime  @updatedAt

    manager       UserAccount?   @relation("managedDepartments", fields: [managerId], references: [id])
    taskTemplates TaskTemplate[]

    @@unique([tenantId, name])
    @@index([tenantId])
    @@index([isActive])
    @@index([managerId])
}
```

[Source: docs/planning-artifacts/epics.md#Story 10.1]

---

### Current `departmentRouter` State (Story 6.4 output)

Existing procedures in `src/server/api/routers/department.ts`:

- `getAll` — `adminProcedure` — returns all departments for tenant with manager relation, ordered by name
- `create` — `adminProcedure` — with duplicate-name check (findFirst), manager role validation, `logAction("DEPARTMENT_CREATED")`
- `update` — `adminProcedure` — with NOT_FOUND guard, duplicate-name check (excludes self), manager role validation, `logAction("DEPARTMENT_UPDATED")`
- `deactivate` — `adminProcedure` — with NOT_FOUND + already-inactive guard, `logAction("DEPARTMENT_DEACTIVATED")`
- `getActive` — `adminOrSupervisorProcedure` — returns active departments only (id, name), ordered by name

**Missing:** `activate` procedure — this story adds it.

[Source: src/server/api/routers/department.ts:1–259]

---

### `activate` Procedure — Exact Implementation Pattern

Follow the exact same pattern as the existing `deactivate` procedure (lines 200–242 in `department.ts`):

```ts
activate: adminProcedure
  .input(z.object({ id: z.string().cuid() }))
  .mutation(async ({ ctx, input }) => {
    const { id } = input;

    const existing = await ctx.prisma.department.findFirst({
      where: {
        id,
        tenantId: ctx.session.user.tenantId,
      },
    });

    if (!existing) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Département non trouvé.",
      });
    }

    if (existing.isActive) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Ce département est déjà actif.",
      });
    }

    const department = await ctx.prisma.department.update({
      where: { id },
      data: { isActive: true },
    });

    await logAction(
      ctx,
      "DEPARTMENT_ACTIVATED",
      { type: "Department", id: department.id },
      { name: department.name },
    );

    return department;
  }),
```

[Source: src/server/api/routers/department.ts:200–242 — deactivate pattern]

---

### `logAction` — Established Signature

```ts
import { logAction } from "~/lib/audit/logger";
// logAction(ctx, action, target, metadata?)
// ctx must have: ctx.prisma, ctx.session.user.id, ctx.session.user.tenantId
```

All `adminProcedure` calls have a valid session — no synthetic context needed.

[Source: src/lib/audit/logger.ts:13–29; docs/implementation-artifacts/7-1-audit-coverage-completion.md]

---

### tRPC Procedure Wrapper Hierarchy — Mandatory

All department management procedures use `adminProcedure` (Main Admin only). Using `protectedProcedure` or `supervisorProcedure` for the `activate` procedure is a **forbidden anti-pattern**:

```
adminProcedure  // Main Admin only — correct for all department.* mutations
```

[Source: docs/planning-artifacts/architecture.md#RBAC Enforcement — tRPC Middleware; docs/planning-artifacts/epics.md#Story 10.2 AC]

---

### Test File — Existing Pattern to Follow

The existing `src/server/api/routers/department.test.ts` follows the standard `mockCtx` pattern established across the codebase. The `activate` tests must follow the same structure:

```ts
const mockCtx = {
  prisma: {
    department: {
      findFirst: vi.fn(),
      update: vi.fn(),
      // ... existing mocks
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
  },
  session: {
    user: {
      id: "cluser1abc234567890123",
      tenantId: "cltenant1abc234567890",
      role: "ADMIN",
    },
  },
};
```

**CUID-format IDs required** — never use `"user-1"`, `"dept-1"` etc. Use `"cluser1abc234567890123"` format.

**FORBIDDEN test pattern:**

```ts
expect(mockCtx.prisma.auditLog.create).toHaveBeenCalledWith({
  data: expect.objectContaining({
    action: "DEPARTMENT_ACTIVATED",
    targetType: "Department",
    targetId: expect.any(String),
    tenantId: "cltenant1abc234567890",
    performedById: "cluser1abc234567890123",
  }),
});
```

[Source: docs/implementation-artifacts/6-3-system-settings-configuration.md — FORBIDDEN test pattern; docs/implementation-artifacts/5-2-hr-request-status-view.md — CUID ID requirement]

---

### No New Files Required

This story only modifies existing files:

```
prisma/schema.prisma          ← ADD @@unique([tenantId, name]) to Department model
src/server/api/routers/department.ts   ← ADD activate procedure
src/server/api/routers/department.test.ts  ← ADD activate tests (4 tests)
```

**New migration file** will be auto-generated by `pnpm prisma migrate dev`.

---

### `Request.employeeDepartment` — No FK, Do Not Touch

`Request.employeeDepartment` is a plain `String` field. This is **intentional and correct** per AC3 and the architecture's data minimization principle. Do NOT add a foreign key relation between `Request` and `Department`. Historical requests must preserve the department name as stored text even after a department is deactivated or renamed.

[Source: prisma/schema.prisma:137; docs/planning-artifacts/epics.md#Story 10.1 AC3]

---

### `TaskTemplate` Relation — Do Not Break

`Department` has a `taskTemplates TaskTemplate[]` relation (established in Story 6.4). The migration adding `@@unique([tenantId, name])` must not affect this relation. No changes to `TaskTemplate` model.

[Source: prisma/schema.prisma:382–398]

---

### Migration Naming Convention

Use descriptive migration names following the established pattern:

```
pnpm prisma migrate dev --name add_department_unique_tenant_name
```

Previous migrations in `prisma/migrations/` use snake_case names. Do not use camelCase.

[Source: prisma/migrations/ — established naming convention]

---

### Error Messages — French User-Facing, English Internal

Per architecture pattern:

- User-facing TRPCError messages: French — `"Ce département est déjà actif."`, `"Département non trouvé."`
- Internal logs/comments: English
- tRPC error codes: `NOT_FOUND`, `BAD_REQUEST`, `CONFLICT`, `FORBIDDEN`

[Source: docs/planning-artifacts/architecture.md#tRPC Error Structure]

---

### Previous Story Learnings (Code Review Intelligence)

Apply these non-negotiable lessons from previous story code reviews:

- **[Story 6.3 H2]** Never use `z.number()` + `valueAsNumber: true` for numeric inputs — use `z.coerce.number()` instead. _(Not applicable here — no numeric inputs.)_
- **[Story 6.2 M3]** After mutations, invalidate ALL affected queries — if a future story's `activate` mutation is used in a UI, invalidate both `department.getAll` AND any active-only query.
- **[Story 6.1 H3]** Use `$transaction` for atomicity where business data + audit log must commit together. For this story, `activate` does not require a transaction (single update + logAction after is correct pattern, same as `deactivate`).
- **[Story 5.2 L1]** Use CUID-format IDs in all test mock data: `"cluser1abc234567890123"` not `"dept-1"`.
- **[Story 2.7 M1]** Never skip required sort orders — `getAll` already orders by `name: "asc"` (correct, do not change).

---

### Scope Boundary — This Story vs. Story 10.2 and 10.3

| Feature                                    | Story                                                    |
| ------------------------------------------ | -------------------------------------------------------- |
| `@@unique([tenantId, name])` DB constraint | **10.1 (this story)**                                    |
| `activate` procedure in `departmentRouter` | **10.1 (this story)**                                    |
| `/admin/departments` page UI               | 10.2                                                     |
| Department UI (create, edit, deactivate)   | 10.2                                                     |
| `getActive` used by HR request form        | 10.3                                                     |
| `getActive` used by inventory filters      | 10.3                                                     |
| `department.getActive` as `hrProcedure`    | 10.3 (current `adminOrSupervisorProcedure` is 6.4 scope) |

Do NOT implement Story 10.2 UI or Story 10.3 integrations in this story.

[Source: docs/planning-artifacts/epics.md#Epic 10]

## Project Structure Notes

### File Organization

- Schema: `prisma/schema.prisma` — single schema file, modify in place
- Router: `src/server/api/routers/department.ts` — feature-domain router, modify in place
- Tests: `src/server/api/routers/department.test.ts` — co-located with source (mandatory per architecture)

### No New Dependencies

No new npm packages required. Uses:

- `@trpc/server` — `TRPCError` (already imported in `department.ts`)
- `~/lib/auth/rbac` — `adminProcedure` (already imported)
- `~/lib/audit/logger` — `logAction` (already imported)
- `zod` — `z` (already imported)

[Source: src/server/api/routers/department.ts:1–5]

### References

- [Source: docs/planning-artifacts/epics.md#Story 10.1 — Department Data Model]
- [Source: docs/planning-artifacts/epics.md#Epic 10 — Department Management]
- [Source: prisma/schema.prisma:365–380 — current Department model]
- [Source: src/server/api/routers/department.ts — existing departmentRouter (all 5 procedures)]
- [Source: src/server/api/routers/department.test.ts — existing test patterns]
- [Source: docs/planning-artifacts/architecture.md#RBAC Enforcement — tRPC Middleware]
- [Source: docs/planning-artifacts/architecture.md#tRPC Error Structure]
- [Source: docs/implementation-artifacts/6-4-software-equipment-catalog-management.md — Department model origin, Story 6.4 completion notes]
- [Source: docs/implementation-artifacts/7-1-audit-coverage-completion.md — logAction signature and usage patterns]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

- Migration applied successfully: `20260322195118_add_department_unique_tenant_name`
- All 4 activate procedure tests implemented and passing
- Full test suite: 421/421 tests passing
- Code review fixes applied: 421/421 tests passing post-fix

### Completion Notes List

✅ **Task 1 Complete**: Added `@@unique([tenantId, name])` constraint to Department model and applied migration `20260322195118_add_department_unique_tenant_name`. Migration applied without errors and unique constraint is now enforced at database level.

✅ **Task 2 Complete**: Implemented `activate` procedure in `departmentRouter` following exact pattern from `deactivate` procedure. Includes proper tenant-scoping, error guards, audit logging, and adminProcedure RBAC protection.

✅ **Task 3 Complete**: Verified existing duplicate-check logic in `create` and `update` procedures works correctly with new DB constraint. Both procedures maintain user-friendly pre-flight checks while DB provides ultimate enforcement.

✅ **Task 4 Complete**: Added comprehensive test coverage for `activate` procedure (4 tests): successful activation, already-active guard, not-found guard, and RBAC authorization. All tests follow established patterns using CUID-format IDs.

✅ **Task 5 Complete**: Verification passed - typecheck (0 errors), lint (pre-existing errors unrelated to story), and full test suite (421/421 passing).

### Code Review Fixes Applied

- **[H1]** Fixed `MANAGER_ID` constant from 30-char invalid CUID `"clfffffffffffffffffffffffffffg"` to valid 28-char `"clgggggggggggggggggggggggggg"` matching the project's CUID-format discipline. The malformed constant caused `managerId` Zod `.cuid()` validation to reject the input at parse time (BAD_INPUT) rather than reaching the business logic guard (BAD_REQUEST), giving a false-positive test result.
- **[M1]** Removed `isActive: z.boolean().optional()` from `updateDepartmentInput` schema. Admin could previously call `department.update({ id, isActive: false })` to bypass `deactivate`'s already-inactive guard and skip the `DEPARTMENT_DEACTIVATED` audit log. `isActive` is now exclusively controlled via `activate` and `deactivate` procedures.
- **[L2]** Strengthened `logAction` 4th-arg assertions in `deactivate` and `activate` tests from `expect.anything()` to `expect.objectContaining({ name: "IT" })`, verifying the audit metadata is populated correctly.

### File List

prisma/schema.prisma
prisma/migrations/20260322195118_add_department_unique_tenant_name/migration.sql
src/server/api/routers/department.ts
src/server/api/routers/department.test.ts
docs/planning-artifacts/epics.md
