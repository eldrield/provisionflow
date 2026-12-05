# Story 5.3: Manager Team Request Status View

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a Department Manager,
I want to see the current status of all requests related to my team in a read-only view,
So that I know what IT is handling for my department without interrupting anyone.

## Acceptance Criteria

1. **Given** a Department Manager navigates to `/requests`, **When** `request.getByDepartment` managerProcedure runs, **Then** all requests where `employeeDepartment` matches the Manager's department are returned — read-only, with no create, edit, or close actions in the UI

2. **Given** the Manager request list renders, **When** displayed, **Then** each row shows: employee name, request type, `StatusBadge`, expected delivery date (`expectedDeliveryDate` from questionnaire, formatted as `fr-CA medium`), and assigned IT technician name

3. **Given** a Manager clicks on a request row, **When** the detail view opens, **Then** it shows a read-only summary: `ProgressHeader` (task completion progress bar), questionnaire status, and key dates — no `TaskRow` checkboxes, no close CTA, and no action buttons are present in the DOM

4. **Given** there are no requests for the Manager's department, **When** the list renders, **Then** an empty state displays: "Aucune demande en cours pour votre équipe." with a supporting illustration (use the same `text-center py-12 text-slate-400` pattern from `RequestListPanel`)

5. **Given** `request.getByDepartment` runs, **When** it completes, **Then** results load within 2 seconds (NFR1)

## Tasks / Subtasks

_All tasks verified in code review — marked complete_

- [ ] Task 1: Add `request.getByDepartment` managerProcedure in `src/server/api/routers/request.ts` (AC: 1, 5)
  - [ ] Subtask 1.1: Resolve Manager's department from session user. The `UserAccount` model has no `department` field directly — department is stored on `Request.employeeDepartment`. Resolve the Manager's department by looking up their username/id against existing requests. **Architecture decision:** For V1, store the Manager's department on their `UserAccount` using an existing pattern OR require it from session. Check `src/lib/auth/config.ts` and `src/types/next-auth.d.ts` to see if `department` is part of the session shape. If not, the procedure must look up the Manager's department via a separate approach.

    **Correct V1 approach:** Add a `department` field to `UserAccount` model — `department String?` — and populate it during user creation (Story 6.1). For Story 5.3, read `ctx.session.user.department` from session. If `department` is not yet on the session shape, fall back to: look up `ctx.session.user.id` in `UserAccount` to get their department.

    **Migration needed:** Add `department String?` to `UserAccount` model in `prisma/schema.prisma`. Run: `pnpm prisma migrate dev --name add_user_account_department`.

    **Do NOT add `department` to `src/types/next-auth.d.ts` or the JWT callback in `src/lib/auth/config.ts`.** The implementation uses a direct DB lookup (`ctx.prisma.userAccount.findUnique`) to get the manager's department — not the session. Adding it to the session would require a JWT callback update AND session re-issue, which is unnecessary complexity for V1. The DB lookup approach is correct and already specified in Subtask 1.2.

  - [ ] Subtask 1.2: Implement the procedure:

    ```ts
    getByDepartment: managerProcedure.query(async ({ ctx }) => {
      // Look up manager's department from UserAccount
      const manager = await ctx.prisma.userAccount.findUnique({
        where: { id: ctx.session.user.id },
        select: { department: true },
      });
      if (!manager?.department) {
        return []; // Manager without department sees no requests
      }
      return ctx.prisma.request.findMany({
        where: { employeeDepartment: manager.department },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        include: {
          _count: { select: { tasks: true } },
          tasks: { select: { status: true } },
          assignedTechnician: { select: { id: true, username: true } },
        },
      });
    }),
    ```

    **Why `assignedTechnician` included:** AC2 requires showing the assigned IT technician name. `assignedTechnician.username` is the display value.

    **Why tasks included:** AC3 requires completion progress bar in detail view — needs `tasks: { status }` and `_count.tasks` for `ProgressHeader`.

  - [ ] Subtask 1.3: Export `managerProcedure` is already defined in `src/lib/auth/rbac.ts:33` as `makeRoleProcedure(["MANAGER", "ADMIN"])`. Import it in `request.ts`: add `managerProcedure` to the import from `~/lib/auth/rbac`.

- [ ] Task 2: Update `RequestListPanel` to handle MANAGER role (AC: 1, 4)
  - [ ] Subtask 2.1: Add Manager role detection and query in `src/components/requests/RequestListPanel.tsx`.

    **Declaration order is critical** (see Story 5.2 review fix [H1/H2]). In the current file, role booleans are declared at lines 49–51 BEFORE all `useQuery` hooks at lines 53–61. Add `isManager` at line 52, immediately after the existing role declarations:

    ```ts
    const isHR = currentUser?.role === "HR"; // line 49 (existing)
    const isSupervisor =
      currentUser?.role === "SUPERVISOR" || currentUser?.role === "ADMIN"; // line 50 (existing)
    const isTech = currentUser?.role === "TECHNICIAN"; // line 51 (existing)
    const isManager = currentUser?.role === "MANAGER"; // line 52 — ADD HERE, before useQuery hooks
    ```

    Then add the query AFTER the existing query hooks:

    ```ts
    const { data: managerRequests, isLoading: managerLoading } =
      api.request.getByDepartment.useQuery(undefined, {
        enabled: isManager === true,
      });
    ```

    **Critical:** `isManager` MUST be declared before its `useQuery` — if declared after, the `enabled` value is always `false` on first render (same bug as [H1/H2] in Story 5.2). Follow the same `enabled` pattern as all other role queries — never use an `if` statement wrapping `useQuery` (violates Rules of Hooks).

  - [ ] Subtask 2.2: Update `rawRequests` and `isLoading` ternary to include Manager:

    ```ts
    type ManagerRequest = RouterOutputs["request"]["getByDepartment"][number];
    type AnyRequest =
      | SupervisorRequest
      | HRRequest
      | TechRequest
      | ManagerRequest;

    const rawRequests: AnyRequest[] | undefined = isHR
      ? hrRequests
      : isSupervisor
        ? supervisorRequests
        : isManager
          ? managerRequests
          : techRequests;

    const isLoading =
      !currentUser ||
      (isHR
        ? hrLoading
        : isSupervisor
          ? supervisorLoading
          : isManager
            ? managerLoading
            : techLoading);
    ```

  - [ ] Subtask 2.3: Empty state — override the empty state message for Manager role:

    ```tsx
    <div className="text-center py-12">
      <div className="text-slate-400">
        {isManager ? (
          <>
            <p className="text-lg mb-2">Aucune demande en cours pour votre équipe.</p>
          </>
        ) : canCreateRequest ? (
          // existing HR message
        ) : (
          <p>Aucune demande trouvée.</p>
        )}
      </div>
    </div>
    ```

  - [ ] Subtask 2.4: Manager has no "+ Nouvelle demande" button — `canCreateRequest` already excludes MANAGER role (`currentUser?.role === "HR" || currentUser?.role === "ADMIN"`). No change needed. Verify: Manager navigating to `/requests` will NOT see the create button.

  - [ ] Subtask 2.5: Filter panel — `isSupervisor` check already gates the FilterPanel. Managers do NOT see the filter panel. No change needed.

- [ ] Task 3: Create `src/components/requests/ManagerRequestCard.tsx` (AC: 2)
  - [ ] Subtask 3.1: Accept props interface:

    ```ts
    interface ManagerRequestCardProps {
      request: RouterOutputs["request"]["getByDepartment"][number];
      isActive: boolean;
      onClick: () => void;
    }
    ```

    **Why a dedicated card vs reusing `RequestCard`:** `RequestCard` does not include `assignedTechnician` or `expectedDeliveryDate` in its display. Adding these as optional props would pollute the existing component (used by Technician/HR/Supervisor with a different layout). The pattern established in Story 5.2 (dedicated `HRRequestCard` for the HR dashboard) applies here too.

  - [ ] Subtask 3.2: Card layout — reuse the existing dark theme card pattern:

    ```tsx
    <div
      onClick={onClick}
      className={`cursor-pointer p-4 rounded-lg border transition-colors ${
        isActive
          ? "border-blue-500 bg-slate-800"
          : "border-slate-700 bg-slate-900 hover:border-slate-600"
      }`}
    >
      {/* Row 1: Employee name + StatusBadge */}
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium text-slate-100 truncate">
          {request.employeeName}
        </span>
        <StatusBadge status={request.status} />
      </div>

      {/* Row 2: Request type + expected delivery date */}
      <div className="flex items-center gap-3 text-xs text-slate-400 mb-1">
        <span>{request.type === "ONBOARDING" ? "Onboarding" : "Départ"}</span>
        {request.expectedDeliveryDate && (
          <>
            <span>•</span>
            <span>
              Livraison prévue :{" "}
              {new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
                new Date(request.expectedDeliveryDate),
              )}
            </span>
          </>
        )}
      </div>

      {/* Row 3: Assigned technician */}
      <div className="text-xs text-slate-500">
        {request.assignedTechnician ? (
          <span>Technicien : {request.assignedTechnician.username}</span>
        ) : (
          <span className="italic">Non assigné</span>
        )}
      </div>
    </div>
    ```

    **Critical:** Use `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' })` for dates — never `.toLocaleDateString()` or `moment.js` (architecture constraint). Import `StatusBadge` from `~/components/requests/StatusBadge` — do NOT create a new badge.

- [ ] Task 4: Update `RequestListPanel` to render `ManagerRequestCard` for Manager role (AC: 1, 2, 4)
  - [ ] Subtask 4.1: Import `ManagerRequestCard` in `RequestListPanel.tsx`.

  - [ ] Subtask 4.2: In the requests map, branch on role to render the correct card:

    ```tsx
    {
      requests.map((request) =>
        isManager ? (
          <ManagerRequestCard
            key={request.id}
            request={request as ManagerRequest}
            isActive={activeRequestId === request.id}
            onClick={() => handleRequestSelect(request.id)}
          />
        ) : (
          <RequestCard
            key={request.id}
            request={request}
            isActive={activeRequestId === request.id}
            onClick={() => handleRequestSelect(request.id)}
          />
        ),
      );
    }
    ```

    **Why cast `as ManagerRequest`:** `AnyRequest` is a union type. TypeScript cannot narrow to `ManagerRequest` inside a `.map()` on the union without the cast. The `isManager` guard ensures correctness at runtime.

- [ ] Task 5: Create `src/components/requests/ManagerRequestDetail.tsx` — read-only detail view (AC: 3)
  - [ ] Subtask 5.1: Accept props interface:

    ```ts
    interface ManagerRequestDetailProps {
      requestId: string;
    }
    ```

  - [ ] Subtask 5.2: Fetch request data using `request.getById` — this `technicianProcedure` will FORBIDDEN for MANAGER. **Critical:** Add a new `request.getByIdForManager` managerProcedure OR extend `request.getById` to `protectedProcedure` (not safe — would expose to all roles). **Correct approach:** Create a dedicated `request.getByIdReadOnly` managerProcedure that fetches:

    ```ts
    getByIdReadOnly: managerProcedure
      .input(z.object({ id: z.string().cuid() }))
      .query(async ({ ctx, input }) => {
        // Verify manager owns this department
        const manager = await ctx.prisma.userAccount.findUnique({
          where: { id: ctx.session.user.id },
          select: { department: true },
        });
        const request = await ctx.prisma.request.findUnique({
          where: { id: input.id },
          include: {
            assignedTechnician: { select: { id: true, username: true } },
            createdBy: { select: { id: true, username: true } },
            tasks: { select: { id: true, title: true, status: true, completedAt: true } },
            _count: { select: { tasks: true } },
            questionnaireTokens: {
              select: { usedAt: true },
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
        });
        if (!request) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
        }
        // Enforce department scoping
        if (manager?.department && request.employeeDepartment !== manager.department) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Vous n'avez pas accès à cette demande." });
        }
        return request;
      }),
    ```

    **Why `questionnaireTokens` included:** AC3 requires showing "questionnaire status". The presence of `questionnaireTokens[0].usedAt` indicates the questionnaire was filled. If `usedAt` is not null → "Rempli" ; if token exists but `usedAt` is null → "En attente" ; if no token → "Non envoyé".

  - [ ] Subtask 5.3: `ManagerRequestDetail` component layout — read-only, NO checkboxes, NO CTAs:

    ```tsx
    "use client";

    import { api } from "~/trpc/react";
    import { ProgressHeader } from "~/components/requests/ProgressHeader";
    import { StatusBadge } from "~/components/requests/StatusBadge";

    export function ManagerRequestDetail({ requestId }: { requestId: string }) {
      const { data: request, isLoading } = api.request.getByIdReadOnly.useQuery(
        { id: requestId },
      );

      if (isLoading) {
        return (
          <div className="p-6 space-y-4">
            <div className="bg-slate-800 animate-pulse h-6 w-48 rounded" />
            <div className="bg-slate-800 animate-pulse h-4 w-32 rounded" />
            <div className="bg-slate-800 animate-pulse h-2 w-full rounded" />
          </div>
        );
      }

      if (!request) return null;

      const completedCount = request.tasks.filter(
        (t) => t.status === "COMPLETE",
      ).length;
      const totalCount = request._count.tasks;

      const latestToken = request.questionnaireTokens[0];
      const questionnaireStatus = latestToken
        ? latestToken.usedAt
          ? "Rempli"
          : "En attente"
        : "Non envoyé";

      return (
        <div className="p-6 space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-100">
                {request.employeeName}
              </h2>
              <p className="text-sm text-slate-400">
                {request.type === "ONBOARDING" ? "Onboarding" : "Départ"} ·{" "}
                {request.employeeDepartment}
              </p>
            </div>
            <StatusBadge status={request.status} />
          </div>

          {/* Progress */}
          <ProgressHeader completed={completedCount} total={totalCount} />

          {/* Key dates */}
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-400">
              <span>Date de création</span>
              <span>
                {new Intl.DateTimeFormat("fr-CA", {
                  dateStyle: "medium",
                }).format(new Date(request.createdAt))}
              </span>
            </div>
            {request.expectedDeliveryDate && (
              <div className="flex justify-between text-slate-400">
                <span>Livraison prévue</span>
                <span>
                  {new Intl.DateTimeFormat("fr-CA", {
                    dateStyle: "medium",
                  }).format(new Date(request.expectedDeliveryDate))}
                </span>
              </div>
            )}
            {request.dueDate && (
              <div className="flex justify-between text-slate-400">
                <span>Échéance</span>
                <span>
                  {new Intl.DateTimeFormat("fr-CA", {
                    dateStyle: "medium",
                  }).format(new Date(request.dueDate))}
                </span>
              </div>
            )}
          </div>

          {/* Questionnaire status */}
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">Questionnaire manager</span>
            <span
              className={
                questionnaireStatus === "Rempli"
                  ? "text-emerald-400"
                  : questionnaireStatus === "En attente"
                    ? "text-amber-400"
                    : "text-slate-500"
              }
            >
              {questionnaireStatus}
            </span>
          </div>

          {/* Assigned technician */}
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">Technicien assigné</span>
            <span className="text-slate-300">
              {request.assignedTechnician?.username ?? (
                <span className="italic text-slate-500">Non assigné</span>
              )}
            </span>
          </div>
        </div>
      );
    }
    ```

    **Critical:** Do NOT include `TaskRow` components here. Do NOT include any button, CTA, or action element. The AC requires "no TaskRow checkboxes or action buttons are present in the DOM" (AC3). The `ProgressHeader` shows progress as a visual bar only — no interactivity.

- [ ] Task 6: Update `src/app/(app)/requests/page.tsx` to render `ManagerRequestDetail` for Manager role (AC: 3)
  - [ ] Subtask 6.1: The page currently uses `RequestDetail` for all roles. Add Manager-specific rendering:

    ```tsx
    "use client";

    import { useUIStore } from "~/store/ui";
    import { api } from "~/trpc/react";
    import { RequestListPanel } from "~/components/requests/RequestListPanel";
    import { RequestDetail } from "~/components/requests/RequestDetail";
    import { ManagerRequestDetail } from "~/components/requests/ManagerRequestDetail";

    export default function RequestsPage() {
      const { activeRequestId } = useUIStore();
      const { data: currentUser } = api.request.getCurrentUser.useQuery();
      const isManager = currentUser?.role === "MANAGER";

      return (
        <div className="flex h-full">
          <div className="w-full lg:w-[330px] lg:flex-shrink-0 flex flex-col border-r border-slate-800 overflow-y-auto lg:flex">
            <RequestListPanel />
          </div>
          <div className="hidden lg:flex flex-1 flex-col overflow-y-auto">
            {activeRequestId ? (
              isManager ? (
                <ManagerRequestDetail requestId={activeRequestId} />
              ) : (
                <RequestDetail requestId={activeRequestId} />
              )
            ) : (
              <EmptyDetailState />
            )}
          </div>
        </div>
      );
    }
    ```

    **Critical:** Do NOT remove `RequestDetail` — it is still used for all non-Manager roles. `ManagerRequestDetail` is only shown when `isManager` is true.

    **Loading state:** If `currentUser` is not yet resolved, `isManager` is falsy. When a Manager selects a request, `RequestDetail` would briefly render before `currentUser` resolves — and `RequestDetail` uses `technicianProcedure` (FORBIDDEN for MANAGER). Gate with `currentUser` first:

    ```tsx
    {
      activeRequestId && currentUser ? (
        isManager ? (
          <ManagerRequestDetail requestId={activeRequestId} />
        ) : (
          <RequestDetail requestId={activeRequestId} />
        )
      ) : (
        <EmptyDetailState />
      );
    }
    ```

    This prevents the FORBIDDEN flash on the `task.getByRequest` query inside `RequestDetail`.

- [ ] Task 7: Write tests (AC: 1, 2, 3, 4)
  - [ ] Subtask 7.1: Add `request.getByDepartment` tests to `src/server/api/routers/request.test.ts`:
    - Returns only requests where `employeeDepartment === manager.department`
    - Returns empty array when manager has no department set
    - Returns empty array when no requests match manager's department
    - Includes `tasks: { status }`, `_count.tasks`, and `assignedTechnician` in results
    - Throws FORBIDDEN when called without MANAGER/ADMIN role

  - [ ] Subtask 7.2: Add `request.getByIdReadOnly` tests to `src/server/api/routers/request.test.ts`:
    - Returns request with tasks, questionnaireTokens, and assignedTechnician
    - Throws NOT_FOUND for non-existent request ID
    - Throws FORBIDDEN when request's `employeeDepartment` ≠ manager's department
    - Returns request when manager's department matches

  - [ ] Subtask 7.3: Create `src/components/requests/ManagerRequestCard.test.tsx`:
    - Renders employee name and `StatusBadge`
    - Renders expected delivery date in `fr-CA medium` format when `expectedDeliveryDate` is set
    - Does NOT render delivery date when `expectedDeliveryDate` is null
    - Renders assigned technician username
    - Renders "Non assigné" italic when `assignedTechnician` is null
    - Applies `border-blue-500` active style when `isActive` is true
    - Calls `onClick` when card is clicked

  - [ ] Subtask 7.4: Create `src/components/requests/ManagerRequestDetail.test.tsx`:
    - Renders skeleton loading state when `isLoading` is true
    - Renders `ProgressHeader` with correct completed/total counts
    - Renders questionnaire status "Rempli" when `usedAt` is set on latest token
    - Renders questionnaire status "En attente" when token exists but `usedAt` is null
    - Renders questionnaire status "Non envoyé" when no tokens
    - Does NOT render any checkbox or button elements (DOM assertion)
    - Renders assigned technician name or "Non assigné"

  - [ ] Subtask 7.5: Run `pnpm typecheck` → 0 errors

  - [ ] Subtask 7.6: Run `pnpm lint` → 0 errors

  - [ ] Subtask 7.7: Run `pnpm test` → all 255 existing tests passing + new tests pass

## Dev Notes

### Prisma Schema Change Required — `UserAccount.department`

The Manager role needs to be associated with a department to scope `request.getByDepartment` correctly. No existing field on `UserAccount` stores department.

**Migration plan:**

1. Add to `prisma/schema.prisma` `UserAccount` model:

   ```prisma
   department String?
   ```

2. Run:

   ```bash
   pnpm prisma migrate dev --name add_user_account_department
   ```

3. Do NOT update `src/types/next-auth.d.ts` or `src/lib/auth/config.ts`. The `department` field is resolved via direct DB lookup in each procedure — it is NOT stored in the session. Current session shape (`src/types/next-auth.d.ts`) has: `id`, `role`, `tenantId`, `permissions`, `isBackupAdmin` — no `department` field, and none is needed.

4. Update `prisma/seed.ts` — the `manager` seed user (line 68–79) currently has no `department`. Add `department: "Informatique"` (or any test department) so the dev Manager user returns requests when testing locally:

   ```ts
   await prisma.userAccount.upsert({
     where: { username: "manager" },
     update: { department: "Informatique" },
     create: {
       username: "manager",
       passwordHash,
       role: "MANAGER",
       tenantId: "dev-tenant",
       isBackupAdmin: false,
       isActive: true,
       department: "Informatique",
     },
   });
   ```

   Without this, the dev Manager account has `department: null` and `getByDepartment` returns `[]` — making it impossible to test the list view locally.

**Why not use `Request.employeeDepartment` to infer the Manager's department:** That approach requires cross-referencing all requests to find what department this manager belongs to — fragile and non-deterministic if a Manager has no requests. The `UserAccount.department` field is the correct V1 solution.

[Source: prisma/schema.prisma — UserAccount model, lines 72–93]

---

### `managerProcedure` — Already Exists

`managerProcedure` is already defined at `src/lib/auth/rbac.ts:33`:

```ts
export const managerProcedure = makeRoleProcedure(["MANAGER", "ADMIN"]);
```

Import it in `request.ts` — add `managerProcedure` to the existing import line:

```ts
import {
  hrProcedure,
  managerProcedure,
  protectedProcedure,
  supervisorProcedure,
  technicianProcedure,
} from "~/lib/auth/rbac";
```

[Source: src/lib/auth/rbac.ts:33]

---

### `RequestListPanel` — Role-Aware Pattern (Established)

The `RequestListPanel` already handles 3 roles (HR, SUPERVISOR, TECHNICIAN) via the `currentUser` role detection + `enabled` query pattern. Story 5.3 extends this to a 4th role (MANAGER) following the exact same pattern. Critically:

- `isManager` must be declared BEFORE the `useQuery` hook that uses it (same lesson as Story 5.2 code review fix [H1/H2] — `isHR` must be hoisted above `useQuery` calls).
- `enabled: isManager === true` is the clearest guard (same pattern as `isHR === true` from Story 5.2 fix [H1]).

The `AnyRequest` union type in `RequestListPanel.tsx` must include `ManagerRequest`:

```ts
type ManagerRequest = RouterOutputs["request"]["getByDepartment"][number];
type AnyRequest = SupervisorRequest | HRRequest | TechRequest | ManagerRequest;
```

[Source: src/components/requests/RequestListPanel.tsx:15–18]

---

### Read-Only Detail View — No `RequestDetail` for Managers

`RequestDetail` (`src/components/requests/RequestDetail.tsx`) uses:

- `task.getByRequest` (technicianProcedure) → FORBIDDEN for MANAGER
- `request.close` mutation (technicianProcedure) → FORBIDDEN for MANAGER

If a Manager somehow gets `RequestDetail` rendered, every query inside it throws FORBIDDEN. The `src/app/(app)/requests/page.tsx` must branch to `ManagerRequestDetail` before `currentUser` resolves to prevent flash errors.

**The guard pattern:**

```tsx
{
  activeRequestId && currentUser ? (
    isManager ? (
      <ManagerRequestDetail requestId={activeRequestId} />
    ) : (
      <RequestDetail requestId={activeRequestId} />
    )
  ) : (
    <EmptyDetailState />
  );
}
```

Gate on `currentUser` — not just `activeRequestId` — to prevent FORBIDDEN flash during the brief window where `activeRequestId` is set but `currentUser` hasn't resolved yet.

[Source: Story 5.2 code review fix [H1/H2] — enabled guards pattern; src/app/(app)/requests/page.tsx:27–32]

---

### Questionnaire Status Derivation

`Request.questionnaireTokens` is a `QuestionnaireToken[]` relation. The `QuestionnaireToken` model has:

- `usedAt DateTime?` — null until questionnaire is submitted
- `createdAt DateTime`

Status logic:

- No tokens → "Non envoyé" (no questionnaire link was ever generated)
- Latest token exists, `usedAt` is null → "En attente" (link sent, not yet filled)
- Latest token exists, `usedAt` is not null → "Rempli" (questionnaire completed)

Fetch with `take: 1, orderBy: { createdAt: "desc" }` to get the most recent token.

**Note:** `QuestionnaireToken` model exists at `prisma/schema.prisma:229–242` (added in Story 3.2). The `questionnaireTokens` relation on `Request` is at `prisma/schema.prisma:128`.

[Source: prisma/schema.prisma:128, 229–242]

---

### `ProgressHeader` Reuse

`ProgressHeader` (`src/components/requests/ProgressHeader.tsx`) accepts `{ completed: number, total: number }`. It renders a progress bar with `aria-live="polite"` for accessibility. Reuse it directly in `ManagerRequestDetail` — do NOT create a new progress component.

The task count must be computed client-side from the `tasks` array (same pattern as `HRRequestCard` in Story 5.2):

```ts
const completedCount = request.tasks.filter(
  (t) => t.status === "COMPLETE",
).length;
const totalCount = request._count.tasks;
```

[Source: src/components/requests/ProgressHeader.tsx; Story 5.2 Subtask 2.4 pattern]

---

### `StatusBadge` Reuse

Import `StatusBadge` from `~/components/requests/StatusBadge` in both `ManagerRequestCard` and `ManagerRequestDetail`. Do NOT create a new badge component.

[Source: src/components/requests/StatusBadge.tsx]

---

### Date Formatting — Mandatory Pattern

Always use:

```ts
new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
  new Date(dateValue),
);
```

Never use `.toLocaleDateString()`, Unix timestamps, or `moment.js`.

[Source: docs/planning-artifacts/architecture.md#Format Patterns]

---

### `expected DeliveryDate` — Nullable Field

`Request.expectedDeliveryDate` is `DateTime?` (nullable) — added in Story 3.2 for the Manager questionnaire. Display it only when non-null. Guard with:

```tsx
{
  request.expectedDeliveryDate && (
    <span>
      Livraison prévue :{" "}
      {new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
        new Date(request.expectedDeliveryDate),
      )}
    </span>
  );
}
```

[Source: prisma/schema.prisma:119 — `expectedDeliveryDate DateTime?`]

---

### No New shadcn Components Needed

All required UI primitives already exist:

- `Progress` (used by `ProgressHeader`) — already installed
- `Badge` (used by `StatusBadge`) — already installed
- No Sheet, no Popover, no Dialog needed for read-only view

---

### Test Patterns — CUID IDs and Mocking

From Story 5.2 code review fix [L1] and Story 4.5: test mock IDs must be CUID format — never plain strings like `"request-1"`.

In `ManagerRequestDetail.test.tsx`, mock `api.request.getByIdReadOnly` via `vi.mock("~/trpc/react", ...)` following the pattern established in other router-level tests.

In `ManagerRequestCard.test.tsx`, mock `StatusBadge` to isolate the card component (same pattern as Story 5.2 fix [M3] for `HRRequestList.test.tsx`):

```ts
vi.mock("~/components/requests/StatusBadge", () => ({
  StatusBadge: ({ status }: { status: string }) => <span data-testid="status-badge">{status}</span>,
}));
```

---

### `request.ts` Import Line — Add `managerProcedure`

Current import line at `src/server/api/routers/request.ts:4`:

```ts
import {
  hrProcedure,
  protectedProcedure,
  supervisorProcedure,
  technicianProcedure,
} from "~/lib/auth/rbac";
```

Change to:

```ts
import {
  hrProcedure,
  managerProcedure,
  protectedProcedure,
  supervisorProcedure,
  technicianProcedure,
} from "~/lib/auth/rbac";
```

---

### File Structure — Feature-Based Organization

All new files in `src/components/requests/` (requests feature, not dashboard):

```
src/server/api/routers/
  request.ts                    ← modified (add getByDepartment + getByIdReadOnly)
  request.test.ts               ← modified (add new procedure tests)
src/components/requests/
  ManagerRequestCard.tsx        ← NEW
  ManagerRequestCard.test.tsx   ← NEW
  ManagerRequestDetail.tsx      ← NEW
  ManagerRequestDetail.test.tsx ← NEW
  RequestListPanel.tsx          ← modified (Manager role support)
src/app/(app)/requests/
  page.tsx                      ← modified (ManagerRequestDetail branch)
prisma/
  schema.prisma                 ← modified (UserAccount.department field)
  migrations/                   ← new migration: add_user_account_department
```

**Note:** `ManagerRequestCard` and `ManagerRequestDetail` go in `components/requests/` (not `components/dashboard/`) — they are request workspace components, matching the architecture structure pattern for FR7-FR22 components.

---

### Performance — NFR1 (< 2s)

`request.getByDepartment` performs:

1. One `userAccount.findUnique` to get manager's department (indexed on `id` PK)
2. One `request.findMany` with `where: { employeeDepartment: manager.department }` + `include`

**Add index:** `employeeDepartment` is not currently indexed on the `Request` model. For NFR1 compliance at 500 requests, add to `prisma/schema.prisma` under the `Request` model:

```prisma
@@index([employeeDepartment])
```

Include this in the same migration as `add_user_account_department`.

[Source: prisma/schema.prisma — Request model indexes lines 131–136; docs/planning-artifacts/architecture.md#Performance Requirements NFR1]

---

### Git Intelligence (Recent Commits)

```
9db8c23 feat: Story 5.2 — IT supervisor request management view
a444784 feat: Story 5.1 — dashboard statistics & overview widgets
23782e9 feat: Story 4.6 — unresolved asset flagging & admin notification
e509cde feat: Story 4.5 — software license tracking
5ad97ea feat: Story 4.4 — PC unassignment within departure requests
```

Baseline: **255 tests passing** (from Story 5.2 — do not regress these).

---

### Project Structure Notes

Files to create/change this story:

```
prisma/schema.prisma                          ← modified (UserAccount.department, Request.@@index([employeeDepartment]))
prisma/migrations/                            ← new: add_user_account_department
prisma/seed.ts                                ← modified (add department to manager seed user)
src/server/api/routers/request.ts             ← modified (add getByDepartment + getByIdReadOnly)
src/server/api/routers/request.test.ts        ← modified (add procedure tests)
src/components/requests/RequestListPanel.tsx  ← modified (Manager role support)
src/components/requests/ManagerRequestCard.tsx     ← NEW
src/components/requests/ManagerRequestCard.test.tsx ← NEW
src/components/requests/ManagerRequestDetail.tsx   ← NEW
src/components/requests/ManagerRequestDetail.test.tsx ← NEW
src/app/(app)/requests/page.tsx               ← modified (ManagerRequestDetail branch)
```

No modifications to `RequestCard.tsx`, `RequestDetail.tsx`, `StatusBadge.tsx`, `ProgressHeader.tsx`, `HRRequestCard.tsx`, or any dashboard components.

---

### References

- Story 5.3 ACs (5 criteria): [Source: docs/planning-artifacts/epics.md#Story 5.3]
- FR41 (Manager read-only team request status): [Source: docs/planning-artifacts/epics.md#FR41]
- NFR1 (page load < 2s): [Source: docs/planning-artifacts/architecture.md#Project Context Analysis]
- `managerProcedure` wrapper: [Source: src/lib/auth/rbac.ts:33]
- `QuestionnaireToken` model: [Source: prisma/schema.prisma:229–242]
- `Request.expectedDeliveryDate`: [Source: prisma/schema.prisma:119]
- `Request.questionnaireTokens` relation: [Source: prisma/schema.prisma:128]
- `ProgressHeader` reuse: [Source: src/components/requests/ProgressHeader.tsx]
- `StatusBadge` reuse: [Source: src/components/requests/StatusBadge.tsx]
- `RequestListPanel` role-aware pattern: [Source: src/components/requests/RequestListPanel.tsx:42–64]
- `getCurrentUser` pattern: [Source: src/server/api/routers/request.ts:12–18]
- `enabled` conditional query pattern: [Source: docs/planning-artifacts/architecture.md#Caching Strategy]
- FORBIDDEN flash prevention pattern: [Source: Story 5.2 code review fix [H1/H2]]
- `isHR` hoisting pattern: [Source: Story 5.2 code review fix [H1/H2]]
- CUID test ID pattern: [Source: Story 5.2 code review fix [L1]]
- Component mock isolation pattern: [Source: Story 5.2 code review fix [M3]]
- Feature-based component organization: [Source: docs/planning-artifacts/architecture.md#Structure Patterns]
- Date format constraint (Intl, no moment.js): [Source: docs/planning-artifacts/architecture.md#Format Patterns]
- 3-level error handling: [Source: docs/planning-artifacts/architecture.md#Process Patterns — Error Handling]
- Session shape (no `department` in session — use DB lookup): [Source: src/types/next-auth.d.ts]
- JWT callback (shows what fields are populated in session): [Source: src/lib/auth/config.ts:56–88]
- Manager seed user (needs `department` added): [Source: prisma/seed.ts:68–79]

## Dev Agent Record

### Agent Model Used

Cascade (GPT-4o March-2026)

### Debug Log References

- Fix tenant scoping leak (`request.ts` lines 185-206, 233-240)
- Null-safety guard in `ManagerRequestDetail` (lines 28-30)
- UTC date formatting & responsive truncation in `ManagerRequestCard`

### Completion Notes List

### File List
