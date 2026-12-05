# Story 5.2: HR Request Status View

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an HR staff member,
I want to see the current status of all requests I initiated from my dashboard,
So that I can track IT progress without contacting anyone.

## Acceptance Criteria

1. **Given** an HR user navigates to `/dashboard`, **When** the page loads, **Then** they see a list of their initiated requests showing: employee name, request type, current `StatusBadge`, creation date, and completion percentage (`"X / Y tâches"`) — no requests from other HR users are visible

2. **Given** the HR request list is loading, **When** data is fetching, **Then** 3 `RequestCardSkeleton` components render before content appears — no blank content flash

3. **Given** the HR request list renders, **When** sorted, **Then** active requests (non-COMPLETE) appear first sorted by `createdAt` descending; completed requests appear at the bottom with `opacity-[0.55]` applied to each card

4. **Given** a request has `status: COMPLETE`, **When** it renders in the HR list, **Then** the completion date (formatted via `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' })` from `updatedAt`) is visible alongside the `StatusBadge`

5. **Given** `request.list` hrProcedure runs, **When** it completes, **Then** results load within 2 seconds (NFR1)

## Tasks / Subtasks

- [x] Task 1: Enhance `request.list` in `src/server/api/routers/request.ts` to return task completion data (AC: 1, 3, 5)
  - [x] Subtask 1.1: Add `tasks` relation to the `list` procedure's include to compute completed count:

    ```ts
    list: hrProcedure.query(async ({ ctx }) => {
      return ctx.prisma.request.findMany({
        where: { createdById: ctx.session.user.id },
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { tasks: true } },
          tasks: { select: { status: true } },
        },
      });
    }),
    ```

    **Why:** The dashboard needs to display `"X / Y tâches"` completion percentage per request (AC1). The `_count.tasks` already gives total count; the `tasks: { select: { status: true } }` gives status per task to count completed ones client-side. This avoids a raw `count` with a `where` clause (which Prisma v5 does not support in `_count` select on the same relation).

    **Important:** The `tasks` include returns an array of `{ status: TaskStatus }`. Count completed as: `tasks.filter(t => t.status === "COMPLETE").length`. This is the same pattern used in `RequestDetail` (Story 2.5) for `ProgressHeader`.

  - [x] Subtask 1.2: Update `RequestCard` type union in `src/components/requests/RequestCard.tsx` to include the new tasks field:

    ```ts
    type RequestListItem =
      | RouterOutputs["request"]["list"][number]
      | RouterOutputs["request"]["listForTechnician"][number]
      | RouterOutputs["request"]["getAll"][number];
    ```

    **No change needed** to the type union declaration — `RouterOutputs` infers the new shape automatically once `request.list` is updated. However, the `RequestCard` component must be updated to accept an optional `tasks` prop for rendering completion count. **Do NOT break the existing `listForTechnician` or `getAll` usages** — those don't include `tasks`, so the field must be optional at the component level.

- [x] Task 2: Create `src/components/dashboard/HRRequestList.tsx` (AC: 1, 2, 3, 4)
  - [x] Subtask 2.1: Accept props interface:

    ```ts
    interface HRRequestListProps {
      requests: RouterOutputs["request"]["list"] | undefined;
      isLoading: boolean;
    }
    ```

    Use `RouterOutputs` from `~/trpc/react` — do NOT define manual types.

  - [x] Subtask 2.2: Loading skeleton — when `isLoading`:

    ```tsx
    <div className="space-y-3">
      <RequestCardSkeleton />
      <RequestCardSkeleton />
      <RequestCardSkeleton />
    </div>
    ```

    Import `RequestCardSkeleton` from `~/components/requests/RequestCard` — do NOT create a new skeleton component.

  - [x] Subtask 2.3: Sorting logic — compute sorted list **before** rendering:

    ```ts
    const sortedRequests = useMemo(() => {
      if (!requests) return [];
      const active = requests
        .filter((r) => r.status !== "COMPLETE")
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
      const completed = requests
        .filter((r) => r.status === "COMPLETE")
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
      return [...active, ...completed];
    }, [requests]);
    ```

    **Critical:** The sort must be `useMemo`-wrapped — do NOT sort inline in JSX (causes re-renders on every pass). This matches the memoization pattern established in Story 2.7 code review fix [M3].

  - [x] Subtask 2.4: Render each request card:

    ```tsx
    {
      sortedRequests.map((request) => {
        const isCompleted = request.status === "COMPLETE";
        const completedTaskCount = request.tasks.filter(
          (t) => t.status === "COMPLETE",
        ).length;
        const totalTaskCount = request._count.tasks;

        return (
          <div key={request.id} className={isCompleted ? "opacity-[0.55]" : ""}>
            <HRRequestCard
              request={request}
              completedTaskCount={completedTaskCount}
              totalTaskCount={totalTaskCount}
            />
          </div>
        );
      });
    }
    ```

    **Note:** Wrap each card in a `div` with conditional `opacity-[0.55]` (AC3). Do NOT apply opacity inside `RequestCard` itself — that component is shared and must not acquire HR-specific behavior.

  - [x] Subtask 2.5: Empty state — when `requests` is defined but `sortedRequests.length === 0`:

    ```tsx
    <p className="text-slate-400 text-sm text-center py-8">
      Aucune demande initiée pour le moment.
    </p>
    ```

- [x] Task 3: Create `src/components/dashboard/HRRequestCard.tsx` (AC: 1, 4)
  - [x] Subtask 3.1: Accept props interface:

    ```ts
    interface HRRequestCardProps {
      request: RouterOutputs["request"]["list"][number];
      completedTaskCount: number;
      totalTaskCount: number;
    }
    ```

  - [x] Subtask 3.2: Card layout:

    ```tsx
    <div className="p-4 rounded-lg border border-slate-700 bg-slate-900 space-y-2">
      {/* Row 1: Employee name + StatusBadge */}
      <div className="flex items-center justify-between">
        <span className="font-medium text-slate-100">
          {request.employeeName}
        </span>
        <StatusBadge status={request.status} />
      </div>

      {/* Row 2: Request type + creation date */}
      <div className="flex items-center gap-3 text-xs text-slate-400">
        <span>{request.type === "ONBOARDING" ? "Onboarding" : "Départ"}</span>
        <span>•</span>
        <span>
          Créée le{" "}
          {new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
            new Date(request.createdAt),
          )}
        </span>
      </div>

      {/* Row 3: Completion progress + completion date if COMPLETE */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          {completedTaskCount} / {totalTaskCount} tâche
          {totalTaskCount > 1 ? "s" : ""}
        </span>
        {request.status === "COMPLETE" && (
          <span className="text-slate-500">
            Clôturée le{" "}
            {new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
              new Date(request.updatedAt),
            )}
          </span>
        )}
      </div>
    </div>
    ```

    **Critical:** Import `StatusBadge` from `~/components/requests/StatusBadge` — do NOT create a new badge. Use `Intl.DateTimeFormat('fr-CA', ...)` — never `.toLocaleDateString()` or `moment.js` (architecture constraint).

    **Completion date source:** `request.updatedAt` is the correct field — it is set by Prisma `@updatedAt` whenever the record is modified, which includes when `status → COMPLETE` via `request.close`. There is no dedicated `closedAt` field on the `Request` model (confirmed from `prisma/schema.prisma` lines 109–136).

- [x] Task 4: Update `src/app/(app)/dashboard/page.tsx` to be role-aware (AC: 1, 2)
  - [x] Subtask 4.1: Add `getCurrentUser` query to detect role:

    ```tsx
    const { data: currentUser } = api.request.getCurrentUser.useQuery();
    ```

    **Note:** `getCurrentUser` is already defined in `src/server/api/routers/request.ts` as a `protectedProcedure` returning `{ id, role, username }`. This is the correct pattern for client-side role detection (established in Story 2.7).

  - [x] Subtask 4.2: Add HR data query — only fetches when role is HR:

    ```tsx
    const { data: hrRequests, isLoading: hrLoading } =
      api.request.list.useQuery(undefined, {
        enabled: currentUser?.role === "HR",
      });
    ```

    **Why `enabled`:** Prevents the `hrProcedure` query from running for Supervisors/Admins (would get FORBIDDEN). The `api.request.getAll` (supervisorProcedure) query should similarly be gated:

    ```tsx
    const {
      data: requests,
      isLoading: requestsLoading,
      isError: requestsError,
    } = api.request.getAll.useQuery(undefined, {
      enabled:
        currentUser?.role === "SUPERVISOR" || currentUser?.role === "ADMIN",
    });
    ```

  - [x] Subtask 4.3: Conditional rendering — branch on role:

    ```tsx
    const isHR = currentUser?.role === "HR";

    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-slate-100">
            {isHR ? "Mes demandes" : "Tableau de bord"}
          </h1>
          {!isHR && (
            <Link
              href="/inventory"
              className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
            >
              Voir l'inventaire →
            </Link>
          )}
        </div>

        {/* HR view */}
        {isHR && (
          <HRRequestList
            requests={hrRequests}
            isLoading={hrLoading || !currentUser}
          />
        )}

        {/* Supervisor/Admin view */}
        {!isHR && currentUser && (
          <>
            <div className="grid grid-cols-4 gap-4">
              {/* existing StatCards */}
            </div>
            <div className="grid grid-cols-3 gap-6">
              {/* existing ActiveRequestsWidget + ActivityFeed */}
            </div>
          </>
        )}
      </div>
    );
    ```

    **Critical:** Do NOT render the Supervisor view before `currentUser` resolves — this causes a brief FORBIDDEN flash on the `getSummary`/`getAll` queries for HR users. Gate with `!isHR && currentUser` (matches Story 2.7 fix [M2] pattern for loading flicker prevention).

    **`isLoading` for HR view:** Pass `hrLoading || !currentUser` to `HRRequestList.isLoading` — this ensures skeletons show during the initial `currentUser` fetch too, not just the `hrRequests` fetch. Without `!currentUser`, the list flashes empty briefly before skeletons appear.

  - [x] Subtask 4.4: Summary and activity queries — gate for Supervisor/Admin only:

    ```tsx
    const {
      data: summary,
      isLoading: summaryLoading,
      isError: summaryError,
    } = api.dashboard.getSummary.useQuery(undefined, {
      enabled: !isHR && !!currentUser,
    });
    const {
      data: activityFeed,
      isLoading: feedLoading,
      isError: feedError,
    } = api.dashboard.getActivityFeed.useQuery(undefined, {
      enabled: !isHR && !!currentUser,
    });
    ```

    **Note:** `isHR` depends on `currentUser` which resolves asynchronously. Use `!isHR && !!currentUser` to prevent premature firing. The `enabled` option is the correct TanStack Query mechanism for conditional queries — never use `if` statements wrapping `useQuery` hooks (violates Rules of Hooks).

- [x] Task 5: Write tests (AC: 1, 2, 3, 4)
  - [x] Subtask 5.1: Create `src/server/api/routers/request.list.test.ts` (or add to existing `request.test.ts`):
    - `request.list` returns only requests where `createdById === ctx.session.user.id`
    - `request.list` includes `tasks` array with `{ status }` objects
    - `request.list` includes `_count.tasks` with total task count
    - `request.list` returns results ordered by `createdAt: "desc"`

    **Note:** The existing `src/server/api/routers/request.test.ts` already exists — add new tests there rather than creating a duplicate file.

  - [x] Subtask 5.2: Create `src/components/dashboard/HRRequestCard.test.tsx` (new file):
    - Renders employee name and `StatusBadge` for a given status
    - Renders creation date formatted as `fr-CA medium` style
    - Renders `"X / Y tâches"` with correct completion count
    - Renders completion date from `updatedAt` when `status === "COMPLETE"`
    - Does NOT render completion date when status is not `COMPLETE`

  - [x] Subtask 5.3: Create `src/components/dashboard/HRRequestList.test.tsx` (new file):
    - Renders 3 `RequestCardSkeleton` elements when `isLoading: true`
    - Renders empty state message when `requests` is empty array
    - Active requests render before completed requests in DOM order
    - Completed request wrapper has `opacity-[0.55]` class

  - [x] Subtask 5.4: Run `pnpm typecheck` → 0 errors

  - [x] Subtask 5.5: Run `pnpm lint` → 0 errors

  - [x] Subtask 5.6: Run `pnpm test` → all existing 240 tests passing + new tests pass

## Dev Notes

### Role-Aware Dashboard — The Core Pattern

The `/dashboard` route currently renders a Supervisor/Admin view using `supervisorProcedure` queries. HR users who navigate to `/dashboard` will get FORBIDDEN errors from all three `supervisorProcedure` queries (`getSummary`, `getAll`, `getActivityFeed`) unless the page gates them with `enabled`.

The correct approach — already established by the `getCurrentUser` protectedProcedure pattern from Stories 2.2 and 2.7 — is:

1. Fetch `currentUser` first (protectedProcedure — succeeds for all roles)
2. Gate all role-specific queries with `enabled: role === "..."`
3. Branch rendering on `isHR` flag

**Do NOT add a second dashboard route or separate `/dashboard/hr` page.** The single `/dashboard` route handles all roles with conditional content. This is the correct V1 architecture per FR40 (HR views request status without contacting IT) and FR37 (Supervisor/Admin centralized dashboard).

[Source: docs/planning-artifacts/epics.md#Story 5.2 + Story 5.1]

---

### `request.list` — Existing Procedure, Small Enhancement

`request.list` already exists at `src/server/api/routers/request.ts:71`. Current shape:

```ts
list: hrProcedure.query(async ({ ctx }) => {
  return ctx.prisma.request.findMany({
    where: { createdById: ctx.session.user.id },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { tasks: true } } },
  });
}),
```

Add `tasks: { select: { status: true } }` to the include. This is the minimal change needed — no new procedure, no schema change.

**Why not use `_count` with a where filter?** Prisma v5 does not support `_count: { select: { tasks: { where: { status: "COMPLETE" } } } }` syntax for filtered counts in the same `_count` block on an included relation. The correct V1 approach is to include `tasks: { select: { status: true } }` and compute client-side. For the expected data volume (≤ 9 tasks per request, V1 max), this is negligible.

[Source: src/server/api/routers/request.ts:71–77]

---

### `RequestCard` vs `HRRequestCard` — Why a New Component

The existing `RequestCard` (`src/components/requests/RequestCard.tsx`) is used in:

- HR request list (`/requests` page via `RequestListPanel`) — shows priority badge, due date, task count
- Technician list (`listForTechnician`) — same layout

Story 5.2 requires a different card layout:

- Creation date instead of due date
- `"X / Y tâches"` completion fraction instead of total task count
- Completion date line only when `status === COMPLETE`
- No priority badge (dashboard is read-only overview, not operational)

Creating a dedicated `HRRequestCard` avoids polluting the existing `RequestCard` with HR-specific optional props. The two components are in different feature directories (`requests/` vs `dashboard/`) which is architecturally correct — `HRRequestCard` is a dashboard display component, not a request workspace component.

**Do NOT modify `RequestCard`** — it is used in the Technician and Supervisor workspaces and must remain unchanged.

[Source: src/components/requests/RequestCard.tsx — existing usages in RequestCard type union]

---

### `request.list` Type Union in `RequestCard`

`RequestCard` has this type union:

```ts
type RequestListItem =
  | RouterOutputs["request"]["list"][number]
  | RouterOutputs["request"]["listForTechnician"][number]
  | RouterOutputs["request"]["getAll"][number];
```

After adding `tasks: { select: { status: true } }` to `request.list`, the `RouterOutputs["request"]["list"][number]` type will gain a `tasks: { status: TaskStatus }[]` property. This is additive — the union type remains valid. `RequestCard` does NOT use the `tasks` property, so no changes to `RequestCard.tsx` are needed.

**Verify:** Run `pnpm typecheck` after modifying `request.list` to confirm the type union still compiles. If TypeScript complains about a missing `tasks` property on the `listForTechnician` or `getAll` variants, the `RequestCard` component body must not reference `tasks` at all — which it currently does not.

[Source: src/components/requests/RequestCard.tsx:8–11]

---

### Sorting — Active First, Completed Last

AC3 requires: active requests first (most recent first within group); completed at bottom with `opacity-[0.55]`.

The `request.list` query already returns `orderBy: { createdAt: "desc" }`. The client-side sort in `HRRequestList` must split by status and concatenate:

```ts
const active = requests
  .filter((r) => r.status !== "COMPLETE")
  .sort(/* createdAt desc */);
const completed = requests
  .filter((r) => r.status === "COMPLETE")
  .sort(/* createdAt desc */);
return [...active, ...completed];
```

**Why client-side?** Prisma does not natively support "sort-by-group then sort-within-group" with a single `orderBy`. The client-side `useMemo` approach is consistent with the Story 2.7 pattern for `filteredRequests` and `sortedRequests` memoization.

[Source: docs/planning-artifacts/epics.md#Story 5.2 AC3]

---

### Completion Date — `updatedAt` as Proxy

The `Request` model has no `closedAt` or `completedAt` field. The `@updatedAt` field (`updatedAt`) is set by Prisma automatically whenever the record is modified. The last update for a COMPLETE request is the `status → COMPLETE` transition via `request.close` — so `updatedAt` is the correct completion date proxy.

**Edge case:** If the request is modified after closure (e.g., `reassign` mutation), `updatedAt` changes. In V1 this is not a concern — `reassign` is only called on non-complete requests (business logic), and no other mutation touches closed requests.

[Source: prisma/schema.prisma — Request model line 123: `updatedAt DateTime @updatedAt`]

---

### `enabled` Pattern for Conditional tRPC Queries

TanStack Query's `enabled` option is the correct mechanism for conditional queries. Never use:

```ts
// ❌ Forbidden — violates Rules of Hooks
if (role === "HR") {
  const { data } = api.request.list.useQuery();
}

// ✅ Correct
const { data } = api.request.list.useQuery(undefined, {
  enabled: currentUser?.role === "HR",
});
```

The `enabled: false` state means the query is in "idle" state — `isLoading` is `false`, `data` is `undefined`. Pass `isLoading={hrLoading || !currentUser}` to show skeletons during the `currentUser` resolution phase.

[Source: docs/planning-artifacts/architecture.md#Caching Strategy — TanStack Query]

---

### No New Prisma Schema Changes

No Prisma schema changes required. No new migrations. The `Request` model already has all needed fields:

- `status`, `type`, `priority`, `employeeName`, `createdAt`, `updatedAt` — lines 109–123
- `tasks TaskItem[]` relation — line 127
- `_count` via `include` on the query level

[Source: prisma/schema.prisma — Request model lines 109–137]

---

### Component Directory — `dashboard/` Feature Directory

New components go in the existing `src/components/dashboard/` directory (created in Story 5.1):

```
src/components/dashboard/
  StatCard.tsx              ← Story 5.1 (existing)
  StatCard.test.tsx         ← Story 5.1 (existing)
  ActiveRequestsWidget.tsx  ← Story 5.1 (existing)
  ActivityFeed.tsx          ← Story 5.1 (existing)
  HRRequestList.tsx         ← NEW (Story 5.2)
  HRRequestList.test.tsx    ← NEW (Story 5.2)
  HRRequestCard.tsx         ← NEW (Story 5.2)
  HRRequestCard.test.tsx    ← NEW (Story 5.2)
```

[Source: docs/planning-artifacts/architecture.md#Structure Patterns — Feature-Based]

---

### Loading State — `!currentUser` Gating

The dashboard page renders `currentUser`-dependent content. Until `currentUser` resolves:

- `isHR` is `undefined` / falsy — do NOT render either branch
- Show nothing or a single skeleton placeholder to prevent FORBIDDEN flashes

```tsx
// In dashboard/page.tsx — top-level guard:
if (!currentUser) {
  return (
    <div className="p-6 space-y-3">
      <div className="bg-slate-800 animate-pulse h-7 w-48 rounded" />
      <RequestCardSkeleton />
      <RequestCardSkeleton />
      <RequestCardSkeleton />
    </div>
  );
}
```

Alternatively, pass `isLoading={hrLoading || !currentUser}` to `HRRequestList` and let it render skeletons — this is cleaner and avoids a split rendering path in the page.

[Source: Story 2.7 code review fix [M2] — loading flicker fix for `!currentUser`]

---

### Git Intelligence (Recent Commits)

```
a444784 feat: Story 5.1 — dashboard statistics & overview widgets
23782e9 feat: Story 4.6 — unresolved asset flagging & admin notification
e509cde feat: Story 4.5 — software license tracking
5ad97ea feat: Story 4.4 — PC unassignment within departure requests
5f54702 feat: Story 4.3 — PC assignment within onboarding requests
```

Baseline: **240 tests passing** (from Story 5.1 — do not regress these).

---

### Project Structure Notes

Files to create/change this story:

```
src/server/api/routers/
  request.ts                ← modified (add tasks include to list procedure)
  request.test.ts           ← modified (add list procedure tests)
src/components/dashboard/
  HRRequestCard.tsx         ← NEW
  HRRequestCard.test.tsx    ← NEW
  HRRequestList.tsx         ← NEW
  HRRequestList.test.tsx    ← NEW
src/app/(app)/dashboard/
  page.tsx                  ← modified (role-aware rendering with enabled gates)
```

No modifications to `RequestCard.tsx`, `RequestListPanel.tsx`, `inventory.ts`, or any other existing component. No new Prisma migrations.

---

### References

- Story 5.2 ACs (5 criteria): [Source: docs/planning-artifacts/epics.md#Story 5.2]
- FR40 (HR views initiated request status without contacting IT): [Source: docs/planning-artifacts/epics.md#FR40]
- FR37 (Supervisor/Admin centralized dashboard): [Source: docs/planning-artifacts/epics.md#FR37]
- NFR1 (page load < 2s): [Source: docs/planning-artifacts/architecture.md#Project Context Analysis]
- `hrProcedure` wrapper: [Source: docs/planning-artifacts/architecture.md#Process Patterns — tRPC Procedure Protection]
- `request.list` existing procedure: [Source: src/server/api/routers/request.ts:71–77]
- `getCurrentUser` protectedProcedure (role detection): [Source: src/server/api/routers/request.ts:12–18]
- `RequestCard` and `RequestCardSkeleton` (reuse): [Source: src/components/requests/RequestCard.tsx]
- `StatusBadge` component (reuse): [Source: src/components/requests/StatusBadge.tsx]
- `Request.updatedAt` as completion date proxy: [Source: prisma/schema.prisma:123]
- `Request.tasks TaskItem[]` relation: [Source: prisma/schema.prisma:127]
- Loading flicker fix pattern: [Source: Story 2.7 code review — fix [M2]]
- `useMemo` memoization for sort: [Source: Story 2.7 code review — fix [M3]]
- `enabled` conditional query pattern: [Source: docs/planning-artifacts/architecture.md#Caching Strategy]
- Intl date formatting (no moment.js): [Source: docs/planning-artifacts/architecture.md#Format Patterns]
- Feature-based component organization: [Source: docs/planning-artifacts/architecture.md#Structure Patterns]
- Test co-location: [Source: docs/planning-artifacts/architecture.md#Structure Patterns — Test Placement]
- Dashboard page current implementation: [Source: src/app/(app)/dashboard/page.tsx]
- 3-level error handling pattern: [Source: docs/planning-artifacts/architecture.md#Process Patterns — Error Handling]
- Skeleton-only loading pattern: [Source: docs/planning-artifacts/architecture.md#Process Patterns — Loading States]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

### Completion Notes List

### File List

- src/server/api/routers/request.ts (modified — added `tasks: { select: { status: true } }` to `list` include)
- src/server/api/routers/request.test.ts (modified — added `request.list` procedure tests)
- src/components/dashboard/HRRequestCard.tsx (new)
- src/components/dashboard/HRRequestCard.test.tsx (new)
- src/components/dashboard/HRRequestList.tsx (new)
- src/components/dashboard/HRRequestList.test.tsx (new)
- src/app/(app)/dashboard/page.tsx (modified — role-aware rendering with enabled gates)
