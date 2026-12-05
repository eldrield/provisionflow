# Story 2.1: Core Request & Task Data Models

Status: done

## Story

As a developer,
I want the Request and TaskItem domain entities defined in the Prisma schema with correct enums and relations,
so that all request and task features have a type-safe, migration-backed data foundation.

## Acceptance Criteria

1. **Given** the Prisma schema, **When** migrated, **Then** a `Request` model exists with: `id`, `type` (`RequestType`: `ONBOARDING | DEPARTURE`), `status` (`RequestStatus`: `PENDING | IN_PROGRESS | COMPLETE | OVERDUE | BLOCKED`), `priority` (`Priority`: `URGENT | STANDARD | LOW`), `employeeName`, `employeeDepartment`, `employeeSite`, `dueDate` (nullable DateTime), `assignedTechnicianId` (nullable FK → `UserAccount`), `createdById` (FK → `UserAccount`), `createdAt`, `updatedAt`.

2. **Given** the Prisma schema, **When** migrated, **Then** a `TaskItem` model exists with: `id`, `requestId` (FK → `Request`), `title`, `description` (nullable), `order` (Int), `status` (`TaskStatus`: `PENDING | COMPLETE`), `completedAt` (nullable DateTime), `completedById` (nullable FK → `UserAccount`).

3. **Given** the schema is defined, **When** `pnpm prisma migrate dev` runs, **Then** migrations apply without errors and all tables are visible in Prisma Studio.

## Tasks / Subtasks

- [x] Task 1: Add new enums to `prisma/schema.prisma` (AC: 1, 2)
  - [x] Subtask 1.1: Add `RequestType` enum with values `ONBOARDING | DEPARTURE`
  - [x] Subtask 1.2: Add `RequestStatus` enum with values `PENDING | IN_PROGRESS | COMPLETE | OVERDUE | BLOCKED`
  - [x] Subtask 1.3: Add `Priority` enum with values `URGENT | STANDARD | LOW`
  - [x] Subtask 1.4: Add `TaskStatus` enum with values `PENDING | COMPLETE`

- [x] Task 2: Add `Request` model to `prisma/schema.prisma` (AC: 1)
  - [x] Subtask 2.1: Define all scalar fields: `id` (cuid), `employeeName` (String), `employeeDepartment` (String), `employeeSite` (String), `type` (RequestType), `status` (RequestStatus, default PENDING), `priority` (Priority, default STANDARD), `dueDate` (DateTime?), `createdAt`, `updatedAt`
  - [x] Subtask 2.2: Add FK `createdById` (String) referencing `UserAccount.id` — relation named `createdRequests`
  - [x] Subtask 2.3: Add nullable FK `assignedTechnicianId` (String?) referencing `UserAccount.id` — relation named `assignedRequests`
  - [x] Subtask 2.4: Add back-relation `tasks TaskItem[]` for cascade access
  - [x] Subtask 2.5: Add `@@index([createdById])`, `@@index([assignedTechnicianId])`, `@@index([status])`, `@@index([createdAt])` for query performance (NFR3)

- [x] Task 3: Add `TaskItem` model to `prisma/schema.prisma` (AC: 2)
  - [x] Subtask 3.1: Define all scalar fields: `id` (cuid), `title` (String), `description` (String?), `order` (Int), `status` (TaskStatus, default PENDING), `completedAt` (DateTime?), `createdAt`, `updatedAt`
  - [x] Subtask 3.2: Add FK `requestId` (String) referencing `Request.id` with `onDelete: Cascade` — so tasks are deleted when request is deleted
  - [x] Subtask 3.3: Add nullable FK `completedById` (String?) referencing `UserAccount.id` — relation named `completedTasks`
  - [x] Subtask 3.4: Add `@@index([requestId])`, `@@index([requestId, order])` for sorted task queries

- [x] Task 4: Update `UserAccount` model to add back-relations (AC: 1, 2)
  - [x] Subtask 4.1: Add `createdRequests Request[] @relation("createdRequests")` to `UserAccount`
  - [x] Subtask 4.2: Add `assignedRequests Request[] @relation("assignedRequests")` to `UserAccount`
  - [x] Subtask 4.3: Add `completedTasks TaskItem[] @relation("completedTasks")` to `UserAccount`

- [x] Task 5: Create and apply migration (AC: 3)
  - [x] Subtask 5.1: Run `pnpm prisma migrate dev --name add-request-task-models`
  - [x] Subtask 5.2: Verify migration applies cleanly — no foreign key conflicts, no missing relations
  - [x] Subtask 5.3: Run `pnpm prisma studio` and verify `Request` and `TaskItem` tables are visible with correct columns

- [x] Task 6: Verify TypeScript types are generated correctly (AC: 3)
  - [x] Subtask 6.1: Run `pnpm prisma generate` if not auto-run by migrate
  - [x] Subtask 6.2: Import `RequestType`, `RequestStatus`, `Priority`, `TaskStatus` from `~/server/db` (or from `generated/prisma`) in a scratch type check — confirm all 4 enums are exported
  - [x] Subtask 6.3: `pnpm typecheck` → 0 errors; `pnpm lint` → 0 errors; `pnpm test` → all existing tests pass (0 regressions in `permissions.test.ts`, `rbac.test.ts`, `SidebarNav.test.tsx`)

## Dev Notes

### Critical Scope Guardrails — Do NOT Implement in This Story

| Out-of-scope item                                                               | Assigned story   |
| ------------------------------------------------------------------------------- | ---------------- |
| tRPC `requestRouter.ts` or `taskRouter.ts` router files                         | Story 2.2+       |
| HR request creation form (`NewRequestForm.tsx`)                                 | Story 2.2        |
| Auto-generated task list logic (seeding `TaskItem` records on request creation) | Story 2.3        |
| Split workspace UI (`RequestCard`, `RequestDetail`, `TaskRow`)                  | Story 2.4        |
| Optimistic task completion mutations                                            | Story 2.5        |
| Request closure with `InlineConfirm`                                            | Story 2.6        |
| Supervisor views and reassignment                                               | Story 2.7        |
| `AuditLog` model                                                                | Story 6.1        |
| `Settings` model with `reminderFrequencyDays`                                   | Story 3.x (cron) |

**This story is schema-only.** No tRPC routers, no UI components, no server logic — just `prisma/schema.prisma` additions and one migration.

---

### CRITICAL: Prisma Custom Output Path

From `prisma/schema.prisma` generator block:

```prisma
generator client {
  provider = "prisma-client-js"
  output   = "../generated/prisma"
}
```

The generated client lives at `generated/prisma/` — **NOT** at the default `node_modules/@prisma/client`. This is established from Story 1.1.

**Import pattern for Prisma-generated types in application code:**

```typescript
import type {
  RequestType,
  RequestStatus,
  Priority,
  TaskStatus,
} from "~/server/db";
// OR directly from generated path (avoid in app code — use server/db re-export):
import type { RequestType } from "generated/prisma";
```

**`src/server/db/index.ts`** is the single source for the `getPrismaClient` factory. **Do NOT instantiate `PrismaClient` anywhere else.**

**`next.config.js`** has `turbopack.resolveAlias` + `webpack.resolve.alias` mapping `@prisma/client` → `./generated/prisma` — do NOT remove or modify these aliases.

> **Seed script note:** `prisma/seed.ts` uses `../generated/prisma/index.js` directly (not the alias) to avoid the webpack alias that only applies in Next.js context. Do NOT change this.

---

### Prisma Schema — Exact Model Definitions Required

The dev agent must implement **exactly** these models. Deviating from field names or types will break all downstream stories.

```prisma
enum RequestType {
  ONBOARDING
  DEPARTURE
}

enum RequestStatus {
  PENDING
  IN_PROGRESS
  COMPLETE
  OVERDUE
  BLOCKED
}

enum Priority {
  URGENT
  STANDARD
  LOW
}

enum TaskStatus {
  PENDING
  COMPLETE
}

model Request {
  id                   String        @id @default(cuid())
  type                 RequestType
  status               RequestStatus @default(PENDING)
  priority             Priority      @default(STANDARD)
  employeeName         String
  employeeDepartment   String
  employeeSite         String
  dueDate              DateTime?
  createdById          String
  assignedTechnicianId String?
  createdAt            DateTime      @default(now())
  updatedAt            DateTime      @updatedAt

  createdBy          UserAccount  @relation("createdRequests", fields: [createdById], references: [id])
  assignedTechnician UserAccount? @relation("assignedRequests", fields: [assignedTechnicianId], references: [id])
  tasks              TaskItem[]

  @@index([createdById])
  @@index([assignedTechnicianId])
  @@index([status])
  @@index([createdAt])
}

model TaskItem {
  id          String     @id @default(cuid())
  requestId   String
  title       String
  description String?
  order       Int
  status      TaskStatus @default(PENDING)
  completedAt DateTime?
  completedById String?
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt

  request     Request     @relation(fields: [requestId], references: [id], onDelete: Cascade)
  completedBy UserAccount? @relation("completedTasks", fields: [completedById], references: [id])

  @@index([requestId])
  @@index([requestId, order])
}
```

**And update `UserAccount` to add back-relations:**

```prisma
model UserAccount {
  id            String           @id @default(cuid())
  username      String           @unique
  passwordHash  String
  role          Role             @default(TECHNICIAN)
  tenantId      String
  isBackupAdmin Boolean          @default(false)
  isActive      Boolean          @default(true)
  createdAt     DateTime         @default(now())
  updatedAt     DateTime         @updatedAt

  permissions       UserPermission[]
  createdRequests   Request[]    @relation("createdRequests")
  assignedRequests  Request[]    @relation("assignedRequests")
  completedTasks    TaskItem[]   @relation("completedTasks")

  @@index([tenantId])
}
```

---

### Architecture Naming Conventions (Mandatory)

Per `docs/planning-artifacts/architecture.md#Naming Patterns`:

- **Model names:** PascalCase — `Request`, `TaskItem` (not `task_item`, not `Task`)
- **Field names:** camelCase — `createdAt`, `assignedTechnicianId`, `completedById`
- **Enum type names:** PascalCase — `RequestType`, `RequestStatus`, `Priority`, `TaskStatus`
- **Enum values:** SCREAMING_SNAKE — `IN_PROGRESS`, `URGENT`, `ONBOARDING`
- **PostgreSQL tables** (auto-generated by Prisma): `request`, `task_item` (snake_case)
- **Relations:** camelCase, descriptive name — `createdBy`, `assignedTechnician`, `completedBy`, `tasks`

---

### Relation Design Rationale

**Why FK → `UserAccount` (not `User`)?**

The application user record is `UserAccount` (application-level RBAC entity). `User` is the NextAuth.js identity anchor — it holds `id`, `name`, `email` for the session system only. All business domain FKs must point to `UserAccount`, not `User`.

This is established by the architecture spec:

> "`UserAccount` holds the application-level RBAC fields; `User` is the NextAuth identity anchor." — [Source: docs/implementation-artifacts/1-3-user-login-secure-session-management.md#NextAuth v5 Implementation Reference]

**Why `onDelete: Cascade` on `TaskItem.requestId`?**

When a `Request` is deleted (administrative cleanup), its `TaskItem` rows must cascade-delete to avoid orphaned task records. This is a data integrity requirement.

**Why nullable `assignedTechnicianId`?**

Requests can be created by HR without immediately assigning a technician (Story 2.2 AC: optional technician assignment on creation). Assignment happens later — this field starts as `null` and is updated when a Supervisor assigns (Story 2.7).

**Why `completedById` nullable on `TaskItem`?**

Tasks start as `PENDING` (uncompleted), so `completedById` is `null` until the task is marked complete by a technician. The FK references `UserAccount` to track who completed it for audit purposes.

---

### Index Strategy (NFR3 Compliance)

NFR3 requires dashboard and inventory views to load within 2 seconds for up to 500 active requests.

**`Request` indexes:**

- `@@index([createdById])` — HR's "my requests" list (Story 2.2: `request.list` hrProcedure)
- `@@index([assignedTechnicianId])` — Technician's assigned requests (Story 2.4)
- `@@index([status])` — Supervisor's active request filter (Story 2.7), Dashboard queries (Story 5.x)
- `@@index([createdAt])` — Ordering by creation date in list views

**`TaskItem` indexes:**

- `@@index([requestId])` — Task list for a specific request (Story 2.3+)
- `@@index([requestId, order])` — Sorted task list query: `ORDER BY order ASC` — prevents full table sort for each request detail load (Story 2.3 AC: tasks returned sorted by ascending `order`)

---

### Downstream Story Dependencies — Field Contract

Every downstream story depends on these exact field names and types. **Do not rename fields after this migration is applied.** If a rename is needed, it requires a new migration.

| Story                     | Depends on                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 2.2 (HR request creation) | `Request.type`, `Request.priority`, `Request.dueDate`, `Request.createdById`, `Request.employeeName/Department/Site` |
| 2.3 (Auto task list)      | `TaskItem.requestId`, `TaskItem.title`, `TaskItem.description`, `TaskItem.order`, `TaskItem.status`                  |
| 2.4 (Split workspace)     | `Request.status`, `Request.assignedTechnicianId`, `RequestStatus` enum (for `OVERDUE` badge color)                   |
| 2.5 (Task completion)     | `TaskItem.status`, `TaskItem.completedAt`, `TaskItem.completedById`, `TaskStatus` enum                               |
| 2.6 (Request closure)     | `Request.status`, `RequestStatus.COMPLETE`, `RequestStatus.BLOCKED`                                                  |
| 2.7 (Supervisor view)     | `Request.assignedTechnicianId`, `Request.status`, `Request.priority`, `Request.dueDate`                              |
| 3.x (Notifications)       | `Request.createdById`, `Request.assignedTechnicianId`, `Request.dueDate`                                             |
| 5.x (Dashboard)           | `RequestStatus` enum, `Request.status`, `Request.dueDate`, `Priority` enum                                           |

---

### Existing Schema State (Entry Conditions)

The current `prisma/schema.prisma` already contains (do NOT duplicate):

- `enum Role { ADMIN | SUPERVISOR | TECHNICIAN | HR | MANAGER }` — from Story 1.3
- `enum Section { REQUESTS | INVENTORY | DASHBOARD | ADMIN | COMPLIANCE }` — from Story 1.5
- `model UserAccount` with fields: `id`, `username`, `passwordHash`, `role`, `tenantId`, `isBackupAdmin`, `isActive`, `createdAt`, `updatedAt`, `permissions UserPermission[]` — from Stories 1.3 + 1.5
- `model UserPermission` with fields: `id`, `userId`, `section`, `canAccess`, `grantedBy`, `grantedAt` — from Story 1.5
- NextAuth models: `Account`, `Session`, `User`, `VerificationToken` — from T3 scaffold + Story 1.3

**This story adds:** 4 new enums + 2 new models + 3 back-relation fields on `UserAccount`.

**Do NOT touch:** `Role`, `Section`, `UserPermission`, `Account`, `Session`, `User`, `VerificationToken`, `generator`, `datasource` blocks.

---

### Migration Command

```bash
pnpm prisma migrate dev --name add-request-task-models
```

This will:

1. Detect schema changes (4 new enums, 2 new models, 3 new columns on `user_account`)
2. Generate SQL migration file at `prisma/migrations/YYYYMMDDHHMMSS_add_request_task_models/migration.sql`
3. Apply migration against `DATABASE_URL` (dev tenant DB)
4. Regenerate Prisma client at `generated/prisma/`

**Verify after migration:**

```bash
pnpm prisma studio
# Should show tables: user_account, user_permission, request, task_item, account, session, user, verification_token
```

---

### Known T3/Prisma Compatibility Notes

1. **`pnpm prisma generate` is auto-run after `prisma migrate dev`** — no need to run it separately unless the schema changes were made without migrating. Note: `/generated` is git-ignored — the client must always be regenerated locally after `git clone` or schema changes.

2. **Prisma output path and TypeScript:** The generated types at `generated/prisma/` are fully TypeScript-compatible. The `next.config.js` aliases ensure `@prisma/client` → `./generated/prisma` in webpack/turbopack context. Imports using `@prisma/client` will resolve correctly in Next.js app code. Direct imports from `generated/prisma` work in Node.js scripts (like `prisma/seed.ts`).

3. **Multiple relations between the same two models:** Prisma requires explicit `@relation(name: "...")` when there are multiple relations between two models. In this case, `UserAccount` has three relations to two models — all must be named:
   - `UserAccount` → `Request` (two relations): `"createdRequests"` and `"assignedRequests"`
   - `UserAccount` → `TaskItem` (one relation): `"completedTasks"`

   Without explicit names, Prisma will throw: `Error: Ambiguous relation detected`. The schema above already includes the correct names.

4. **`onDelete` behavior:** `TaskItem.request` uses `onDelete: Cascade`. For the other relations, Prisma applies different defaults depending on optionality:
   - `Request.createdBy` (required FK `createdById`) → `onDelete: Restrict` — a `UserAccount` cannot be deleted if it has created requests. ✅ Correct.
   - `Request.assignedTechnician` (optional FK `assignedTechnicianId`) → Prisma default for optional relations is `onDelete: SetNull` — deleting a `UserAccount` nullifies the `assignedTechnicianId` on associated requests. Verified in migration SQL.
   - `TaskItem.completedBy` (optional FK `completedById`) → `onDelete: SetNull` — same rule as above; deleting a `UserAccount` nullifies `completedById` on their completed tasks.

   If `Restrict` behavior is required for optional FKs (i.e., prevent deletion of a `UserAccount` that is assigned to any request), add explicit `@relation(..., onDelete: Restrict)` to the schema and create a new migration. The current `SetNull` behavior is acceptable for V1 since user deletion is handled via anonymization in Story 7.x.

---

### Previous Story Intelligence (Stories 1.5 + 1.6)

From Story 1.5 (done):

- `UserPermission` model exists — relations use `userId String` FK → `UserAccount.id` with `onDelete: Cascade`. Follow same FK pattern for new relations.
- `Section` enum added in this story — do NOT add it again.
- 86 tests passing at story 1.6 completion — `pnpm test` must still pass after this story's schema changes (no test files reference `Request` or `TaskItem` yet — regressions are only possible if Prisma type generation breaks existing imports).

From Story 1.6 (done):

- **`src/store/ui.ts`** created — `activeRequestId: string | null` in `UIStore` is defined here. Story 2.4 will consume this for split workspace request selection. No action needed in this story.
- **`prisma/seed.ts`** — No changes needed. The seed only creates `UserAccount` records and does not reference `Request` or `TaskItem`. It will continue to work correctly after this migration.
- Placeholder pages `src/app/(app)/requests/page.tsx` exists — no changes needed in this story.
- `prisma/seed.ts` uses `../generated/prisma/index.js` import — do NOT change this import pattern.
- **86/86 tests passing** — run `pnpm test` after migration to confirm 0 regressions (schema changes do not affect test files, but Prisma type regeneration could surface type errors if there is a mismatch).

From git log (HEAD: `f71c2fa — feat: Story 1.6 — role-scoped app shell & navigation (code review fixes)`):

- All Epic 1 stories are complete and code-reviewed.
- Next meaningful commit should be: `feat: Story 2.1 — core request & task data models`

---

### No New Environment Variables Required

This story makes no changes to `src/env.js`, `package.json` dependencies, or any `.env.*` files. It is purely a Prisma schema + migration change.

---

### No New tRPC Routers or UI Files

This story does NOT create:

- `src/server/api/routers/request.ts`
- `src/server/api/routers/task.ts`
- Any React component
- Any page or layout

These are deferred to Stories 2.2–2.7. The only file changes are `prisma/schema.prisma` and the auto-generated migration file.

### Project Structure Notes

- `prisma/schema.prisma` — UPDATED (add 4 enums + 2 models + 3 back-relation fields on `UserAccount`)
- `prisma/migrations/YYYYMMDDHHMMSS_add_request_task_models/migration.sql` — CREATED (auto-generated by `prisma migrate dev`)
- `generated/prisma/` — UPDATED (auto-regenerated by Prisma after migration — **NOT committed to git**: `/generated` is in `.gitignore`. The dev agent must run `pnpm prisma generate` locally after cloning or after any schema change if the generated client isn't present.)

### References

- `Request` model field spec: [Source: docs/planning-artifacts/epics.md#Story 2.1 AC1]
- `TaskItem` model field spec: [Source: docs/planning-artifacts/epics.md#Story 2.1 AC2]
- FK → `UserAccount` (not `User`) rationale: [Source: docs/implementation-artifacts/1-3-user-login-secure-session-management.md#NextAuth v5 Implementation Reference]
- Prisma custom output path `generated/prisma/`: [Source: prisma/schema.prisma#generator block]
- `next.config.js` alias `@prisma/client` → `./generated/prisma`: [Source: docs/implementation-artifacts/1-2-tenant-aware-database-connection.md]
- Architecture naming conventions (PascalCase models, camelCase fields, SCREAMING enum values): [Source: docs/planning-artifacts/architecture.md#Naming Patterns]
- Index strategy for NFR3 (500 active requests, 2s load): [Source: docs/planning-artifacts/architecture.md#Performance Requirements]
- `onDelete: Cascade` on `TaskItem.requestId`: [Source: docs/planning-artifacts/epics.md#Story 2.6 AC — departure request cannot be closed until all tasks confirmed complete]
- Multiple named relations Prisma requirement: [Source: Prisma docs — disambiguating relations]
- `prisma/seed.ts` import path (`../generated/prisma/index.js`): [Source: docs/implementation-artifacts/1-6-role-scoped-app-shell-navigation.md#Debug Log References]
- Downstream stories depending on this schema: [Source: docs/planning-artifacts/epics.md#Epic 2 Stories 2.2–2.7]
- `pnpm prisma migrate dev` command: [Source: docs/planning-artifacts/architecture.md#Database Management]

## Dev Agent Record

### Agent Model Used

claude-3-7-sonnet (Windsurf/Cascade)

### Debug Log References

- Migration applied cleanly: `prisma/migrations/20260313224036_add_request_task_models/migration.sql`
- All 86 existing tests passed after migration (0 regressions)
- `pnpm typecheck` → 0 errors; `pnpm lint` → 0 errors

### Completion Notes List

- 4 enums added to schema: `RequestType`, `RequestStatus`, `Priority`, `TaskStatus`
- `Request` model added with all required scalar fields, two named FK relations to `UserAccount`, `TaskItem[]` back-relation, and 4 performance indexes
- `TaskItem` model added with `onDelete: Cascade` on `requestId` FK, optional `completedById` FK, and 2 indexes
- `UserAccount` updated with 3 back-relations: `createdRequests`, `assignedRequests`, `completedTasks`
- **Code review fix:** `src/server/db/index.ts` enum re-exports changed from `export type` to `export` (value export) so enum values are available at runtime for Zod schemas and query filters in downstream stories
- **Code review finding:** Prisma applies `onDelete: SetNull` (not `Restrict`) for optional FK relations (`assignedTechnicianId`, `completedById`) — documented in T3/Prisma Compatibility Notes

### File List

- `prisma/schema.prisma` — UPDATED: added 4 enums, `Request` model, `TaskItem` model, 3 back-relations on `UserAccount`, composite `@@index([status, createdAt])`
- `prisma/migrations/20260313224036_add_request_task_models/migration.sql` — CREATED: auto-generated by `pnpm prisma migrate dev`
- `prisma/migrations/20260313224703_add_request_status_createdat_index/migration.sql` — CREATED: composite index on `Request(status, createdAt)` for dashboard query performance
- `src/server/db/index.ts` — UPDATED: enum re-exports changed to value exports (not `export type`) for runtime availability
- `src/server/db/enums.test.ts` — CREATED: automated test verifying all 4 enum value re-exports from `~/server/db`
