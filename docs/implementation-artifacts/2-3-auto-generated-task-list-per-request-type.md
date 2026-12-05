# Story 2.3: Auto-Generated Task List per Request Type

Status: ready-for-dev

## Story

As a developer,
I want the system to automatically generate an ordered task list when a request is created,
so that IT techs open a request and find all tasks pre-organized in execution order with no manual setup.

## Acceptance Criteria

1. **Given** an Onboarding request is created, **When** `request.create` executes, **Then** `TaskItem` records are inserted in order: account creation → software install → hardware setup → peripherals → badge configuration — each with sequential `order` index and `status: PENDING`.

2. **Given** a Departure request is created, **When** `request.create` executes, **Then** `TaskItem` records are inserted in order: account deactivation → software revocation → hardware return → badge deactivation — each with sequential `order` index and `status: PENDING`.

3. **Given** task records are generated, **When** a Technician queries `task.getByRequest`, **Then** tasks are returned sorted by ascending `order` — never alphabetically or by insertion time.

4. **Given** tasks are returned by the API, **When** a Technician opens the request detail, **Then** each task displays: `title`, `description`, `status`, `completedAt`, `completedBy` — all fields present with no null surprises.

## Tasks / Subtasks

- [ ] Task 1: Create task template definitions — `ONBOARDING_TASKS` and `DEPARTURE_TASKS` seed arrays (AC: 1, 2)
  - [ ] Subtask 1.1: Define `ONBOARDING_TASKS` (5 tasks) with `title`, `description`, and sequential `order` starting at 1
  - [ ] Subtask 1.2: Define `DEPARTURE_TASKS` (4 tasks) with `title`, `description`, and sequential `order` starting at 1
  - [ ] Subtask 1.3: Define a `TaskTemplate` type and a `TASK_TEMPLATES` map keyed by `RequestType`
  - [ ] Subtask 1.4: Place definitions in `src/server/api/routers/task.ts` (or a shared `src/lib/taskTemplates.ts`) — see notes for decision

- [ ] Task 2: Modify `request.create` in `src/server/api/routers/request.ts` to seed tasks atomically (AC: 1, 2)
  - [ ] Subtask 2.1: Wrap the `Request` creation and `TaskItem` bulk insert in a single `ctx.prisma.$transaction(async (tx) => { ... })` (interactive transaction — required because `requestId` from the created Request is needed to insert TaskItems)
  - [ ] Subtask 2.2: After `request.create`, call `ctx.prisma.taskItem.createMany({ data: tasks })` with `requestId` and sequential `order`
  - [ ] Subtask 2.3: Verify no `TaskItem` records are created if the `Request` insert fails (transaction atomicity)

- [ ] Task 3: Create `src/server/api/routers/task.ts` with `task.getByRequest` procedure (AC: 3, 4)
  - [ ] Subtask 3.1: Implement `task.getByRequest` as `technicianProcedure` — input: `z.object({ requestId: z.string().cuid() })` — query with `orderBy: { order: "asc" }`
  - [ ] Subtask 3.2: Include `completedBy` relation (select `id` and `username`) in the query to satisfy AC4 full-field requirement
  - [ ] Subtask 3.3: Register `taskRouter` in `src/server/api/root.ts`

- [ ] Task 4: Write co-located unit tests (AC: 1, 2, 3, 4)
  - [ ] Subtask 4.1: Create `src/server/api/routers/task.test.ts` — test that `ONBOARDING_TASKS` has 5 entries with sequential `order` 1–5
  - [ ] Subtask 4.2: Test that `DEPARTURE_TASKS` has 4 entries with sequential `order` 1–4
  - [ ] Subtask 4.3: Test that `TASK_TEMPLATES[RequestType.ONBOARDING]` and `TASK_TEMPLATES[RequestType.DEPARTURE]` are defined (smoke test for map completeness)

- [ ] Task 5: Verify correctness (AC: 1, 2, 3, 4)
  - [ ] Subtask 5.1: `pnpm typecheck` → 0 errors
  - [ ] Subtask 5.2: `pnpm lint` → 0 errors
  - [ ] Subtask 5.3: `pnpm test` → all existing tests pass + new task template tests pass (0 regressions from Story 2.2's 90 tests)
  - [ ] Subtask 5.4: Manual test — create an Onboarding request, verify DB has 5 `TaskItem` rows with correct `order` values and `status: PENDING`
  - [ ] Subtask 5.5: Manual test — create a Departure request, verify DB has 4 `TaskItem` rows in correct order

## Dev Notes

### Critical Scope Guardrails — Do NOT Implement in This Story

| Out-of-scope item                                         | Assigned story |
| --------------------------------------------------------- | -------------- |
| Split workspace UI (330px list panel + flex detail panel) | Story 2.4      |
| `RequestDetail.tsx` — detail panel displaying tasks       | Story 2.4      |
| `TaskRow.tsx` — interactive task row with checkbox        | Story 2.5      |
| `ProgressHeader.tsx` — task completion progress bar       | Story 2.5      |
| Optimistic task completion + `task.markComplete` mutation | Story 2.5      |
| Request closure + `InlineConfirm` + `request.close`       | Story 2.6      |
| Supervisor view + `request.getAll` + reassignment         | Story 2.7      |

**This story delivers:** Task template definitions, atomic `Request` + `TaskItem` creation in `request.create`, and `task.getByRequest` tRPC procedure. No UI changes.

---

### Task Templates — Canonical Definitions

The task titles and descriptions below are the **exact, authoritative strings** the developer must use. Do not invent alternatives.

#### Onboarding Tasks (5, in order)

```ts
const ONBOARDING_TASKS = [
  {
    order: 1,
    title: "Création de compte",
    description:
      "Créer le compte utilisateur dans le système (AD, email, intranet).",
  },
  {
    order: 2,
    title: "Installation logiciels",
    description:
      "Installer et configurer les logiciels requis sur le poste de travail.",
  },
  {
    order: 3,
    title: "Configuration matériel",
    description:
      "Préparer et configurer le matériel (PC, écran, périphériques réseau).",
  },
  {
    order: 4,
    title: "Périphériques",
    description:
      "Connecter et tester les périphériques (souris, clavier, casque, etc.).",
  },
  {
    order: 5,
    title: "Configuration badge",
    description: "Configurer l'accès badge pour les zones autorisées.",
  },
] as const;
```

#### Departure Tasks (4, in order)

```ts
const DEPARTURE_TASKS = [
  {
    order: 1,
    title: "Désactivation de compte",
    description: "Désactiver le compte utilisateur (AD, email, intranet, VPN).",
  },
  {
    order: 2,
    title: "Révocation des logiciels",
    description:
      "Révoquer les licences logicielles et retirer l'accès aux applications.",
  },
  {
    order: 3,
    title: "Retour matériel",
    description: "Récupérer et inventorier le matériel assigné à l'employé.",
  },
  {
    order: 4,
    title: "Désactivation badge",
    description: "Désactiver l'accès badge pour toutes les zones.",
  },
] as const;
```

#### Template Map

```ts
const TASK_TEMPLATES: Record<
  RequestType,
  typeof ONBOARDING_TASKS | typeof DEPARTURE_TASKS
> = {
  [RequestType.ONBOARDING]: ONBOARDING_TASKS,
  [RequestType.DEPARTURE]: DEPARTURE_TASKS,
};
```

Import `RequestType` from `~/server/db` (value import, not type — runtime lookup required).

---

### Placement Decision: Where to Define Task Templates

**Recommended location:** `src/server/api/routers/task.ts`

This file is the canonical home for all task-related server logic. The `request.ts` router imports the template map to execute seeding. This avoids a `lib/` file that is only consumed server-side.

```ts
// src/server/api/routers/task.ts
// Exports: taskRouter (contains getByRequest), TASK_TEMPLATES
export { TASK_TEMPLATES } from "~/server/api/routers/task";
```

If the dev prefers, `src/lib/taskTemplates.ts` is also acceptable — but must NOT be placed inside `src/server/api/schemas/` (schemas = Zod input shapes only, not business logic).

---

### Atomic Transaction in `request.create`

The existing `request.create` mutation in `src/server/api/routers/request.ts` must be extended to seed `TaskItem` records **inside the same database transaction**. If the task seeding fails, the `Request` record must also roll back — no orphaned requests without tasks.

```ts
// src/server/api/routers/request.ts (modified create mutation)
import { TASK_TEMPLATES } from "~/server/api/routers/task";

create: hrProcedure
  .input(createRequestInput)
  .mutation(async ({ ctx, input }) => {
    const tasks = TASK_TEMPLATES[input.type];

    return ctx.prisma.$transaction(async (tx) => {
      const request = await tx.request.create({
        data: {
          ...input,
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          createdById: ctx.session.user.id,
        },
      });

      await tx.taskItem.createMany({
        data: tasks.map((t) => ({
          requestId: request.id,
          title: t.title,
          description: t.description,
          order: t.order,
          // status defaults to PENDING per schema
        })),
      });

      return request;
    });
  }),
```

**Key points:**

- `ctx.prisma.$transaction(async (tx) => { ... })` — interactive transaction (supports dependent writes; `tx.request.create` result fed into `tx.taskItem.createMany`)
- `createMany` is a single bulk insert — no N+1 inserts
- `status` and `completedAt` / `completedById` are NOT included — they default via schema (`PENDING`, `null`, `null`)
- Return value is the created `Request` record (not the tasks) — matches existing Story 2.2 API contract

---

### `task.getByRequest` Procedure

```ts
// src/server/api/routers/task.ts
import { createTRPCRouter } from "~/server/api/trpc";
import { technicianProcedure } from "~/lib/auth/rbac";
import { z } from "zod";
import { RequestType } from "~/server/db";

export const taskRouter = createTRPCRouter({
  getByRequest: technicianProcedure
    .input(z.object({ requestId: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      return ctx.prisma.taskItem.findMany({
        where: { requestId: input.requestId },
        orderBy: { order: "asc" },
        include: {
          completedBy: {
            select: { id: true, username: true },
          },
        },
      });
    }),
});
```

**Key points:**

- `technicianProcedure` — accessible by TECHNICIAN, SUPERVISOR, ADMIN (see rbac.ts)
- `orderBy: { order: "asc" }` — mandatory, explicit. Never sort by `createdAt` or `id`
- `include.completedBy` resolves the relation from `completedById` FK → `UserAccount` — returns `{ id, username }` to satisfy AC4 (`completedBy` present, no null surprises)
- `completedAt` is a nullable `DateTime` field on `TaskItem` — Prisma returns it as `Date | null`, which is correct
- tRPC naming: `task.getByRequest` — follows `verbNoun` camelCase convention [Source: docs/planning-artifacts/architecture.md#tRPC Procedure Naming Conventions]

---

### `root.ts` — Register `taskRouter`

```ts
// src/server/api/root.ts
import { requestRouter } from "~/server/api/routers/request";
import { taskRouter } from "~/server/api/routers/task";

export const appRouter = createTRPCRouter({
  healthz: publicProcedure.query(() => ({ status: "ok" as const })),
  request: requestRouter,
  task: taskRouter,
});
```

---

### `technicianProcedure` Access Rules (Reminder)

From `src/lib/auth/rbac.ts` (Story 1.4):

| Role       | Access to `technicianProcedure` |
| ---------- | ------------------------------- |
| TECHNICIAN | ✅                              |
| SUPERVISOR | ✅                              |
| ADMIN      | ✅                              |
| HR         | ❌ FORBIDDEN                    |
| MANAGER    | ❌ FORBIDDEN                    |

`task.getByRequest` must use `technicianProcedure` — not `protectedProcedure`. HR and Manager have no business querying raw task data (they see request-level status only).

---

### No Schema Changes — `TaskItem` Model Already Complete

The `TaskItem` model from Story 2.1 (`prisma/schema.prisma`) has all required fields:

```prisma
model TaskItem {
  id            String     @id @default(cuid())
  requestId     String
  title         String
  description   String?
  order         Int
  status        TaskStatus @default(PENDING)
  completedAt   DateTime?
  completedById String?
  createdAt     DateTime   @default(now())
  updatedAt     DateTime   @updatedAt

  request     Request      @relation(fields: [requestId], references: [id], onDelete: Cascade)
  completedBy UserAccount? @relation("completedTasks", fields: [completedById], references: [id])

  @@index([requestId])
  @@index([requestId, order])
}
```

**No Prisma migration needed.** `pnpm prisma migrate dev` must NOT be run for this story. The composite index `@@index([requestId, order])` already optimizes the `getByRequest` query.

---

### Return Contract — No Null Surprises (AC4)

The `task.getByRequest` response for each task must include:

| Field           | Type                                       | When null?                              |
| --------------- | ------------------------------------------ | --------------------------------------- |
| `id`            | string                                     | never                                   |
| `title`         | string                                     | never                                   |
| `description`   | `string \| null`                           | when not set (fine — expected nullable) |
| `order`         | number                                     | never                                   |
| `status`        | `TaskStatus`                               | never (defaults to PENDING)             |
| `completedAt`   | `Date \| null`                             | when task not yet complete              |
| `completedById` | `string \| null`                           | when task not yet complete              |
| `completedBy`   | `{ id: string; username: string } \| null` | when task not yet complete              |

The `include: { completedBy: { select: { id: true, username: true } } }` in the query ensures `completedBy` is `null` (not `undefined`) for incomplete tasks — satisfying Prisma's null contract. The dev must NOT use `select` at the top level instead of `include`, which would omit the relation.

---

### Error Handling

No new error levels are introduced. `task.getByRequest` is a query — if `requestId` does not exist, Prisma returns `[]` (empty array), not an error. The caller (Story 2.4's `RequestDetail`) handles empty arrays. A `NOT_FOUND` guard is not required here (correct — the detail panel will simply show no tasks until the parent request is confirmed valid).

---

### Testing Strategy

Unit tests for task templates (pure data, no DB required):

```ts
// src/server/api/routers/task.test.ts
import { describe, it, expect } from "vitest";
import { ONBOARDING_TASKS, DEPARTURE_TASKS, TASK_TEMPLATES } from "./task";
import { RequestType } from "~/server/db";

describe("Task Templates", () => {
  it("ONBOARDING_TASKS has 5 entries with sequential order 1-5", () => {
    expect(ONBOARDING_TASKS).toHaveLength(5);
    ONBOARDING_TASKS.forEach((task, index) => {
      expect(task.order).toBe(index + 1);
    });
  });

  it("DEPARTURE_TASKS has 4 entries with sequential order 1-4", () => {
    expect(DEPARTURE_TASKS).toHaveLength(4);
    DEPARTURE_TASKS.forEach((task, index) => {
      expect(task.order).toBe(index + 1);
    });
  });

  it("TASK_TEMPLATES[ONBOARDING] resolves to ONBOARDING_TASKS", () => {
    expect(TASK_TEMPLATES[RequestType.ONBOARDING]).toBe(ONBOARDING_TASKS);
  });

  it("TASK_TEMPLATES[DEPARTURE] resolves to DEPARTURE_TASKS", () => {
    expect(TASK_TEMPLATES[RequestType.DEPARTURE]).toBe(DEPARTURE_TASKS);
  });
});
```

**Important:** `ONBOARDING_TASKS`, `DEPARTURE_TASKS`, and `TASK_TEMPLATES` must be **named exports** from `task.ts` (not default export, not private) so the test file can import them directly.

---

### File Structure for This Story

**New files to create:**

- `src/server/api/routers/task.ts` — tRPC router (`task.getByRequest`) + exported task template definitions + `TASK_TEMPLATES` map
- `src/server/api/routers/task.test.ts` — co-located unit tests for template definitions (4 tests)

**Files to modify:**

- `src/server/api/routers/request.ts` — extend `create` mutation: import `TASK_TEMPLATES`, wrap in `$transaction`, add `createMany` for tasks
- `src/server/api/root.ts` — register `task: taskRouter`

**Files NOT to touch:**

- `prisma/schema.prisma` — no schema changes (TaskItem model already complete from Story 2.1)
- Any migration files — do NOT run `prisma migrate dev`
- `src/server/api/schemas/request.ts` — `createRequestInput` unchanged (task seeding is server-side logic, not input validation)
- `src/components/requests/RequestCard.tsx`, `StatusBadge.tsx`, `NewRequestForm.tsx` — UI not touched in this story
- `src/app/(app)/requests/page.tsx` — no UI changes
- Any test file from Epic 1 or Story 2.2 — must not regress (baseline: 90 passing)

---

### Architecture Compliance Checklist

- [ ] `task.getByRequest` uses `technicianProcedure` (not `protectedProcedure`)
- [ ] No direct `PrismaClient` instantiation — only `ctx.prisma` / `tx` (transaction proxy)
- [ ] `$transaction` used for atomic Request + TaskItem creation — no partial state possible
- [ ] `createMany` used for bulk task insert — no N+1 loop
- [ ] `orderBy: { order: "asc" }` explicit in `getByRequest` query — not relying on insertion order
- [ ] `ONBOARDING_TASKS` and `DEPARTURE_TASKS` are named exports (not inline, not default)
- [ ] `RequestType` imported from `~/server/db` (value import, not type)
- [ ] `technicianProcedure` imported from `~/lib/auth/rbac`
- [ ] Test file co-located: `task.test.ts` next to `task.ts`
- [ ] No separate `__tests__/` directory
- [ ] tRPC procedure name follows `verbNoun`: `task.getByRequest`
- [ ] No migration created or run

---

### Previous Story Intelligence (Story 2.2)

- **`request.create` already implemented** in `src/server/api/routers/request.ts` — this story modifies it to add task seeding inside a `$transaction`. The existing `createRequestInput` Zod schema in `src/server/api/schemas/request.ts` does NOT change — task generation is a server-side side effect, not a form field.
- **`request.list` returns `_count: { tasks: true }`** — after this story, newly created requests will show a non-zero task count in `RequestCard`. No changes needed to `list` procedure.
- **90 tests passing** at Story 2.2 completion — baseline for this story. New tests must bring total to 94+.
- **`NewRequestForm.tsx` submits to `request.create`** — after this story, `onSuccess` in `NewRequestForm` fires after the transaction completes (both Request and TaskItem records committed). No change needed in the form component.
- **`src/store/ui.ts` `activeRequestId`** — Story 2.4 will use this to load tasks via `task.getByRequest`. Not needed for this story.
- **Prisma custom output path:** Generated client at `generated/prisma/` — aliased to `@prisma/client` in `next.config.js`. Always import enums from `~/server/db` in router files, never directly from `generated/prisma`.
- **Session strategy is JWT** (`strategy: "jwt"`) — `ctx.session.user.id` is the `UserAccount.id`. No change from Story 2.2.

---

### Git Intelligence (HEAD: `a0784de`)

Recent commits:

- `a0784de` — Story 2.2: HR request creation (code review fixes) — `requestRouter` with `create` + `list`, `NewRequestForm`, `RequestCard`, `StatusBadge`
- `fc999af` — Story 2.1: request & task data models — `TaskItem` schema, enums, migrations
- `f71c2fa` — Story 1.6: role-scoped app shell & navigation

**Next commit should be:** `feat: Story 2.3 — auto-generated task list seeding on request creation`

---

### Project Structure Notes

Alignment with `docs/planning-artifacts/architecture.md#Project Structure`:

- `src/server/api/routers/task.ts` — matches `server/routers/task.ts` spec (FR16–FR22)
- `src/server/api/routers/task.test.ts` — co-located test (mandatory per spec)
- `request.ts` modification scoped to `create` mutation only — no new files for request logic

No conflicts with existing structure. `taskRouter` is not yet registered in `root.ts` — this story creates and registers it.

### References

- Story 2.3 ACs (4 criteria): [Source: docs/planning-artifacts/epics.md#Story 2.3]
- `TaskItem` model field spec: [Source: prisma/schema.prisma#model TaskItem]
- `technicianProcedure` definition and access rules: [Source: src/lib/auth/rbac.ts]
- Enum runtime value exports: [Source: src/server/db/index.ts]
- tRPC `verbNoun` naming convention: [Source: docs/planning-artifacts/architecture.md#tRPC Procedure Naming Conventions]
- `$transaction` for atomic writes: [Source: docs/planning-artifacts/architecture.md#Data Architecture]
- `technicianProcedure` access matrix: [Source: docs/planning-artifacts/architecture.md#tRPC Procedure Protection]
- Co-located test placement: [Source: docs/planning-artifacts/architecture.md#Test Placement]
- No migration needed (schema from Story 2.1): [Source: prisma/schema.prisma + docs/implementation-artifacts/2-1-core-request-task-data-models.md]
- `createRequestInput` unchanged: [Source: src/server/api/schemas/request.ts]
- FR16: auto-generated task list per request type: [Source: docs/planning-artifacts/epics.md#FR16]
- NFR2 (workflow actions < 1s): [Source: docs/planning-artifacts/epics.md#NonFunctional Requirements]

## Dev Agent Record

### Agent Model Used

claude-sonnet-4-5 (code review + fixes by Cascade)

### Debug Log References

- Code review identified: missing $transaction, wrong RBAC procedure, templates in wrong file, stale titles, no tests
- Fix session: task.ts required full overwrite via shell due to editor corruption from partial edits
- Vitest failure: task.test.ts importing ./task pulled in next-auth transitively; fixed by importing from ./taskTemplates directly

### Completion Notes List

- Templates extracted to `src/server/api/routers/taskTemplates.ts` (pure data, no server deps — Vitest-safe)
- `task.ts` imports from `taskTemplates.ts` and re-exports; `taskRouter` uses `technicianProcedure` (TECHNICIAN/SUPERVISOR/ADMIN only)
- `request.create` wrapped in `ctx.prisma.$transaction`; tasks mapped from template `order` field directly (no index+1)
- `request.ts` imports `TASK_TEMPLATES` from `./task`; no inline template definitions remain
- `root.ts` registers `task: taskRouter`
- `task.test.ts` imports from `./taskTemplates` to avoid next-auth resolution failure in Vitest
- Existing `request.test.ts` (7 tests) retained as-is; total now 103 passing

### File List

- `src/server/api/routers/taskTemplates.ts` — NEW: exported ONBOARDING_TASKS, DEPARTURE_TASKS, TASK_TEMPLATES
- `src/server/api/routers/task.ts` — NEW: taskRouter with getByRequest (technicianProcedure) + re-exports
- `src/server/api/routers/task.test.ts` — NEW: 4 unit tests for template data (imports from taskTemplates)
- `src/server/api/routers/request.ts` — MODIFIED: $transaction, imports TASK_TEMPLATES from task, removed inline templates and getByRequest
- `src/server/api/root.ts` — MODIFIED: registered task: taskRouter
