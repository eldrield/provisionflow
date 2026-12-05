# Story 4.2: Asset Inventory View with Filtering & Admin CRUD

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an IT Technician or Supervisor,
I want to view the complete IT asset inventory with filtering,
And as Main Admin I want to create, edit, and delete asset records,
so that the inventory is always accurate and every team member has full visibility.

## Acceptance Criteria

1. **Given** an IT Technician, Supervisor, or Admin navigates to `/inventory`, **When** `asset.getAll` runs, **Then** all asset records load within 2 seconds for up to 1,000 records (NFR3), each row showing: `AssetTag` (monospace `font-mono bg-slate-700` pill), type, make/model, `StatusBadge`, assigned user, site

2. **Given** the inventory table is loading, **When** data is fetching, **Then** skeleton rows render immediately — no blank content flash

3. **Given** a Technician or Supervisor uses the FilterPanel, **When** they filter by status, assigned user, or site, **Then** the table updates within 300ms showing only matching records with a result count (FR31)

4. **Given** an asset row is clicked, **When** the detail panel opens, **Then** it shows full `AssetHistory` ordered by `createdAt` DESC — every assignment, unassignment, and status change is visible (FR24)

5. **Given** a Main Admin clicks "+ Nouvel actif", **When** the form is submitted with all required fields, **Then** `asset.create` adminProcedure saves the record with `status: AVAILABLE` and appends an `AssetHistory` entry `action: "CREATED"` (FR30)

6. **Given** a Main Admin edits an asset, **When** `asset.update` adminProcedure runs, **Then** the record updates and an `AssetHistory` entry is appended with `action: "UPDATED"` and a change summary in `note`

7. **Given** a Main Admin attempts to delete an asset with `status: ASSIGNED`, **When** `asset.delete` is called, **Then** a `BAD_REQUEST` TRPCError returns: "Impossible de supprimer un actif assigné." — no deletion occurs

8. **Given** a Main Admin deletes an asset with `status: AVAILABLE` after `InlineConfirm`, **When** `asset.delete` runs, **Then** the asset `status` transitions to `RETIRED` (soft delete) — no hard DELETE from DB

## Tasks / Subtasks

- [ ] Task 1: Create `src/server/api/routers/inventory.ts` with `asset.getAll` procedure (AC: 1, 3)
  - [ ] Subtask 1.1: Create the router file with `technicianProcedure` wrapper for `getAll`:
    ```ts
    // Input schema: optional filters
    const assetFilters = z.object({
      status: z.nativeEnum(AssetStatus).optional(),
      assignedToId: z.string().cuid().optional(),
      site: z.string().optional(),
    });
    // Returns all assets with assignedTo relation (id, username) for display
    // orderBy: { createdAt: "asc" } as default sort
    // Include: { assignedTo: { select: { id: true, username: true } } }
    ```
  - [ ] Subtask 1.2: Add `asset.getById` `technicianProcedure` returning single asset with full history:
    ```ts
    // Input: z.object({ id: z.string().cuid() })
    // Include: { history: { orderBy: { createdAt: "desc" }, include: { performedBy: { select: { id: true, username: true } } } }, assignedTo: { select: { id: true, username: true } } }
    ```

- [ ] Task 2: Add `asset.create`, `asset.update`, `asset.delete` to `inventory.ts` (AC: 5, 6, 7, 8)
  - [ ] Subtask 2.1: `asset.create` — `adminProcedure`, input schema:

    ```ts
    z.object({
      tag: z.string().min(1),
      type: z.string().min(1),
      make: z.string().min(1),
      model: z.string().min(1),
      serialNumber: z.string().optional(),
      site: z.string().min(1),
      notes: z.string().optional(),
    });
    ```

    Logic: `prisma.asset.create(...)` with `status: AssetStatus.AVAILABLE`, then `prisma.assetHistory.create({ data: { assetId: newAsset.id, action: "CREATED", performedById: ctx.session.user.id } })`

    **CRITICAL — Use Prisma transaction:** wrap asset.create + assetHistory.create in `prisma.$transaction([...])` so both succeed or neither does.

  - [ ] Subtask 2.2: `asset.update` — `adminProcedure`, input schema:

    ```ts
    z.object({
      id: z.string().cuid(),
      tag: z.string().min(1).optional(),
      type: z.string().min(1).optional(),
      make: z.string().min(1).optional(),
      model: z.string().min(1).optional(),
      serialNumber: z.string().nullable().optional(),
      site: z.string().min(1).optional(),
      notes: z.string().nullable().optional(),
    });
    ```

    Logic: Verify asset exists (throw `NOT_FOUND` if missing), `prisma.asset.update(...)`, then append `AssetHistory` entry `action: "UPDATED"`, `note: "Actif mis à jour"`. Use `prisma.$transaction`.

  - [ ] Subtask 2.3: `asset.delete` — `adminProcedure`, input: `z.object({ id: z.string().cuid() })`
        Logic:
    1. Fetch asset — throw `NOT_FOUND` if missing
    2. If `asset.status === AssetStatus.ASSIGNED` → throw `TRPCError({ code: "BAD_REQUEST", message: "Impossible de supprimer un actif assigné." })`
    3. `prisma.asset.update({ where: { id }, data: { status: AssetStatus.RETIRED } })` — **soft delete only, NO hard delete**
    4. Append `AssetHistory` entry `action: "RETIRED"`
       Use `prisma.$transaction`.

- [ ] Task 3: Register `inventoryRouter` in `src/server/api/root.ts` (AC: 1)
  - [ ] Subtask 3.1: Import `inventoryRouter` and add `inventory: inventoryRouter` to `appRouter`

- [ ] Task 4: Create `src/components/inventory/AssetTag.tsx` (AC: 1)
  - [ ] Subtask 4.1: Create the `AssetTag` component — monospace pill:
    ```tsx
    "use client";
    // Props: { tag: string }
    // Renders: <span className="font-mono bg-slate-700 text-slate-200 px-2 py-0.5 rounded text-xs">{tag}</span>
    ```

- [ ] Task 5: Create `src/components/inventory/AssetStatusBadge.tsx` (AC: 1)
  - [ ] Subtask 5.1: Create `AssetStatusBadge` component with all 5 `AssetStatus` variants:
    - `AVAILABLE` → `bg-emerald-900 text-emerald-300` / label "Disponible"
    - `ASSIGNED` → `bg-blue-900 text-blue-300` / label "Assigné"
    - `IN_REPAIR` → `bg-amber-900 text-amber-300` / label "En réparation"
    - `RETIRED` → `bg-slate-700 text-slate-500` / label "Retraité"
    - `UNRESOLVED` → `bg-red-900 text-red-300` / label "Non résolu"
    ```tsx
    "use client";
    import type { AssetStatus } from "~/server/db";
    // Props: { status: AssetStatus }
    ```

- [ ] Task 6: Create `src/components/inventory/AssetTable.tsx` with skeleton (AC: 1, 2, 3, 4)
  - [ ] Subtask 6.1: `AssetTable` is a Client Component (`"use client"`). It receives `assets` as a prop (typed via `RouterOutputs["inventory"]["getAll"]`). It renders a `<table>` with columns: Tag, Type, Marque/Modèle, Statut, Utilisateur assigné, Site, Actions (edit/delete for Admin only).
  - [ ] Subtask 6.2: Each row is clickable — `onClick` fires `setSelectedAssetId(asset.id)` using Zustand `uiStore` or a local `useState` passed down. Per architecture, use a local `useState` in the page for `selectedAssetId` (inventory doesn't need global Zustand for V1).
  - [ ] Subtask 6.3: Create `AssetTableSkeleton` — renders 5 `animate-pulse bg-slate-800` rows, each with 6 cells. Used while `isLoading` is true.
  - [ ] Subtask 6.4: Add inline filter controls at top of component (filter by `status`, `site`, text search for assigned user) — filters are **client-side** using `useMemo` over the full `assets` array. No re-fetch on filter — all data loaded once, filtered in-memory. This satisfies the 300ms constraint (NFR: `< 300ms`).
  - [ ] Subtask 6.5: Show result count below filter controls: `{filteredAssets.length} actif(s)` in `text-slate-400 text-xs`.

- [ ] Task 7: Create `src/components/inventory/AssetDetail.tsx` (AC: 4)
  - [ ] Subtask 7.1: `AssetDetail` is a Client Component. Props: `{ assetId: string; onClose: () => void }`. Calls `api.inventory.getById.useQuery({ id: assetId })`.
  - [ ] Subtask 7.2: Shows asset header: `AssetTag`, make/model, type, site, `AssetStatusBadge`, assigned user (or "Non assigné" in `text-slate-400`).
  - [ ] Subtask 7.3: Shows `AssetHistory` list ordered `createdAt` DESC. Each entry: action label, performed by username, date. Use `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.createdAt))`.
  - [ ] Subtask 7.4: Empty history state: "Aucun historique disponible." in `text-slate-500 text-sm`.
  - [ ] Subtask 7.5: Loading state: skeleton header + 3 `animate-pulse` history row skeletons.

- [ ] Task 8: Create `src/components/inventory/AssetForm.tsx` for Admin create/edit (AC: 5, 6)
  - [ ] Subtask 8.1: `AssetForm` uses React Hook Form + Zod resolver. Props: `{ asset?: ExistingAsset; onSuccess: () => void; onCancel: () => void }`. When `asset` is provided → edit mode; otherwise → create mode.
  - [ ] Subtask 8.2: Fields: tag (required), type (required), make (required), model (required), serialNumber (optional), site (required), notes (optional).
  - [ ] Subtask 8.3: On submit, calls `api.inventory.create.useMutation` (create mode) or `api.inventory.update.useMutation` (edit mode). On success: `toast.success("Actif créé.")` / `toast.success("Actif mis à jour.")`, invalidate `asset.getAll`, call `onSuccess()`.
  - [ ] Subtask 8.4: On mutation error: `toast.error("Une erreur est survenue.")` (4s). Inline validation errors below each field: `<p className="text-red-400 text-xs mt-1">`.
  - [ ] Subtask 8.5: Submit button shows 12px inline spinner during pending mutation. Mount in a shadcn `Sheet` triggered by "+ Nouvel actif" or edit pencil icon button.

- [ ] Task 9: Wire up `/inventory` page (`src/app/(app)/inventory/page.tsx`) (AC: 1–8)
  - [ ] Subtask 9.1: Replace placeholder `<h1>Inventory</h1>` with the real page. The page is a **Client Component** (`"use client"`).
  - [ ] Subtask 9.2: Fetch `api.inventory.getAll.useQuery()` — passes result to `AssetTable`. Show `AssetTableSkeleton` while `isLoading`.
  - [ ] Subtask 9.3: Layout: full-width table panel + slide-in right panel for `AssetDetail` when `selectedAssetId !== null`. On ≥1024px: side-by-side (table `w-full lg:w-2/3` + detail `lg:w-1/3`). On <1024px: detail panel overlays full screen.
  - [ ] Subtask 9.4: "+ Nouvel actif" button visible only when `session.user.role === "ADMIN"`. Opens shadcn `Sheet` containing `AssetForm`.
  - [ ] Subtask 9.5: Edit button (pencil icon from Lucide) on each row visible only to ADMIN. Opens `AssetForm` in edit mode with pre-filled data.
  - [ ] Subtask 9.6: Delete button (trash icon from Lucide) on each row visible only to ADMIN. Wrapped in `InlineConfirm` (reuse from `~/components/requests/InlineConfirm`) with message: "Supprimer cet actif ? Cette action est irréversible pour les actifs non assignés." On confirm: calls `api.inventory.delete.useMutation`. On success: `toast.success("Actif supprimé.")`. On BAD_REQUEST error (assigned asset): display toast error with the server message.

- [ ] Task 10: Write tests for `inventory.ts` router (AC: 1, 5, 6, 7, 8)
  - [ ] Subtask 10.1: Create `src/server/api/routers/inventory.test.ts` with tests for:
    - `asset.getAll` — returns assets array (mock prisma)
    - `asset.create` — creates asset with `status: AVAILABLE` and history entry `action: "CREATED"`
    - `asset.update` — updates asset and appends history `action: "UPDATED"`
    - `asset.delete` — throws `BAD_REQUEST` when status is `ASSIGNED`
    - `asset.delete` — transitions status to `RETIRED` when status is `AVAILABLE`
  - [ ] Subtask 10.2: Write test for `AssetTag` component: renders with correct `font-mono` class and tag string.
  - [ ] Subtask 10.3: Run `pnpm typecheck` → 0 errors
  - [ ] Subtask 10.4: Run `pnpm lint` → 0 errors
  - [ ] Subtask 10.5: Run `pnpm test` → all 185 existing tests + new tests pass

## Dev Notes

### tRPC Router Location & Registration

- Router file: `src/server/api/routers/inventory.ts` — matches architecture spec [Source: docs/planning-artifacts/architecture.md#Requirements to Structure Mapping]
- Register as `inventory: inventoryRouter` in `src/server/api/root.ts` — same pattern as `request: requestRouter`, `task: taskRouter`
- Import wrappers from `~/lib/auth/rbac`: `technicianProcedure` for read operations, `adminProcedure` for create/update/delete
- Import `AssetStatus` from `~/server/db` (runtime value — already exported from Story 4.1)

```ts
// src/server/api/routers/inventory.ts — skeleton
import { createTRPCRouter } from "~/server/api/trpc";
import { technicianProcedure, adminProcedure } from "~/lib/auth/rbac";
import { AssetStatus } from "~/server/db";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const inventoryRouter = createTRPCRouter({
  getAll: technicianProcedure
    .input(z.object({ status: z.nativeEnum(AssetStatus).optional(), site: z.string().optional(), assignedToId: z.string().cuid().optional() }).optional())
    .query(async ({ ctx, input }) => { ... }),
  getById: technicianProcedure.input(z.object({ id: z.string().cuid() })).query(async ({ ctx, input }) => { ... }),
  create: adminProcedure.input(...).mutation(async ({ ctx, input }) => { ... }),
  update: adminProcedure.input(...).mutation(async ({ ctx, input }) => { ... }),
  delete: adminProcedure.input(z.object({ id: z.string().cuid() })).mutation(async ({ ctx, input }) => { ... }),
});
```

---

### Prisma Transaction Pattern — Mandatory for Audit Trail

Every mutation that creates an `AssetHistory` record **must** use `prisma.$transaction` to ensure atomicity. If history creation fails, the asset mutation must roll back. Pattern established in architecture.md:

```ts
// Correct pattern
const [asset] = await ctx.prisma.$transaction([
  ctx.prisma.asset.create({
    data: { ...input, status: AssetStatus.AVAILABLE },
  }),
]);
await ctx.prisma.assetHistory.create({
  data: {
    assetId: asset.id,
    action: "CREATED",
    performedById: ctx.session.user.id,
  },
});

// Better: single interactive transaction
const asset = await ctx.prisma.$transaction(async (tx) => {
  const created = await tx.asset.create({
    data: { ...input, status: AssetStatus.AVAILABLE },
  });
  await tx.assetHistory.create({
    data: {
      assetId: created.id,
      action: "CREATED",
      performedById: ctx.session.user.id,
    },
  });
  return created;
});
```

Use the **interactive transaction** (callback form) for Story 4.2 mutations — cleaner and guarantees rollback on any error.

[Source: docs/planning-artifacts/architecture.md#Data Architecture]

---

### `AssetHistory.action` String Values

Exact string values to use in this story (established in Story 4.1 dev notes):

| Procedure      | action value |
| -------------- | ------------ |
| `asset.create` | `"CREATED"`  |
| `asset.update` | `"UPDATED"`  |
| `asset.delete` | `"RETIRED"`  |

Do NOT use an enum — `action` is `String` in the schema. [Source: docs/implementation-artifacts/4-1-asset-license-data-models.md#AssetHistory.action]

---

### Client-Side Filtering — No Re-fetch on Filter Change

Filtering is **in-memory on the client** using `useMemo` over the full `assets` array. The `asset.getAll` query has no required filter inputs — it loads all assets once. This avoids unnecessary server round-trips for filter changes and satisfies the 300ms constraint.

```tsx
const filteredAssets = useMemo(() => {
  let result = assets ?? [];
  if (statusFilter) result = result.filter((a) => a.status === statusFilter);
  if (siteFilter)
    result = result.filter((a) =>
      a.site.toLowerCase().includes(siteFilter.toLowerCase()),
    );
  if (userFilter)
    result = result.filter((a) =>
      a.assignedTo?.username.toLowerCase().includes(userFilter.toLowerCase()),
    );
  return result;
}, [assets, statusFilter, siteFilter, userFilter]);
```

This pattern mirrors the request list filtering in `RequestListPanel.tsx` [Source: src/components/requests/RequestListPanel.tsx].

---

### `AssetTag` Component — Exact Styling per UX Spec

Architecture specifies `AssetTag` as: monospace identifier pill component.
UX spec additional detail: `font-mono bg-slate-700` pill.

```tsx
<span className="font-mono bg-slate-700 text-slate-200 px-2 py-0.5 rounded text-xs">
  {tag}
</span>
```

This is a **Phase 2** custom component listed in the UX spec (alongside `StatCard`, `ActivityFeed`, `FilterPanel`).
[Source: docs/planning-artifacts/architecture.md#Component Architecture (Phase 2)]

---

### Soft Delete — RETIRED Status, Never Hard DELETE

`asset.delete` must **never** issue a `prisma.asset.delete()`. The correct behavior is:

1. Check `status !== ASSIGNED` (guard)
2. `prisma.asset.update({ data: { status: AssetStatus.RETIRED } })` — soft delete
3. Append `AssetHistory` entry `action: "RETIRED"`

Rationale: `AssetHistory` records reference the `Asset` via FK with `onDelete: Cascade`. A hard delete would cascade-delete all history, losing the audit trail. Soft delete to `RETIRED` preserves history permanently.

[Source: docs/implementation-artifacts/4-1-asset-license-data-models.md#FK Delete Behaviors]

---

### `InlineConfirm` Reuse — Do Not Re-implement

`InlineConfirm` already exists at `src/components/requests/InlineConfirm.tsx`. Import and reuse — do not create a second confirmation component. Message for asset delete: `"Supprimer cet actif ? Cette action est irréversible pour les actifs non assignés."` with standard `[Confirmer]` / `[Annuler]` buttons.

[Source: docs/implementation-artifacts/2-6-request-closure-with-departure-blocking.md#InlineConfirm Component]

---

### Sheet Component for AssetForm

The `Sheet` component is already installed (added in Story 2.2 for `NewRequestForm`). Import from `~/components/ui/sheet`:

```tsx
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet";
```

Title: "Nouvel actif" (create mode) or "Modifier l'actif" (edit mode).

---

### Role-Based UI — Conditional Admin Actions

Admin-only controls must be conditionally rendered based on session role. Use `useSession()` from `next-auth/react`:

```tsx
const { data: session } = useSession();
const isAdmin = session?.user?.role === "ADMIN";
// Render "+ Nouvel actif" button, edit/delete row actions only when isAdmin === true
```

This pattern is used in `RequestListPanel.tsx` for HR-specific controls. Do NOT gate on a tRPC procedure — gating is UI-only and the tRPC `adminProcedure` wrapper enforces the actual security.

---

### Error Handling Pattern — 3 Levels

Per architecture, error handling MUST follow the 3-level pattern:

1. **Form field errors** → inline `<p className="text-red-400 text-xs mt-1">` (React Hook Form resolver)
2. **Mutation errors** → `toast.error("...")` bottom-right, 4s duration
3. **Page-level** → `app/error.tsx` (automatic via Next.js boundary)

Special case for `asset.delete` with `BAD_REQUEST`: extract the server message from the error and show it in the toast: `toast.error(error.message)` — the server message is French and user-facing.

[Source: docs/planning-artifacts/architecture.md#Process Patterns — 3 Mandatory Levels]

---

### Date Formatting — Intl API Only

All dates displayed use `Intl.DateTimeFormat` — never moment.js, never `toLocaleDateString()`:

```ts
// Short date (table rows, cards)
Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(new Date(date));

// Date + time (AssetHistory entries)
Intl.DateTimeFormat("fr-CA", {
  dateStyle: "medium",
  timeStyle: "short",
}).format(new Date(date));
```

[Source: docs/planning-artifacts/architecture.md#Format Patterns — Date Format]

---

### Component File Locations

Per architecture feature-based organization:

```
src/components/inventory/
  AssetTable.tsx           ← new (this story)
  AssetTable.test.tsx      ← new (this story)
  AssetTag.tsx             ← new (this story)
  AssetTag.test.tsx        ← new (this story)
  AssetStatusBadge.tsx     ← new (this story)
  AssetDetail.tsx          ← new (this story)
  AssetForm.tsx            ← new (this story)
src/server/api/routers/
  inventory.ts             ← new (this story)
  inventory.test.ts        ← new (this story)
src/app/(app)/inventory/
  page.tsx                 ← modified (replaces placeholder)
src/server/api/
  root.ts                  ← modified (register inventoryRouter)
```

[Source: docs/planning-artifacts/architecture.md#Complete Project Directory Structure]

---

### Shadcn Components Required

The following shadcn components are already installed (verified from prior stories): `Button`, `Input`, `Select`, `Sheet`, `Popover`. All used in this story. No new shadcn installs needed.

If `Table` component from shadcn is needed: `npx shadcn@latest add table` — check `src/components/ui/table.tsx` exists first (it is listed in the architecture directory). Use standard HTML `<table>` as fallback if not installed.

---

### tRPC Error Codes — French Messages

```ts
// Asset not found
throw new TRPCError({ code: "NOT_FOUND", message: "Actif introuvable." });

// Attempt to delete assigned asset
throw new TRPCError({
  code: "BAD_REQUEST",
  message: "Impossible de supprimer un actif assigné.",
});
```

Internal logs in English; user-facing messages in French.
[Source: docs/planning-artifacts/architecture.md#tRPC Error Structure]

---

### Previous Story Intelligence (Story 4.1)

From Story 4.1 (last completed story, commit `9ddefc0`):

- **Baseline: 185 tests passing** — all new tests must maintain or exceed this count
- `AssetStatus` and `UnresolvedAssetStatus` are already exported from `~/server/db` as runtime values
- All 4 inventory models (`Asset`, `AssetHistory`, `SoftwareLicense`, `UnresolvedAsset`) are already migrated and available in `ctx.prisma`
- `asset.history` relation is `AssetHistory[]`, `asset.assignedTo` is `UserAccount?`
- `AssetHistory.performedById` is non-nullable (users are never hard-deleted — only soft-deactivated)
- `generated/prisma/` is git-ignored — do NOT commit generated files
- `export` (not `export type`) pattern for enum re-exports — already applied

From Story 2.6 (`InlineConfirm`):

- `InlineConfirm` is at `src/components/requests/InlineConfirm.tsx`, export: `{ InlineConfirm }`
- Props: `{ message: string; onConfirm: () => void; children: React.ReactNode; confirmLabel?: string; cancelLabel?: string }`

From Story 2.7 (`FilterPanel`):

- Client-side filter state using `useState` or Zustand — `FilterPanel` in requests uses Zustand `useFilterStore`. For inventory, use **local `useState`** in the page (inventory filters are simpler, don't need global store)

---

### Git Intelligence (Recent Commits)

```
9ddefc0 feat: Story 4.1 — asset & license data models
22f7df6 feat: Story 3.4 — event-driven notification dispatcher
74dd699 feat: Story 3.3 — questionnaire completion tracking & daily reminders
faee824 feat: Story 3.2 — manager questionnaire via secure email link
8f4a23e feat: Story 3.1 — email infrastructure setup
```

Patterns from recent stories:

- All routers use `createTRPCRouter` from `~/server/api/trpc` and role wrappers from `~/lib/auth/rbac`
- Tests use Vitest with `vi.mock` for Prisma — follow `questionnaire.test.ts` or `request.test.ts` patterns
- Components are `"use client"` with typed props from `RouterOutputs`
- `toast.success()` / `toast.error()` from `sonner` (imported from `~/components/ui/sonner` or directly `sonner`)

---

### Project Structure Notes

Alignment with `docs/planning-artifacts/architecture.md`:

- `inventory.ts` router maps to `FR23-FR31` in the Requirements to Structure Mapping table
- `components/inventory/` directory maps to `# FR23-FR31` comment in architecture dir tree
- `AssetTable.tsx`, `AssetTag.tsx` are explicitly listed in the architecture directory structure
- `(app)/inventory/page.tsx` route is the designated location for `FR23-FR31`

No new Prisma migrations in this story — all models exist from Story 4.1.

No new environment variables required.

### References

- Story 4.2 ACs (7 criteria): [Source: docs/planning-artifacts/epics.md#Story 4.2]
- FR23 (IT team views inventory), FR24 (PC record + history), FR30 (Admin CRUD), FR31 (filtering): [Source: docs/planning-artifacts/epics.md#FR23-FR31]
- `Asset` model spec with all fields and indexes: [Source: prisma/schema.prisma:157-179]
- `AssetHistory` model spec: [Source: prisma/schema.prisma:181-194]
- `AssetStatus` enum values: [Source: prisma/schema.prisma:58-64]
- `AssetTag` component spec: [Source: docs/planning-artifacts/architecture.md#Component Architecture]
- Inventory router file location: [Source: docs/planning-artifacts/architecture.md#Requirements to Structure Mapping]
- `inventoryRouter` registration point: [Source: src/server/api/root.ts]
- `AssetHistory.action` string values: [Source: docs/implementation-artifacts/4-1-asset-license-data-models.md#AssetHistory.action]
- Soft delete rationale: [Source: docs/implementation-artifacts/4-1-asset-license-data-models.md#FK Delete Behaviors]
- `InlineConfirm` component: [Source: src/components/requests/InlineConfirm.tsx]
- `Sheet` component: [Source: src/components/ui/sheet.tsx]
- Prisma transaction pattern: [Source: docs/planning-artifacts/architecture.md#Data Architecture]
- 3-level error handling: [Source: docs/planning-artifacts/architecture.md#Process Patterns]
- Date formatting with Intl: [Source: docs/planning-artifacts/architecture.md#Format Patterns]
- tRPC procedure wrappers: [Source: src/lib/auth/rbac.ts]
- Performance requirements (NFR2, NFR3): [Source: docs/planning-artifacts/architecture.md#Project Context Analysis]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
