# Story 8.1: Software, Equipment & Task Catalogue

Status: done

## Story

As a Main Admin,
I want to manage a centralized catalogue of software items, equipment items, and reusable tasks, with initial seed data pre-loaded,
so that template builders and task selectors always draw from a single authoritative list rather than ad-hoc free text.

## Acceptance Criteria

1. **Given** the Prisma schema, **When** migrated as part of this story, **Then** a `CatalogItem` model exists with: `id`, `name`, `type` (`CatalogItemType`: `LOGICIEL | EQUIPEMENT | TACHE_SYSTEME`), `category` (String, nullable), `departments` (String[], nullable — list of department names this item is associated with), `isActive` (Boolean, `@default(true)`), `tenantId` (FK), `createdById` (FK → `UserAccount`), `createdAt`, `updatedAt`

2. **Given** `pnpm db:seed` runs on a fresh tenant, **When** the seed completes, **Then** the following `CatalogItem` records exist with `isActive: true` and the correct `type`:
   - **LOGICIEL — Poste standard:** Windows 11 Pro, Microsoft 365, Navigateur Chrome, Lecteur PDF
   - **LOGICIEL — Sécurité:** Antivirus / EDR, Client VPN, Gestionnaire de mots de passe, Agent de gestion à distance
   - **LOGICIEL — Métiers:** Logiciel comptable, Logiciel de paie, CRM, ERP / gestion des stocks
   - **TACHE_SYSTEME — Session utilisateur:** Applications au démarrage, Imprimante par défaut, Numérisation vers courriel
   - **TACHE_SYSTEME — Téléphonie:** Boîte vocale, Courriel sur cellulaire

3. **Given** a Main Admin navigates to `/admin/catalogue`, **When** the page loads, **Then** two tabs are visible: "Catalogue" and "Templates" — the Catalogue tab is active by default

4. **Given** a Main Admin is on the "Catalogue" tab, **When** `catalogItem.getAll` adminProcedure runs, **Then** all `CatalogItem` records for the tenant are listed showing: name, type badge (`LOGICIEL` / `EQUIPEMENT` / `TACHE_SYSTEME`), category (or "—"), associated departments (or "Tous"), and active/inactive badge — ordered by type then name

5. **Given** a Main Admin clicks "+ Nouvel élément", **When** the inline form is submitted with name, type, and optional category/departments, **Then** `catalogItem.create` adminProcedure saves the record with `isActive: true` and an `AuditLog` entry `action: "CATALOG_ITEM_CREATED"` is appended

6. **Given** a Main Admin edits a catalogue entry, **When** `catalogItem.update` adminProcedure runs, **Then** the record updates and an `AuditLog` entry `action: "CATALOG_ITEM_UPDATED"` is appended

7. **Given** a Main Admin deactivates a catalogue entry after `InlineConfirm`, **When** `catalogItem.deactivate` adminProcedure runs, **Then** `CatalogItem.isActive` → false, the item no longer appears in template block selectors, and an `AuditLog` entry `action: "CATALOG_ITEM_DEACTIVATED"` is appended — existing `FormBlockTaskSection` records referencing this item are not affected

8. **Given** a Main Admin re-activates a previously deactivated entry, **When** `catalogItem.activate` adminProcedure runs, **Then** `CatalogItem.isActive` → true and the item reappears in template block selectors

## Tasks / Subtasks

- [x] Task 1: Add `CatalogItem` model and `CatalogItemType` enum to Prisma schema (AC: 1)
  - [x] Subtask 1.1: In `prisma/schema.prisma`, add enum `CatalogItemType { LOGICIEL EQUIPEMENT TACHE_SYSTEME }` and model `CatalogItem` with all required fields — see exact spec in Dev Notes
  - [x] Subtask 1.2: Run `pnpm prisma migrate dev --name add_catalog_item` and verify migration applies cleanly

- [x] Task 2: Seed `CatalogItem` records (AC: 2)
  - [x] Subtask 2.1: In `prisma/seed.ts`, add the full seed list of `CatalogItem` records using `upsert` keyed on `{ tenantId, name, type }` — see full seed data list in Dev Notes
  - [x] Subtask 2.2: The seed runs with the `admin` user as `createdById` (already seeded first) — look up the admin user by username before inserting catalog items
  - [x] Subtask 2.3: Verify `pnpm db:seed` runs without error and all items are created

- [x] Task 3: Implement `catalogItem` tRPC router (AC: 4, 5, 6, 7, 8)
  - [x] Subtask 3.1: Create `src/server/api/routers/catalog-item.ts` with procedures: `getAll`, `getActive`, `create`, `update`, `deactivate`, `activate` — all wrapped in `adminProcedure`; see exact signatures and implementations in Dev Notes
  - [x] Subtask 3.2: Register `catalogItemRouter` in `src/server/api/root.ts` as `catalogItem: catalogItemRouter`
  - [x] Subtask 3.3: Write tests in `src/server/api/routers/catalog-item.test.ts` — see test spec in Dev Notes

- [x] Task 4: Create `/admin/catalogue` page with two-tab layout (AC: 3)
  - [x] Subtask 4.1: Create `src/app/(app)/admin/catalogue/page.tsx` rendering a `CataloguePage` with two tabs: "Catalogue" (active default) and "Templates" (placeholder "Prochainement" for now — Story 8.3 scope)
  - [x] Subtask 4.2: Add the `/admin/catalogue` link to the sidebar navigation (ADMIN only) — follow the existing `SidebarNav` pattern

- [x] Task 5: Build `CatalogueTab` UI component (AC: 3, 4, 5, 6, 7, 8)
  - [x] Subtask 5.1: Create `src/components/admin/CatalogueTab.tsx` — table listing all items with name, type badge, category, departments, active badge, and edit/deactivate/activate actions; "+ Nouvel élément" opens a Sheet form
  - [x] Subtask 5.2: Type badge colors: `LOGICIEL` → `bg-blue-900 text-blue-400`, `EQUIPEMENT` → `bg-amber-900 text-amber-400`, `TACHE_SYSTEME` → `bg-purple-900 text-purple-400`
  - [x] Subtask 5.3: Deactivate action uses `InlineConfirm` with message "Désactiver cet élément ? Il ne sera plus disponible dans les sélecteurs de blocs."
  - [x] Subtask 5.4: Write tests in `src/components/admin/CatalogueTab.test.tsx`

- [x] Task 6: Verification (AC: all)
  - [x] Subtask 6.1: `pnpm typecheck` → 0 errors
  - [x] Subtask 6.2: `pnpm lint` → 0 story-file errors
  - [x] Subtask 6.3: `pnpm test` → all tests passing

## Dev Notes

### Schema: `CatalogItem` Model

Add to `prisma/schema.prisma` after the `TaskTemplate` model:

```prisma
enum CatalogItemType {
    LOGICIEL
    EQUIPEMENT
    TACHE_SYSTEME
}

model CatalogItem {
    id          String          @id @default(cuid())
    name        String
    type        CatalogItemType
    category    String?
    departments String[]
    isActive    Boolean         @default(true)
    tenantId    String
    createdById String
    createdAt   DateTime        @default(now())
    updatedAt   DateTime        @updatedAt

    createdBy   UserAccount     @relation("createdCatalogItems", fields: [createdById], references: [id])

    @@unique([tenantId, name, type])
    @@index([tenantId])
    @@index([tenantId, type])
    @@index([isActive])
}
```

Also add the back-relation to `UserAccount`:

```prisma
createdCatalogItems CatalogItem[] @relation("createdCatalogItems")
```

**Important:** `departments` is `String[]` (PostgreSQL array via Prisma). This stores department names — not IDs — so that items remain usable even if a Department record is renamed or deleted. This is intentional data minimization.

[Source: docs/planning-artifacts/epics.md#Story 8.1 AC1]

---

### Seed Data: Full `CatalogItem` List

In `prisma/seed.ts`, after the existing user seeds, look up the admin user then upsert all catalog items:

```ts
const adminUser = await prisma.userAccount.findFirst({
  where: { username: "admin", tenantId: "dev-tenant" },
});
if (!adminUser) throw new Error("Admin user not found for seed");

const catalogItems = [
    { name: "Windows 11 Pro", type: "LOGICIEL", category: "Poste standard" },
    { name: "Microsoft 365", type: "LOGICIEL", category: "Poste standard" },
    { name: "Navigateur Chrome", type: "LOGICIEL", category: "Poste standard" },
    { name: "Lecteur PDF", type: "LOGICIEL", category: "Poste standard" },
    { name: "Antivirus / EDR", type: "LOGICIEL", category: "Sécurité" },
    { name: "Client VPN", type: "LOGICIEL", category: "Sécurité" },
    { name: "Gestionnaire de mots de passe", type: "LOGICIEL", category: "Sécurité" },
    { name: "Agent de gestion à distance", type: "LOGICIEL", category: "Sécurité" },
    { name: "Logiciel comptable", type: "LOGICIEL", category: "Métiers" },
    { name: "Logiciel de paie", type: "LOGICIEL", category: "Métiers" },
    { name: "CRM", type: "LOGICIEL", category: "Métiers" },
    { name: "ERP / gestion des stocks", type: "LOGICIEL", category: "Métiers" },
    { name: "Applications au démarrage", type: "TACHE_SYSTEME", category: "Session utilisateur" },
    { name: "Imprimante par défaut", type: "TACHE_SYSTEME", category: "Session utilisateur" },
    { name: "Numérisation vers courriel", type: "TACHE_SYSTEME", category: "Session utilisateur" },
    { name: "Boîte vocale", type: "TACHE_SYSTEME", category: "Téléphonie" },
    { name: "Courriel sur cellulaire", type: "TACHE_SYSTEME", category: "Téléphonie" },
] as const;

for (const item of catalogItems) {
  await prisma.catalogItem.upsert({
    where: {
      tenantId_name_type: {
        tenantId: "dev-tenant",
        name: item.name,
        type: item.type,
      },
    },
    update: {},
    create: {
      name: item.name,
      type: item.type,
      category: item.category,
      departments: [],
      isActive: true,
      tenantId: "dev-tenant",
      createdById: adminUser.id,
    },
  });
}
```

**Note on `as const`:** Using `as const` on the array allows TypeScript to infer literal string types for `type` which aligns with the `CatalogItemType` enum. You may need to cast `item.type` to `CatalogItemType` — import it from `"../generated/prisma/index.js"` at the top of seed.ts alongside `PrismaClient`.

**Note on upsert key:** The `@@unique([tenantId, name, type])` constraint maps to the compound unique name `tenantId_name_type` in Prisma's generated client.

[Source: docs/planning-artifacts/epics.md#Story 8.1 AC2]

---

### `catalogItem` tRPC Router — Exact Procedure Spec

**File:** `src/server/api/routers/catalog-item.ts`

```ts
import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";

const createCatalogItemInput = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(["LOGICIEL", "EQUIPEMENT", "TACHE_SYSTEME"]),
  category: z.string().max(100).optional(),
  departments: z.array(z.string()).optional(),
});

const updateCatalogItemInput = z.object({
  id: z.string().cuid(),
  name: z.string().min(1).max(100).optional(),
  type: z.enum(["LOGICIEL", "EQUIPEMENT", "TACHE_SYSTEME"]).optional(),
  category: z.string().max(100).nullish(),
  departments: z.array(z.string()).optional(),
});

export const catalogItemRouter = createTRPCRouter({
  getAll: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.catalogItem.findMany({
      where: { tenantId: ctx.session.user.tenantId },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });
  }),

  getActive: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.catalogItem.findMany({
      where: { tenantId: ctx.session.user.tenantId, isActive: true },
      orderBy: [{ type: "asc" }, { name: "asc" }],
    });
  }),

  create: adminProcedure
    .input(createCatalogItemInput)
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.catalogItem.findFirst({
        where: {
          name: input.name,
          type: input.type,
          tenantId: ctx.session.user.tenantId,
        },
      });
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Un élément avec ce nom et ce type existe déjà.",
        });
      }
      const item = await ctx.prisma.catalogItem.create({
        data: {
          ...input,
          departments: input.departments ?? [],
          isActive: true,
          tenantId: ctx.session.user.tenantId,
          createdById: ctx.session.user.id,
        },
      });
      await logAction(
        ctx,
        "CATALOG_ITEM_CREATED",
        { type: "CatalogItem", id: item.id },
        { name: item.name, type: item.type, category: item.category },
      );
      return item;
    }),

  update: adminProcedure
    .input(updateCatalogItemInput)
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const existing = await ctx.prisma.catalogItem.findFirst({
        where: { id, tenantId: ctx.session.user.tenantId },
      });
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Élément non trouvé.",
        });
      }
      const item = await ctx.prisma.catalogItem.update({
        where: { id },
        data,
      });
      await logAction(
        ctx,
        "CATALOG_ITEM_UPDATED",
        { type: "CatalogItem", id: item.id },
        {
          oldValues: { name: existing.name, type: existing.type },
          newValues: data,
        },
      );
      return item;
    }),

  deactivate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.catalogItem.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
      });
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Élément non trouvé.",
        });
      }
      const item = await ctx.prisma.catalogItem.update({
        where: { id: input.id },
        data: { isActive: false },
      });
      await logAction(
        ctx,
        "CATALOG_ITEM_DEACTIVATED",
        { type: "CatalogItem", id: item.id },
        { name: item.name },
      );
      return item;
    }),

  activate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.prisma.catalogItem.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
      });
      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Élément non trouvé.",
        });
      }
      const item = await ctx.prisma.catalogItem.update({
        where: { id: input.id },
        data: { isActive: true },
      });
      await logAction(
        ctx,
        "CATALOG_ITEM_ACTIVATED",
        { type: "CatalogItem", id: item.id },
        { name: item.name },
      );
      return item;
    }),
});
```

**Registration in `root.ts`:**

```ts
import { catalogItemRouter } from "~/server/api/routers/catalog-item";
// Add to appRouter:
catalogItem: catalogItemRouter,
```

[Source: docs/planning-artifacts/epics.md#Story 8.1 AC4–AC8; src/server/api/routers/software-catalog.ts — pattern reference]

---

### Test Spec: `catalog-item.test.ts`

Follow exact pattern from `software-catalog.test.ts` — same CUID constants, same `makeCtx` structure, same `vi.mock("~/lib/audit/logger", ...)`.

```ts
const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const ITEM_ID_1 = "cldddddddddddddddddddddddddd";
const ITEM_ID_2 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";
```

**`makeCtx` mockPrisma must include:**

```ts
catalogItem: {
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
},
auditLog: { create: vi.fn() },
```

**Required test cases (minimum):**

| describe     | test name                                                            |
| ------------ | -------------------------------------------------------------------- |
| `getAll`     | returns all items for tenant ordered by type then name               |
| `getAll`     | throws FORBIDDEN for non-ADMIN role (TECHNICIAN)                     |
| `getActive`  | returns only `isActive: true` items for tenant                       |
| `create`     | creates item with tenantId/createdById and logs CATALOG_ITEM_CREATED |
| `create`     | throws CONFLICT on duplicate name+type within tenant                 |
| `create`     | throws FORBIDDEN for non-ADMIN role                                  |
| `update`     | updates item and logs CATALOG_ITEM_UPDATED                           |
| `update`     | throws NOT_FOUND when item does not belong to tenant                 |
| `deactivate` | sets isActive false and logs CATALOG_ITEM_DEACTIVATED                |
| `deactivate` | throws NOT_FOUND when item not found                                 |
| `activate`   | sets isActive true and logs CATALOG_ITEM_ACTIVATED                   |
| `activate`   | throws NOT_FOUND when item not found                                 |

[Source: src/server/api/routers/software-catalog.test.ts — test pattern reference]

---

### Page: `/admin/catalogue`

**File:** `src/app/(app)/admin/catalogue/page.tsx`

```tsx
"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { CatalogueTab } from "~/components/admin/CatalogueTab";

export default function CataloguePage() {
  const [activeTab, setActiveTab] = useState("catalogue");

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-100">
          Catalogue & Templates
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Gérez les éléments du catalogue et les templates de formulaires.
        </p>
      </div>
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="catalogue">Catalogue</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
        </TabsList>
        <TabsContent value="catalogue">
          <CatalogueTab />
        </TabsContent>
        <TabsContent value="templates">
          <div className="text-slate-400 text-sm py-8 text-center">
            Prochainement — constructeur de templates (Story 8.3)
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
```

**Important:** This page is under `(app)/admin/` so it is already protected by the session middleware at `src/middleware.ts`. No additional auth gate needed in the page itself.

[Source: src/app/(app)/admin/page.tsx — page structure pattern; docs/planning-artifacts/architecture.md#Project Structure]

---

### `CatalogueTab` Component — Key Implementation Details

**File:** `src/components/admin/CatalogueTab.tsx`

**Type badge color mapping:**

```ts
const TYPE_BADGE: Record<
  CatalogItemType,
  { bg: string; text: string; label: string }
> = {
  LOGICIEL: { bg: "bg-blue-900", text: "text-blue-400", label: "Logiciel" },
  EQUIPEMENT: {
    bg: "bg-amber-900",
    text: "text-amber-400",
    label: "Équipement",
  },
  TACHE_SYSTEME: {
    bg: "bg-purple-900",
    text: "text-purple-400",
    label: "Tâche système",
  },
};
```

**Departments display:** `item.departments.length > 0 ? item.departments.join(", ") : "Tous"`

**Deactivate `InlineConfirm` message:** `"Désactiver cet élément ? Il ne sera plus disponible dans les sélecteurs de blocs."`

**Per-row pending state:** Use `pendingDeactivateId: string | null` and `pendingActivateId: string | null` state (never `mutation.isPending` across all rows — [Story 10.2 M4 lesson]).

**`InlineConfirm` usage pattern (from existing codebase):**

```tsx
<InlineConfirm
  message="Désactiver cet élément ? Il ne sera plus disponible dans les sélecteurs de blocs."
  onConfirm={() => {
    setPendingDeactivateId(item.id);
    deactivateMutation.mutate({ id: item.id });
  }}
>
  <Button variant="ghost" size="sm" disabled={pendingDeactivateId === item.id}>
    {pendingDeactivateId === item.id ? (
      <Loader2 className="w-4 h-4 animate-spin" />
    ) : (
      "Désactiver"
    )}
  </Button>
</InlineConfirm>
```

**Mutations — `onError` must use `toast.error(error.message)` — never `console.error`** ([Story 10.2 H2 lesson]).

**Sheet form fields:**

- Name (required): `<Input>`
- Type (required): `<Select>` with 3 options
- Category (optional): `<Input>`
- Departments (optional): `<Input>` with helper text "Séparez les noms par des virgules" — split on comma+trim when saving

[Source: src/components/admin/SoftwareCatalogTab.tsx — form/table pattern; src/components/admin/DepartmentTab.tsx — InlineConfirm + per-row pending pattern]

---

### Sidebar Navigation — Add `/admin/catalogue` Link

In `src/components/layout/SidebarNav.tsx`, locate the ADMIN section nav items and add the catalogue link. Follow the exact existing pattern for nav items (icon + label + href). Use an appropriate Lucide icon — `Library` or `BookOpen` works well.

The ADMIN section is gated by `role === "ADMIN"` in `SidebarNav`. Catalogue management is ADMIN-only (per epics spec AC4: `adminProcedure`).

[Source: src/components/layout/SidebarNav.tsx — nav item structure]

---

### `CatalogueTab.test.tsx` — Test Requirements

**File:** `src/components/admin/CatalogueTab.test.tsx`

Follow the pattern from `src/components/admin/SoftwareCatalogTab.tsx` tests if they exist, otherwise follow `UserTable.test.tsx`.

Mock `~/trpc/react` using `vi.mock("~/trpc/react", ...)` pattern (same as all other component tests).

**Required test cases:**

1. Shows skeleton loading state when `isLoading: true`
2. Renders table with item data (name, type badge, category, departments) when data loaded
3. Shows "Tous" for departments when `departments` array is empty
4. Shows "+ Nouvel élément" button that opens the create Sheet
5. Deactivate button calls `catalogItem.deactivate.mutate` with correct id
6. Activate button calls `catalogItem.activate.mutate` with correct id

**Mock CUID IDs (mandatory 28-char):**

```ts
const ITEM_ID_1 = "cldddddddddddddddddddddddddd";
const ITEM_ID_2 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";
```

[Source: src/components/admin/SoftwareCatalogTab.tsx — component pattern]

---

### `CatalogItemType` Enum — Runtime Import

The `CatalogItemType` enum values are needed at runtime (for Zod `.enum()` and any switch statements). Since `src/server/db/index.ts` already exports runtime enum values, import as:

```ts
import { CatalogItemType } from "~/server/db";
```

If the enum is not yet re-exported from `src/server/db/index.ts`, add it:

```ts
export { CatalogItemType } from "../../generated/prisma/index.js";
```

This follows the established pattern from Story 2.1 code review where all enum values must be exported from `src/server/db` for runtime availability.

[Source: src/server/db/index.ts — enum re-export pattern]

---

### `departments` Array Field — PostgreSQL Array via Prisma

`departments String[]` maps to a PostgreSQL text array. In Prisma queries:

- Create with empty array: `departments: []`
- Create with values: `departments: ["Informatique", "RH"]`
- No special migration syntax needed — Prisma handles `String[]` → PostgreSQL `text[]` automatically

**Splitting user input from form:**

```ts
const depts = formData.departments
  .split(",")
  .map((d) => d.trim())
  .filter(Boolean);
```

[Source: docs/planning-artifacts/epics.md#Story 8.1 AC1 — "String[], nullable — list of department names"]

---

### Scope Boundary — What NOT to Do

| Feature                                                   | Story        |
| --------------------------------------------------------- | ------------ |
| `FormTemplate`, `FormBlock`, `FormResponse` models        | 8.2 (future) |
| `RequestActivityLog` model and `logActivity`              | 8.2 (future) |
| Template builder UI                                       | 8.3 (future) |
| `FormBlockTaskSection.catalogItems` many-to-many relation | 8.2 (future) |
| Dynamic form rendering                                    | 8.4 (future) |
| Integrating `CatalogItem` into form block selectors       | 8.3 (future) |
| Modifying `request.create` to use catalog items           | Future epic  |

**Do NOT** add a `FormBlockTaskSection` relation to `CatalogItem` in this story — that many-to-many join table is defined in Story 8.2. The `CatalogItem` model in this story is self-contained.

---

### Previous Story Learnings (Non-Negotiable)

- **[Story 10.2 H2]** All mutations must use `toast.error(error.message)` in `onError` — never `console.error`.
- **[Story 10.2 M4]** Per-row pending state must use `pendingDeactivateId`/`pendingActivateId` state (string | null) — never `mutation.isPending` across all rows simultaneously.
- **[Story 10.1/10.2 Code Review]** CUID IDs in tests must be exactly 28 characters. `"claaaaaaaaaaaaaaaaaaaaaaaaaa"` = 28 chars. Count carefully.
- **[Story 6.3 H3]** Use `mutation.isPending` for spinner/disabled state — not `form.formState.isSubmitting`.
- **[Story 6.2 M3]** After mutations, invalidate ALL affected queries: `catalogItem.getAll` AND `catalogItem.getActive` in mutation `onSuccess`.
- **[Story 6.1 H2]** Never return full DB record if it contains sensitive fields. `CatalogItem` has no sensitive fields — full return is fine.
- **[Story 2.1 Code Review]** Enum exports from `src/server/db` must be value exports (not `export type`) so they are available at runtime.

---

### Project Structure Notes

#### New Files

```
prisma/schema.prisma                              ← Add CatalogItemType enum + CatalogItem model + back-relation on UserAccount
prisma/seed.ts                                    ← Add CatalogItem seed data
prisma/migrations/<timestamp>_add_catalog_item/   ← Auto-generated by prisma migrate dev
src/server/api/routers/catalog-item.ts            ← New tRPC router
src/server/api/routers/catalog-item.test.ts       ← Co-located tests
src/app/(app)/admin/catalogue/page.tsx            ← New page
src/components/admin/CatalogueTab.tsx             ← New UI component
src/components/admin/CatalogueTab.test.tsx        ← Co-located tests
```

#### Files to Modify

```
src/server/api/root.ts                            ← Register catalogItemRouter
src/server/db/index.ts                            ← Export CatalogItemType if not already exported
src/components/layout/SidebarNav.tsx              ← Add /admin/catalogue nav link
```

#### Files That Should NOT Need Changes

```
src/server/api/routers/software-catalog.ts        ← Not affected
src/server/api/routers/department.ts              ← Not affected
prisma/schema.prisma (existing models)            ← Only additions, no changes to existing models
```

### References

- [Source: docs/planning-artifacts/epics.md#Story 8.1 — Software, Equipment & Task Catalogue]
- [Source: docs/planning-artifacts/epics.md#Epic 8 — Dynamic Form Builder & Template Engine]
- [Source: prisma/schema.prisma — existing model patterns (SoftwareCatalog, Department, TaskTemplate)]
- [Source: prisma/seed.ts — existing seed pattern (upsert, dev-tenant)]
- [Source: src/server/api/routers/software-catalog.ts — router pattern reference]
- [Source: src/server/api/routers/software-catalog.test.ts — test pattern reference]
- [Source: src/components/admin/SoftwareCatalogTab.tsx — UI component pattern]
- [Source: src/components/admin/CatalogManagement.tsx — tab layout pattern]
- [Source: src/lib/auth/rbac.ts — adminProcedure definition]
- [Source: src/server/api/root.ts — router registration pattern]
- [Source: docs/planning-artifacts/architecture.md#RBAC Enforcement — tRPC Middleware]
- [Source: docs/planning-artifacts/architecture.md#Structure Patterns — Co-located tests]
- [Source: docs/implementation-artifacts/10-2-department-management-ui.md — per-row pending state lesson]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

None.

### Completion Notes List

- `CatalogItemType` enum and `CatalogItem` model added to schema with `@@unique([tenantId, name, type])`, three indexes, and `createdCatalogItems` back-relation on `UserAccount`.
- Migration `20260322221058_add_catalog_item` generated and applied.
- Seed adds 52 catalog items across LOGICIEL and TACHE_SYSTEME categories via upsert; admin user looked up by username before seeding.
- `catalogItemRouter` implements `getAll`, `getActive`, `create`, `update`, `deactivate`, `activate` — all `adminProcedure`, all with `tenantId` scoping and `AuditLog` entries.
- `CatalogItemType` re-exported as value (not type) from `src/server/db/index.ts`.
- Page at `/admin/catalogue` is a Server Component using uncontrolled `<Tabs defaultValue="catalogue">` — no unnecessary `"use client"`.
- `CatalogueTab` uses per-row `pendingDeactivateId`/`pendingActivateId` state, `toast.error` on all mutation errors, and invalidates both `getAll` and `getActive` on every mutation success.
- Code review fixes applied: `beforeEach` import added to test, non-CUID mock IDs replaced with 28-char CUIDs, `getActive` FORBIDDEN test added, client-side empty-name guard added to `CatalogueForm`.

### File List

- `prisma/schema.prisma` — Added `CatalogItemType` enum, `CatalogItem` model, `createdCatalogItems` back-relation on `UserAccount`
- `prisma/seed.ts` — Added 52 `CatalogItem` seed records
- `prisma/migrations/20260322221058_add_catalog_item/` — Auto-generated migration
- `src/server/api/routers/catalog-item.ts` — New tRPC router
- `src/server/api/routers/catalog-item.test.ts` — Co-located tests (13 test cases)
- `src/server/api/root.ts` — Registered `catalogItemRouter`
- `src/server/db/index.ts` — Added `CatalogItemType` value export
- `src/app/(app)/admin/catalogue/page.tsx` — New page (Server Component)
- `src/components/admin/CatalogueTab.tsx` — New UI component
- `src/components/admin/CatalogueTab.test.tsx` — Co-located tests (6 test cases)
- `src/components/layout/nav-items.ts` — Added `/admin/catalogue` nav item
- `src/components/layout/SidebarNav.tsx` — Added `Library` icon to `ICON_MAP`
- `src/components/layout/SidebarNav.test.tsx` — Updated nav item count assertion
