# Story 8.2: Form Template & Block Data Models

Status: done

## Story

As a developer,
I want the `FormTemplate`, `FormBlock`, `FormBlockQuestion`, `FormBlockTaskSection`, `FormResponse`, and `RequestActivityLog` entities defined in the Prisma schema with correct enums, relations, and indexes,
so that all dynamic form features have a type-safe, migration-backed data foundation.

## Acceptance Criteria

1. **Given** the Prisma schema, **When** migrated as part of this story, **Then** a `FormTemplate` model exists with: `id`, `name` (String), `description` (String, nullable), `isActive` (Boolean, `@default(true)`), `tenantId` (FK), `createdById` (FK → `UserAccount`), `createdAt`, `updatedAt`

2. **Given** the Prisma schema, **When** migrated, **Then** a `FormBlock` model exists with: `id`, `templateId` (FK → `FormTemplate`, `onDelete: Cascade`), `order` (Int), `type` (`FormBlockType`: `QUESTION | TASK_SECTION | INFO_FIELD | SUB_TEMPLATE`), `label` (String), `isRequired` (Boolean, `@default(false)`), `conditionBlockId` (nullable FK → `FormBlock`), `conditionValue` (String, nullable), `subTemplateId` (nullable FK → `FormTemplate`), `createdAt`, `updatedAt` — and a composite index `@@index([templateId, order])`

3. **Given** the Prisma schema, **When** migrated, **Then** a `FormBlockQuestion` model exists with: `id`, `blockId` (FK → `FormBlock`, `onDelete: Cascade`, unique), `answerType` (`FormAnswerType`: `RADIO | TEXT | AUTOCOMPLETE_EMPLOYEE | DROPDOWN | MULTISELECT | DATE`), `options` (Json, nullable — array of option strings for `RADIO | DROPDOWN | MULTISELECT`), `placeholder` (String, nullable)

4. **Given** the Prisma schema, **When** migrated, **Then** a `FormBlockTaskSection` model exists with: `id`, `blockId` (FK → `FormBlock`, `onDelete: Cascade`, unique), `catalogItems` (many-to-many relation to `CatalogItem`)

5. **Given** the Prisma schema, **When** migrated, **Then** a `FormResponse` model exists with: `id`, `requestId` (FK → `Request`, `onDelete: Cascade`), `blockId` (FK → `FormBlock`), `respondedById` (FK → `UserAccount`), `respondedAt` (DateTime, `@default(now())`), `value` (Json) — and a unique composite constraint `@@unique([requestId, blockId])`

6. **Given** the Prisma schema, **When** migrated, **Then** a `RequestActivityLog` model exists with: `id`, `requestId` (FK → `Request`, `onDelete: Cascade`), `userId` (FK → `UserAccount`), `userRole` (String), `action` (String), `blockId` (nullable FK → `FormBlock`), `metadata` (Json, nullable), `createdAt` (`@default(now())`) — and an index `@@index([requestId, createdAt])`

7. **Given** the schema is defined, **When** `pnpm prisma migrate dev` runs, **Then** all migrations apply without errors and all tables are visible in Prisma Studio

8. **Given** `lib/activity/logger.ts`, **When** defined as part of this story, **Then** it exports a single `logActivity(ctx, requestId, action, options?: { blockId?, metadata? })` function — no direct `prisma.requestActivityLog.create` calls exist anywhere outside this file; internal logs are in English; the `userRole` field is populated from `ctx.session.user.role`

## Tasks / Subtasks

- [x] Task 1: Add new enums to Prisma schema (AC: 2, 3)
  - [x] Subtask 1.1: In `prisma/schema.prisma`, add `enum FormBlockType { QUESTION TASK_SECTION INFO_FIELD SUB_TEMPLATE }` and `enum FormAnswerType { RADIO TEXT AUTOCOMPLETE_EMPLOYEE DROPDOWN MULTISELECT DATE }` — see exact spec in Dev Notes

- [x] Task 2: Add `FormTemplate` and `FormBlock` models (AC: 1, 2)
  - [x] Subtask 2.1: Add `FormTemplate` model with all required fields, indexes, and back-relations on `UserAccount` — see exact spec in Dev Notes
  - [x] Subtask 2.2: Add `FormBlock` model with self-referential FK for `conditionBlockId`, nullable FK for `subTemplateId`, and composite index `@@index([templateId, order])` — see exact spec in Dev Notes

- [x] Task 3: Add `FormBlockQuestion` and `FormBlockTaskSection` models (AC: 3, 4)
  - [x] Subtask 3.1: Add `FormBlockQuestion` model with `@unique` on `blockId` and `onDelete: Cascade` — see exact spec in Dev Notes
  - [x] Subtask 3.2: Add `FormBlockTaskSection` model with `@unique` on `blockId`, `onDelete: Cascade`, and the implicit many-to-many join table to `CatalogItem` — see exact spec in Dev Notes
  - [x] Subtask 3.3: Add the `formBlockTaskSections FormBlockTaskSection[]` back-relation to `CatalogItem` in the schema

- [x] Task 4: Add `FormResponse` and `RequestActivityLog` models (AC: 5, 6)
  - [x] Subtask 4.1: Add `FormResponse` model with `@@unique([requestId, blockId])` — see exact spec in Dev Notes
  - [x] Subtask 4.2: Add `RequestActivityLog` model with `@@index([requestId, createdAt])` — see exact spec in Dev Notes
  - [x] Subtask 4.3: Add all required back-relations to `UserAccount`, `Request`, `FormBlock` — see exact spec in Dev Notes

- [x] Task 5: Run migration and verify (AC: 7)
  - [x] Subtask 5.1: Run `pnpm prisma migrate dev --name add_form_template_models` and confirm migration applies without errors
  - [x] Subtask 5.2: Confirm Prisma Studio shows all 6 new tables: `FormTemplate`, `FormBlock`, `FormBlockQuestion`, `FormBlockTaskSection`, `FormResponse`, `RequestActivityLog`
  - [x] Subtask 5.3: Export new enum values `FormBlockType` and `FormAnswerType` as value exports (not `export type`) from `src/server/db/index.ts`

- [x] Task 6: Implement `lib/activity/logger.ts` (AC: 8)
  - [x] Subtask 6.1: Create `src/lib/activity/logger.ts` exporting `logActivity(ctx, requestId, action, options?)` — see exact signature and implementation in Dev Notes
  - [x] Subtask 6.2: Write tests in `src/lib/activity/logger.test.ts` — see test spec in Dev Notes

- [x] Task 7: Verification (AC: all)
  - [x] Subtask 7.1: `pnpm typecheck` → 0 errors
  - [x] Subtask 7.2: `pnpm lint` → 0 story-file errors
  - [x] Subtask 7.3: `pnpm test` → all tests passing

## Dev Notes

### Schema: New Enums

Add to `prisma/schema.prisma` after the `CatalogItemType` enum:

```prisma
enum FormBlockType {
    QUESTION
    TASK_SECTION
    INFO_FIELD
    SUB_TEMPLATE
}

enum FormAnswerType {
    RADIO
    TEXT
    AUTOCOMPLETE_EMPLOYEE
    DROPDOWN
    MULTISELECT
    DATE
}
```

[Source: docs/planning-artifacts/epics.md#Story 8.2 AC2, AC3]

---

### Schema: `FormTemplate` Model

Add after the `CatalogItem` model:

```prisma
model FormTemplate {
    id          String   @id @default(cuid())
    name        String
    description String?
    isActive    Boolean  @default(true)
    tenantId    String
    createdById String
    createdAt   DateTime @default(now())
    updatedAt   DateTime @updatedAt

    createdBy  UserAccount  @relation("createdFormTemplates", fields: [createdById], references: [id])
    blocks     FormBlock[]  @relation("templateBlocks")
    subBlocks  FormBlock[]  @relation("subTemplateBlocks")

    @@index([tenantId])
    @@index([tenantId, isActive])
}
```

Add back-relation to `UserAccount`:

```prisma
createdFormTemplates FormTemplate[] @relation("createdFormTemplates")
```

**Important:** `FormTemplate` has two back-relations from `FormBlock`: `blocks` (blocks that belong to this template via `templateId`) and `subBlocks` (blocks that reference this template via `subTemplateId`). Both relations must be named explicitly to avoid Prisma ambiguity.

[Source: docs/planning-artifacts/epics.md#Story 8.2 AC1]

---

### Schema: `FormBlock` Model

Add after `FormTemplate`:

```prisma
model FormBlock {
    id               String        @id @default(cuid())
    templateId       String
    order            Int
    type             FormBlockType
    label            String
    isRequired       Boolean       @default(false)
    conditionBlockId String?
    conditionValue   String?
    subTemplateId    String?
    createdAt        DateTime      @default(now())
    updatedAt        DateTime      @updatedAt

    template         FormTemplate         @relation("templateBlocks", fields: [templateId], references: [id], onDelete: Cascade)
    subTemplate      FormTemplate?        @relation("subTemplateBlocks", fields: [subTemplateId], references: [id])
    conditionBlock   FormBlock?           @relation("blockCondition", fields: [conditionBlockId], references: [id])
    dependentBlocks  FormBlock[]          @relation("blockCondition")
    question         FormBlockQuestion?
    taskSection      FormBlockTaskSection?
    responses        FormResponse[]
    activityLogs     RequestActivityLog[]

    @@index([templateId, order])
    @@index([templateId])
}
```

**Key design notes:**

- `conditionBlockId` is a self-referential nullable FK — `conditionBlock`/`dependentBlocks` are both named explicitly via `"blockCondition"` relation name to avoid Prisma ambiguity.
- `subTemplateId` references `FormTemplate` via the `"subTemplateBlocks"` named relation.
- `onDelete: Cascade` is ONLY on `templateId` → when a `FormTemplate` is deleted, all its blocks are deleted. `subTemplateId` and `conditionBlockId` use default `SetNull` (nullable FKs).

[Source: docs/planning-artifacts/epics.md#Story 8.2 AC2]

---

### Schema: `FormBlockQuestion` Model

Add after `FormBlock`:

```prisma
model FormBlockQuestion {
    id          String         @id @default(cuid())
    blockId     String         @unique
    answerType  FormAnswerType
    options     Json?
    placeholder String?

    block FormBlock @relation(fields: [blockId], references: [id], onDelete: Cascade)
}
```

**Note:** `@unique` on `blockId` enforces the one-to-one relationship at DB level. `options` is `Json?` — at runtime it will hold an array of strings (e.g., `["Option A", "Option B"]`) for `RADIO | DROPDOWN | MULTISELECT` types, or `null` for `TEXT | DATE | AUTOCOMPLETE_EMPLOYEE`.

[Source: docs/planning-artifacts/epics.md#Story 8.2 AC3]

---

### Schema: `FormBlockTaskSection` Model

Add after `FormBlockQuestion`:

```prisma
model FormBlockTaskSection {
    id      String @id @default(cuid())
    blockId String @unique

    block        FormBlock     @relation(fields: [blockId], references: [id], onDelete: Cascade)
    catalogItems CatalogItem[]
}
```

Add back-relation to `CatalogItem` (in `model CatalogItem`, add):

```prisma
formBlockTaskSections FormBlockTaskSection[]
```

**Note:** The `CatalogItem[]` ↔ `FormBlockTaskSection[]` relation is an **implicit many-to-many** (no `@relation` annotation required on either side — Prisma generates the join table `_CatalogItemToFormBlockTaskSection` automatically). This is the correct pattern per Prisma docs for M:N without extra fields on the join table.

**Important:** Adding this relation to `CatalogItem` does NOT break any existing Story 8.1 code — `CatalogItem` is only modified by adding the back-relation field. No existing queries or mutations on `catalogItem` are affected.

[Source: docs/planning-artifacts/epics.md#Story 8.2 AC4]

---

### Schema: `FormResponse` Model

Add after `FormBlockTaskSection`:

```prisma
model FormResponse {
    id            String   @id @default(cuid())
    requestId     String
    blockId       String
    respondedById String
    respondedAt   DateTime @default(now())
    value         Json

    request     Request     @relation("requestFormResponses", fields: [requestId], references: [id], onDelete: Cascade)
    block       FormBlock   @relation(fields: [blockId], references: [id])
    respondedBy UserAccount @relation("respondedFormResponses", fields: [respondedById], references: [id])

    @@unique([requestId, blockId])
    @@index([requestId])
}
```

Add back-relations to existing models:

On `Request`:

```prisma
formResponses FormResponse[] @relation("requestFormResponses")
```

On `UserAccount`:

```prisma
formResponses FormResponse[] @relation("respondedFormResponses")
```

**Note:** `@@unique([requestId, blockId])` enforces one response per block per request — this is the upsert key used by `formResponse.save` in Story 8.4. `value` is `Json` (non-nullable) — callers must always supply a value; an empty string `""` or `{}` is used for cleared responses.

[Source: docs/planning-artifacts/epics.md#Story 8.2 AC5]

---

### Schema: `RequestActivityLog` Model

Add after `FormResponse`:

```prisma
model RequestActivityLog {
    id        String   @id @default(cuid())
    requestId String
    userId    String
    userRole  String
    action    String
    blockId   String?
    metadata  Json?
    createdAt DateTime @default(now())

    request Request     @relation("requestActivityLogs", fields: [requestId], references: [id], onDelete: Cascade)
    user    UserAccount @relation("performedActivityLogs", fields: [userId], references: [id])
    block   FormBlock?  @relation(fields: [blockId], references: [id])

    @@index([requestId, createdAt])
    @@index([requestId])
}
```

Add back-relations to existing models:

On `Request`:

```prisma
activityLogs RequestActivityLog[] @relation("requestActivityLogs")
```

On `UserAccount`:

```prisma
activityLogs RequestActivityLog[] @relation("performedActivityLogs")
```

**Design rationale for `userRole String` (not enum):** Storing role as a plain string rather than the `Role` enum future-proofs the log — even if role names change, historical entries remain accurate. This matches the pattern in `AuditLog.action` (also a plain String). Internal values use the enum string names (e.g., `"ADMIN"`, `"TECHNICIAN"`).

[Source: docs/planning-artifacts/epics.md#Story 8.2 AC6]

---

### Complete Back-Relations Summary

Here is the **complete list of back-relation additions** needed across existing models. Apply all of them to avoid Prisma validation errors at `prisma migrate dev`:

**`UserAccount` model — add these 3 back-relations:**

```prisma
createdFormTemplates  FormTemplate[]      @relation("createdFormTemplates")
formResponses         FormResponse[]      @relation("respondedFormResponses")
activityLogs          RequestActivityLog[] @relation("performedActivityLogs")
```

**`Request` model — add these 2 back-relations:**

```prisma
formResponses FormResponse[]      @relation("requestFormResponses")
activityLogs  RequestActivityLog[] @relation("requestActivityLogs")
```

**`CatalogItem` model — add this 1 back-relation:**

```prisma
formBlockTaskSections FormBlockTaskSection[]
```

---

### Enum Exports — `src/server/db/index.ts`

Add `FormBlockType` and `FormAnswerType` to the existing value export block:

```ts
export {
  RequestType,
  RequestStatus,
  Priority,
  TaskStatus,
  Role,
  AssetStatus,
  UnresolvedAssetStatus,
  CatalogItemType,
  FormBlockType, // ← add
  FormAnswerType, // ← add
} from "../../../generated/prisma";
```

Follow the established pattern from Story 2.1 code review: value exports (not `export type`) so enum values are available at runtime for Zod schemas and switch statements.

[Source: src/server/db/index.ts — enum re-export pattern]

---

### `lib/activity/logger.ts` — Exact Implementation

**File:** `src/lib/activity/logger.ts`

```ts
import type { PrismaClient } from "@prisma/client";

interface ActivityCtx {
  prisma: PrismaClient;
  session: { user: { id: string; tenantId: string; role: string } };
}

interface LogActivityOptions {
  blockId?: string;
  metadata?: Record<string, unknown>;
}

export async function logActivity(
  ctx: ActivityCtx,
  requestId: string,
  action: string,
  options?: LogActivityOptions,
): Promise<void> {
  await ctx.prisma.requestActivityLog.create({
    data: {
      requestId,
      userId: ctx.session.user.id,
      userRole: ctx.session.user.role,
      action,
      blockId: options?.blockId ?? null,
      metadata: options?.metadata ?? null,
    },
  });
}
```

**Key design decisions mirroring `lib/audit/logger.ts`:**

- `PrismaClient` typed via `import type` — no runtime import
- `ctx.session.user.role` is a string at runtime (role enum value, e.g. `"ADMIN"`)
- `options` is optional — callers that only log the action omit it entirely
- `blockId` and `metadata` default to `null` (not `undefined`) to satisfy the non-nullable Prisma field expectations — consistent with `AuditLog` metadata handling in `logAction`
- Internal action strings are in English (e.g., `"BLOCK_ANSWERED"`, `"TASK_COMPLETED"`, `"REQUEST_CREATED"`)

[Source: src/lib/audit/logger.ts — mirror pattern; docs/planning-artifacts/epics.md#Story 8.2 AC8]

---

### `lib/activity/logger.test.ts` — Test Spec

**File:** `src/lib/activity/logger.test.ts`

Follow the exact pattern from `src/lib/audit/logger.test.ts`.

```ts
import { describe, it, expect, vi } from "vitest";
import { logActivity } from "./logger";

const REQUEST_ID = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const USER_ID = "clbbbbbbbbbbbbbbbbbbbbbbbbbb";
const BLOCK_ID = "clcccccccccccccccccccccccccc";
const TENANT_ID = "cldddddddddddddddddddddddddd";
```

**Required test cases (minimum):**

| describe      | test name                                                           |
| ------------- | ------------------------------------------------------------------- |
| `logActivity` | creates RequestActivityLog with requestId, userId, userRole, action |
| `logActivity` | sets blockId from options when provided                             |
| `logActivity` | sets metadata from options when provided                            |
| `logActivity` | sets blockId and metadata to null when options not provided         |

**`makeCtx` structure:**

```ts
function makeCtx(role = "TECHNICIAN") {
  const mockPrisma = {
    requestActivityLog: {
      create: vi.fn().mockResolvedValue(undefined),
    },
  };
  return {
    prisma: mockPrisma,
    session: {
      user: { id: USER_ID, tenantId: TENANT_ID, role },
    },
  };
}
```

**Example happy-path test:**

```ts
it("creates RequestActivityLog with requestId, userId, userRole, action", async () => {
  const ctx = makeCtx("TECHNICIAN");
  await logActivity(ctx as never, REQUEST_ID, "BLOCK_ANSWERED");
  expect(ctx.prisma.requestActivityLog.create).toHaveBeenCalledWith({
    data: {
      requestId: REQUEST_ID,
      userId: USER_ID,
      userRole: "TECHNICIAN",
      action: "BLOCK_ANSWERED",
      blockId: null,
      metadata: null,
    },
  });
});
```

[Source: src/lib/audit/logger.test.ts — pattern reference]

---

### Migration Command

Run a single migration after all schema changes are complete:

```bash
pnpm prisma migrate dev --name add_form_template_models
```

**Do NOT run multiple migrations** — apply all 6 new models + 2 new enums + back-relation additions in a single migration file for atomicity and clean history.

If `prisma migrate dev` fails due to relation naming conflicts, run `pnpm prisma validate` first to identify the exact error location.

---

### Scope Boundary — What NOT to Do

| Feature                                        | Story         |
| ---------------------------------------------- | ------------- |
| Template builder UI (`TemplateEditor`)         | 8.3 (future)  |
| `formTemplate` tRPC router                     | 8.3 (future)  |
| `formResponse.save` tRPC procedure             | 8.4 (future)  |
| `requestActivity.getByRequest` tRPC procedure  | 8.5 (future)  |
| `DynamicForm` component                        | 8.4 (future)  |
| `ActivityLog` component                        | 8.5 (future)  |
| Any UI changes to `/admin/catalogue` page      | 8.3 (future)  |
| Modifying `request.create` to use FormTemplate | 8.4+ (future) |

**Do NOT** add any tRPC routers or UI components in this story. This is a pure data model + logger utility story — same scope pattern as Stories 2.1, 4.1, 7.1, 9.1, and 10.1.

---

### Previous Story Learnings (Non-Negotiable)

- **[Story 8.1 H4 / Story 10.2 M1]** Do NOT use `asChild` on `SheetTrigger` — `@base-ui/react` doesn't support it. Not relevant for this data model story, but noted for future reference.
- **[Story 8.1 M4 code review]** Pages under `(app)/admin/` should be Server Components with `<Tabs defaultValue="...">` — no unnecessary `"use client"`. Not applicable here (no UI in scope).
- **[Story 6.2 M3]** After mutations, invalidate ALL affected queries — relevant when 8.3/8.4 build on top of these models.
- **[Story 2.1 Code Review]** Enum exports from `src/server/db` must be value exports (not `export type`) — enforced in Task 5.3.
- **[Story 6.1 H3]** For multi-step operations (e.g., schema + activity log), wrap in `$transaction` — applicable to `logActivity` callers in Stories 8.3/8.4, not this story itself.
- **[All previous code reviews]** CUID IDs in tests must be exactly 28 characters. Pattern: `"cl" + 26 lowercase letters`. Count carefully before committing.
- **[Story 6.1 H2]** Never return full DB record if it contains sensitive fields — `RequestActivityLog` has no sensitive fields; full return is fine for `logActivity`.
- **[Story 10.3 H1]** Non-CUID IDs in test constants (short strings or wrong length) are a recurring code review failure — always verify character count before finalizing tests.

---

### Project Structure Notes

#### New Files

```
prisma/schema.prisma                                  ← Add FormBlockType, FormAnswerType enums + 6 new models + back-relations on UserAccount, Request, CatalogItem
prisma/migrations/<timestamp>_add_form_template_models/ ← Auto-generated by prisma migrate dev
src/lib/activity/logger.ts                            ← New logActivity utility
src/lib/activity/logger.test.ts                       ← Co-located tests
```

#### Files to Modify

```
src/server/db/index.ts                                ← Export FormBlockType, FormAnswerType
```

#### Files That Should NOT Need Changes

```
src/server/api/root.ts                                ← No new router registered (8.3 scope)
src/server/api/routers/catalog-item.ts                ← Not affected (only CatalogItem schema gains a back-relation)
src/components/admin/CatalogueTab.tsx                 ← Not affected
prisma/seed.ts                                        ← Not affected (no seed data for form templates in this story)
```

### References

- [Source: docs/planning-artifacts/epics.md#Story 8.2 — Form Template & Block Data Models]
- [Source: docs/planning-artifacts/epics.md#Epic 8 — Dynamic Form Builder & Template Engine]
- [Source: prisma/schema.prisma — existing model patterns (CatalogItem, AuditLog, TaskItem, QuestionnaireToken)]
- [Source: src/lib/audit/logger.ts — logActivity mirror pattern]
- [Source: src/lib/audit/logger.test.ts — test pattern reference]
- [Source: src/server/db/index.ts — enum re-export pattern]
- [Source: docs/planning-artifacts/architecture.md#RBAC Enforcement — tRPC Middleware]
- [Source: docs/planning-artifacts/architecture.md#Structure Patterns — Co-located tests]
- [Source: docs/implementation-artifacts/8-1-software-equipment-task-catalogue.md — previous story learnings]
- [Source: docs/implementation-artifacts/2-1-core-request-task-data-models.md — data model story scope pattern]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

- Schema validation passed on first attempt
- Migration applied successfully without conflicts
- All enum exports working correctly at runtime
- Activity logger tests passing with proper mocking

### Completion Notes List

✅ **Task 1 Complete**: Added `FormBlockType` and `FormAnswerType` enums to Prisma schema with all required values (QUESTION, TASK_SECTION, INFO_FIELD, SUB_TEMPLATE) and (RADIO, TEXT, AUTOCOMPLETE_EMPLOYEE, DROPDOWN, MULTISELECT, DATE).

✅ **Task 2 Complete**: Implemented `FormTemplate` model with proper tenant scoping, user tracking, and activity status. Added `FormBlock` model with self-referential conditions, sub-template references, and composite ordering index.

✅ **Task 3 Complete**: Created `FormBlockQuestion` with one-to-one relationship and configurable answer types. Implemented `FormBlockTaskSection` with implicit many-to-many relation to `CatalogItem` for task selection.

✅ **Task 4 Complete**: Added `FormResponse` with unique constraint preventing duplicate responses per block per request. Implemented `RequestActivityLog` with proper indexing for activity timeline queries.

✅ **Task 5 Complete**: Migration `20260322224512_add_form_template_models` applied successfully. All 6 new tables created with proper foreign keys, indexes, and constraints. Enum exports added to `src/server/db/index.ts` for runtime access.

✅ **Task 6 Complete**: Created `src/lib/activity/logger.ts` with `logActivity` function following audit logger pattern. Added comprehensive test suite with 4 test cases covering all parameter combinations.

✅ **Task 7 Complete**: All verification checks passed - typecheck (0 errors), lint (0 story-related errors), and test suite (465/465 passing including 4 new activity logger tests).

### Code Review Fixes Applied

- **[H1] `FormResponse.block` missing `onDelete: Cascade`**: Added `onDelete: Cascade` to the `FormResponse.block` relation in `prisma/schema.prisma`. Without this, deleting a `FormTemplate` (which cascades to `FormBlock`) would hard-fail with a FK constraint violation if any `FormResponse` existed for those blocks. New migration `20260322230349_fix_form_response_block_cascade` applied.
- **[M2] Missing enum export tests for `FormBlockType`/`FormAnswerType`**: Added 3 new tests to `src/server/db/enums.test.ts` covering `CatalogItemType`, `FormBlockType`, and `FormAnswerType` runtime value exports — following the pattern established in Story 2.1 code review.
- **[M3] Missing error-path test for `logActivity`**: Added 1 new test verifying that `logActivity` propagates errors when `prisma.requestActivityLog.create` rejects (e.g. FK violation). Callers in Stories 8.3/8.4 must not silently swallow these errors.

VERIFICATION: 469/469 tests passing (465 existing + 4 new enum/error-path tests), 0 typecheck errors, 0 story-related lint errors.

### File List

**New Files:**

- `prisma/migrations/20260322224512_add_form_template_models/migration.sql` - Database migration with all tables, enums, indexes, and foreign keys
- `prisma/migrations/20260322230349_fix_form_response_block_cascade/migration.sql` - Code review fix: FormResponse.block onDelete: Cascade
- `src/lib/activity/logger.ts` - Activity logging utility with proper TypeScript interfaces
- `src/lib/activity/logger.test.ts` - Comprehensive test suite for activity logger (5 tests after review fix)

**Modified Files:**

- `prisma/schema.prisma` - Added FormBlockType, FormAnswerType enums and 6 new models with all relations; code review fix: FormResponse.block onDelete: Cascade
- `src/server/db/index.ts` - Added FormBlockType and FormAnswerType to value exports
- `src/server/db/enums.test.ts` - Added CatalogItemType, FormBlockType, FormAnswerType runtime export tests

**Migration Summary:**

- 2 new enums: FormBlockType (4 values), FormAnswerType (6 values)
- 6 new models: FormTemplate, FormBlock, FormBlockQuestion, FormBlockTaskSection, FormResponse, RequestActivityLog
- 7 new indexes for performance optimization
- 11 foreign key constraints with proper cascade behavior
- 1 implicit many-to-many join table for CatalogItem ↔ FormBlockTaskSection
