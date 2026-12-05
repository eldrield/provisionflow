# Story 10.3: Department Integration Across Features

Status: done

## Story

As an IT Technician, HR user, or Main Admin,
I want all department-consuming features (request creation form, inventory filters, template block conditions) to draw from the live `Department` table rather than hardcoded strings,
so that adding or deactivating a department in one place propagates consistently everywhere.

## Acceptance Criteria

1. **Given** an HR user opens the "Nouvelle demande" form, **When** the department field renders, **Then** it is populated from `department.getActive` hrProcedure (returns all `Department` records with `isActive: true` for the tenant, ordered by name) — deactivated departments do not appear

2. **Given** a Main Admin is building a template block condition in the template editor (Story 8.3), **When** a `DROPDOWN` or `RADIO` block with department options is configured, **Then** the option list for that block is sourced from `department.getActive` — adding a new department automatically makes it available as an option without template rebuilding

3. **Given** a Technician or Supervisor is on `/inventory` using the filter panel, **When** the "Département" filter dropdown renders, **Then** it is populated from `department.getAll` supervisorProcedure (active and inactive, so historical assets remain filterable) — ordered by name

4. **Given** a department is deactivated while a Technician has the request creation form open, **When** the Technician submits the form with that department selected, **Then** `request.create` validates that the department `isActive: true` at submission time — if deactivated, a `BAD_REQUEST` TRPCError returns: "Ce département est inactif. Veuillez en sélectionner un autre."

5. **Given** `department.getActive` runs, **When** it completes, **Then** the server responds within 1 second (NFR2) — results are ordered by `name` ascending

6. **Given** a Department Manager logs in, **When** their session is created, **Then** the `managedDepartments` for their `UserAccount` are available via `department.getForManager` managerProcedure — requests shown on their view are scoped to departments they manage

## Tasks / Subtasks

- [x] Task 1: Expose `department.getActive` to HR role (AC: 1, 5)
  - [x] Subtask 1.1: In `src/server/api/routers/department.ts`, change `getActive` from `adminOrSupervisorProcedure` to `hrProcedure` — HR + ADMIN must be able to call it; the procedure body is otherwise unchanged
  - [x] Subtask 1.2: Confirm `NewRequestForm.tsx` already calls `api.department.getActive.useQuery()` and populates the department Select — the mock in `NewRequestForm.test.tsx` mocks the tRPC layer (`vi.mock("~/trpc/react", ...)`) so it is unaffected by the procedure wrapper change; **no changes needed** to `NewRequestForm.tsx` or its test file
  - [x] Subtask 1.3: Add FORBIDDEN test to `department.test.ts`: TECHNICIAN calling `department.getActive` → TRPCError (since `hrProcedure` allows HR + ADMIN only, TECHNICIAN is excluded)

- [x] Task 2: Add `department.getForManager` procedure (AC: 6)
  - [x] Subtask 2.1: In `src/server/api/routers/department.ts`, add a new `getForManager` managerProcedure that returns all active departments where `managerId = ctx.session.user.id` — select `{ id, name }` ordered by `name asc`, scoped to `tenantId`
  - [x] Subtask 2.2: Add tests in `department.test.ts`: (a) MANAGER role returns only their managed departments, (b) ADMIN role returns departments where `managerId = ADMIN_ID` (or empty if none), (c) SUPERVISOR calling `department.getForManager` → FORBIDDEN

- [x] Task 3: Add `department.getAll` access to SUPERVISOR for inventory filter (AC: 3)
  - [x] Subtask 3.1: In `src/server/api/routers/department.ts`, change `getAll` from `adminProcedure` to `adminOrSupervisorProcedure` — SUPERVISOR needs to read all departments (active + inactive) for inventory filter dropdown
  - [x] Subtask 3.2: Update `department.test.ts`: change the existing "throws FORBIDDEN for non-ADMIN role" test for `getAll` — SUPERVISOR should now succeed, TECHNICIAN should still receive FORBIDDEN. Update the test accordingly.
  - [x] Subtask 3.3: Wire the inventory filter "Département" dropdown to `api.department.getAll.useQuery()` in `src/components/requests/FilterPanel.tsx` — replace the current free-text `<Input>` for the `department` filter with a `<Select>` populated from the live department list; keep the "Tous les départements" empty option to clear the filter

- [x] Task 4: Validate department `isActive` in `request.create` (AC: 4)
  - [x] Subtask 4.1: In `src/server/api/routers/request.ts`, add a department validation step inside the `create` mutation (outside the `$transaction`, before it begins): look up `Department` by `{ name: input.employeeDepartment, tenantId: ctx.session.user.tenantId }`; if found and `isActive === false`, throw `TRPCError({ code: "BAD_REQUEST", message: "Ce département est inactif. Veuillez en sélectionner un autre." })`
  - [x] Subtask 4.2: If no `Department` record found (free-text value from before Story 10.1), allow the request to proceed — do NOT block legacy data. Only block when the department record explicitly exists and is inactive.
  - [x] Subtask 4.3: Add test in `request.test.ts`: submitting `request.create` with a department name that matches an inactive `Department` record → BAD_REQUEST TRPCError

- [x] Task 5: Update `FilterPanel` department filter UX (AC: 3)
  - [x] Subtask 5.1: `FilterPanel` currently receives a `technicians` prop — add a `departments` prop: `departments: { id: string; name: string }[]`
  - **CRITICAL TYPECHECK IMPACT:** Adding a required `departments` prop will cause TypeScript errors in EVERY existing `<FilterPanel ...>` call site and every `render(<FilterPanel ...>)` in `FilterPanel.test.tsx` that does not include the new prop. You MUST update ALL call sites in the same commit or `pnpm typecheck` will fail.
  - [x] Subtask 5.2: Replace the free-text `<Input>` department filter in `FilterPanel.tsx` with a `<Select>` using the `departments` prop — value stored in `useFilterStore` as the department **name** string (not the id), so existing filter logic is unchanged
  - [x] Subtask 5.3: In `src/app/(app)/requests/page.tsx` (the supervisor requests page), pass `departments` prop to `<FilterPanel>` by calling `api.department.getAll.useQuery()` (SUPERVISOR has access after Task 3.1) and mapping to `{ id, name }`
  - [x] Subtask 5.4: Update **ALL 6 existing render calls** in `FilterPanel.test.tsx` to pass the new `departments` prop — every `render(<FilterPanel technicians={technicians} isOpen=... />)` must become `render(<FilterPanel technicians={technicians} departments={mockDepts} isOpen=... />)`; also update the test that asserts `getByPlaceholderText("Filtrer par département")` — that placeholder will no longer exist after replacing the Input with a Select

- [x] Task 6: Write / update tests (AC: 1, 3, 4, 6)
  - [x] Subtask 6.1: `department.test.ts` additions: (a) `getActive` → FORBIDDEN for TECHNICIAN [Task 1.3], (b) `getAll` → succeeds for SUPERVISOR [Task 3.2], (c) `getForManager` → 3 cases [Task 2.2]
  - [x] Subtask 6.2: `request.test.ts` addition: `create` with inactive department → BAD_REQUEST [Task 4.3]
  - [x] Subtask 6.3: `FilterPanel.test.tsx` update: replace Input-based department filter test with Select-based test [Task 5.4]
  - [x] Subtask 6.4: Verify `NewRequestForm.test.tsx` mock still passes — `department.getActive` mock exists and returns data

- [x] Task 7: Verification (AC: all)
  - [x] Subtask 7.1: `pnpm typecheck` → 0 errors
  - [x] Subtask 7.2: `pnpm lint` → 0 story-file errors
  - [x] Subtask 7.3: `pnpm test` → all tests passing

## Dev Notes

### CRITICAL: What Already Works — Do Not Break

`NewRequestForm.tsx` already calls `api.department.getActive.useQuery()` and populates the department `<Select>` correctly. The integration is implemented — only the **procedure access level** is wrong. Currently `getActive` is `adminOrSupervisorProcedure`, so HR users get FORBIDDEN.

**The only backend change for AC1:** change the procedure wrapper from `adminOrSupervisorProcedure` to `hrProcedure`.

```ts
// department.ts — before (line 285)
getActive: adminOrSupervisorProcedure.query(async ({ ctx }) => {

// after
getActive: hrProcedure.query(async ({ ctx }) => {
```

The form itself (`NewRequestForm.tsx`) needs no changes. The procedure body is unchanged.

[Source: src/server/api/routers/department.ts:285–297; src/components/requests/NewRequestForm.tsx:40]

---

### `getAll` Procedure Access — SUPERVISOR Needs Read Access

Currently `getAll` is `adminProcedure` (ADMIN only). For the inventory filter dropdown (AC3), SUPERVISOR also needs read access. Change to `adminOrSupervisorProcedure`:

```ts
// department.ts — before
getAll: adminProcedure.query(async ({ ctx }) => {

// after
getAll: adminOrSupervisorProcedure.query(async ({ ctx }) => {
```

**Impact on existing tests:** The `department.test.ts` currently has: `"throws FORBIDDEN for non-ADMIN role"` for `getAll` using SUPERVISOR role. This test must be updated — SUPERVISOR now succeeds. Add a new test verifying TECHNICIAN is still FORBIDDEN.

[Source: src/server/api/routers/department.ts:17; src/server/api/routers/department.test.ts:59–63]

---

### `getForManager` — New Procedure Spec

```ts
getForManager: managerProcedure.query(async ({ ctx }) => {
  return ctx.prisma.department.findMany({
    where: {
      managerId: ctx.session.user.id,
      tenantId: ctx.session.user.tenantId,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
    },
    orderBy: { name: "asc" },
  });
}),
```

This is used by the Manager dashboard view (Story 5.3) to scope requests by their managed departments. The existing `request.getByDepartment` in `request.ts` currently reads `manager.department` (a plain String field on `UserAccount`) — do NOT change that procedure in this story. `getForManager` is an additive endpoint for future use.

[Source: src/server/api/routers/department.ts — add after activate; docs/planning-artifacts/epics.md#Story 10.3 AC6]

---

### `request.test.ts` Mock Already Has `department.findFirst` — Reuse It

The `request.test.ts` `mockPrisma` object already includes `department: { findFirst: vi.fn() }`. The `create` test block already sets `department.findFirst.mockResolvedValue(null)` inside the transaction mock. For the new inactive department test, you add a separate `describe` block and mock `ctx.prisma.department.findFirst` (the **outer** call, not the transaction one) to return `{ isActive: false }`.

```ts
it("throws BAD_REQUEST when department is inactive", async () => {
  const ctx = makeCtx("HR");
  (
    ctx.prisma.department.findFirst as ReturnType<typeof vi.fn>
  ).mockResolvedValue({
    isActive: false,
  });

  const caller = appRouter.createCaller(ctx as never);
  await expect(
    caller.request.create({
      employeeName: "Jane Doe",
      employeeDepartment: "IT",
      employeeSite: "Montréal",
      type: "ONBOARDING",
      priority: "STANDARD",
    }),
  ).rejects.toThrow(TRPCError);
});
```

Note: `request.test.ts` uses a separate `makeCtx` from `department.test.ts`. The `ctx.prisma` in `request.test.ts` is the outer mock (not the `$transaction` inner one), so `ctx.prisma.department.findFirst` is called before the transaction begins.

[Source: src/server/api/routers/request.test.ts:38–40 — existing department.findFirst mock]

---

### `request.create` Department Validation — Exact Implementation

Add this validation block **before** the `$transaction` in `request.create`, at line ~24 in `request.ts`:

```ts
// Validate department is active if it exists in the Department table
if (input.employeeDepartment) {
  const dept = await ctx.prisma.department.findFirst({
    where: {
      name: input.employeeDepartment,
      tenantId: ctx.session.user.tenantId,
    },
    select: { isActive: true },
  });
  if (dept && !dept.isActive) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Ce département est inactif. Veuillez en sélectionner un autre.",
    });
  }
}
```

**Critical:** Only throw if the department record **exists AND is inactive**. If no record found (legacy free-text values), allow through. This preserves backward compatibility with pre-Story-10.1 data.

The existing `$transaction` already calls `tx.department.findFirst` to locate department-specific task templates — that is a **separate** lookup inside the transaction and must NOT be removed or changed.

[Source: src/server/api/routers/request.ts:21–95]

---

### `FilterPanel` Department Filter — Replace Input with Select

**Current state** (`FilterPanel.tsx` line 84–91): the department filter is a free-text `<Input>`. Replace with a `<Select>` matching the technician filter pattern.

**New prop:**

```ts
interface FilterPanelProps {
  technicians: { id: string; username: string }[];
  departments: { id: string; name: string }[]; // NEW
  isOpen: boolean;
  onToggle: () => void;
  count: number;
}
```

**New Select in place of the Input:**

```tsx
<Select
  value={department || ""}
  onValueChange={(value) => setFilter("department", value || null)}
>
  <SelectTrigger className="h-8 text-sm bg-slate-800 border-slate-700">
    <SelectValue placeholder="Tous les départements" />
  </SelectTrigger>
  <SelectContent className="bg-slate-800 border-slate-700">
    <SelectItem value="">Tous les départements</SelectItem>
    {departments.map((dept) => (
      <SelectItem key={dept.id} value={dept.name}>
        {dept.name}
      </SelectItem>
    ))}
  </SelectContent>
</Select>
```

The `useFilterStore` `department` field stores the department **name** (a string) — this is unchanged. The Select now emits the name from `dept.name` as the value, which is exactly what the existing filter logic consumes.

[Source: src/components/requests/FilterPanel.tsx:84–91; src/store/filters.ts — department field is string | null]

---

### Wiring `departments` Prop in the Requests Page

The supervisor requests page (`src/app/(app)/requests/page.tsx`) renders `<FilterPanel>`. It must pass the new `departments` prop:

```ts
const { data: departments } = api.department.getAll.useQuery(undefined, {
  enabled: !!currentUser && (currentUser.role === "SUPERVISOR" || currentUser.role === "ADMIN"),
});

// In JSX:
<FilterPanel
  technicians={technicians}
  departments={departments?.map((d) => ({ id: d.id, name: d.name })) ?? []}
  isOpen={filterPanelOpen}
  onToggle={() => setFilterPanelOpen((v) => !v)}
  count={sortedRequests.length}
/>
```

HR users do NOT see the FilterPanel (they have a different view), so `department.getAll` is only called in the SUPERVISOR/ADMIN context — which matches the updated `adminOrSupervisorProcedure` wrapper.

[Source: src/app/(app)/requests/page.tsx — FilterPanel usage; src/components/requests/FilterPanel.tsx:8–13]

---

### `hrProcedure` Access Matrix (Reference)

```
hrProcedure  → HR + ADMIN
adminOrSupervisorProcedure → SUPERVISOR + ADMIN
managerProcedure → MANAGER + ADMIN
```

After this story, the `department` router procedure access matrix is:

| Procedure       | Before                     | After                      |
| --------------- | -------------------------- | -------------------------- |
| `getAll`        | adminProcedure             | adminOrSupervisorProcedure |
| `getActive`     | adminOrSupervisorProcedure | hrProcedure                |
| `create`        | adminProcedure             | adminProcedure (unchanged) |
| `update`        | adminProcedure             | adminProcedure (unchanged) |
| `deactivate`    | adminProcedure             | adminProcedure (unchanged) |
| `activate`      | adminProcedure             | adminProcedure (unchanged) |
| `getForManager` | (new)                      | managerProcedure           |

[Source: src/server/api/routers/department.ts; src/lib/auth/rbac.ts]

---

### Test Patterns — Mandatory Conventions

**CUID-format IDs** (mandatory — from Story 10.1/10.2 code review):

```ts
const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const DEPT_ID_1 = "cldddddddddddddddddddddddddd";
const MANAGER_ID = "clgggggggggggggggggggggggggg";
```

**`vi.fn()` cast pattern** (matches `settings/page.test.tsx` and `department.test.ts`):

```ts
(ctx.prisma.department.findMany as ReturnType<typeof vi.fn>).mockResolvedValue(
  mock,
);
```

**Router test pattern for new procedure:**

```ts
describe("getForManager", () => {
  it("returns managed departments for MANAGER role", async () => {
    const ctx = makeCtx("MANAGER");
    // update makeCtx to support MANAGER role in session
    const mock = [{ id: DEPT_ID_1, name: "IT" }];
    (
      ctx.prisma.department.findMany as ReturnType<typeof vi.fn>
    ).mockResolvedValue(mock);
    const caller = appRouter.createCaller(ctx as never);
    const result = await caller.department.getForManager();
    expect(ctx.prisma.department.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ managerId: ctx.session.user.id }),
      }),
    );
    expect(result).toEqual(mock);
  });

  it("throws FORBIDDEN for SUPERVISOR role", async () => {
    const ctx = makeCtx("SUPERVISOR");
    const caller = appRouter.createCaller(ctx as never);
    await expect(caller.department.getForManager()).rejects.toThrow(TRPCError);
  });
});
```

Note: `makeCtx` in `department.test.ts` currently hard-codes `role = "ADMIN"` as default. You need to pass `"MANAGER"` to test `getForManager`. The existing `makeCtx(role = "ADMIN")` signature already accepts a role string — pass `"MANAGER"`.

[Source: src/server/api/routers/department.test.ts:15–35]

---

### `FilterPanel.test.tsx` — All 6 Render Calls Must Be Updated

The existing test file has **6 render calls** — all must receive the new `departments` prop or `pnpm typecheck` fails.

Define `mockDepts` once at the top of the describe block:

```ts
const mockDepts = [
  { id: "cldddddddddddddddddddddddddd", name: "IT" },
  { id: "cleeeeeeeeeeeeeeeeeeeeeeeeee", name: "RH" },
];
```

For every existing render call, add `departments={mockDepts}`:

```tsx
// Before (6 occurrences):
<FilterPanel technicians={technicians} isOpen={true} onToggle={mockOnToggle} count={5} />

// After:
<FilterPanel technicians={technicians} departments={mockDepts} isOpen={true} onToggle={mockOnToggle} count={5} />
```

**Also update the assertion in test 1** (`"renders filter controls when open"`):

```ts
// Before (line 52) — the Input placeholder no longer exists:
expect(
  screen.getByPlaceholderText("Filtrer par département"),
).toBeInTheDocument();

// After — assert the Select placeholder text:
expect(screen.getByText("Tous les départements")).toBeInTheDocument();
```

**Also update the badge label test** (`"renders 'Réinitialiser les filtres' link and filter badges when filters are active"`):
The badge text `"Dept: HR"` is generated by `getFilterBadgeLabel("department", value)`. After switching to Select, the value stored in `filterState.department` is still a string (the dept name), so the badge label logic is **unchanged** — `"Dept: HR"` assertion remains valid.

**Add 1 new test** asserting the department Select renders the provided department options:

```ts
it("renders department options from departments prop", () => {
  render(
    <FilterPanel
      technicians={[]}
      departments={mockDepts}
      isOpen={true}
      onToggle={mockOnToggle}
      count={0}
    />
  );
  expect(screen.getByText("IT")).toBeInTheDocument();
  expect(screen.getByText("RH")).toBeInTheDocument();
});
```

[Source: src/components/requests/FilterPanel.test.tsx:41–136 — all 6 render calls; line 52 — placeholder assertion to update]

---

### Previous Story Learnings (Non-Negotiable)

- **[Story 10.2 H2]** All mutations must use `toast.error(error.message)` in `onError` — never `console.error`.
- **[Story 10.2 M4]** Per-row pending state must use `pendingId` state (string | null) — never `mutation.isPending` across all rows simultaneously. _(Not applicable here — no row-level mutations.)_
- **[Story 10.1/10.2 Code Review]** CUID IDs in tests must be 28 characters. `"claaaaaaaaaaaaaaaaaaaaaaaaaa"` = 28 chars. Count carefully.
- **[Story 6.3 H3]** Use `mutation.isPending` for spinner/disabled state — not `form.formState.isSubmitting`.
- **[Story 6.2 M3]** After mutations that affect department data, invalidate ALL affected queries (`department.getAll` AND `department.getActive`). _(No new mutations in this story; applies if future code touches this.)_
- **[Story 2.7 H1]** Filter logic bugs: make sure filter state is applied consistently. The department filter stores a name string in Zustand — the Select must emit `dept.name` (not `dept.id`) to preserve compatibility.

---

### Scope Boundaries — What NOT to Do

| Feature                                         | Story                 |
| ----------------------------------------------- | --------------------- |
| `/admin/departments` page                       | 10.2 (done)           |
| DepartmentForm (create, edit)                   | 10.2 (done)           |
| `department.activate` / `department.deactivate` | 10.2 (done)           |
| Backend `department` router CRUD                | 10.1 (done)           |
| `getActive` for HR form dropdown                | **10.3 (this story)** |
| `getAll` for inventory filter (supervisor)      | **10.3 (this story)** |
| `getForManager` for manager scoping             | **10.3 (this story)** |
| Department validation in `request.create`       | **10.3 (this story)** |
| FilterPanel department Select                   | **10.3 (this story)** |
| Template editor block condition integration     | Story 8.3 (future)    |

Do NOT modify `DepartmentForm.tsx`, `DepartmentTab.tsx`, or any `/admin/departments/` files.

[Source: docs/implementation-artifacts/10-2-department-management-ui.md#Scope Boundary]

---

### Project Structure Notes

#### Files to Modify

```
src/server/api/routers/department.ts        ← Change getActive to hrProcedure; change getAll to adminOrSupervisorProcedure; add getForManager
src/server/api/routers/department.test.ts   ← Add getForManager tests; update getAll SUPERVISOR test; add getActive TECHNICIAN FORBIDDEN test
src/server/api/routers/request.ts           ← Add department isActive validation before $transaction in request.create
src/server/api/routers/request.test.ts      ← Add test: create with inactive department → BAD_REQUEST
src/components/requests/FilterPanel.tsx     ← Add departments prop; replace Input with Select for department filter
src/components/requests/FilterPanel.test.tsx ← Update to pass departments prop; assert Select renders dept names
src/app/(app)/requests/page.tsx             ← Wire department.getAll query and pass to FilterPanel
```

#### Files That Should NOT Need Changes

```
src/components/requests/NewRequestForm.tsx   ← Already calls department.getActive; no change needed
src/components/requests/NewRequestForm.test.tsx ← Mock already present; verify it still passes after access level change
src/server/api/routers/department.ts (body) ← Procedure bodies unchanged; only wrappers change
```

### References

- [Source: docs/planning-artifacts/epics.md#Story 10.3 — Department Integration Across Features]
- [Source: docs/planning-artifacts/epics.md#Epic 10 — Department Management]
- [Source: src/server/api/routers/department.ts — all 6 existing procedures]
- [Source: src/server/api/routers/department.test.ts — existing test patterns and CUID IDs]
- [Source: src/components/requests/NewRequestForm.tsx:40 — already calls department.getActive]
- [Source: src/components/requests/FilterPanel.tsx:84–91 — department Input to be replaced]
- [Source: src/components/requests/FilterPanel.test.tsx — test update required]
- [Source: src/app/(app)/requests/page.tsx — FilterPanel prop injection point]
- [Source: src/server/api/routers/request.ts:21–95 — create procedure]
- [Source: src/lib/auth/rbac.ts — hrProcedure, adminOrSupervisorProcedure, managerProcedure]
- [Source: docs/implementation-artifacts/10-2-department-management-ui.md — Story 10.2 learnings]
- [Source: docs/planning-artifacts/architecture.md#RBAC Enforcement — tRPC Middleware]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

No debug logs required - implementation followed dev notes exactly with no issues.

### Completion Notes List

✅ **Task 1 - HR Access to getActive**: Changed procedure wrapper from `adminOrSupervisorProcedure` to `hrProcedure` in `department.ts`. Updated test to verify HR access and TECHNICIAN FORBIDDEN.

✅ **Task 2 - Manager getForManager Procedure**: Added new `getForManager` managerProcedure returning active departments where `managerId = ctx.session.user.id`. Comprehensive test coverage for MANAGER, ADMIN, and SUPERVISOR roles.

✅ **Task 3 - SUPERVISOR Access to getAll**: Changed `getAll` from `adminProcedure` to `adminOrSupervisorProcedure`. Updated tests - SUPERVISOR now succeeds, TECHNICIAN still FORBIDDEN.

✅ **Task 4 - Department Validation in request.create**: Added validation before `$transaction` to check department `isActive` status. Throws BAD_REQUEST with French message when department exists but is inactive. Preserves backward compatibility with legacy free-text values.

✅ **Task 5 - FilterPanel UX Updates**: Added `departments` prop to FilterPanel interface. Replaced Input with Select for department filtering. Updated RequestListPanel to pass departments from `department.getAll` query. Fixed all 6 test render calls and updated placeholder assertion.

✅ **Task 6 - Comprehensive Test Coverage**: Added all required tests in `department.test.ts`, `request.test.ts`, and `FilterPanel.test.tsx`. Verified NewRequestForm tests still pass with existing mock.

✅ **Task 7 - Verification**: All 442 tests passing, 0 typecheck errors, 0 story-related lint errors (pre-existing lint issues in unrelated files).

### Code Review Fixes Applied

**Round 1 (initial dev agent):**

- **[H1] Missing SUPERVISOR FORBIDDEN test for `getActive`**: `hrProcedure` excludes SUPERVISOR — added `"throws FORBIDDEN for SUPERVISOR role"` test to `department.test.ts` `getActive` describe block.
- **[H2] Vacuous placeholder tests in Manager Procedures (`request.test.ts`)**: All `expect(mockFn).toBeDefined()` assertions replaced with real `requestRouter.createCaller` tests. `getByDepartment` now verifies correct `userAccount.findUnique` call, correct `findMany` filter on `employeeDepartment`, empty-array return when manager has no department. `getByIdReadOnly` now verifies successful return, NOT_FOUND on null, and FORBIDDEN on department mismatch.
- **[M1] Non-CUID technician IDs in `FilterPanel.test.tsx`**: `"1"` and `"2"` replaced with 28-char CUID-format IDs per mandatory project convention.
- **[M2] `makeCtx("MANAGER")` used ADMIN_ID for session user**: `makeCtx` now sets `id: MANAGER_ID` when `role === "MANAGER"`, so MANAGER tests use a distinct identity. `getForManager` MANAGER test assertion updated to assert `managerId: MANAGER_ID` directly.
- **[L1] Missing ADMIN success test for `getActive`**: Added `"returns active departments for ADMIN role"` test — `hrProcedure` allows ADMIN and this was untested.

**Round 2 (adversarial code review):**

- **[H1] Non-CUID IDs in `request.test.ts`**: `"request-1"`, `"hr-user-id"`, and `"clreq1234567890abcdef"` (21 chars) replaced with proper 28-char CUID-format constants (`HR_USER_ID`, `TENANT_ID_1`, `CREATE_HR_USER_ID`, `CREATE_TENANT_ID`, `CREATED_REQUEST_ID`).
- **[H2] AC4 happy-path test missing tenantId assertion**: The `"should create request with audit log entry"` test never verified `department.findFirst` was called with the correct `tenantId`. Added explicit `(mockPrisma.department.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null)` and assertion `expect(mockPrisma.department.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ tenantId: CREATE_TENANT_ID }) }))`.
- **[M1] Department filter substring match after Select change**: `RequestListPanel.tsx` used `.toLowerCase().includes()` for the department filter — wrong after `FilterPanel` now emits exact `dept.name` values from a Select. Fixed: changed to strict equality `req.employeeDepartment !== department`.
- **[M2] Overdue Detection Logic tests duplicated `computeEffectiveStatus` inline 4×**: Extracted to a single module-scope function `computeEffectiveStatus` shared by all 4 tests, eliminating the duplication and simplifying each test to a single `expect(...)` call.

### File List

**Modified Files:**

- `src/server/api/routers/department.ts` - Changed procedure wrappers, added getForManager
- `src/server/api/routers/department.test.ts` - Added getForManager tests, updated access tests
- `src/server/api/routers/request.ts` - Added department validation before transaction
- `src/server/api/routers/request.test.ts` - Added inactive department validation test
- `src/components/requests/FilterPanel.tsx` - Added departments prop, replaced Input with Select
- `src/components/requests/FilterPanel.test.tsx` - Updated all render calls, added department options test
- `src/components/requests/RequestListPanel.tsx` - Added departments query and prop passing; Round 2: fixed department filter to use exact equality
- `docs/implementation-artifacts/10-3-department-integration-across-features.md` - Updated status and completion notes
