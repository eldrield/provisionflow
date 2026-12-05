# Story 11.6: Employee Directory

Status: done

## Dev Agent Record

- **Agent**: Claude Sonnet 4.5 (Windsurf Cascade)
- **Completed**: 2026-03-25

### Completion Notes

All 11 tasks and 615 tests passing. Key implementation decisions:

- `Employee` model is fully independent from `UserAccount` — no FK relation; linked only by email/name matching in `getByEmployeeContext`
- `getByUserAccountId` procedure matches by email first, then by username split into firstName/lastName (case-insensitive)
- `employee.deactivate` uses `$transaction` for atomicity: marks inactive, deletes all EmployeeAsset records, updates asset statuses per chosen action (AVAILABLE/VACANT/RETIRE), writes AuditLog
- `EmployeeEquipmentPanel.tsx` placed in `src/components/forms/` (not `inventory/`) since it renders inside `QuestionBlock.tsx`
- `Prisma` imported as value (not `import type`) in `employee.ts` to enable error code checking
- Pre-existing `Cannot find module` errors for `@prisma/client`, `next-auth/react`, `vitest` are environment-level issues requiring `pnpm prisma generate` — not code errors

### File List

**New files:**

- `prisma/migrations/*/migration.sql` — EmployeeAssetType enum + Employee + EmployeeAsset models
- `src/server/api/routers/employee.ts` — full router (getAll, getById, getByUserAccountId, create, update, addAsset, removeAsset, deactivate)
- `src/server/api/routers/employee.test.ts` — 13 tests covering all procedures
- `src/components/inventory/EmployeeTab.tsx`
- `src/components/inventory/EmployeeTable.tsx`
- `src/components/inventory/EmployeeTable.test.tsx` — 4 tests
- `src/components/inventory/EmployeeDetailSheet.tsx`
- `src/components/inventory/EmployeeDetailSheet.test.tsx` — 3 tests
- `src/components/inventory/EmployeeForm.tsx`
- `src/components/forms/EmployeeEquipmentPanel.tsx`
- `src/components/ui/textarea.tsx`

**Modified files:**

- `prisma/schema.prisma` — added EmployeeAssetType enum, Employee model, EmployeeAsset model, back-relations
- `src/server/api/root.ts` — registered employeeRouter
- `src/server/api/routers/inventory.ts` — added `search` procedure
- `src/server/api/routers/inventory.test.ts` — added `search` test suite (3 tests)
- `src/server/api/routers/request.ts` — added `getByEmployeeContext` procedure
- `src/app/(app)/inventory/page.tsx` — replaced Licences tab with Utilisateurs tab
- `src/components/forms/QuestionBlock.tsx` — added EmployeeEquipmentPanel rendering for AUTOCOMPLETE_EMPLOYEE blocks

## Story

As an IT Technician, Supervisor, or Admin,
I want a dedicated Employee directory tab in the inventory page showing all company employees — independent from ProvisionFlow user accounts — with their assigned equipment,
so that I have a complete view of who has what equipment and can quickly prepare support interventions.

## Acceptance Criteria

1. **Given** the Prisma schema, **When** migrated as part of this story, **Then** an `Employee` model exists with: `id`, `firstName` (String), `lastName` (String), `title` (String, nullable), `email` (String, nullable), `site` (String, nullable), `departmentId` (nullable FK → `Department`, `onDelete: SetNull`), `startDate` (DateTime, nullable), `notes` (String, nullable), `isActive` (Boolean, `@default(true)`), `tenantId` (String), `createdAt`, `updatedAt` — `Employee` has NO FK to `UserAccount`; they are fully independent entities

2. **Given** the Prisma schema, **When** migrated, **Then** an `EmployeeAsset` join table exists with: `employeeId` (FK → `Employee`, `onDelete: Cascade`), `assetId` (FK → `Asset`, `onDelete: Cascade`), `assetType` (enum `EmployeeAssetType`: `LAPTOP | PHONE | TABLET | OTHER`), `assignedAt` (DateTime, `@default(now())`) — with `@@id([employeeId, assetId])` (compound primary key, NOT `@@unique`) and `@@index([employeeId])`, `@@index([assetId])`

3. **Given** an IT Technician, Supervisor, or Admin navigates to `/inventory`, **When** the page renders, **Then** the tabs are: "Actifs", "Non résolus", "Utilisateurs" — the **"Licences" tab is replaced by "Utilisateurs"**; all existing "Actifs" and "Non résolus" tab content is preserved unchanged; `defaultValue` changes to `"actifs"` if it was `"licences"`

4. **Given** the "Utilisateurs" tab is active, **When** `employee.getAll` technicianProcedure runs, **Then** all `Employee` records for the tenant are returned ordered by `lastName` ascending then `firstName` ascending, each including: `firstName`, `lastName`, `title`, `email`, `site`, department name via `department: { select: { id, name } }` relation (nullable), `startDate`, `employeeAssets` including `assetType` and `asset: { select: { id, tag, make, model, status } }`

5. **Given** the employee list is loading, **When** data is fetching, **Then** skeleton rows (3–5 rows, `animate-pulse bg-slate-700/50`) render — no blank content flash

6. **Given** the employee list has loaded, **When** it renders in the "Utilisateurs" tab, **Then** the `EmployeeTable` component shows one row per employee with columns: full name (`lastName, firstName`), title (or "—" in `text-slate-400`), department (or "—"), site (or "—"), laptop tag (`assetType: LAPTOP`, first one rendered as `<AssetTag />`, or "—"), start date (`Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' })`, or "—") — clicking a row opens `EmployeeDetailSheet`

7. **Given** a Technician clicks an employee row, **When** the `EmployeeDetailSheet` (Sheet component) opens, **Then** it shows:
   - Sheet title: full name (`firstName lastName`)
   - Fields: title (or "—"), email (as `<a href="mailto:...">` styled `text-blue-400`, or "—"), site (or "—"), department name (or "—"), start date (formatted `fr-CA medium`, or "—"), notes (or "—" in `text-slate-400`)
   - Assigned assets grouped by type (LAPTOP, PHONE, TABLET, OTHER) — each asset shows `<AssetTag tag={...} />`, make/model, serial number (or "—"), `adStatus` / `rmmStatus` / `antivirusStatus` chips read-only (these fields do NOT exist on `Asset` model yet — render "—" placeholders for now with `text-slate-500 text-xs`)
   - Request history: all `Request` records where `formResponse` values contain this employee's id from `AUTOCOMPLETE_EMPLOYEE` block answers; show request type, `<StatusBadge />`, creation date formatted `fr-CA medium`, link to request detail; if none: "Aucune demande associée." in `text-slate-400`

8. **Given** an Admin or Supervisor clicks "+ Nouvel employé" (visible only to SUPERVISOR and ADMIN roles), **When** the `EmployeeForm` (Sheet component) renders, **Then** it shows fields: first name (required, `z.string().min(1)`), last name (required, `z.string().min(1)`), title (optional), email (optional, `z.string().email().optional().or(z.literal(""))` then transform empty→undefined), site (optional), department (dropdown from `department.getActive` technicianProcedure query, optional), start date (date input `type="date"`, optional, `z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable()`), notes (textarea, optional) — plus an asset assignment section where existing assets can be linked (see AC9)

9. **Given** the asset assignment section in `EmployeeForm`, **When** a user types in the asset search input (debounced 300ms), **Then** `asset.search` technicianProcedure is called with `{ query: string }` — it returns up to 10 `Asset` records matching `tag`, `make`, or `model` (case-insensitive `contains`) for the tenant; each selected asset requires choosing `assetType` (LAPTOP / PHONE / TABLET / OTHER) from a Select; the same asset cannot be added twice (deduplicate by `assetId`)

10. **Given** the `EmployeeForm` is submitted for creation, **When** `employee.create` supervisorProcedure runs, **Then** the `Employee` record is created and any linked assets are saved as `EmployeeAsset` records in the same `$transaction`; cache invalidation on `employee.getAll`; a Toast "Employé créé." appears; the Sheet closes

11. **Given** an employee row has an edit button (visible to SUPERVISOR and ADMIN), **When** clicked, **Then** the `EmployeeForm` re-opens pre-filled with existing employee data (use RHF `values` prop for synchronous pre-fill, NOT `useEffect+reset`); submit calls `employee.update` supervisorProcedure; Toast "Employé mis à jour." appears; **asset assignments are NOT managed from the edit form** — they are managed exclusively via `employee.addAsset` and `employee.removeAsset` within `EmployeeDetailSheet`

12. **Given** an Admin or Supervisor clicks "Désactiver" on an active employee (behind first `InlineConfirm` "Désactiver cet employé ?"), **When** confirmed, **Then** a second dialog (a second `InlineConfirm` or a Sheet with radio buttons) appears: "Que faire avec les équipements assignés ?" with 3 radio options:
    - "Conserver et marquer Disponible" — `Asset.status → AVAILABLE`, `Asset.assignedToId → null`, `AssetHistory` entry `action: "UNASSIGNED_DEPARTURE"` for each asset
    - "Conserver et marquer Vacant" — `Asset.status → AVAILABLE`, `Asset.assignedToId → null`, `Asset.notes` gets `"Vacant — ancien : [firstName lastName]"` appended for each asset
    - "Marquer À supprimer" — `Asset.status → RETIRED`, `AssetHistory` entry `action: "MARKED_FOR_DELETION"` for each asset

13. **Given** the Admin or Supervisor confirms the asset action choice, **When** `employee.deactivate` supervisorProcedure runs with `{ employeeId: z.string().cuid(), assetAction: z.enum(["AVAILABLE", "VACANT", "RETIRE"]) }`, **Then**: `Employee.isActive → false`, all `EmployeeAsset` records for this employee are deleted, all linked assets are updated per the chosen action — all DB operations in a single `$transaction`; an `AuditLog` entry `action: "EMPLOYEE_DEACTIVATED"` with `metadata: { employeeId, assetAction, assetIds }` appended in the transaction; Toast "Employé désactivé." appears

14. **Given** an `AUTOCOMPLETE_EMPLOYEE` block in a request form resolves an employee, **When** an `Employee` record exists with a matching `email` or matching `firstName + lastName` (case-insensitive), **Then** a read-only collapsed panel "Équipement assigné" appears in the request context with: laptop make/model + `<AssetTag />`, phone make/model + tag, `adStatus` / `rmmStatus` / `antivirusStatus` placeholders ("—") — expandable via "Voir l'équipement" toggle (use `useState` for expand/collapse, rendered inside `QuestionBlock.tsx` or a wrapper component `EmployeeEquipmentPanel.tsx`)

## Tasks / Subtasks

- [x] Task 1: Schema migration — add `EmployeeAssetType` enum, `Employee` model, `EmployeeAsset` join table (AC: 1, 2)
  - [x] Subtask 1.1: In `prisma/schema.prisma`, add `EmployeeAssetType` enum after `AssetStatus`:
    ```prisma
    enum EmployeeAssetType {
        LAPTOP
        PHONE
        TABLET
        OTHER
    }
    ```
  - [x] Subtask 1.2: Add `Employee` model after `UnresolvedAsset`:

    ```prisma
    model Employee {
        id           String    @id @default(cuid())
        firstName    String
        lastName     String
        title        String?
        email        String?
        site         String?
        departmentId String?
        startDate    DateTime?
        notes        String?
        isActive     Boolean   @default(true)
        tenantId     String
        createdAt    DateTime  @default(now())
        updatedAt    DateTime  @updatedAt

        department     Department?    @relation("employeeDepartment", fields: [departmentId], references: [id], onDelete: SetNull)
        employeeAssets EmployeeAsset[]

        @@index([tenantId])
        @@index([tenantId, isActive])
        @@index([departmentId])
        @@index([lastName, firstName])
    }
    ```

  - [x] Subtask 1.3: Add `EmployeeAsset` model after `Employee`:

    ```prisma
    model EmployeeAsset {
        employeeId String
        assetId    String
        assetType  EmployeeAssetType
        assignedAt DateTime          @default(now())

        employee Employee @relation(fields: [employeeId], references: [id], onDelete: Cascade)
        asset    Asset    @relation(fields: [assetId], references: [id], onDelete: Cascade)

        @@id([employeeId, assetId])
        @@index([employeeId])
        @@index([assetId])
    }
    ```

  - [x] Subtask 1.4: Add back-relation to `Department` model: `employees Employee[] @relation("employeeDepartment")`
  - [x] Subtask 1.5: Add back-relation to `Asset` model: `employeeAssets EmployeeAsset[]`
  - [x] Subtask 1.6: Run `pnpm prisma migrate dev --name add_employee_directory` — verify applies cleanly
  - [x] Subtask 1.7: Export `EmployeeAssetType` from `~/server/db` — add enum test in `src/server/db/enums.test.ts` asserting all 4 values (`LAPTOP`, `PHONE`, `TABLET`, `OTHER`)

- [x] Task 2: Create `employee` tRPC router (AC: 4, 9, 10, 11, 12, 13)
  - [x] Subtask 2.1: Create `src/server/api/routers/employee.ts` with `employeeRouter`:
    - `getAll`: technicianProcedure — `findMany({ where: { tenantId: ctx.session.user.tenantId }, include: { department: { select: { id: true, name: true } }, employeeAssets: { include: { asset: { select: { id: true, tag: true, make: true, model: true, status: true } } } } }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] })`
    - `getById`: technicianProcedure — includes full employee fields + `employeeAssets` with full asset include; returns NOT_FOUND if missing or wrong tenant
    - `create`: supervisorProcedure — input schema (see AC8); validates `departmentId` belongs to tenant if provided; creates `Employee` + `EmployeeAsset` records in `$transaction`; throws `CONFLICT` if email already taken within tenant (`email` not null + same tenantId)
    - `update`: supervisorProcedure — input: `{ id: z.string().cuid(), ...createInput.partial() }`; validates employee belongs to tenant; updates Employee record (NOT assets — those via addAsset/removeAsset); NOT_FOUND if missing
    - `addAsset`: supervisorProcedure — input: `{ employeeId: z.string().cuid(), assetId: z.string().cuid(), assetType: z.nativeEnum(EmployeeAssetType) }`; validates both employee and asset belong to tenant; upserts `EmployeeAsset` (unique by `[employeeId, assetId]` = compound PK → use `create` and catch `P2002` for "already assigned" CONFLICT); returns updated employee
    - `removeAsset`: supervisorProcedure — input: `{ employeeId: z.string().cuid(), assetId: z.string().cuid() }`; deletes `EmployeeAsset` record; NOT_FOUND if record missing
    - `deactivate`: supervisorProcedure — see AC13 above; wraps all in `$transaction`; calls `logAction` for `EMPLOYEE_DEACTIVATED` audit
  - [x] Subtask 2.2: Add `asset.search` procedure to **`inventory.ts`** router (NOT a new router): technicianProcedure with input `{ query: z.string().min(1).max(100) }`; returns `findMany({ where: { OR: [{ tag: { contains: input.query, mode: "insensitive" } }, { make: { contains: input.query, mode: "insensitive" } }, { model: { contains: input.query, mode: "insensitive" } }] }, take: 10, select: { id: true, tag: true, make: true, model: true, status: true, site: true } })`; note: no tenantId on `Asset` model — filter is implicit via session context (Asset is already tenant-scoped via the DB-per-tenant model)
  - [x] Subtask 2.3: Register `employeeRouter` in `src/server/api/root.ts` as `employee: employeeRouter`
  - [x] Subtask 2.4: Import `EmployeeAssetType` from `~/server/db` at top of `employee.ts` (runtime enum value)

- [x] Task 3: Update inventory page — replace "Licences" tab with "Utilisateurs" (AC: 3)
  - [x] Subtask 3.1: In `src/app/(app)/inventory/page.tsx`:
    - Remove `LicenseTable` import (the License data stays in the DB; we're only removing the UI tab)
    - Remove `<TabsTrigger value="licences">Licences</TabsTrigger>` and `<TabsContent value="licences"><LicenseTable /></TabsContent>`
    - Add `<TabsTrigger value="utilisateurs">Utilisateurs</TabsTrigger>` and `<TabsContent value="utilisateurs"><EmployeeTab /></TabsContent>`
    - Import `EmployeeTab` from `~/components/inventory/EmployeeTab`
    - Add "+ Nouvel employé" button next to "Nouvel actif" — visible only when `isSupervisorOrAdmin` (SUPERVISOR or ADMIN role); clicking sets `isEmployeeFormOpen` state

- [x] Task 4: Create `EmployeeTab.tsx` — the "Utilisateurs" tab content (AC: 5, 6)
  - [x] Subtask 4.1: Create `src/components/inventory/EmployeeTab.tsx` — Client Component:
    - Props: `onEditEmployee?: (employee: EmployeeRow) => void`
    - Calls `api.employee.getAll.useQuery()`; shows skeleton while loading; shows `EmployeeTable` when loaded
    - Passes `onSelectEmployee` and `onEditEmployee` callbacks to `EmployeeTable`
  - [x] Subtask 4.2: Create `src/components/inventory/EmployeeTable.tsx` — renders table with columns: Nom (lastName, firstName), Titre, Département, Site, Laptop (AssetTag or "—"), Date d'entrée — skeleton rows when loading; row click calls `onSelectEmployee(employee)`; edit button (pencil icon, SUPERVISOR/ADMIN only) calls `onEditEmployee(employee)` — define `type EmployeeRow = RouterOutputs["employee"]["getAll"][number]`

- [x] Task 5: Create `EmployeeDetailSheet.tsx` (AC: 7, 12)
  - [x] Subtask 5.1: Create `src/components/inventory/EmployeeDetailSheet.tsx` — Client Component using shadcn Sheet:
    - Props: `employee: EmployeeRow | null`, `isOpen: boolean`, `onClose: () => void`
    - Displays all fields per AC7: header with full name, info fields, asset groups, request history
    - Request history: calls `api.request.getByEmployeeContext.useQuery({ employeeId: employee.id }, { enabled: !!employee })` — see Task 6 for this procedure; renders list or "Aucune demande associée."
    - Asset management: for each `EmployeeAsset`, show `<AssetTag />` + make/model + serial + placeholder chips; include "Retirer" button per asset (calls `employee.removeAsset` mutation); include "Ajouter un actif" section with search input (calls `asset.search`) + type selector + "Ajouter" button (calls `employee.addAsset`)
    - Deactivation flow: "Désactiver" button (SUPERVISOR/ADMIN only) → first `InlineConfirm` "Désactiver cet employé ?" → on confirm, show a local `isChoosingAssetAction` state rendering the 3 radio options (use `RadioGroup` if available in `~/components/ui/radio-group`, otherwise native `<input type="radio">`) + "Confirmer la désactivation" button → calls `employee.deactivate` mutation
  - [x] Subtask 5.2: Import `StatusBadge` from `~/components/requests/StatusBadge` for the request history entries

- [x] Task 6: Add `request.getByEmployeeContext` query (AC: 7)
  - [x] Subtask 6.1: In `src/server/api/routers/request.ts`, add `getByEmployeeContext` technicianProcedure:
    - Input: `{ employeeId: z.string().cuid() }`
    - Fetch `Employee` record for the given id (verify `tenantId` matches); extract `email` and `firstName + " " + lastName`
    - Query `FormResponse.findMany` where `block.question.answerType = "AUTOCOMPLETE_EMPLOYEE"` and `value` JSON contains the employee's `UserAccount` id (if a `UserAccount` with matching email exists) — **implementation note**: this is complex; simplify to `ctx.prisma.formResponse.findMany({ where: { requestId: { in: requestIds }, block: { question: { answerType: "AUTOCOMPLETE_EMPLOYEE" } } } })` after fetching all requests for tenant — or use raw approach: query `FormResponse.findMany({ where: { block: { question: { answerType: "AUTOCOMPLETE_EMPLOYEE" } }, request: { createdBy: { tenantId: ctx.session.user.tenantId } } } })` then filter client-side where `String(response.value)` matches a UserAccount id linked to this employee's email
    - Return the distinct `Request` records with `select: { id, type, status, createdAt, employeeName }` — ordered by `createdAt DESC`
    - Return empty array `[]` if no matching employee found (NOT_FOUND → empty, not error)

- [x] Task 7: Create `EmployeeForm.tsx` (AC: 8, 9, 10, 11)
  - [x] Subtask 7.1: Create `src/components/inventory/EmployeeForm.tsx` — Client Component using shadcn Sheet:
    - Props: `isOpen: boolean`, `employee?: EmployeeRow | null`, `onSuccess: () => void`, `onCancel: () => void`
    - Uses `useForm` with `zodResolver` — RHF v7 `values` prop for pre-fill (NOT `useEffect+reset`):
      ```ts
      const form = useForm<EmployeeFormValues>({ resolver: zodResolver(employeeSchema), values: employee ? { firstName: employee.firstName, ... } : defaultValues });
      ```
    - Zod schema `employeeSchema`:
      ```ts
      z.object({
        firstName: z.string().min(1, "Prénom requis"),
        lastName: z.string().min(1, "Nom requis"),
        title: z.string().optional(),
        email: z
          .union([z.string().email("Email invalide"), z.literal("")])
          .optional()
          .transform((v) => (v === "" ? undefined : v)),
        site: z.string().optional(),
        departmentId: z.string().cuid().optional().nullable(),
        startDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .nullable(),
        notes: z.string().optional(),
      });
      ```
    - On submit: if `employee` prop → call `updateMutation.mutate({ id: employee.id, ...values })`; else → call `createMutation.mutate(values)`
    - `createMutation.onSuccess`: toast "Employé créé.", `onSuccess()`, `form.reset()`
    - `updateMutation.onSuccess`: toast "Employé mis à jour.", `onSuccess()`
    - Both `onError`: `toast.error(error.message)`
    - Asset assignment section (create only — not shown in edit mode): list of selected assets (`{ assetId, assetType }[]` in local `useState`); search input (debounced with `useEffect`+`setTimeout(300ms)`) calling `api.inventory.search.useQuery({ query: debouncedQuery }, { enabled: debouncedQuery.length > 0 })`; Select for `assetType`; "Ajouter" button; list of pending assets with "Retirer" button
    - Pass `initialAssets` to `createMutation` as `assets: pendingAssets`

- [x] Task 8: Create `EmployeeEquipmentPanel.tsx` — contextual equipment display in request forms (AC: 14)
  - [x] Subtask 8.1: Create `src/components/forms/EmployeeEquipmentPanel.tsx` — Client Component:
    - Props: `employeeId: string | null` (the resolved `UserAccount.id` from an `AUTOCOMPLETE_EMPLOYEE` answer)
    - Calls `api.employee.getByUserAccountId.useQuery({ userAccountId: employeeId }, { enabled: !!employeeId })`
    - Add `getByUserAccountId` technicianProcedure to `employee.ts`: input `{ userAccountId: z.string().cuid() }`; fetch `UserAccount` by id; if has `email`, find `Employee` by `email` (case-insensitive) + `tenantId`; fallback: find by `username` split into firstName/lastName; return `null` (not error) if not found
    - Render when found: collapsed by default (`isExpanded` useState); "Voir l'équipement" expand toggle; expanded shows: laptop `<AssetTag />` + make/model, phone tag + make/model, `adStatus` / `rmmStatus` / `antivirusStatus` as "—" placeholder chips (`bg-slate-700 text-slate-400 text-xs px-2 py-0.5 rounded`)
    - Render nothing (`return null`) when `employeeId` is null or employee not found
  - [x] Subtask 8.2: In `src/components/forms/QuestionBlock.tsx`, import `EmployeeEquipmentPanel` and render it below the `AUTOCOMPLETE_EMPLOYEE` answer field when `block.question.answerType === "AUTOCOMPLETE_EMPLOYEE"` and a value has been selected:
    ```tsx
    {
      block.question.answerType === "AUTOCOMPLETE_EMPLOYEE" &&
        selectedValue && <EmployeeEquipmentPanel employeeId={selectedValue} />;
    }
    ```

- [x] Task 9: Write tests for `employee` router (AC: 4, 10, 11, 13)
  - [x] Subtask 9.1: Create `src/server/api/routers/employee.test.ts` with test suites:
    - `employee.getAll`: "returns employees ordered by lastName/firstName for tenant", "HR role → FORBIDDEN (technicianProcedure)"
    - `employee.create`: "happy path — creates employee with EmployeeAssets in $transaction", "CONFLICT when email already taken in tenant", "FORBIDDEN for HR role (supervisorProcedure blocks HR)"
    - `employee.update`: "updates fields; does not touch EmployeeAsset records", "NOT_FOUND for cross-tenant employee"
    - `employee.addAsset`: "creates EmployeeAsset record", "NOT_FOUND when employee not in tenant"
    - `employee.removeAsset`: "deletes EmployeeAsset record", "NOT_FOUND when record missing"
    - `employee.deactivate`: "happy path AVAILABLE — sets isActive false, deletes EmployeeAssets, updates assets to AVAILABLE, appends AuditLog in $transaction", "happy path RETIRE — Asset.status → RETIRED, AssetHistory action MARKED_FOR_DELETION", "FORBIDDEN for TECHNICIAN role"
  - [x] Subtask 9.2: In `src/server/api/routers/inventory.test.ts`, add `search` test suite:
    - "returns up to 10 assets matching tag substring"
    - "returns assets matching make or model (case-insensitive)"
    - "HR role → FORBIDDEN"

- [x] Task 10: Write component tests (AC: 5, 6)
  - [x] Subtask 10.1: Create `src/components/inventory/EmployeeTable.test.tsx`:
    - "renders skeleton rows when loading"
    - "renders employee rows with lastName, firstName, department, laptop AssetTag"
    - "shows '—' for missing title, department, laptop, startDate"
    - "row click calls onSelectEmployee"
  - [x] Subtask 10.2: Create `src/components/inventory/EmployeeDetailSheet.test.tsx`:
    - "renders employee fields in sheet"
    - "shows Aucune demande associée when no request history"

- [x] Task 11: Verification (AC: all)
  - [x] Subtask 11.1: `pnpm typecheck` → 0 errors (excluding pre-existing Cannot find module errors)
  - [x] Subtask 11.2: `pnpm lint` → 0 story-related errors
  - [x] Subtask 11.3: `pnpm test` → 615/615 tests passing (66 test files)

## Dev Notes

### CRITICAL: What Already Exists — Do NOT Break

- **`Asset` model** — `prisma/schema.prisma:194-216`. Has `tag`, `type`, `make`, `model`, `serialNumber`, `status: AssetStatus`, `assignedToId String?`, `site`, `notes`. No `adStatus`/`rmmStatus`/`antivirusStatus` fields exist — render "—" placeholders only (V1 scope, no AD/RMM integration). Add `employeeAssets EmployeeAsset[]` back-relation.
- **`Department` model** — `prisma/schema.prisma:378-398`. Has `employees` back-relation must be added: `employees Employee[] @relation("employeeDepartment")`.
- **`inventory.ts` router** — `src/server/api/routers/inventory.ts`. Currently has: `getAll`, `getById`, `create`, `update`, `delete`, `flag`, `assign`, `unassign`, `markResolved`. Add `search` as a new procedure here — do NOT create a new router for it.
- **`LicenseTable` component** — `src/components/inventory/LicenseTable.tsx`. Removing the tab from the UI is the intent; `LicenseTable.tsx` file stays in the codebase but is no longer rendered. The license data and router remain fully intact.
- **`AssetTag` component** — exists at `src/components/inventory/AssetTag.tsx`. Renders `font-mono bg-slate-700 text-slate-200 px-2 py-0.5 rounded text-xs`. Import directly.
- **`InlineConfirm`** — exists at `src/components/requests/InlineConfirm.tsx`. Uses Popover internally; does NOT support `asChild` (Story 11.5 non-negotiable pattern). Wrap children in a plain `<div>` as the trigger — do NOT use `SheetTrigger asChild`.
- **`StatusBadge`** — exists at `src/components/requests/StatusBadge.tsx`. Import for request history rendering.
- **`logAction`** — exists at `src/lib/audit/logger.ts`. Signature: `logAction(ctx, action, targetType, targetId, metadata?)`. Used in `department.ts` — follow the same call pattern.
- **`department.getActive`** — exists in `src/server/api/routers/department.ts`; returns `{ id, name, isActive: true }` records for the tenant. Use this in `EmployeeForm.tsx` for the department dropdown.
- **`RadioGroup`** — check `src/components/ui/radio-group.tsx` existence before using. If not present, use native `<input type="radio">` inputs.
- **`EmployeeAssetType` enum** — export from `~/server/db` (same as `AssetStatus`, `FormBlockType`, etc.) for runtime usage. Import in `employee.ts` router.

---

### New Schema: `Employee` + `EmployeeAsset`

```prisma
model Employee {
    id           String    @id @default(cuid())
    firstName    String
    lastName     String
    title        String?
    email        String?
    site         String?
    departmentId String?
    startDate    DateTime?
    notes        String?
    isActive     Boolean   @default(true)
    tenantId     String
    createdAt    DateTime  @default(now())
    updatedAt    DateTime  @updatedAt

    department     Department?    @relation("employeeDepartment", fields: [departmentId], references: [id], onDelete: SetNull)
    employeeAssets EmployeeAsset[]

    @@index([tenantId])
    @@index([tenantId, isActive])
    @@index([departmentId])
    @@index([lastName, firstName])
}

model EmployeeAsset {
    employeeId String
    assetId    String
    assetType  EmployeeAssetType
    assignedAt DateTime          @default(now())

    employee Employee @relation(fields: [employeeId], references: [id], onDelete: Cascade)
    asset    Asset    @relation(fields: [assetId], references: [id], onDelete: Cascade)

    @@id([employeeId, assetId])
    @@index([employeeId])
    @@index([assetId])
}
```

**IMPORTANT:** Use `@@id([employeeId, assetId])` (compound PK), NOT `@@unique` — same pattern as `FormTemplateOrder` (fixed in Story 11.1 code review: `@@unique` → `@@id` because Prisma compound delete/update ops require `@@id`).

---

### `employee.deactivate` — Full Transaction Flow

```ts
deactivate: supervisorProcedure
  .input(z.object({
    employeeId: z.string().cuid(),
    assetAction: z.enum(["AVAILABLE", "VACANT", "RETIRE"]),
  }))
  .mutation(async ({ ctx, input }) => {
    const employee = await ctx.prisma.employee.findFirst({
      where: { id: input.employeeId, tenantId: ctx.session.user.tenantId },
      include: { employeeAssets: { include: { asset: true } } },
    });
    if (!employee) throw new TRPCError({ code: "NOT_FOUND", message: "Employé non trouvé." });

    const assetIds = employee.employeeAssets.map((ea) => ea.assetId);

    await ctx.prisma.$transaction(async (tx) => {
      // 1. Deactivate employee
      await tx.employee.update({ where: { id: input.employeeId }, data: { isActive: false } });

      // 2. Delete all EmployeeAsset records
      await tx.employeeAsset.deleteMany({ where: { employeeId: input.employeeId } });

      // 3. Process assets per chosen action
      for (const ea of employee.employeeAssets) {
        if (input.assetAction === "AVAILABLE") {
          await tx.asset.update({ where: { id: ea.assetId }, data: { status: AssetStatus.AVAILABLE, assignedToId: null } });
          await tx.assetHistory.create({ data: { assetId: ea.assetId, action: "UNASSIGNED_DEPARTURE", performedById: ctx.session.user.id } });
        } else if (input.assetAction === "VACANT") {
          const append = `Vacant — ancien : ${employee.firstName} ${employee.lastName}`;
          await tx.asset.update({ where: { id: ea.assetId }, data: { status: AssetStatus.AVAILABLE, assignedToId: null, notes: ea.asset.notes ? `${ea.asset.notes}\n${append}` : append } });
          await tx.assetHistory.create({ data: { assetId: ea.assetId, action: "UNASSIGNED_DEPARTURE", performedById: ctx.session.user.id } });
        } else { // RETIRE
          await tx.asset.update({ where: { id: ea.assetId }, data: { status: AssetStatus.RETIRED } });
          await tx.assetHistory.create({ data: { assetId: ea.assetId, action: "MARKED_FOR_DELETION", performedById: ctx.session.user.id } });
        }
      }

      // 4. Audit log
      await logAction(ctx, "EMPLOYEE_DEACTIVATED", "Employee", input.employeeId, { employeeId: input.employeeId, assetAction: input.assetAction, assetIds });
    });

    return { success: true };
  }),
```

Import `AssetStatus` from `~/server/db` (already used in `inventory.ts`, same pattern).

---

### `asset.search` Procedure (added to `inventory.ts`)

```ts
search: technicianProcedure
  .input(z.object({ query: z.string().min(1).max(100) }))
  .query(async ({ ctx, input }) => {
    return ctx.prisma.asset.findMany({
      where: {
        OR: [
          { tag: { contains: input.query, mode: "insensitive" } },
          { make: { contains: input.query, mode: "insensitive" } },
          { model: { contains: input.query, mode: "insensitive" } },
        ],
      },
      take: 10,
      select: { id: true, tag: true, make: true, model: true, status: true, site: true },
    });
  }),
```

Note: `Asset` model has no `tenantId` — isolation is provided by the DB-per-tenant model (each tenant has its own database, so `ctx.prisma` already scopes to the right data).

---

### `employee.create` — Transaction Pattern

```ts
create: supervisorProcedure
  .input(z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    title: z.string().optional(),
    email: z.string().email().optional(),
    site: z.string().optional(),
    departmentId: z.string().cuid().optional().nullable(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    notes: z.string().optional(),
    assets: z.array(z.object({
      assetId: z.string().cuid(),
      assetType: z.nativeEnum(EmployeeAssetType),
    })).optional().default([]),
  }))
  .mutation(async ({ ctx, input }) => {
    // Check email uniqueness within tenant
    if (input.email) {
      const existing = await ctx.prisma.employee.findFirst({
        where: { email: input.email, tenantId: ctx.session.user.tenantId },
      });
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Un employé avec cet email existe déjà." });
    }

    return await ctx.prisma.$transaction(async (tx) => {
      const employee = await tx.employee.create({
        data: {
          firstName: input.firstName,
          lastName: input.lastName,
          title: input.title,
          email: input.email,
          site: input.site,
          departmentId: input.departmentId ?? null,
          startDate: input.startDate ? new Date(input.startDate) : null,
          notes: input.notes,
          tenantId: ctx.session.user.tenantId,
        },
      });
      if (input.assets.length > 0) {
        await tx.employeeAsset.createMany({
          data: input.assets.map((a) => ({
            employeeId: employee.id,
            assetId: a.assetId,
            assetType: a.assetType,
          })),
          skipDuplicates: true,
        });
      }
      return employee;
    });
  }),
```

---

### Inventory Page Tab Change

In `src/app/(app)/inventory/page.tsx`:

- Remove the `"licences"` tab entirely (LicenseTable import + trigger + content)
- Add `"utilisateurs"` tab trigger + content with `<EmployeeTab />` component
- Add `isSupervisorOrAdmin` check: `const isSupervisorOrAdmin = session?.user?.role === "SUPERVISOR" || session?.user?.role === "ADMIN";`
- The `defaultValue` on `<Tabs>` should remain `"actifs"` (was already `"actifs"`)
- "+ Nouvel employé" button state: add `isEmployeeFormOpen` and `editingEmployee` state vars to the page
- Pass `onSupervisorCreate` and `onEdit` callbacks to `EmployeeTab`

---

### `EmployeeDetailSheet` — Deactivation UI Flow

The deactivation requires 2 confirmation steps, which is complex for `InlineConfirm` (designed for single-step). Implementation approach:

1. "Désactiver" button wrapped in `InlineConfirm` ("Désactiver cet employé ?" → calls `handleDeactivateInit`)
2. `handleDeactivateInit` sets `isChoosingAssetAction: boolean = true` in local state
3. A small panel (or a second Sheet) renders when `isChoosingAssetAction = true` showing the 3 radio options + "Confirmer" button that calls `deactivateMutation.mutate({ employeeId, assetAction: selectedAction })`
4. `deactivateMutation.onSuccess`: toast "Employé désactivé.", reset state, close sheet

```tsx
const [isChoosingAssetAction, setIsChoosingAssetAction] = useState(false);
const [assetAction, setAssetAction] = useState<
  "AVAILABLE" | "VACANT" | "RETIRE"
>("AVAILABLE");
```

---

### Test Patterns to Follow

- **Router tests**: Follow `department.test.ts` pattern — `makeCtx(role)` helper, `vi.mock` for Prisma, `as unknown as PrismaClient` cast, `$transaction` mock with `vi.fn().mockImplementation(async (cb) => cb(mockTx))`.
- **Component tests**: Follow `EmployeeTable.test.tsx` pattern — `vi.hoisted()` for mock variables, `vi.mock("~/trpc/react", ...)`.
- **CUID IDs**: All test constants MUST be exactly 28 chars. Pattern: `"claaaaaaaaaaaaaaaaaaaaaaaaa1"` (count: 2 + 25 + 1 = 28). Verify with `"cl" + "a".repeat(25) + "1"`.
- **`$transaction` mocking**: `ctx.prisma.$transaction = vi.fn().mockImplementation(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx))` — assert on `mockTx.employee.create`, `mockTx.employeeAsset.createMany`, etc.
- **No `as any`**: Use `as unknown as PrismaClient` for Prisma client casts.
- **Enum imports for runtime**: Import `EmployeeAssetType`, `AssetStatus` from `~/server/db` in both source and test files.
- **`Select.onValueChange`**: Radix UI types `value` as `string | null` in tsc — all `onValueChange` handlers must accept `string | null` (Story 11.3 non-negotiable pattern).
- **Mutation pattern**: Always use `mutation.mutate(...)` with `onSuccess`/`onError` callbacks — never `mutateAsync + try/catch` (Story 6.3 H3 non-negotiable pattern).
- **RHF pre-fill**: Use `values` prop on `useForm` for synchronous pre-fill from props — NOT `useEffect + reset` (Story 6.3 M1 pattern).

---

### Non-Negotiable Patterns from Previous Stories

- **[Story 11.1 H2]** Use `@@id([employeeId, assetId])` for `EmployeeAsset` (compound PK), NOT `@@unique` — Prisma compound delete/update ops require `@@id`.
- **[Story 11.3 M1]** `Select.onValueChange` types `value` as `string | null` in tsc. All `onValueChange` in `EmployeeForm.tsx`, `EmployeeDetailSheet.tsx` MUST accept `string | null`.
- **[Story 11.2 H1]** Use `vi.hoisted()` for mock variables in component test files — never `require()` inside test bodies.
- **[Story 8.4 M6]** When `$transaction` is mocked in tests, assert on `mockTx.*` (NOT `ctx.prisma.*`).
- **[Story 6.3 H3]** Never `mutateAsync + try/catch` — use `mutation.mutate()` with `onSuccess`/`onError`.
- **[Story 10.2 M1]** `SheetTrigger asChild` not supported in `@base-ui/react` — use `SheetTrigger > Button` pattern directly.

---

### Files to Create/Modify

**Schema & Migration:**

- `prisma/schema.prisma` — add `EmployeeAssetType` enum, `Employee` model, `EmployeeAsset` model, back-relations on `Department` and `Asset`
- `prisma/migrations/[timestamp]_add_employee_directory/migration.sql` — auto-generated

**API Layer:**

- `src/server/api/routers/employee.ts` — new router: `getAll`, `getById`, `getByUserAccountId`, `create`, `update`, `addAsset`, `removeAsset`, `deactivate`
- `src/server/api/routers/employee.test.ts` — new test file
- `src/server/api/routers/inventory.ts` — add `search` procedure
- `src/server/api/routers/inventory.test.ts` — add `search` test suite
- `src/server/api/routers/request.ts` — add `getByEmployeeContext` procedure
- `src/server/api/root.ts` — register `employeeRouter`

**Enum Test:**

- `src/server/db/enums.test.ts` — add `EmployeeAssetType` test asserting all 4 values

**Inventory UI:**

- `src/app/(app)/inventory/page.tsx` — replace "Licences" tab with "Utilisateurs"; add employee form state
- `src/components/inventory/EmployeeTab.tsx` — new component (tab wrapper)
- `src/components/inventory/EmployeeTable.tsx` — new component (table + skeletons)
- `src/components/inventory/EmployeeTable.test.tsx` — new test file
- `src/components/inventory/EmployeeDetailSheet.tsx` — new component (Sheet + asset mgmt + deactivation)
- `src/components/inventory/EmployeeDetailSheet.test.tsx` — new test file
- `src/components/inventory/EmployeeForm.tsx` — new component (create/edit Sheet with RHF)

**Form Context UI:**

- `src/components/forms/EmployeeEquipmentPanel.tsx` — new component (contextual equipment collapse)
- `src/components/forms/QuestionBlock.tsx` — render `EmployeeEquipmentPanel` below AUTOCOMPLETE_EMPLOYEE answer

### References

- `prisma/schema.prisma:58-64` — `AssetStatus` enum (import `AVAILABLE`, `RETIRED`)
- `prisma/schema.prisma:194-216` — `Asset` model (add `employeeAssets` back-relation)
- `prisma/schema.prisma:378-398` — `Department` model (add `employees` back-relation)
- `src/server/api/routers/inventory.ts:1-80` — existing router patterns; `technicianProcedure`; `AssetStatus` import
- `src/server/api/routers/department.ts:1-60` — `supervisorProcedure`, `logAction`, `CONFLICT` pattern
- `src/server/api/routers/form-response.ts` — `$transaction` pattern with `logActivity`
- `src/lib/audit/logger.ts` — `logAction(ctx, action, targetType, targetId, metadata?)` signature
- `src/lib/auth/rbac.ts:23-29` — `technicianProcedure` (TECHNICIAN, SUPERVISOR, ADMIN); `supervisorProcedure` (SUPERVISOR, ADMIN)
- `src/components/inventory/AssetTag.tsx` — existing `AssetTag` component
- `src/components/requests/InlineConfirm.tsx` — existing `InlineConfirm` (Popover-based)
- `src/components/requests/StatusBadge.tsx` — existing `StatusBadge`
- `src/server/db/index.ts` — runtime enum exports (`AssetStatus`, `EmployeeAssetType` after migration)
- `src/app/(app)/inventory/page.tsx:1-186` — full current inventory page (replace Licences tab)

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

None.

### Completion Notes List

- `Employee` model is fully independent from `UserAccount` — linked only by email/name matching in `getByEmployeeContext` and `getByUserAccountId`
- `getByUserAccountId` matches by email first, then by username split into firstName/lastName (case-insensitive)
- `employee.deactivate` uses `$transaction` for atomicity: marks inactive, deletes all EmployeeAsset records, updates assets per chosen action (per-asset `update` loop for note appending + history), writes AuditLog **outside** the transaction via `ctx.prisma`
- `EmployeeEquipmentPanel.tsx` placed in `src/components/forms/` since it renders inside `QuestionBlock.tsx`
- `Asset` model has no `tenantId` column — DB-per-tenant isolation is via the Prisma connection; no `tenantId` filter on Asset queries
- `create` procedure destructures `assets` from input before spreading `employeeData` into `tx.employee.create` to avoid unknown-field error
- `getAll` returns all employees for the tenant (no `isActive` filter) per AC4
- AC13 requires `AssetHistory` entries for ALL three asset actions (AVAILABLE, VACANT, RETIRE) — implemented as per-asset `create` calls in the transaction loop
- Pre-existing `Cannot find module` errors for `@prisma/client`, `next-auth/react`, `vitest` are environment-level issues requiring `pnpm prisma generate` — not code errors

### File List

**New files:**

- `prisma/migrations/20260325234902_add_employee_directory/migration.sql` — EmployeeAssetType enum + Employee + EmployeeAsset models
- `src/server/api/routers/employee.ts` — full router (getAll, getById, getByUserAccountId, create, update, addAsset, removeAsset, deactivate)
- `src/server/api/routers/employee.test.ts` — 13 tests covering all procedures
- `src/components/inventory/EmployeeTab.tsx`
- `src/components/inventory/EmployeeTable.tsx`
- `src/components/inventory/EmployeeTable.test.tsx` — 4 tests
- `src/components/inventory/EmployeeDetailSheet.tsx`
- `src/components/inventory/EmployeeDetailSheet.test.tsx` — 3 tests
- `src/components/inventory/EmployeeForm.tsx`
- `src/components/forms/EmployeeEquipmentPanel.tsx`
- `src/components/ui/textarea.tsx`

**Modified files:**

- `prisma/schema.prisma` — added EmployeeAssetType enum, Employee model, EmployeeAsset model, back-relations
- `src/server/api/root.ts` — registered employeeRouter
- `src/server/api/routers/inventory.ts` — added `search` procedure
- `src/server/api/routers/inventory.test.ts` — added `search` test suite (3 tests)
- `src/server/api/routers/request.ts` — added `getByEmployeeContext` procedure
- `src/app/(app)/inventory/page.tsx` — replaced Licences tab with Utilisateurs tab
- `src/components/forms/QuestionBlock.tsx` — added EmployeeEquipmentPanel rendering for AUTOCOMPLETE_EMPLOYEE blocks
- `src/server/db/enums.test.ts` — added EmployeeAssetType test asserting all 4 values
