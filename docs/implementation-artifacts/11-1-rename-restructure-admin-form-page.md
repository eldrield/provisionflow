# Story 11.1: Rename & Restructure Admin Form Page

Status: done

## Story

As a Main Admin,
I want the `/admin/catalogue` page renamed to `/admin/formulaires` with 3 tabs (Formulaires, Templates, Catalogue) and a new `Form` data model,
so that the navigation reflects the actual hierarchy Formulaire → Template → Bloc, and Formulaires are a first-class entity separate from templates.

## Acceptance Criteria

1. **Given** a Main Admin navigates to `/admin/formulaires`, **When** the page loads, **Then** 3 tabs are visible in order: "Formulaires" (active by default), "Templates", "Catalogue" — all existing Template and Catalogue tab content from `/admin/catalogue` is preserved under their respective tabs

2. **Given** a request to the old route `/admin/catalogue`, **When** Next.js processes it, **Then** a redirect to `/admin/formulaires` is served — no broken links, no 404

3. **Given** the Prisma schema, **When** migrated as part of this story, **Then** a `Form` model exists with: `id`, `name` (String), `description` (String, nullable), `isActive` (Boolean, `@default(false)`), `tenantId` (FK), `createdById` (FK → `UserAccount`), `createdAt`, `updatedAt`

4. **Given** the Prisma schema, **When** migrated, **Then** a `FormTemplateOrder` join table exists with fields: `formId` (FK → `Form`, `onDelete: Cascade`), `templateId` (FK → `FormTemplate`, `onDelete: Cascade`), `order` (Int) — with `@@unique([formId, templateId])` and `@@index([formId, order])`

5. **Given** `pnpm prisma migrate dev` runs, **When** migrations apply, **Then** no existing `FormTemplate`, `FormBlock`, `CatalogItem`, or `FormResponse` data is affected — the migration is purely additive

## Tasks / Subtasks

- [x] Task 1: Add `Form` + `FormTemplateOrder` models to Prisma schema and migrate (AC: 3, 4, 5)
  - [x] Subtask 1.1: In `prisma/schema.prisma`, add `Form` model after the `FormTemplate` model — fields: `id`, `name`, `description?`, `isActive @default(false)`, `tenantId`, `createdById`, `createdAt`, `updatedAt`; relation: `createdBy UserAccount`; back-relation on `UserAccount`: `createdForms Form[] @relation("createdForms")`
  - [x] Subtask 1.2: Add `FormTemplateOrder` join model — fields: `formId` (FK → `Form`, `onDelete: Cascade`), `templateId` (FK → `FormTemplate`, `onDelete: Cascade`), `order` (Int); `@@id([formId, templateId])` or `@@unique([formId, templateId])`; `@@index([formId, order])`; relations: `form Form`, `template FormTemplate`; add back-relations on `Form` (`templateOrders FormTemplateOrder[]`) and `FormTemplate` (`formOrders FormTemplateOrder[]`)
  - [x] Subtask 1.3: Run `pnpm prisma migrate dev --name add_form_model` — verify migration applies cleanly with no existing data affected
  - [x] Subtask 1.4: Add `@@index([tenantId])`, `@@index([tenantId, isActive])` on `Form` model for query performance

- [x] Task 2: Create new `/admin/formulaires` route with 3-tab layout (AC: 1)
  - [x] Subtask 2.1: Create directory `src/app/(app)/admin/formulaires/` — create `page.tsx` as a Server Component (no `"use client"`, no `useState`) with 3 tabs defaulting to "formulaires"; import existing `TemplatesTab` and `CatalogueTab`; create a stub `FormulaireTab` placeholder component inline or as a new file
  - [x] Subtask 2.2: Create `src/app/(app)/admin/formulaires/templates/[id]/page.tsx` — identical to the existing `src/app/(app)/admin/catalogue/templates/[id]/page.tsx` (imports `TemplateEditor`, awaits params, renders `<TemplateEditor templateId={id} />`)
  - [x] Subtask 2.3: In `TemplatesTab.tsx`, update the two hardcoded `/admin/catalogue/templates/${...}` paths to `/admin/formulaires/templates/${...}` — there are 2 occurrences: one in `createMutation.onSuccess` (`router.push`) and one in the Edit button `onClick`
  - [x] Subtask 2.4: In `src/components/layout/nav-items.ts`, update the nav item from `href: "/admin/catalogue"` to `href: "/admin/formulaires"` and label from `"Catalogue"` to `"Formulaires"`

- [x] Task 3: Add redirect from `/admin/catalogue` to `/admin/formulaires` (AC: 2)
  - [x] Subtask 3.1: In `next.config.js`, add a `redirects` async function returning `[{ source: '/admin/catalogue', destination: '/admin/formulaires', permanent: true }]` — this also covers the sub-path `/admin/catalogue/templates/:path*` via a second redirect entry: `{ source: '/admin/catalogue/templates/:path*', destination: '/admin/formulaires/templates/:path*', permanent: true }`
  - [x] Subtask 3.2: Verify that the old `src/app/(app)/admin/catalogue/page.tsx` and `src/app/(app)/admin/catalogue/templates/[id]/page.tsx` can be **kept as-is** (they will be shadowed by the redirect) or removed — **do NOT remove them in this story** to avoid breaking any direct links that may exist; the redirect handles the transition

- [x] Task 4: Create stub `FormulaireTab` component (AC: 1)
  - [x] Subtask 4.1: Create `src/components/admin/FormulaireTab.tsx` as a minimal placeholder (no `"use client"`, pure Server Component compatible) — renders a `<div>` with a `<p className="text-slate-400 text-sm">Les formulaires seront disponibles dans Story 11.2.</p>` — this will be replaced entirely in Story 11.2; no tests needed for a stub
  - [x] Subtask 4.2: Import and use `FormulaireTab` in the new `/admin/formulaires/page.tsx` under the "formulaires" tab value

- [x] Task 5: Write tests (AC: 1)
  - [x] Subtask 5.1: Create `src/app/(app)/admin/formulaires/page.test.tsx` — 3 tests: (a) renders "Formulaires" tab, (b) renders "Templates" tab, (c) renders "Catalogue" tab — use the existing pattern from `src/app/(app)/admin/catalogue/page.test.tsx` if it exists, otherwise follow the `settings/page.test.tsx` mock pattern; mock `TemplatesTab`, `CatalogueTab`, and `FormulaireTab` with `vi.mock`
  - [x] Subtask 5.2: Verify `TemplatesTab.test.tsx` still passes after path update — the test mocks `useRouter` so the path change is transparent; run `pnpm test -- --testPathPattern TemplatesTab` to confirm

- [x] Task 6: Verification (AC: all)
  - [x] Subtask 6.1: `pnpm typecheck` → 0 errors
  - [x] Subtask 6.2: `pnpm lint` → 0 story-related errors
  - [x] Subtask 6.3: `pnpm test` → all tests passing

## Dev Notes

### Critical: What Already Exists — Do Not Break

The following files currently work and must continue to work:

- **`src/components/admin/CatalogueTab.tsx`** — fully functional with `api.catalogItem.*` calls; do NOT touch it
- **`src/components/admin/TemplatesTab.tsx`** — fully functional; only change the 2 hardcoded route paths (see Task 2.3)
- **`src/components/admin/TemplateEditor.tsx`**, **`BlockConfigPanel.tsx`**, **`TemplatePreview.tsx`** — untouched
- **`src/app/(app)/admin/catalogue/templates/[id]/page.tsx`** — keep it; the redirect covers old bookmarks

[Source: src/app/(app)/admin/catalogue/page.tsx:1–31; src/components/admin/TemplatesTab.tsx:39,140]

---

### Route Restructure Map

| Old route                         | New route                           | How handled                             |
| --------------------------------- | ----------------------------------- | --------------------------------------- |
| `/admin/catalogue`                | `/admin/formulaires`                | next.config.js redirect (permanent 308) |
| `/admin/catalogue/templates/[id]` | `/admin/formulaires/templates/[id]` | next.config.js redirect (permanent 308) |
| (sidebar nav)                     | `href: "/admin/formulaires"`        | nav-items.ts update                     |

**New files to create:**

```
src/app/(app)/admin/formulaires/page.tsx                    ← 3-tab layout (new)
src/app/(app)/admin/formulaires/templates/[id]/page.tsx     ← same as old templates/[id]/page.tsx
src/components/admin/FormulaireTab.tsx                      ← stub placeholder
```

**Files to modify:**

```
prisma/schema.prisma                           ← add Form + FormTemplateOrder models
src/components/admin/TemplatesTab.tsx          ← update 2 route paths
src/components/layout/nav-items.ts             ← update href + label
next.config.js                                 ← add redirects() function
```

---

### Prisma Schema — Exact Models to Add

Add these two models to `prisma/schema.prisma` after the existing `FormTemplate` model:

```prisma
model Form {
    id          String   @id @default(cuid())
    name        String
    description String?
    isActive    Boolean  @default(false)
    tenantId    String
    createdById String
    createdAt   DateTime @default(now())
    updatedAt   DateTime @updatedAt

    createdBy      UserAccount        @relation("createdForms", fields: [createdById], references: [id])
    templateOrders FormTemplateOrder[]

    @@index([tenantId])
    @@index([tenantId, isActive])
}

model FormTemplateOrder {
    formId     String
    templateId String
    order      Int

    form     Form         @relation(fields: [formId], references: [id], onDelete: Cascade)
    template FormTemplate @relation(fields: [templateId], references: [id], onDelete: Cascade)

    @@unique([formId, templateId])
    @@index([formId, order])
}
```

**Also add back-relations to existing models:**

```prisma
// On UserAccount — add after formResponses relation:
createdForms          Form[]              @relation("createdForms")

// On FormTemplate — add after subBlocks relation:
formOrders            FormTemplateOrder[]
```

**Migration command:**

```bash
pnpm prisma migrate dev --name add_form_model
```

This migration is purely additive — no existing tables or columns are modified.

[Source: prisma/schema.prisma:450–466 — FormTemplate model; docs/planning-artifacts/epics.md#Story 11.1 AC3/AC4]

---

### `next.config.js` — Redirects Pattern

```js
/** @type {import("next").NextConfig} */
const config = {
  async redirects() {
    return [
      {
        source: "/admin/catalogue",
        destination: "/admin/formulaires",
        permanent: true,
      },
      {
        source: "/admin/catalogue/templates/:path*",
        destination: "/admin/formulaires/templates/:path*",
        permanent: true,
      },
    ];
  },
  turbopack: {
    /* existing */
  },
  webpack: (config) => {
    /* existing */
  },
};
```

`permanent: true` sends HTTP 308 — browsers and search engines cache it. Safe for internal nav.

[Source: next.config.js:1–24 — existing config structure]

---

### New `/admin/formulaires/page.tsx` — Exact Pattern

Must be a **Server Component** (no `"use client"`, no `useState`) — same as the current catalogue page after Story 8.1's M4 fix:

```tsx
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { FormulaireTab } from "~/components/admin/FormulaireTab";
import { CatalogueTab } from "~/components/admin/CatalogueTab";
import { TemplatesTab } from "~/components/admin/TemplatesTab";

export default function FormulaireAdminPage() {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-100">Formulaires</h1>
        <p className="text-sm text-slate-400 mt-1">
          Gérez les formulaires, templates et éléments du catalogue.
        </p>
      </div>
      <Tabs defaultValue="formulaires">
        <TabsList className="mb-4">
          <TabsTrigger value="formulaires">Formulaires</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="catalogue">Catalogue</TabsTrigger>
        </TabsList>
        <TabsContent value="formulaires">
          <FormulaireTab />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesTab />
        </TabsContent>
        <TabsContent value="catalogue">
          <CatalogueTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
```

**Why Server Component:** `Tabs defaultValue="formulaires"` is sufficient for static default — no controlled state needed. The Story 8.1 code review (M4) established this pattern.

[Source: src/app/(app)/admin/catalogue/page.tsx:1–31; Story 8.1 M4 fix]

---

### `TemplatesTab.tsx` — Exact Lines to Update

Two hardcoded `/admin/catalogue/templates/` paths exist:

```ts
// Line ~39 — createMutation.onSuccess:
router.push(`/admin/catalogue/templates/${result.id}`);
// → change to:
router.push(`/admin/formulaires/templates/${result.id}`);

// Line ~140 — Edit button onClick:
onClick={() => router.push(`/admin/catalogue/templates/${template.id}`)}
// → change to:
onClick={() => router.push(`/admin/formulaires/templates/${template.id}`)}
```

[Source: src/components/admin/TemplatesTab.tsx:39,140]

---

### `FormulaireTab.tsx` Stub — Exact Content

```tsx
export function FormulaireTab() {
  return (
    <div className="py-8 text-center">
      <p className="text-slate-400 text-sm">
        Les formulaires seront disponibles dans Story 11.2.
      </p>
    </div>
  );
}
```

No `"use client"` — no interactivity needed for a placeholder. No test needed for this stub.

---

### `nav-items.ts` — Exact Change

```ts
// Before:
{ section: "ADMIN", label: "Catalogue", href: "/admin/catalogue", icon: "Library" }

// After:
{ section: "ADMIN", label: "Formulaires", href: "/admin/formulaires", icon: "Library" }
```

[Source: src/components/layout/nav-items.ts:38–42]

---

### `formulaires/templates/[id]/page.tsx` — Exact Content

Identical to existing `catalogue/templates/[id]/page.tsx`:

```tsx
import { TemplateEditor } from "~/components/admin/TemplateEditor";

export default async function TemplateEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="p-6">
      <TemplateEditor templateId={id} />
    </div>
  );
}
```

Next.js 15: `params` is a `Promise` — must `await params` before destructuring. This is already the pattern in the existing file.

[Source: src/app/(app)/admin/catalogue/templates/[id]/page.tsx:1–15]

---

### Test Pattern for `formulaires/page.test.tsx`

No existing `catalogue/page.test.tsx` exists. Use the pattern from `src/app/(app)/admin/settings/page.test.tsx` and `src/app/(app)/admin/departments/page.test.tsx`. Mock all tab components:

```tsx
vi.mock("~/components/admin/FormulaireTab", () => ({
  FormulaireTab: () => <div>formulaire-tab-mock</div>,
}));
vi.mock("~/components/admin/TemplatesTab", () => ({
  TemplatesTab: () => <div>templates-tab-mock</div>,
}));
vi.mock("~/components/admin/CatalogueTab", () => ({
  CatalogueTab: () => <div>catalogue-tab-mock</div>,
}));

describe("FormulaireAdminPage", () => {
  it("renders all 3 tab triggers", () => {
    render(<FormulaireAdminPage />);
    expect(
      screen.getByRole("tab", { name: "Formulaires" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Templates" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Catalogue" })).toBeInTheDocument();
  });

  it("shows Formulaires tab content by default", () => {
    render(<FormulaireAdminPage />);
    expect(screen.getByText("formulaire-tab-mock")).toBeInTheDocument();
  });

  it("renders page title", () => {
    render(<FormulaireAdminPage />);
    expect(screen.getByText("Formulaires")).toBeInTheDocument();
  });
});
```

**Note:** The `Tabs` component from shadcn renders the default tab content synchronously, so no need for userEvent/click to assert the default tab's content.

---

### `TemplatesTab.test.tsx` — Verify No Regression

`TemplatesTab.test.tsx` already mocks `useRouter` as `{ push: vi.fn() }`. After the path change in `TemplatesTab.tsx`, the tests that assert on `router.push` calls will need the expected path updated from `/admin/catalogue/templates/...` to `/admin/formulaires/templates/...`.

Check existing assertions in `TemplatesTab.test.tsx` for any `router.push` expectation and update paths accordingly.

[Source: src/components/admin/TemplatesTab.test.tsx — check for push assertions]

---

### tRPC Router — No New Procedures in This Story

This story is **schema + routing only**. The `form` tRPC router (`form.getAll`, `form.create`, etc.) is **not** created here — that is Story 11.2's work. Do NOT create a `form.ts` router in this story.

The migration creates the DB tables; Story 11.2 creates all CRUD procedures for `Form`.

---

### Scope Boundaries — What NOT to Do

| Feature                                        | Story                                       |
| ---------------------------------------------- | ------------------------------------------- |
| `form` tRPC router (getAll, create, etc.)      | 11.2 (next)                                 |
| Form editor UI at `/admin/formulaires/[id]`    | 11.2 (next)                                 |
| `form.activate` / `form.duplicate`             | 11.2 (next)                                 |
| Form selection in request creation             | 11.3 (future)                               |
| Department extended info (address/phone/email) | 11.4 (future)                               |
| Remove old `/admin/catalogue` route files      | **Do NOT** — keep as-is for backward compat |
| Any changes to `CatalogueTab.tsx`              | **Do NOT touch**                            |
| Any changes to `TemplateEditor.tsx`            | **Do NOT touch**                            |

---

### Previous Story Learnings (Non-Negotiable)

- **[Story 8.1 M4]** Page components using `<Tabs defaultValue="...">` must be Server Components — remove `"use client"` and `useState`. Use `defaultValue` not controlled `value` + `onValueChange`.
- **[Story 10.2 M1]** `SheetTrigger asChild` not supported in `@base-ui/react` — use `SheetTrigger > Button` pattern directly. _(Not applicable here — no new Sheet.)_
- **[Story 10.2 H2]** All mutations `onError` must use `toast.error(error.message)` — never `console.error`. _(Not applicable here — no new mutations.)_
- **[Story 6.3 M1]** `SidebarNav` key must be `item.href` not `item.section` to avoid duplicate React keys. After adding `href: "/admin/formulaires"`, the keys are all unique — verify there are no two items with the same href.
- **[Story 10.1/10.2 Code Review]** CUID IDs in tests must be 28 characters exactly. Use constants like `"claaaaaaaaaaaaaaaaaaaaaaaaaa"` (28 chars).
- **[Story 8.3 H4]** Dev Agent Record must be fully filled: status → done, all tasks [x], agent model, File List, Completion Notes. Do not leave placeholders.

---

### Project Structure Notes

#### New Files to Create

```
src/app/(app)/admin/formulaires/page.tsx
src/app/(app)/admin/formulaires/templates/[id]/page.tsx
src/app/(app)/admin/formulaires/page.test.tsx
src/components/admin/FormulaireTab.tsx
```

#### Files to Modify

```
prisma/schema.prisma                        ← add Form + FormTemplateOrder models + back-relations
src/components/admin/TemplatesTab.tsx       ← update 2 route paths
src/components/layout/nav-items.ts          ← update href + label for "Catalogue" → "Formulaires"
next.config.js                              ← add redirects() async function
```

#### Files That Should NOT Need Changes

```
src/app/(app)/admin/catalogue/page.tsx              ← keep for redirect target compat
src/app/(app)/admin/catalogue/templates/[id]/page.tsx ← keep for redirect target compat
src/components/admin/CatalogueTab.tsx               ← untouched
src/components/admin/TemplateEditor.tsx             ← untouched
src/components/admin/BlockConfigPanel.tsx           ← untouched
src/components/admin/TemplatePreview.tsx            ← untouched
```

### References

- [Source: docs/planning-artifacts/epics.md#Story 11.1 — Rename & Restructure Admin Form Page]
- [Source: docs/planning-artifacts/epics.md#Epic 11 — Form System Improvements & Employee Directory]
- [Source: src/app/(app)/admin/catalogue/page.tsx:1–31 — current 2-tab catalogue page]
- [Source: src/app/(app)/admin/catalogue/templates/[id]/page.tsx:1–15 — template editor route]
- [Source: src/components/admin/TemplatesTab.tsx:39,140 — hardcoded catalogue paths]
- [Source: src/components/admin/TemplatesTab.test.tsx — existing tests to verify after path update]
- [Source: src/components/layout/nav-items.ts:38–42 — nav item to update]
- [Source: next.config.js:1–24 — existing config to extend with redirects()]
- [Source: prisma/schema.prisma:450–466 — FormTemplate model (insertion point for new models)]
- [Source: prisma/schema.prisma:96–99 — UserAccount relations (add createdForms back-relation)]
- [Source: docs/planning-artifacts/architecture.md#Naming Patterns — PascalCase models, camelCase fields]
- [Source: docs/implementation-artifacts/10-3-department-integration-across-features.md — previous story patterns]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

- Migration applied successfully: 20260324030053_add_form_model
- All new routes created and tested
- Redirects configured in next.config.js
- Navigation updated to point to /admin/formulaires
- All tests passing: 518/518 including 3 new tests for formulaires page

### Completion Notes List

✅ Successfully implemented Story 11.1: Rename & Restructure Admin Form Page

**Database Changes:**

- Added Form model with proper fields and relations
- Added FormTemplateOrder join table with cascade deletes
- Applied migration cleanly with no data impact
- Added performance indexes for tenant-based queries

**Route Restructure:**

- Created new /admin/formulaires route with 3-tab layout
- Added redirects from /admin/catalogue to /admin/formulaires
- Updated navigation items to reflect new hierarchy
- Preserved all existing Template and Catalogue functionality

**UI Components:**

- Created FormulaireTab stub component
- Updated TemplatesTab route paths
- Maintained Server Component pattern per Story 8.1 M4
- Added comprehensive test coverage

**Verification:**

- Typecheck: 0 errors
- Lint: 0 story-related errors (pre-existing errors unrelated)
- Tests: 518/518 passing including new formulaires tests
- TemplatesTab tests confirmed still passing after path updates

### File List

**New Files Created:**

- src/app/(app)/admin/formulaires/page.tsx - Main 3-tab page component
- src/app/(app)/admin/formulaires/templates/[id]/page.tsx - Template editor route
- src/app/(app)/admin/formulaires/page.test.tsx - Test file with 3 tests
- src/components/admin/FormulaireTab.tsx - Stub placeholder component

**Files Modified:**

- prisma/schema.prisma - Added Form and FormTemplateOrder models; fixed FormTemplateOrder to use @@id (code review fix)
- src/components/admin/TemplatesTab.tsx - Updated 2 route paths
- src/components/admin/TemplatesTab.test.tsx - Added router.push path regression test (code review fix)
- src/components/layout/nav-items.ts - Updated nav href and label
- next.config.js - Added redirects function
- docs/planning-artifacts/epics.md - Updated epic reference

**Database Migration:**

- prisma/migrations/20260324030053_add_form_model/migration.sql
- prisma/migrations/20260324031200_fix_form_template_order_pk/migration.sql
