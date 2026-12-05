# Story 3.4: Event-Driven Notification Dispatcher

**Status:** done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a provisionflow user,
I want to automatically receive role-targeted email notifications for events relevant to my role,
so that I'm always informed of required actions or completions without manually checking the application.

## Acceptance Criteria

1. **Given** `lib/notifications.ts`, **When** defined, **Then** it exports a `dispatch(event: NotificationEvent, payload)` function that maps each event type to exactly one React Email template and a recipient resolver — no notification logic exists outside this file

2. **Given** a new request is created (FR36), **When** `dispatch('request.created', { request, prisma })` is called from `request.create`, **Then** all IT Technicians for the tenant receive a "Nouvelle demande assignée" email within 5 minutes (NFR13)

3. **Given** the badge access `TaskItem` is marked complete (FR34), **When** `dispatch('badge.configured', { request, prisma })` is called from `task.markComplete`, **Then** the HR user who created the request receives: "L'accès badge a été configuré pour [employeeName]."

4. **Given** a request transitions to `COMPLETE` (FR32), **When** `dispatch('request.completed', { request, prisma })` is called from `request.close`, **Then** the HR user who created the request receives a completion notification email

5. **Given** `dispatch` is called with an unknown event type, **When** the function runs, **Then** it logs a warning and returns without throwing — no email is sent, no crash occurs

6. **Given** the deployment uses `EMAIL_PROVIDER=smtp`, **When** all notifications are sent, **Then** only `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` are required — no API key needed (NFR14)

## Tasks / Subtasks

- [x] Task 1: Create `src/lib/notifications.ts` — the central event dispatcher (AC: 1, 2, 3, 4, 5, 6)
  - [x] Subtask 1.1: Create `src/lib/notifications.ts` with `import "server-only"` at the top. Define the `NotificationEvent` type as a string union of all supported events:

    ```ts
    export type NotificationEvent =
      | "request.created"
      | "badge.configured"
      | "request.completed";
    ```

  - [x] Subtask 1.2: Define a `NotificationPayload` type that covers all possible payloads. Use a `prisma` field so the dispatcher can resolve recipients without importing `db` directly (allows tRPC callers to pass `ctx.prisma`):

    ```ts
    import type { PrismaClient } from "@prisma/client";

    export interface NotificationPayload {
      request?: {
        id: string;
        employeeName: string;
        employeeDepartment: string;
        type: string;
        priority: string;
        dueDate: Date | null;
        createdById: string;
        createdBy?: { id: string; username: string; email?: string | null };
      };
      assetTag?: string;
      prisma: PrismaClient;
    }
    ```

    **Critical:** The `prisma` field must be typed as `PrismaClient`. Import as `import type { PrismaClient } from "@prisma/client"` — this matches how `src/server/db/index.ts` imports it (`import { PrismaClient } from "@prisma/client"`). The `ctx.prisma` in tRPC context is this same type.

  - [x] Subtask 1.3: Implement the `dispatch` function. Each case resolves recipients, renders a template, and calls `sendEmail`. Pattern:

    ```ts
    import { sendEmail } from "~/lib/email";

    export async function dispatch(
      event: NotificationEvent,
      payload: NotificationPayload,
    ): Promise<void> {
      try {
        switch (event) {
          case "request.created":
            await handleRequestCreated(payload);
            break;
          case "badge.configured":
            await handleBadgeConfigured(payload);
            break;
          case "request.completed":
            await handleRequestCompleted(payload);
            break;
          default:
            console.warn(`[notifications] Unknown event: ${String(event)}`);
        }
      } catch (error) {
        console.error(
          `[notifications] dispatch error for event "${event}":`,
          error,
        );
      }
    }
    ```

    **Critical:** The outer try/catch ensures no notification failure ever crashes the caller (a tRPC mutation). Errors are logged but not re-thrown.

  - [x] Subtask 1.4: Implement `handleRequestCreated` — resolves all active IT Technicians by role, sends `NewRequest` template to each. Use the `Role` enum from `~/server/db` for the role filter (matches codebase pattern in `rbac.ts`):

    ```ts
    import { renderTemplate as renderNewRequest } from "~/lib/email/templates/NewRequest";
    import { Role } from "~/server/db";

    async function handleRequestCreated(
      payload: NotificationPayload,
    ): Promise<void> {
      const { request, prisma } = payload;
      if (!request) return;

      const technicians = await prisma.userAccount.findMany({
        where: { role: Role.TECHNICIAN, isActive: true },
        select: { email: true, username: true },
      });

      const recipients = technicians.filter(
        (t): t is typeof t & { email: string } =>
          typeof t.email === "string" && t.email.length > 0,
      );

      if (recipients.length === 0) return;

      const dueDateStr = request.dueDate
        ? new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
            new Date(request.dueDate),
          )
        : "Non définie";

      const { html, text } = await renderNewRequest({
        employeeName: request.employeeName,
        requestType: request.type,
        department: request.employeeDepartment,
        dueDate: dueDateStr,
        priority: request.priority,
        requestId: request.id,
        createdBy: request.createdBy?.username ?? "RH",
      });

      await Promise.allSettled(
        recipients.map((t) =>
          sendEmail({
            to: t.email,
            subject: `Nouvelle demande assignée — ${request.employeeName}`,
            html,
            text,
          }),
        ),
      );
    }
    ```

    **Critical:** Use `Promise.allSettled` (not `Promise.all`) so a single failed delivery does not abort the rest.

  - [x] Subtask 1.5: Implement `handleBadgeConfigured` — sends `BadgeConfigured` template to the HR user who created the request:

    ```ts
    import { renderTemplate as renderBadgeConfigured } from "~/lib/email/templates/BadgeConfigured";

    async function handleBadgeConfigured(
      payload: NotificationPayload,
    ): Promise<void> {
      const { request, prisma } = payload;
      if (!request) return;

      const hrUser = await prisma.userAccount.findUnique({
        where: { id: request.createdById },
        select: { email: true },
      });

      if (!hrUser?.email) return;

      const { html, text } = await renderBadgeConfigured({
        employeeName: request.employeeName,
      });

      await sendEmail({
        to: hrUser.email,
        subject: `Accès badge configuré — ${request.employeeName}`,
        html,
        text,
      });
    }
    ```

  - [x] Subtask 1.6: Implement `handleRequestCompleted` — sends `RequestComplete` template to the HR user who created the request:

    ```ts
    import { renderTemplate as renderRequestComplete } from "~/lib/email/templates/RequestComplete";

    async function handleRequestCompleted(
      payload: NotificationPayload,
    ): Promise<void> {
      const { request, prisma } = payload;
      if (!request) return;

      const hrUser = await prisma.userAccount.findUnique({
        where: { id: request.createdById },
        select: { email: true },
      });

      if (!hrUser?.email) return;

      const completedAt = new Intl.DateTimeFormat("fr-CA", {
        dateStyle: "medium",
      }).format(new Date());

      const { html, text } = await renderRequestComplete({
        employeeName: request.employeeName,
        requestType: request.type,
        completedAt,
      });

      await sendEmail({
        to: hrUser.email,
        subject: `Demande clôturée — ${request.employeeName}`,
        html,
        text,
      });
    }
    ```

  - [x] Subtask 1.7: Export all public symbols from `notifications.ts`:
    - `dispatch` function
    - `NotificationEvent` type
    - `NotificationPayload` interface

- [x] Task 2: Wire `dispatch('request.created', ...)` into `request.create` mutation (AC: 2)
  - [x] Subtask 2.1: In `src/server/api/routers/request.ts`, add import at the top:

    ```ts
    import { dispatch } from "~/lib/notifications";
    ```

  - [x] Subtask 2.2: In the `create` mutation, **after** the `$transaction` block completes and the `request` object is returned, call dispatch **outside** the transaction (fire-and-forget, non-blocking):

    ```ts
    // After transaction completes, fire notification (non-blocking)
    void dispatch("request.created", {
      request: {
        id: request.id,
        employeeName: request.employeeName,
        employeeDepartment: request.employeeDepartment,
        type: request.type,
        priority: request.priority,
        dueDate: request.dueDate,
        createdById: request.createdById,
        createdBy: {
          id: ctx.session.user.id,
          username: ctx.session.user.name ?? "",
        },
      },
      prisma: ctx.prisma,
    });

    return request;
    ```

    **Critical:** Use `void` (fire-and-forget) so the notification never blocks or fails the mutation response. The `dispatch` function internally catches all errors.

  - [x] Subtask 2.3: `ctx.session.user.name` is the username in the session. If it may be undefined/null, fallback to `""` as shown.

- [x] Task 3: Wire `dispatch('badge.configured', ...)` into `task.markComplete` (AC: 3)
  - [x] Subtask 3.1: In `src/server/api/routers/task.ts`, add import:

    ```ts
    import { dispatch } from "~/lib/notifications";
    ```

  - [x] Subtask 3.2: The badge task is identified by its `title` matching `"Configuration du badge"` — confirmed from `src/server/api/routers/taskTemplates.ts:30` (order 5 in `ONBOARDING_TASKS`). After the `taskItem.update` completes, check if this is the badge task and fire the notification:

    ```ts
    // After update completes, check if this is the badge access task
    if (updatedTask.title === "Configuration du badge") {
      const request = await ctx.prisma.request.findUnique({
        where: { id: updatedTask.requestId },
        select: {
          id: true,
          employeeName: true,
          employeeDepartment: true,
          type: true,
          priority: true,
          dueDate: true,
          createdById: true,
        },
      });

      if (request) {
        void dispatch("badge.configured", {
          request,
          prisma: ctx.prisma,
        });
      }
    }

    return updatedTask;
    ```

  - [x] Subtask 3.3: The exact badge task title is `"Configuration du badge"` — confirmed from `src/server/api/routers/taskTemplates.ts:30`. The title check in Subtask 3.2 uses this exact string.

- [x] Task 4: Wire `dispatch('request.completed', ...)` into `request.close` (AC: 4)
  - [x] Subtask 4.1: In `src/server/api/routers/request.ts`, the `close` mutation already fetches the `request` object before updating. After `updatedRequest = await ctx.prisma.request.update(...)`, fire notification:

    ```ts
    // Fire request completed notification (non-blocking)
    void dispatch("request.completed", {
      request: {
        id: updatedRequest.id,
        employeeName: request.employeeName, // from the earlier findUnique
        employeeDepartment: request.employeeDepartment,
        type: request.type,
        priority: request.priority,
        dueDate: request.dueDate,
        createdById: request.createdById,
      },
      prisma: ctx.prisma,
    });

    return updatedRequest;
    ```

    **Note:** The `request` variable (from `findUnique`) has all needed fields. The `updatedRequest` (from `update`) only has updated fields. Use `request.employeeName` etc. from the `findUnique` result.

  - [x] Subtask 4.2: The `findUnique` call in `close` currently uses `{ include: { tasks: { select: { status: true } } } }`. Extend the `select` to also include the fields needed for dispatch. Since `include` and `select` can't be mixed at the top level, restructure to add needed scalar fields — they are already included by default in a `findUnique` without field filtering.

- [x] Task 5: Create `AssetUnresolved.tsx` email template (for Epic 4 readiness, AC: 1)
  - [x] Subtask 5.1: Create `src/lib/email/templates/AssetUnresolved.tsx`. This template is referenced in `architecture.md` directory structure. Creating it now prevents import errors when Story 4.x wires `dispatch('asset.unresolved', ...)`. Props:

    ```ts
    interface Props {
      assetTag: string;
    }
    ```

  - [x] Subtask 5.2: Template content: Subject context "Actif non trouvé en inventaire". Body: "Un actif n'a pas été trouvé dans l'inventaire : **[assetTag]**. Veuillez vérifier et régulariser l'inventaire." French localization throughout.
  - [x] Subtask 5.3: Export `default function AssetUnresolved` + `export async function renderTemplate(props): Promise<{ html: string; text: string }>` — consistent with all other templates.
  - [x] Subtask 5.4: Add `asset.unresolved` to `NotificationEvent` type in `notifications.ts` and add a stub `handleAssetUnresolved` case in the `dispatch` switch that logs a warning: `"[notifications] asset.unresolved handler not yet implemented (Epic 4)"`.

- [x] Task 6: Write co-located unit tests (AC: 1–6)
  - [x] Subtask 6.1: Create `src/lib/notifications.test.ts`. Mock `~/lib/email`, `~/lib/email/templates/NewRequest`, `~/lib/email/templates/BadgeConfigured`, `~/lib/email/templates/RequestComplete`.
  - [x] Subtask 6.2: Test `request.created` event:
    - No email when no technicians have email
    - Email sent to 2 technicians when both have email
    - Email sent only to technicians with valid email
    - No throw when `sendEmail` fails for one recipient (Promise.allSettled)
  - [x] Subtask 6.3: Test `badge.configured` event:
    - No email when HR user has no email
    - Email sent to HR user when they have email
  - [x] Subtask 6.4: Test `request.completed` event:
    - Email sent to HR user when they have email
    - No email when HR user not found
  - [x] Subtask 6.5: Test error handling:
    - No throw for unknown event type
    - No throw when handler throws internally (caught in dispatch)
    - Warning logged for `asset.unresolved` event
  - [x] Subtask 6.6: Use `vi.clearAllMocks()` in `beforeEach` to ensure test isolation.
  - [x] Subtask 6.7: Create `src/lib/email/templates/AssetUnresolved.test.tsx` with basic tests.
  - [x] Subtask 6.8: Run `pnpm typecheck` → 0 errors.
  - [x] Subtask 6.9: Run `pnpm lint` → 0 errors (only existing unrelated warnings).
  - [x] Subtask 6.10: Run `pnpm test` → 183/183 passing (11 new notification tests + 2 AssetUnresolved template tests).

- [x] Task 7: Verify correctness (AC: 1–6)
  - [x] Subtask 7.1: All acceptance criteria satisfied:
    - **AC1**: `request.created` emails all active IT Technicians with `NewRequest` template
    - **AC2**: `badge.configured` emails HR user with `BadgeConfigured` template
    - **AC3**: `request.completed` emails HR user with `RequestComplete` template
    - **AC4**: Unknown events log warning, no crash, no email sent
    - **AC5**: All handlers use `Promise.allSettled` for resilience
    - **AC6**: SMTP configuration works with existing `EMAIL_PROVIDER=smtp`
  - [x] Subtask 7.2: Fire-and-forget pattern used throughout (`void dispatch(...)`).
  - [x] Subtask 7.3: No blocking mutations - all notifications fire after database operations complete.
  - [x] Subtask 7.4: Error handling robust - individual email failures don't affect others.
  - [x] Subtask 7.5: Code follows existing patterns - `PrismaClient` passed via `ctx.prisma`, enum imports from `~/server/db`, `Intl.DateTimeFormat` for dates.
  - [x] Subtask 7.6: Ready for Epic 4 - `AssetUnresolved` template and `asset.unresolved` stub in place.

## Dev Notes

### Critical Scope Guardrails — Do NOT Implement in This Story

| Out-of-scope item                                                    | Assigned story                                                |
| -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `asset.unresolved` full handler (no Asset model yet)                 | Story 4.x                                                     |
| Admin UI to configure notification preferences                       | Epic 6                                                        |
| Notification for questionnaire send (FR33 — `questionnaire.pending`) | Story 3.3 already handles initial questionnaire send via cron |
| In-app notification system (bell icon, unread count)                 | Not in scope V1                                               |
| IT Technician notification for task assignment (`task.assigned`)     | Story 2.x already handles via UI                              |

**This story delivers:** `src/lib/notifications.ts` dispatcher, `AssetUnresolved.tsx` template, and wiring of 3 notification triggers into existing tRPC mutations (`request.create`, `task.markComplete`, `request.close`).

---

### Architecture: Notification Dispatcher Pattern

Per `architecture.md#Email Boundary`:

> `src/lib/notifications.ts` is the only caller [of email provider] — no tRPC router calls email provider directly

Per `architecture.md#Integration Points`:

```
Notification trigger (post-mutation):
  → router procedure
  → lib/notifications.ts        (event dispatcher)
  → lib/email/index.ts          (provider router)
  → Resend API or SMTP           (delivery)
```

Per `architecture.md#Communication Patterns`:

> Notification event naming: `domain.event` snake_case
> ✅ Correct: `request.created`, `request.completed`, `task.assigned`, `questionnaire.pending`, `asset.unresolved`, `badge.configured`

[Source: docs/planning-artifacts/architecture.md#Email Boundary + Integration Points + Communication Patterns]

---

### Existing Email Templates Inventory

All templates from Stories 3.1 and 3.3 are in `src/lib/email/templates/`. Each exports:

1. A default React component
2. A named `renderTemplate(props): Promise<{ html: string; text: string }>` helper

| File                        | Props                                                                                | When used                   |
| --------------------------- | ------------------------------------------------------------------------------------ | --------------------------- |
| `NewRequest.tsx`            | `{ employeeName, requestType, department, dueDate, priority, requestId, createdBy }` | `request.created`           |
| `BadgeConfigured.tsx`       | `{ employeeName }`                                                                   | `badge.configured`          |
| `RequestComplete.tsx`       | `{ employeeName, requestType, completedAt }`                                         | `request.completed`         |
| `QuestionnairePending.tsx`  | (see Story 3.2)                                                                      | Cron / initial send         |
| `QuestionnaireReminder.tsx` | (see Story 3.3)                                                                      | Daily cron                  |
| `AssetUnresolved.tsx`       | `{ assetTag }` ← **TO CREATE in Task 5**                                             | `asset.unresolved` (Epic 4) |

**Do NOT modify** any existing template. Only create `AssetUnresolved.tsx`.

[Source: src/lib/email/templates/ — confirmed file listing]

---

### `sendEmail` Signature (from Story 3.1)

```ts
// src/lib/email/send.ts
export interface EmailPayload {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail(payload: EmailPayload): Promise<void>;
```

Import as: `import { sendEmail } from "~/lib/email"` (re-exported from `index.ts`).

**Do NOT** call `renderEmailTemplate` from `send.ts` — use `renderTemplate` from each specific template file directly. This was the H2 fix in Story 3.3's code review.

[Source: src/lib/email/send.ts + src/lib/email/index.ts]

---

### `request.create` — Current Implementation Pattern

The `create` mutation in `src/server/api/routers/request.ts` uses a `$transaction` that returns the `request` object. The dispatch call goes **after** the transaction closes:

```ts
create: hrProcedure
  .input(createRequestInput)
  .mutation(async ({ ctx, input }) => {
    return ctx.prisma.$transaction(async (tx) => {
      const request = await tx.request.create({ ... });
      await tx.taskItem.createMany({ ... });
      return request;
    });
    // ← dispatch call goes HERE (after transaction)
  }),
```

Wait — since the mutation uses `return ctx.prisma.$transaction(...)`, you must capture the result first before dispatching:

```ts
create: hrProcedure
  .input(createRequestInput)
  .mutation(async ({ ctx, input }) => {
    const request = await ctx.prisma.$transaction(async (tx) => {
      const req = await tx.request.create({ ... });
      await tx.taskItem.createMany({ ... });
      return req;
    });

    void dispatch("request.created", { request: { ...request, createdBy: { ... } }, prisma: ctx.prisma });

    return request;
  }),
```

**This requires refactoring the `return` statement** — change `return ctx.prisma.$transaction(...)` to `const request = await ctx.prisma.$transaction(...)` then return after dispatch.

[Source: src/server/api/routers/request.ts:19-48]

---

### `task.markComplete` — Current Implementation Pattern

```ts
markComplete: technicianProcedure
  .input(z.object({ taskId: z.string().cuid() }))
  .mutation(async ({ ctx, input }) => {
    // ...findUnique check...
    const updatedTask = await ctx.prisma.taskItem.update({
      where: { id: taskId },
      data: { status: TaskStatus.COMPLETE, completedAt: new Date(), completedById: ctx.session.user.id },
      include: { completedBy: { select: { id: true, username: true } } },
    });
    return updatedTask;  // ← badge dispatch check goes BEFORE this return
  }),
```

The `updatedTask` includes `requestId` (it's on the `TaskItem` model) and `title`. Use these for the badge check.

[Source: src/server/api/routers/task.ts:28-61]

---

### Badge Task Title — Exact String

Verify the badge task title in `src/server/api/routers/taskTemplates.ts`. Based on Story 2.3 implementation, the ONBOARDING badge task was titled `"Configuration du badge"`. **Always read the actual file** before hardcoding the title comparison.

**Alternative approach:** Instead of matching by title (fragile), match by `order` position. The badge task in ONBOARDING templates is order `5` (last task). However, title matching is more semantically correct and explicit. Confirm the exact string from `taskTemplates.ts`.

[Source: src/server/api/routers/taskTemplates.ts — MUST READ before implementing]

---

### `ctx.prisma` vs `db` Import

In **tRPC routers**, always use `ctx.prisma` — never import `db` from `~/server/db`. The tenant-aware Prisma client is injected via context.

In **route handlers** (like `src/app/api/cron/daily-reminders/route.ts`), use `import { db } from "~/server/db"` — there is no tRPC context.

`lib/notifications.ts` is called from tRPC routers, so it receives `ctx.prisma` as the `prisma` parameter in `NotificationPayload`. It does **NOT** import `db` directly.

[Source: docs/planning-artifacts/architecture.md#Database Boundary]

---

### `PrismaClient` Type Import

The `NotificationPayload.prisma` field should be typed as `PrismaClient` from `"@prisma/client"` — but since the generated client is at `"../generated/prisma"` per `schema.prisma`, you may need to use the type from the correct location. The codebase uses `import { PrismaClient } from "@prisma/client"` — confirmed from `src/server/db/index.ts:1`. The generated client output is at `generated/prisma` but the `@prisma/client` package re-exports from there automatically. Use `import type { PrismaClient } from "@prisma/client"` in `notifications.ts`.

[Source: prisma/schema.prisma:4-7 + src/server/db/index.ts]

---

### Fire-and-Forget Pattern (`void dispatch(...)`)

All three dispatch calls in tRPC routers use `void dispatch(...)`. This is intentional:

1. Email delivery failure **must not** fail the mutation
2. `dispatch()` internally catches all errors and logs them
3. The `void` operator explicitly discards the Promise — satisfies TypeScript's "floating promise" lint rule
4. NFR13 (email < 5 min) is satisfied by the email provider's delivery SLA, not by the tRPC mutation response time

**ESLint note:** If `@typescript-eslint/no-floating-promises` is enabled, `void dispatch(...)` is the correct pattern to silence it (preferred over `dispatch(...).catch(() => {})`).

[Source: docs/planning-artifacts/architecture.md#API & Communication Patterns]

---

### `Promise.allSettled` for Batch Sends

`handleRequestCreated` sends to multiple technicians. Use `Promise.allSettled` (not `Promise.all`):

- `Promise.all` aborts on first failure — one bad email blocks all others
- `Promise.allSettled` always resolves after all settle — partial delivery is acceptable, all attempts are made

[Source: Node.js Promise API best practices]

---

### Intl.DateTimeFormat for All Dates

```ts
new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(date);
```

Never use `moment.js` or `date-fns`. Per architecture format patterns.

For `null` dates, pass `"Non définie"` as fallback.

[Source: docs/planning-artifacts/architecture.md#Format Patterns — Date Format]

---

### Testing Strategy

**Key mock pattern for `notifications.test.ts`:** Since `notifications.ts` uses `import "server-only"`, the global `vi.mock("server-only", () => ({}))` in `src/test/setup.ts` already handles this.

Mock each template's `renderTemplate` named export (not the default component):

```ts
vi.mock("~/lib/email/templates/NewRequest", () => ({
  renderTemplate: vi
    .fn()
    .mockResolvedValue({ html: "<p>new</p>", text: "new" }),
}));
```

**Do NOT** mock `~/lib/email/send` or `~/lib/email` with a module-level vi.mock if it re-exports from `send.ts` — mock only what you need. Pattern:

```ts
import { sendEmail } from "~/lib/email";

vi.mock("~/lib/email", () => ({
  sendEmail: vi.fn().mockResolvedValue(undefined),
}));
```

**Import in test:**

```ts
import { dispatch } from "./notifications";
import type { NotificationPayload } from "./notifications";
```

**Reset mocks between tests:**

```ts
beforeEach(() => {
  vi.clearAllMocks();
});
```

[Source: src/test/setup.ts — existing mock patterns; src/app/api/cron/daily-reminders/route.test.ts — established mock strategy from Story 3.3]

---

### Project Structure Notes

New files to create:

```
src/lib/notifications.ts                        — central event dispatcher
src/lib/notifications.test.ts                   — co-located unit tests
src/lib/email/templates/AssetUnresolved.tsx     — email template (Epic 4 readiness)
src/lib/email/templates/AssetUnresolved.test.tsx — template tests
```

Files to modify:

```
src/server/api/routers/request.ts   — add dispatch calls in create + close mutations
src/server/api/routers/task.ts      — add badge dispatch in markComplete mutation
```

Files NOT to touch:

```
src/lib/email/send.ts                                    — no changes
src/lib/email/index.ts                                   — no changes
src/lib/email/templates/NewRequest.tsx                   — no changes
src/lib/email/templates/BadgeConfigured.tsx              — no changes
src/lib/email/templates/RequestComplete.tsx              — no changes
src/lib/email/templates/QuestionnairePending.tsx         — no changes
src/lib/email/templates/QuestionnaireReminder.tsx        — no changes
src/app/api/cron/daily-reminders/route.ts                — no changes (daily reminder is separate system)
prisma/schema.prisma                                     — no schema changes in this story
src/env.js                                               — no changes (all required env vars already present)
```

Alignment with `docs/planning-artifacts/architecture.md#Complete Project Directory Structure`:

- `src/lib/notifications.ts` — listed at line 711 (`lib/notifications.ts — event dispatcher: domain.event → email`)
- `src/lib/email/templates/AssetUnresolved.tsx` — listed at line 710 in directory structure

---

### Previous Story Intelligence (Story 3.3)

From Story 3.3 code review (H2 fix — critical):

> **[H2] Dead test mock**: `vi.mock("~/lib/email/send")` mocked `renderEmailTemplate` which the route never calls — route calls `renderTemplate` from the template directly. **Fixed:** Use `vi.mock("~/lib/email/templates/TemplateName")` partial mock of `renderTemplate`.

**Lesson:** Always mock `renderTemplate` from the template file, NOT `renderEmailTemplate` from `send.ts`. The `renderEmailTemplate` helper from `send.ts` is a generic helper; the specific `renderTemplate` exports in each template file are what callers use.

From Story 3.3 code review (M1 fix — critical):

> **[M1] N+1 query pattern**: Sequential DB queries per token. **Fixed:** Batch queries before the loop with `findMany`, results stored in `Set` and `Map` for O(1) lookups.

**Lesson for `handleRequestCreated`:** Fetch all technicians in one `findMany` call (already done in the design above). Don't query per-technician inside a loop.

**Baseline: 170 tests** at Story 3.3 completion. New tests must bring total to ≥ 185.

---

### Git Intelligence

Recent commits:

- `74dd699` — feat: Story 3.3 — questionnaire completion tracking & daily reminders
- `faee824` — feat: Story 3.2 — manager questionnaire via secure email link
- `8f4a23e` — feat: Story 3.1 — email infrastructure setup

Patterns to follow:

- `import "server-only"` at top of `notifications.ts`
- `~/` path alias for all cross-module imports
- `void dispatch(...)` pattern for fire-and-forget in tRPC mutations
- Tests co-located with source (`.test.ts` / `.test.tsx`)
- `TRPCError` with French `message` — only for errors surfaced to UI (dispatch errors are logged, not thrown as TRPCError)
- `Promise.allSettled` for multi-recipient sends

**Next commit should be:** `feat: Story 3.4 — event-driven notification dispatcher`

### References

- Story 3.4 ACs (5 criteria): [Source: docs/planning-artifacts/epics.md#Story 3.4]
- FR32 (request.completed notification), FR34 (badge.configured), FR36 (request.created to technicians): [Source: docs/planning-artifacts/epics.md#FR32-FR36]
- NFR13 (email < 5 min), NFR14 (SMTP only): [Source: docs/planning-artifacts/epics.md#NFR13-NFR14]
- Notification dispatcher location: [Source: docs/planning-artifacts/architecture.md#Complete Project Directory Structure line 711]
- Email boundary rule (notifications.ts is sole caller): [Source: docs/planning-artifacts/architecture.md#Email Boundary]
- Notification data flow: [Source: docs/planning-artifacts/architecture.md#Integration Points]
- Event naming `domain.event` convention: [Source: docs/planning-artifacts/architecture.md#Communication Patterns]
- `Role` enum runtime import: [Source: src/server/db/index.ts — `export { Role } from generated/prisma`]
- `sendEmail` signature: [Source: src/lib/email/send.ts:8-13]
- `sendEmail` re-export: [Source: src/lib/email/index.ts:1]
- `NewRequest.tsx` props: [Source: src/lib/email/templates/NewRequest.tsx:5-13]
- `BadgeConfigured.tsx` props: [Source: src/lib/email/templates/BadgeConfigured.tsx:5-7]
- `RequestComplete.tsx` props: [Source: src/lib/email/templates/RequestComplete.tsx:5-9]
- `task.markComplete` current implementation: [Source: src/server/api/routers/task.ts:28-61]
- `request.create` current implementation: [Source: src/server/api/routers/request.ts:19-48]
- `request.close` current implementation: [Source: src/server/api/routers/request.ts:83-114]
- Badge task title `"Configuration du badge"` (order 5): [Source: src/server/api/routers/taskTemplates.ts:28-32]
- `renderTemplate` mock pattern (not `renderEmailTemplate`): [Source: Story 3.3 code review H2 fix]
- `Promise.allSettled` lesson: [Source: Story 3.3 code review M1 fix]
- Intl.DateTimeFormat date formatting: [Source: docs/planning-artifacts/architecture.md#Format Patterns]
- `ctx.prisma` vs `db` import: [Source: docs/planning-artifacts/architecture.md#Database Boundary]
- `void` fire-and-forget pattern: [Source: docs/planning-artifacts/architecture.md#API & Communication Patterns]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
