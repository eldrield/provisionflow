# Story 2.2: HR Creates Onboarding & Departure Requests

Status: ready-for-dev

## Story

As an HR staff member,
I want to create structured onboarding and departure requests with employee info, due date, and priority,
so that IT has a complete, trackable work item without any email or verbal communication.

## Acceptance Criteria

1. **Given** an HR user is authenticated, **When** they click "+ Nouvelle demande" on the requests page, **Then** a `NewRequestForm` appears with fields: employee name, department, site, request type (Onboarding/Departure), due date (date picker), priority (Urgent/Standard/Low), and optional technician assignment.

2. **Given** the form is submitted with all required fields, **When** the `request.create` hrProcedure executes, **Then** a new `Request` record is created in the DB with `status: PENDING` and the HR user as `createdById`; a success Toast "Demande créée." appears bottom-right.

3. **Given** the form is submitted with a missing required field, **When** the submit button is clicked, **Then** inline validation errors appear below each invalid field (`text-red-400 text-xs mt-1`) — no toast, no redirect.

4. **Given** an HR user navigates to `/requests`, **When** the `request.list` hrProcedure runs, **Then** only requests they created are returned (role-scoped), each showing status, priority badge, due date, and employee name.

5. **Given** a `request.create` call, **When** it completes, **Then** the server responds within 1 second (NFR2).

## Tasks / Subtasks

- [x] Task 1: Create `src/server/api/routers/request.ts` with `request.create` and `request.list` procedures (AC: 1, 2, 4, 5)
  - [x] Subtask 1.1: Define Zod input schema for `request.create` — all required fields + optional `assignedTechnicianId`
  - [x] Subtask 1.2: Implement `request.create` as `hrProcedure` — insert `Request` with `status: PENDING`, `createdById` from session
  - [x] Subtask 1.3: Implement `request.list` as `hrProcedure` — query filtered by `createdById: ctx.session.user.id`, return with `tasks` count
  - [x] Subtask 1.4: Register `requestRouter` in `src/server/api/root.ts`

- [x] Task 2: Create `src/components/requests/NewRequestForm.tsx` (AC: 1, 2, 3)
  - [x] Subtask 2.1: Build form with React Hook Form + Zod resolver — fields: `employeeName`, `employeeDepartment`, `employeeSite`, `type`, `dueDate`, `priority`, optional `assignedTechnicianId`
  - [x] Subtask 2.2: Wire `request.create` mutation with `onSuccess` Toast "Demande créée." and form reset
  - [x] Subtask 2.3: Wire `onError` Toast "La demande n'a pas pu être créée." (4s, bottom-right)
  - [x] Subtask 2.4: Render inline field errors as `<p className="text-red-400 text-xs mt-1">` (level 1 error — no toast)
  - [x] Subtask 2.5: Show 12px inline spinner on submit button while mutation is pending

- [x] Task 3: Create `src/components/requests/RequestCard.tsx` with skeleton variant (AC: 4)
  - [x] Subtask 3.1: Build `RequestCard` displaying: employee name, status `StatusBadge`, priority badge, due date (formatted with `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' })`)
  - [x] Subtask 3.2: Build `RequestCardSkeleton` — `bg-slate-800 animate-pulse` matching card dimensions
  - [x] Subtask 3.3: Write co-located `RequestCard.test.tsx`

- [x] Task 4: Create `src/components/requests/StatusBadge.tsx` (AC: 4)
  - [x] Subtask 4.1: Implement `StatusBadge` with 5 semantic variants: `PENDING` (slate), `IN_PROGRESS` (blue), `COMPLETE` (emerald), `OVERDUE` (red solid), `BLOCKED` (amber)
  - [x] Subtask 4.2: Implement `PriorityBadge` with 3 variants: `URGENT` (red), `STANDARD` (slate), `LOW` (slate/dim)

- [x] Task 5: Update `src/app/(app)/requests/page.tsx` — replace placeholder with functional list + form trigger (AC: 1, 4)
  - [x] Subtask 5.1: Fetch `request.list` with `api.request.list.useQuery()` — show 3 `RequestCardSkeleton`s while loading
  - [x] Subtask 5.2: Add "+ Nouvelle demande" button (visible only when user role is HR or ADMIN)
  - [x] Subtask 5.3: Mount `NewRequestForm` in a Sheet (shadcn) that opens on button click
  - [x] Subtask 5.4: On successful mutation, close Sheet and invalidate `request.list` query

- [x] Task 6: Verify correctness and run tests (AC: 2, 3, 5)
  - [x] Subtask 6.1: `pnpm typecheck` → 0 errors
  - [x] Subtask 6.2: `pnpm lint` → 0 errors
  - [x] Subtask 6.3: `pnpm test` → all existing tests pass (0 regressions)
  - [x] Subtask 6.4: Manual test — create an onboarding request and verify DB record has `status: PENDING`, `createdById` matches HR session user

## Dev Notes

### Critical Scope Guardrails — Do NOT Implement in This Story

| Out-of-scope item                                             | Assigned story |
| ------------------------------------------------------------- | -------------- |
| Auto-generated task list (TaskItem records seeded on create)  | Story 2.3      |
| Split workspace layout (330px list panel + flex detail panel) | Story 2.4      |
| Optimistic task completion + `task.markComplete`              | Story 2.5      |
| Request closure + `InlineConfirm` + `request.close`           | Story 2.6      |
| Supervisor view + `request.getAll` + reassignment             | Story 2.7      |
| `RequestDetail.tsx` — full detail panel with task list        | Story 2.4      |
| `FilterPanel.tsx`                                             | Story 2.7      |
| `ProgressHeader.tsx`                                          | Story 2.5      |

**This story delivers:** `requestRouter` with `create` + `list`, `NewRequestForm`, `RequestCard` + skeleton, `StatusBadge`, and a functional `/requests` page for HR role.

---

### tRPC Router: `request.ts` — Required Procedures

#### `request.create` — `hrProcedure`

```ts
// src/server/api/routers/request.ts
import { createTRPCRouter } from "~/server/api/trpc";
import { hrProcedure } from "~/lib/auth/rbac";
import { z } from "zod";
import { RequestType, Priority } from "~/server/db";

export const requestRouter = createTRPCRouter({
  create: hrProcedure
    .input(
      z.object({
        employeeName: z.string().min(1, "Le nom est requis"),
        employeeDepartment: z.string().min(1, "Le département est requis"),
        employeeSite: z.string().min(1, "Le site est requis"),
        type: z.nativeEnum(RequestType),
        priority: z.nativeEnum(Priority).default(Priority.STANDARD),
        dueDate: z.string().datetime().optional().nullable(),
        assignedTechnicianId: z.string().cuid().optional().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.request.create({
        data: {
          ...input,
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          createdById: ctx.session.user.id,
          // status defaults to PENDING per schema
        },
      });
    }),

  list: hrProcedure.query(async ({ ctx }) => {
    return ctx.prisma.request.findMany({
      where: { createdById: ctx.session.user.id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { tasks: true } } },
    });
  }),
});
```

**Key points:**

- `hrProcedure` from `~/lib/auth/rbac` — HR and ADMIN only
- `ctx.session.user.id` is the `UserAccount.id` (not NextAuth `User.id` — see Session Augmentation below)
- `status` NOT included in input — always `PENDING` from schema default
- `assignedTechnicianId` optional — HR may leave unassigned at creation (Story 2.7 handles reassignment)
- `dueDate` accepted as ISO 8601 string, converted to `Date` before Prisma insert — **never pass raw string to Prisma DateTime field**

#### `request.list` — Role-scoped filter

`request.list` uses `where: { createdById: ctx.session.user.id }` — HR sees only their own requests (FR15, FR6). The Supervisor's unscoped `request.getAll` is out of scope (Story 2.7).

---

### `root.ts` — Register the router

```ts
// src/server/api/root.ts (add to appRouter)
import { requestRouter } from "~/server/api/routers/request";

export const appRouter = createTRPCRouter({
  healthz: publicProcedure.query(() => ({ status: "ok" as const })),
  request: requestRouter,
});
```

---

### Session User ID — Confirmed Safe to Use

`ctx.session.user.id` **IS** the `UserAccount.id`. Confirmed from `src/lib/auth/config.ts`:

```ts
// In authorize(): returns { id: userAccount.id, ... }
// In jwt callback: token.id = user.id  → this is UserAccount.id
// In session callback: id: token.id as string
```

**Use `ctx.session.user.id` directly as `createdById`** — no additional lookup or alternative field needed.

> [Source: src/lib/auth/config.ts — authorize() returns `{ id: userAccount.id }`, propagated via jwt→session callbacks]

### Session Strategy — JWT (not Database Sessions)

`src/lib/auth/auth.config.ts` confirms `session: { strategy: "jwt", maxAge: 30 * 60 }`. This means:

- Sessions are JWT tokens, not DB rows — `ctx.prisma.session` is NOT used
- Role/permissions are embedded in the JWT at sign-in and **not refreshed on subsequent requests** (only re-read on fresh sign-in)
- This is fine for Story 2.2 — `createdById` is set once at request creation from the JWT-embedded `user.id`
- No impact on `request.create` or `request.list` procedures

---

### Form: `NewRequestForm.tsx` — React Hook Form + Zod

**Pattern:** React Hook Form with Zod resolver. Validation fires on submit only (not `onChange`) — per architecture spec. Field errors render at level 1 (inline), mutation errors at level 2 (Toast).

```tsx
// Key structure (not exhaustive)
const schema = z.object({
  employeeName: z.string().min(1, "Le nom est requis"),
  employeeDepartment: z.string().min(1, "Le département est requis"),
  employeeSite: z.string().min(1, "Le site est requis"),
  type: z.nativeEnum(RequestType),
  priority: z.nativeEnum(Priority),
  dueDate: z.string().optional().nullable(),
  assignedTechnicianId: z.string().optional().nullable(),
});

// Error display — level 1 only, never toast for validation
{
  errors.employeeName && (
    <p className="text-red-400 text-xs mt-1">{errors.employeeName.message}</p>
  );
}
```

**Required shadcn components:** `Input`, `Select`, `Button` — already available. Date picker: use shadcn `Popover` + `Calendar` component (`npx shadcn@latest add calendar popover` if not yet added). Priority and type: `Select` with `SelectItem` for each enum value.

**Toast prerequisite:** Verify `src/components/ui/sonner.tsx` or `src/components/ui/toast.tsx` is present (added during Story 1 shadcn init or earlier stories). The architecture spec calls for `toast.error(...)` / `toast.success(...)` — check which toast library is wired in `src/app/layout.tsx` (`<Toaster />` or `<Sonner />`). If not present: `npx shadcn@latest add sonner` and add `<Toaster />` to `src/app/layout.tsx`.

**French labels for enum values:**

- `RequestType.ONBOARDING` → "Intégration"
- `RequestType.DEPARTURE` → "Départ"
- `Priority.URGENT` → "Urgent"
- `Priority.STANDARD` → "Standard"
- `Priority.LOW` → "Faible"

**Submit flow:**

1. `onSubmit` → `createRequest.mutate(data)`
2. Pending → show 12px inline spinner on button, disable button
3. `onSuccess` → `toast.success("Demande créée.")` + `form.reset()` + close Sheet
4. `onError` → `toast.error("La demande n'a pas pu être créée.")` (4s, bottom-right)

---

### `StatusBadge.tsx` — 5 Semantic Variants

```tsx
// src/components/requests/StatusBadge.tsx
const statusConfig: Record<
  RequestStatus,
  { label: string; className: string }
> = {
  PENDING: { label: "En attente", className: "bg-slate-700 text-slate-300" },
  IN_PROGRESS: { label: "En cours", className: "bg-blue-900 text-blue-300" },
  COMPLETE: { label: "Terminée", className: "bg-emerald-900 text-emerald-300" },
  OVERDUE: { label: "En retard", className: "bg-red-600 text-white" }, // solid red per UX spec
  BLOCKED: { label: "Bloquée", className: "bg-amber-900 text-amber-300" },
};
```

Import `RequestStatus` from `~/server/db` (value import, not type — enum values needed at runtime).

---

### `RequestCard.tsx` — List Item Design

Per UX spec:

- Overdue cards: `bg-[#1a0505]` background + solid red `StatusBadge`
- Completed cards: `opacity-[0.55]`
- Date format: `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' }).format(new Date(dueDate))`
- Skeleton: `<div className="bg-slate-800 animate-pulse rounded-lg h-20 w-full" />`

```tsx
// RequestCard receives a Request object from request.list query
interface RequestCardProps {
  request: RouterOutputs["request"]["list"][number];
  onClick?: () => void;
  isActive?: boolean;
}
```

Use `RouterOutputs` from `~/trpc/react` for the inferred type — do not manually type the prop shape. This ensures it stays in sync with the tRPC router output automatically.

---

### `/requests` Page — Sheet + List

```tsx
// src/app/(app)/requests/page.tsx (outline)
"use client";
// 1. Fetch requests with useQuery
// 2. "+" button visible for HR/ADMIN (check session role)
// 3. Sheet state: isOpen / setIsOpen
// 4. While loading: render 3 RequestCardSkeleton
// 5. On success: setIsOpen(false) + invalidate query (done inside NewRequestForm onSuccess)
```

**Sheet component:** Use shadcn `Sheet` (side="right") to mount `NewRequestForm`. The form closes and the list auto-refreshes via TanStack Query invalidation in the mutation's `onSuccess` handler.

**Role-gated button:** Check `session.user.role === "HR" || session.user.role === "ADMIN"` — only show "+ Nouvelle demande" to authorized roles.

---

### Error Handling Levels Summary

| Scenario                         | Level              | Component                                   | Message                             |
| -------------------------------- | ------------------ | ------------------------------------------- | ----------------------------------- |
| Required field missing on submit | 1 (inline)         | `<p className="text-red-400 text-xs mt-1">` | Per-field Zod error                 |
| Network/server error on create   | 2 (Toast)          | `toast.error(...)` 4s bottom-right          | "La demande n'a pas pu être créée." |
| Page-level crash                 | 3 (Error Boundary) | `app/error.tsx`                             | Automatic Next.js boundary          |

Never show a toast for form validation errors. Never show an inline error for mutation errors.

---

### Date Handling — ISO 8601 Mandatory

Per architecture spec (`docs/planning-artifacts/architecture.md#Format Patterns`):

- Form date picker value → pass as ISO 8601 string to tRPC: `new Date(pickerValue).toISOString()`
- tRPC input: `z.string().datetime().optional().nullable()` (accepts ISO 8601)
- Prisma insert: `new Date(input.dueDate)` converts ISO string to JS Date
- Display: `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' }).format(new Date(dueDate))`
- **Forbidden:** Unix timestamp, `toLocaleDateString()`, `moment.js`

---

### File Structure for This Story

**New files to create:**

- `src/server/api/routers/request.ts` — tRPC router with `create` + `list`
- `src/components/requests/NewRequestForm.tsx` — HR request creation form
- `src/components/requests/NewRequestForm.test.tsx` — co-located tests
- `src/components/requests/RequestCard.tsx` — list item + skeleton variant
- `src/components/requests/RequestCard.test.tsx` — co-located tests
- `src/components/requests/StatusBadge.tsx` — 5-variant status badge + 3-variant priority badge

**Files to modify:**

- `src/server/api/root.ts` — add `request: requestRouter`
- `src/app/(app)/requests/page.tsx` — replace placeholder with functional list + Sheet

**Files NOT to touch:**

- `prisma/schema.prisma` — schema complete from Story 2.1, no changes needed
- `src/server/db/index.ts` — enum exports already correct (value exports)
- `src/lib/auth/rbac.ts` — `hrProcedure` already defined
- `src/server/api/trpc.ts` — no changes needed
- Any test file from Epic 1 — must not regress

---

### Architecture Compliance Checklist

- [x] `request.create` uses `hrProcedure` (not `protectedProcedure` or inline role check)
- [x] `request.list` uses `hrProcedure`
- [x] No direct `PrismaClient` instantiation — only via `ctx.prisma`
- [x] Date stored as ISO 8601 string in tRPC input, converted to `Date` before Prisma call
- [x] Zod validation schema shared between router input and React Hook Form resolver
- [x] Form errors at level 1 (inline), mutation errors at level 2 (Toast)
- [x] `RequestType` and `Priority` imported from `~/server/db` (value import)
- [x] `RequestStatus` imported from `~/server/db` for `StatusBadge` (value import)
- [x] Test files co-located with source (`RequestCard.test.tsx` next to `RequestCard.tsx`)
- [x] No separate `__tests__/` directory created
- [x] tRPC procedure name follows `verbNoun` camelCase: `request.create`, `request.list`

---

### Previous Story Intelligence (Story 2.1)

- **Schema confirmed complete:** `Request` model + `TaskItem` model + 4 enums (`RequestType`, `RequestStatus`, `Priority`, `TaskStatus`) + migrations applied.
- **Enum value exports:** `src/server/db/index.ts` exports all 4 enums as runtime values (not `export type`) — ready for use in Zod `z.nativeEnum(RequestType)`.
- **`UserAccount` back-relations:** `createdRequests`, `assignedRequests`, `completedTasks` — all in place. The `request.create` mutation's `ctx.prisma.request.create(...)` will satisfy the `createdBy` FK automatically.
- **90 tests passing** at Story 2.1 completion (86 Epic 1 + 4 enum tests) — must remain 90+ after this story.
- **Prisma custom output path:** Generated client at `generated/prisma/` — aliased to `@prisma/client` in `next.config.js`. Import from `~/server/db` (re-exports) in app code — **do not import directly from `generated/prisma` in router or component files**.
- **`src/store/ui.ts`** defines `activeRequestId: string | null` in `UIStore` — Story 2.4 will consume this for split workspace. Do not implement split workspace here.

---

### Git Intelligence (HEAD: `fc999af`)

Recent commits relevant to this story:

- `fc999af` — Story 2.1: request & task data models — schema done, migrations applied
- `f71c2fa` — Story 1.6: role-scoped app shell & navigation — `SidebarNav` complete, placeholder `requests/page.tsx` created
- `1c146ef` — Story 1.5: per-user permission overrides — `UserPermission` model, `isBackupAdmin`, session shape

**Next commit should be:** `feat: Story 2.2 — HR request creation (NewRequestForm, requestRouter)`

---

### Project Structure Notes

Alignment with `docs/planning-artifacts/architecture.md#Project Structure`:

- `src/server/api/routers/request.ts` — matches `server/routers/request.ts` spec (FR7–FR15)
- `src/components/requests/NewRequestForm.tsx` — matches `components/requests/NewRequestForm.tsx`
- `src/components/requests/RequestCard.tsx` — matches `components/requests/RequestCard.tsx`
- `src/components/requests/RequestCard.test.tsx` — co-located test (mandatory per spec)

No conflicts detected with existing structure. The `routers/` directory is currently empty — this story creates the first router file.

### References

- Story 2.2 ACs (5 criteria): [Source: docs/planning-artifacts/epics.md#Story 2.2]
- `hrProcedure` definition: [Source: src/lib/auth/rbac.ts]
- `Request` model field spec: [Source: prisma/schema.prisma#model Request]
- Enum runtime value exports: [Source: src/server/db/index.ts]
- tRPC `verbNoun` naming convention: [Source: docs/planning-artifacts/architecture.md#tRPC Procedure Naming Conventions]
- Form validation on submit only: [Source: docs/planning-artifacts/architecture.md#Forms — React Hook Form + Zod]
- 3-level error handling: [Source: docs/planning-artifacts/architecture.md#Error Handling — 3 Mandatory Levels]
- Date ISO 8601 format: [Source: docs/planning-artifacts/architecture.md#Date Format]
- Loading states (skeleton, no full-page spinner): [Source: docs/planning-artifacts/architecture.md#Loading States]
- `StatusBadge` 5 variants + OVERDUE solid red: [Source: docs/planning-artifacts/epics.md#Story 2.4 AC5]
- `RequestCard` overdue bg + completed opacity: [Source: docs/planning-artifacts/epics.md#Story 2.4 AC5]
- Session `user.id` = `UserAccount.id` (confirmed): [Source: src/lib/auth/config.ts — authorize() callback]
- JWT session strategy (`strategy: "jwt"`): [Source: src/lib/auth/auth.config.ts]
- Feature-based component directory: [Source: docs/planning-artifacts/architecture.md#Structure Patterns]
- `src/store/ui.ts` `activeRequestId` field: [Source: docs/implementation-artifacts/1-6-role-scoped-app-shell-navigation.md]
- NFR2 (workflow actions < 1s): [Source: docs/planning-artifacts/epics.md#NonFunctional Requirements]

## Dev Agent Record

### Agent Model Used

claude-3-7-sonnet (Windsurf/Cascade)

### Debug Log References

### Completion Notes List

### File List
