# Story 10.2: Department Management UI

Status: done

## Story

As a Main Admin,
I want a dedicated department management page under `/admin/departments` where I can create, edit, assign managers to, and deactivate/reactivate departments,
so that the canonical department list is always accurate and all downstream features draw from it.

## Acceptance Criteria

1. **Given** a Main Admin navigates to `/admin/departments`, **When** `department.getAll` adminProcedure runs, **Then** all `Department` records for the tenant are listed within 2 seconds (NFR1) showing: name, assigned manager (full name + `MANAGER` role badge, or "Aucun" in `text-slate-400`), and active/inactive badge — ordered by name ascending

2. **Given** the department list is loading, **When** data is fetching, **Then** skeleton rows render — no blank content flash

3. **Given** a Main Admin clicks "+ Nouveau département", **When** the `DepartmentForm` (Sheet) is submitted with a name (manager assignment is optional), **Then** `department.create` adminProcedure saves the record with `isActive: true` and an `AuditLog` entry `action: "DEPARTMENT_CREATED"` is appended — the department is immediately available in the department dropdown of request creation forms and template block conditions

4. **Given** the `DepartmentForm` is submitted with a name that already exists for the tenant, **When** `department.create` runs, **Then** a `CONFLICT` TRPCError returns: "Un département avec ce nom existe déjà." — no record is created

5. **Given** a Main Admin opens an existing department to edit, **When** the `DepartmentForm` renders pre-filled, **Then** they can update the name, or assign/reassign/remove the manager — the manager dropdown lists only `UserAccount` records with `role: MANAGER` and `isActive: true` for the tenant

6. **Given** a Main Admin saves an edit, **When** `department.update` adminProcedure runs, **Then** the record updates and an `AuditLog` entry `action: "DEPARTMENT_UPDATED"` is appended; if a manager was assigned or changed, the previous manager's `managedDepartments` relation is updated accordingly

7. **Given** a Main Admin clicks "Désactiver" on an active department after `InlineConfirm`, **When** `department.deactivate` adminProcedure runs, **Then** `Department.isActive` → false, the department no longer appears in request creation form dropdowns or template block condition selectors, and an `AuditLog` entry `action: "DEPARTMENT_DEACTIVATED"` is appended — existing requests and templates referencing that department are not altered

8. **Given** a Main Admin reactivates a previously deactivated department, **When** `department.activate` adminProcedure runs, **Then** `Department.isActive` → true, the department reappears in all dropdowns, and an `AuditLog` entry `action: "DEPARTMENT_ACTIVATED"` is appended

9. **Given** a non-Admin user (IT Supervisor, IT Technician, HR, Manager) attempts any department management operation, **When** the corresponding procedure is called, **Then** a `FORBIDDEN` TRPCError is returned — all department management procedures use `adminProcedure`

## Tasks / Subtasks

- [x] Task 1: Create `/admin/departments` page route (AC: 1, 2)
  - [x] Subtask 1.1: Create `src/app/(app)/admin/departments/page.tsx` — Client Component following the `/admin/settings/page.tsx` pattern (p6 padding, h1 title, slate card)
  - [x] Subtask 1.2: Wire `department.getAll` query and render skeleton rows while loading (3 `bg-slate-800 animate-pulse h-12 w-full rounded` rows)
  - [x] Subtask 1.3: Render table with columns: Nom, Gestionnaire, Statut, Actions — using shadcn Table components
  - [x] Subtask 1.4: Add "+ Nouveau département" button that opens the DepartmentForm Sheet

- [x] Task 2: Build `DepartmentForm` component (AC: 3, 4, 5, 6)
  - [x] Subtask 2.1: Create `src/components/admin/DepartmentForm.tsx` — `"use client"`, uses React Hook Form + Zod validation
  - [x] Subtask 2.2: Zod schema: `name` (z.string().min(1).max(100)), `managerId` (z.string().cuid().optional())
  - [x] Subtask 2.3: Manager dropdown fetches `user.getAll` and filters to `role === "MANAGER" && isActive === true` client-side — uses shadcn Select; first option: "Aucun gestionnaire" (clears managerId)
  - [x] Subtask 2.4: Submit calls `department.create` or `department.update` depending on `initialData` prop; spinner on button uses `mutation.isPending`; inline form validation errors in `text-red-400 text-xs mt-1`
  - [x] Subtask 2.5: On success: toast.success, invalidate `department.getAll`, close Sheet
  - [x] Subtask 2.6: On error: toast.error(error.message) — server TRPCError message passed through directly

- [x] Task 3: Implement row-level actions (AC: 7, 8)
  - [x] Subtask 3.1: "Désactiver" button visible only when `item.isActive === true` — wraps `InlineConfirm` with message "Désactiver ce département ? Cette action est irréversible." and confirmText "Désactiver"
  - [x] Subtask 3.2: "Réactiver" button visible only when `item.isActive === false` — calls `department.activate` directly (no InlineConfirm required)
  - [x] Subtask 3.3: Edit button opens Sheet pre-filled with current `name` and `managerId`
  - [x] Subtask 3.4: All mutations invalidate `department.getAll` on success

- [x] Task 4: Add `/admin/departments` to SidebarNav (AC: 1)
  - [x] Subtask 4.1: Open `src/components/layout/nav-items.ts` and add a new `NavItem` under section `"ADMIN"` with `href: "/admin/departments"`, `label: "Départements"`, `icon: "Building2"` (Lucide)
  - [x] Subtask 4.2: Add `Building2` to `ICON_MAP` in `src/components/layout/SidebarNav.tsx`
  - [x] Subtask 4.3: Verify the `isActive` logic: `/admin/departments` should NOT conflict with `/admin` (which has `exactMatch: true`)

- [x] Task 5: Write tests (AC: 1, 2, 3, 4, 5, 7, 8, 9)
  - [x] Subtask 5.1: Create `src/app/(app)/admin/departments/page.test.tsx` — 4 tests: (a) skeleton while loading, (b) table renders departments with name/manager/status, (c) "+ Nouveau département" opens Sheet, (d) page title/description visible
  - [x] Subtask 5.2: Create `src/components/admin/DepartmentForm.test.tsx` — 7 tests: (a) renders empty for create, (b) pre-fills for edit, (c) valid submit calls create mutate, (d) isPending disables button, (e) calls update mutate for existing dept, (f) shows validation error on empty name, (g) includes managerId in payload when manager selected
  - [x] Subtask 5.3: Router RBAC test already covered in `department.test.ts` — verified existing tests cover FORBIDDEN for SUPERVISOR

- [x] Task 6: Verification (AC: all)
  - [x] Subtask 6.1: `pnpm typecheck` → 0 errors
  - [x] Subtask 6.2: `pnpm lint` → 0 story-file errors (1 pre-existing React Compiler warning on form.watch unrelated to this story)
  - [x] Subtask 6.3: `pnpm test` → 433/433 passing

## Dev Notes

### CRITICAL: Backend is 100% Complete — UI Only

**All tRPC procedures already exist and are fully tested:**

```
department.getAll     — adminProcedure, returns [{id, name, isActive, managerId, tenantId, manager: {id, username, role}}]
department.create     — adminProcedure, input: {name, managerId?}
department.update     — adminProcedure, input: {id, name?, managerId?}
department.deactivate — adminProcedure, input: {id}
department.activate   — adminProcedure, input: {id}  ← added in Story 10.1
department.getActive  — adminOrSupervisorProcedure
```

**Do NOT:**

- Modify `department.ts` router (it is complete)
- Add migration (none needed for this story)
- Create `department.activate` procedure (already exists from Story 10.1)
- Touch `prisma/schema.prisma`

[Source: src/server/api/routers/department.ts:1–299]

---

### DepartmentTab Already Exists — Do NOT Reuse It

`src/components/admin/DepartmentTab.tsx` is the existing department UI embedded inside `/admin/catalogs` (Story 6.4). **This story creates a NEW standalone page** at `/admin/departments` with enhanced functionality (activate button) and proper React Hook Form + Zod validation.

**Key differences from DepartmentTab.tsx:**

- Use React Hook Form + Zod (not raw `useState` for form state) — matches the codebase standard
- Add "Réactiver" action for inactive departments (DepartmentTab.tsx is missing this entirely)
- No `isActive` checkbox in the edit form (isActive is controlled via dedicated activate/deactivate buttons, never via the update procedure — this was a Story 10.1 code review fix [M1])
- Co-locate the `DepartmentForm` component in its own file (`src/components/admin/DepartmentForm.tsx`)

**DepartmentForm.tsx props interface:**

```ts
interface DepartmentFormProps {
  initialData?: { id: string; name: string; managerId: string | null } | null;
  availableManagers: Array<{ id: string; username: string }>;
  onSuccess: () => void;
}
```

[Source: src/components/admin/DepartmentTab.tsx:1–276 — existing but limited implementation]

---

### Page Route — File Location

```
src/app/(app)/admin/departments/page.tsx   ← NEW
src/app/(app)/admin/departments/page.test.tsx  ← NEW
src/components/admin/DepartmentForm.tsx        ← NEW
src/components/admin/DepartmentForm.test.tsx   ← NEW
```

This follows the established pattern of `/admin/settings/page.tsx` for standalone admin sub-pages.

[Source: src/app/(app)/admin/settings/page.tsx — reference pattern]

---

### Page Layout Pattern (Mandatory)

Follow `/admin/settings/page.tsx` exactly:

```tsx
"use client";

export default function DepartmentsPage() {
  // ...
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-100">
          Gestion des départements
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Créez et gérez les départements de votre organisation.
        </p>
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-lg">
        {/* table content */}
      </div>
    </div>
  );
}
```

[Source: src/app/(app)/admin/settings/page.tsx:96–182]

---

### React Hook Form + Zod Pattern (Mandatory)

**Never use raw `useState` for form fields.** Use the RHF + Zod pattern established in Stories 2.2, 6.1, 6.3:

```ts
const departmentSchema = z.object({
  name: z.string().min(1, "Le nom est requis.").max(100),
  managerId: z.string().cuid().optional(),
});
type DepartmentFormValues = z.infer<typeof departmentSchema>;

const form = useForm<DepartmentFormValues>({
  resolver: zodResolver(departmentSchema),
  values: initialData
    ? { name: initialData.name, managerId: initialData.managerId ?? undefined }
    : { name: "", managerId: undefined },
});
```

**Use `values` prop (not `useEffect` + `reset`)** — this is the RHF v7 idiomatic pattern established in Story 6.3 code review.

**Spinner pattern** — use `mutation.isPending` (not `form.formState.isSubmitting`) — Story 6.1 code review fix [M1]:

```tsx
<Button type="submit" disabled={mutation.isPending}>
  {mutation.isPending && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
  {initialData ? "Mettre à jour" : "Créer"}
</Button>
```

[Source: docs/implementation-artifacts/6-3-system-settings-configuration.md — Story 6.3 H2/H3; docs/implementation-artifacts/6-1-user-account-management.md — Story 6.1 M1]

---

### managerId Handling — The Null/Undefined Gap (Read Carefully)

**Critical constraint:** The `updateDepartmentInput` Zod schema uses `.partial()` on `createDepartmentInput` which has `managerId: z.string().cuid().optional()`. This means `managerId` in the update input is `string | undefined` — it does **NOT** accept `null`.

**Consequence:** There is currently no way to clear a manager via `department.update` using the existing schema. When the admin picks "Aucun gestionnaire", the form should still submit — but `managerId` must simply be omitted (undefined), which means Prisma will NOT update the field.

**Recommended approach for this story:** Keep the create form working as-is. For the edit form, if the admin wants to remove a manager, do NOT pass `managerId` at all (omit it). This is a known limitation of the current input schema; Story 10.3 or a future patch can address it by adding `.nullable()` to the schema and handling `null` in the procedure to set `managerId: null` in Prisma. **Do not change the router schema in this story.**

In the Select component, use `""` as the sentinel for "no manager" client-side, but do NOT include it in the mutation payload:

```tsx
<Select
  value={form.watch("managerId") ?? ""}
  onValueChange={(val) => {
    form.setValue("managerId", val === "" ? undefined : val);
  }}
>
  <SelectContent>
    <SelectItem value="">Aucun gestionnaire</SelectItem>
    {managers.map((m) => (
      <SelectItem key={m.id} value={m.id}>
        {m.username}
      </SelectItem>
    ))}
  </SelectContent>
</Select>
```

In the submit handler, filter out `undefined` fields before calling mutate:

```ts
const onSubmit = (values: DepartmentFormValues) => {
  const payload = Object.fromEntries(
    Object.entries(values).filter(([, v]) => v !== undefined),
  ) as { name: string; managerId?: string };
  mutation.mutate(initialData ? { id: initialData.id, ...payload } : payload);
};
```

[Source: src/server/api/routers/department.ts:100–197 — update procedure; src/server/api/routers/department.ts:12–14 — updateDepartmentInput schema]

---

### `user.getAll` — Manager Filtering

`user.getAll` is an `adminProcedure` — accessible on this page since only Admins can reach `/admin/departments`. Filter client-side:

```ts
const { data: users } = api.user.getAll.useQuery();
const availableManagers =
  users?.filter((u) => u.role === "MANAGER" && u.isActive) ?? [];
```

`user.getAll` returns: `{id, username, email, role, isActive, isBackupAdmin, lastLoginAt, createdAt}` — no `passwordHash` (excluded by select).

[Source: src/server/api/routers/user.ts:10–25 — getAll select shape]

---

### Manager Column Display

The `department.getAll` query returns `manager: { id, username, role } | null`. Display:

```tsx
<TableCell>
  {item.manager ? (
    <div className="flex items-center gap-2">
      <span>{item.manager.username}</span>
      <Badge variant="outline" className="text-xs">
        MANAGER
      </Badge>
    </div>
  ) : (
    <span className="text-slate-400">Aucun</span>
  )}
</TableCell>
```

[Source: src/server/api/routers/department.ts:17–31 — getAll include]

---

### Active/Inactive Badge

```tsx
<Badge variant={item.isActive ? "default" : "secondary"}>
  {item.isActive ? "Actif" : "Inactif"}
</Badge>
```

[Source: src/components/admin/DepartmentTab.tsx:142–145 — existing badge pattern]

---

### InlineConfirm Pattern

Import from `~/components/requests/InlineConfirm` — it is a Popover-based confirmation established in Story 2.6:

```tsx
import { InlineConfirm } from "~/components/requests/InlineConfirm";

<InlineConfirm
  message="Désactiver ce département ? Cette action est irréversible."
  confirmText="Désactiver"
  onConfirm={() => deactivateMutation.mutate({ id: item.id })}
>
  <Button variant="ghost" size="sm">
    Désactiver
  </Button>
</InlineConfirm>;
```

The "Réactiver" action does NOT require InlineConfirm — call `activateMutation.mutate({ id: item.id })` directly.

[Source: src/components/requests/InlineConfirm.tsx — established component]

---

### Cache Invalidation — Invalidate Both Queries

Per Story 6.2 code review [M3]: After mutations, invalidate ALL affected queries. Both `department.getAll` AND `department.getActive` should be invalidated on create/update/deactivate/activate, since downstream features (request form, inventory filters) consume `getActive`:

```ts
onSuccess: () => {
  void utils.department.getAll.invalidate();
  void utils.department.getActive.invalidate();
  toast.success("Département créé.");
};
```

[Source: docs/implementation-artifacts/6-2-role-assignment-permission-configuration.md — Story 6.2 M3]

---

### Sheet Component Pattern

Use shadcn Sheet (same as existing `DepartmentTab.tsx` and `UserForm.tsx`):

```tsx
const [sheetOpen, setSheetOpen] = useState(false);
const [editingDept, setEditingDept] = useState<Department | null>(null);

<Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
  <SheetTrigger asChild>
    <Button>
      <Plus className="w-4 h-4 mr-2" />
      Nouveau département
    </Button>
  </SheetTrigger>
  <SheetContent>
    <SheetHeader>
      <SheetTitle>Ajouter un département</SheetTitle>
    </SheetHeader>
    <DepartmentForm
      availableManagers={availableManagers}
      onSuccess={() => setSheetOpen(false)}
    />
  </SheetContent>
</Sheet>;
```

For editing, use a separate Sheet controlled by `editingDept` state (same pattern as `DepartmentTab.tsx` lines 148–168).

[Source: src/components/admin/DepartmentTab.tsx:100–187]

---

### SidebarNav — Adding the Departments Link

`nav-items.ts` currently has 5 entries. Add the Departments link under the ADMIN section. The `building2` icon must be added to `ICON_MAP` in `SidebarNav.tsx`:

**nav-items.ts — add after line 30 (`/admin` entry):**

```ts
{
  section: "ADMIN",
  label: "Départements",
  href: "/admin/departments",
  icon: "Building2",
},
```

**SidebarNav.tsx — add to ICON_MAP import and map:**

```ts
import {
  LayoutDashboard,
  ClipboardList,
  Server,
  Settings,
  ShieldCheck,
  Building2,
} from "lucide-react";
// ...
const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  ClipboardList,
  Server,
  Settings,
  ShieldCheck,
  Building2,
};
```

The `/admin/departments` href will NOT conflict with `/admin` because `/admin` has `exactMatch: true` — it only matches the exact path `/admin`, not sub-paths.

[Source: src/components/layout/nav-items.ts:1–43; src/components/layout/SidebarNav.tsx:1–72]

---

### Skeleton Loading Pattern (Mandatory)

Per architecture: skeleton rows, no full-page spinner. Use `bg-slate-800 animate-pulse`:

```tsx
if (isLoading) {
  return (
    <div className="p-6">
      <div className="mb-6">
        <div className="h-7 w-56 bg-slate-800 rounded animate-pulse" />
        <div className="h-4 w-80 bg-slate-800 rounded animate-pulse mt-2" />
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-2">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-12 w-full bg-slate-800 rounded animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}
```

[Source: docs/planning-artifacts/architecture.md#Loading States — Skeleton Only]

---

### Error Handling — 3 Levels

1. **Form field error** → `<p className="text-red-400 text-xs mt-1">{form.formState.errors.name?.message}</p>`
2. **Mutation error** → `toast.error(error.message)` — uses the French message from TRPCError
3. **Page error** → `app/error.tsx` (already exists, no action needed)

[Source: docs/planning-artifacts/architecture.md#Error Handling — 3 Mandatory Levels]

---

### Test Patterns — Mandatory Conventions

**Mock pattern** (from `page.test.tsx` files in the codebase):

```ts
vi.mock("~/trpc/react", () => ({
  api: {
    department: {
      getAll: { useQuery: vi.fn(() => ({ data: [...], isLoading: false })) },
      create: { useMutation: vi.fn(() => ({ mutate: mockMutate, isPending: false })) },
      // ...
    },
    user: {
      getAll: { useQuery: vi.fn(() => ({ data: [...], isLoading: false })) },
    },
    useUtils: vi.fn(() => ({
      department: {
        getAll: { invalidate: vi.fn().mockResolvedValue(undefined) },
        getActive: { invalidate: vi.fn().mockResolvedValue(undefined) },
      },
    })),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
```

**CUID-format IDs in test mocks** (mandatory):

```ts
const DEPT_ID = "cldddddddddddddddddddddddddd";
const MANAGER_ID = "clgggggggggggggggggggggggggg";
```

**Never use** `"dept-1"`, `"user-1"` etc.

[Source: src/app/(app)/admin/settings/page.test.tsx — reference test pattern; docs/implementation-artifacts/10-1-department-data-model.md — CUID discipline]

---

### DepartmentForm Test — `values` Prop Pre-fill

Since `DepartmentForm` uses the RHF `values` prop for pre-fill (not `useEffect`), testing pre-fill requires `waitFor`:

```ts
it("pre-fills name and manager when editing", async () => {
  render(<DepartmentForm initialData={{ id: DEPT_ID, name: "IT", managerId: null }} availableManagers={[]} onSuccess={vi.fn()} />);
  await waitFor(() => {
    const nameInput = screen.getByLabelText(/Nom/i) as HTMLInputElement;
    expect(nameInput.value).toBe("IT");
  });
});
```

[Source: docs/implementation-artifacts/6-3-system-settings-configuration.md — Story 6.3 H2 fix using values prop]

---

### `isActive` NOT in DepartmentForm

**CRITICAL:** Do NOT add an `isActive` checkbox or field to `DepartmentForm`. The `isActive` state is controlled exclusively through the dedicated `deactivate` and `activate` buttons in the table row. The `updateDepartmentInput` Zod schema in `department.ts` does NOT include `isActive` (removed in Story 10.1 code review fix [M1]).

Passing `isActive` to `department.update` would bypass the audit trail. The `activate` and `deactivate` procedures each log a specific `AuditLog` action.

[Source: docs/implementation-artifacts/10-1-department-data-model.md — Code Review Fix M1]

---

### Previous Story Learnings (Non-Negotiable)

- **[Story 6.3 H2]** Never `z.number()` + `valueAsNumber:true` — use `z.coerce.number()`. _(Not applicable here — no numeric inputs.)_
- **[Story 6.3 H3]** Use `mutation.isPending` for button spinner/disabled — not `form.formState.isSubmitting`.
- **[Story 6.1 H4]** UserTable has CUID-format IDs in tests. Apply same: `"cldddddddddddddddddddddddddd"` in DepartmentForm tests.
- **[Story 6.2 M3]** Invalidate ALL affected queries on mutation (getAll + getActive).
- **[Story 10.1 M1]** `isActive` removed from `updateDepartmentInput`. Do NOT pass `isActive` to `department.update` from any UI.
- **[Story 10.1 Code Review]** `MANAGER_ID` must be valid 28-char CUID format in tests — `"clgggggggggggggggggggggggggg"`.

---

### Scope Boundary — This Story vs. Story 10.3

| Feature                                     | Story                 |
| ------------------------------------------- | --------------------- |
| `/admin/departments` page                   | **10.2 (this story)** |
| DepartmentForm (create, edit)               | **10.2 (this story)** |
| Deactivate/Activate buttons                 | **10.2 (this story)** |
| SidebarNav link to /admin/departments       | **10.2 (this story)** |
| `getActive` as `hrProcedure`                | 10.3                  |
| HR request form uses live Department table  | 10.3                  |
| Inventory filter uses live Department table | 10.3                  |
| Template editor uses live Department table  | 10.3                  |

Do NOT implement Story 10.3 integrations here.

[Source: docs/planning-artifacts/epics.md#Story 10.3]

## Project Structure Notes

### Files to Create

```
src/app/(app)/admin/departments/page.tsx          ← NEW (main page)
src/app/(app)/admin/departments/page.test.tsx     ← NEW (page tests)
src/components/admin/DepartmentForm.tsx           ← NEW (form component)
src/components/admin/DepartmentForm.test.tsx      ← NEW (form tests)
```

### Files to Modify

```
src/components/layout/nav-items.ts    ← ADD /admin/departments nav entry
src/components/layout/SidebarNav.tsx  ← ADD Building2 to ICON_MAP import and map
```

### No Backend Changes Needed

All tRPC procedures (`getAll`, `create`, `update`, `deactivate`, `activate`) already exist and are tested. No schema changes, no migrations, no router changes.

### References

- [Source: docs/planning-artifacts/epics.md#Story 10.2 — Department Management UI]
- [Source: docs/planning-artifacts/epics.md#Epic 10 — Department Management]
- [Source: src/server/api/routers/department.ts — all 6 procedures]
- [Source: src/server/api/routers/department.test.ts — existing test patterns]
- [Source: src/components/admin/DepartmentTab.tsx — existing (limited) implementation to NOT reuse directly]
- [Source: src/app/(app)/admin/settings/page.tsx — page layout reference pattern]
- [Source: src/app/(app)/admin/settings/page.test.tsx — page test reference pattern]
- [Source: src/components/layout/nav-items.ts — nav item structure]
- [Source: src/components/layout/SidebarNav.tsx — ICON_MAP pattern]
- [Source: src/components/requests/InlineConfirm.tsx — InlineConfirm component]
- [Source: docs/planning-artifacts/architecture.md#RBAC Enforcement — tRPC Middleware]
- [Source: docs/planning-artifacts/architecture.md#Loading States — Skeleton Only]
- [Source: docs/planning-artifacts/architecture.md#Error Handling — 3 Mandatory Levels]
- [Source: docs/implementation-artifacts/10-1-department-data-model.md — previous story learnings]
- [Source: docs/implementation-artifacts/6-3-system-settings-configuration.md — RHF values prop pattern]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

- Code review identified 4 HIGH and 4 MEDIUM issues; all fixed before marking done.

### Completion Notes List

- [H1] `DepartmentForm.onSuccess()` was called synchronously after `mutate()` before server response. Fixed by internalizing mutations into `DepartmentForm` and calling `onSuccess()` only from mutation's `onSuccess` callback.
- [H2] All four mutations in `page.tsx` used `console.error` in `onError` instead of `toast.error(error.message)`. Fixed.
- [M1/M2] Mutations internalized into `DepartmentForm` — `createMutation` and `updateMutation` props removed from interface. Form now calls `api.department.create/update.useMutation` internally, matching the story's own `DepartmentFormProps` spec.
- [M3] Manager selection test asserted payload without `managerId` — fixed to assert `{ name, managerId }`. Used `fireEvent.change` instead of `userEvent.selectOptions` for reliable controlled-select behavior in jsdom.
- [M4] `activateMutation.isPending` / `deactivateMutation.isPending` affected all rows simultaneously. Fixed with `pendingActivateId` / `pendingDeactivateId` state tracking per row.
- `SheetTrigger asChild` removed — `@base-ui/react` Dialog.Trigger does not support `asChild`; codebase pattern is `SheetTrigger > Button` directly.
- `onValueChange` typed as `(val: string | null)` to match `@base-ui/react` Select API.
- `SidebarNav.test.tsx` count assertions updated from 6 → 7 items (already done by dev agent).
- All `any` casts in test files replaced with typed patterns matching `settings/page.test.tsx` convention.

### File List

- `src/app/(app)/admin/departments/page.tsx` — NEW
- `src/app/(app)/admin/departments/page.test.tsx` — NEW
- `src/components/admin/DepartmentForm.tsx` — NEW
- `src/components/admin/DepartmentForm.test.tsx` — NEW
- `src/components/layout/nav-items.ts` — MODIFIED (added Départements entry)
- `src/components/layout/SidebarNav.tsx` — MODIFIED (added Building2 to ICON_MAP)
- `src/components/layout/SidebarNav.test.tsx` — MODIFIED (updated item count 6→7)
- `src/components/requests/InlineConfirm.tsx` — MODIFIED (PopoverTrigger removed, div wrapper used)
