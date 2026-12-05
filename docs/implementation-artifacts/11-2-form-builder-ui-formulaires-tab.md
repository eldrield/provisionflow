# Story 11.2: Form Builder UI (Formulaires Tab)

Status: done

## Story

As a Main Admin,
I want to create and manage Forms by assembling ordered Templates in the Formulaires tab — with a real-time interactive preview,
so that I can define the complete request forms that users will fill when creating a demand.

## Acceptance Criteria

1. **Given** a Main Admin is on the "Formulaires" tab, **When** `form.getAll` adminProcedure runs, **Then** all `Form` records for the tenant are listed showing: name, description (or "—"), number of templates, and active/inactive badge — ordered by name ascending

2. **Given** the form list is loading, **When** data is fetching, **Then** skeleton rows render — no blank content flash

3. **Given** a Main Admin clicks "+ Nouveau formulaire", **When** the inline form is submitted with a name and optional description, **Then** `form.create` adminProcedure creates the record with `isActive: false` (draft) and navigates to the form editor at `/admin/formulaires/[id]`

4. **Given** a Main Admin is in the form editor at `/admin/formulaires/[id]`, **When** the `FormEditor` renders, **Then** the left panel shows the ordered template list with drag-and-drop handles and monter/descendre buttons; the right panel shows a live interactive preview rendering each template's blocks in order as they would appear to a form filler — including conditional logic simulation based on current answer state

5. **Given** a Main Admin adds a template to the form, **When** they select a template from the dropdown (populated from all active `FormTemplate` records for the tenant), **Then** `form.addTemplate` adminProcedure creates a `FormTemplateOrder` record at the end of the current order; the preview updates immediately to include the new template's blocks

6. **Given** a Main Admin reorders templates in the form editor, **When** `form.reorderTemplates` adminProcedure runs with the new order array (`[{ templateId, order }]`), **Then** all `FormTemplateOrder.order` values are updated atomically in a single `$transaction` — no partial state is possible; the preview re-renders in the new order

7. **Given** a Main Admin removes a template from the form, **When** `form.removeTemplate` adminProcedure runs, **Then** the `FormTemplateOrder` record is deleted and remaining order values are re-indexed atomically in a `$transaction`

8. **Given** a Main Admin clicks "Activer" on a draft form, **When** `form.activate` adminProcedure runs, **Then** `Form.isActive` → true — activation is blocked with a `BAD_REQUEST` TRPCError "Un formulaire doit contenir au moins un template." if the form has no templates; on success an `AuditLog` entry `action: "FORM_ACTIVATED"` is appended

9. **Given** a Main Admin clicks "Dupliquer" on an existing form, **When** `form.duplicate` adminProcedure runs, **Then** a new `Form` record is created with name "[original name] (copie)" and all `FormTemplateOrder` records are copied — the copy starts as `isActive: false`; the original form and its templates are not affected

10. **Given** a Main Admin clicks "Supprimer" on a form after `InlineConfirm`, **When** `form.delete` adminProcedure runs, **Then** deletion is blocked with a `BAD_REQUEST` TRPCError "Ce formulaire est utilisé par une ou plusieurs demandes." if any `Request.formId` references this form — otherwise the `Form` and all its `FormTemplateOrder` records are hard-deleted in a single `$transaction`

## Tasks / Subtasks

- [x] Task 1: Create `form` tRPC router with all CRUD procedures (AC: 1, 3, 5, 6, 7, 8, 9, 10)
  - [x] Subtask 1.1: Create `src/server/api/routers/form.ts` — implement `getAll` adminProcedure returning all `Form` records for tenant with `_count: { select: { templateOrders: true } }`, ordered by `name: "asc"`
  - [x] Subtask 1.2: Implement `getById` adminProcedure — returns Form with `templateOrders` including nested `template.blocks` ordered by `order: "asc"` (needed for FormEditor); throws `NOT_FOUND` if form not found or wrong tenant
  - [x] Subtask 1.3: Implement `create` adminProcedure — input: `{ name: z.string().min(1).max(100), description: z.string().max(500).optional() }`; creates Form with `isActive: false`, `tenantId`, `createdById`; returns created form
  - [x] Subtask 1.4: Implement `addTemplate` adminProcedure — input: `{ formId: z.string().cuid(), templateId: z.string().cuid() }`; validates form + template belong to tenant; finds current max order on `FormTemplateOrder` for this form; creates new `FormTemplateOrder` at `maxOrder + 1`; throws `BAD_REQUEST` if already linked
  - [x] Subtask 1.5: Implement `reorderTemplates` adminProcedure — input: `{ formId: z.string().cuid(), templateOrders: z.array(z.object({ templateId: z.string().cuid(), order: z.number().int().positive() })) }`; validates form belongs to tenant; atomically updates all `FormTemplateOrder.order` values in `$transaction`
  - [x] Subtask 1.6: Implement `removeTemplate` adminProcedure — input: `{ formId: z.string().cuid(), templateId: z.string().cuid() }`; deletes `FormTemplateOrder` record in `$transaction`; re-indexes remaining orders starting at 1
  - [x] Subtask 1.7: Implement `activate` adminProcedure — input: `{ id: z.string().cuid() }`; validates tenant; counts `templateOrders`; throws `BAD_REQUEST "Un formulaire doit contenir au moins un template."` if 0; updates `isActive: true`; calls `logAction(ctx, "FORM_ACTIVATED", { type: "Form", id }, { name })`
  - [x] Subtask 1.8: Implement `duplicate` adminProcedure — input: `{ id: z.string().cuid() }`; loads form + all `FormTemplateOrder` records; creates new Form with `name: "${original.name} (copie)"`, `isActive: false`; copies all `FormTemplateOrder` records in `$transaction`
  - [x] Subtask 1.9: Implement `delete` adminProcedure — input: `{ id: z.string().cuid() }`; validates tenant; checks `Request.formId` reference (see note in Dev Notes — `Request.formId` does NOT exist yet in schema, so skip this check for now); hard-deletes Form in `$transaction` (FormTemplateOrder cascade handles child records); returns deleted form
  - [x] Subtask 1.10: Register `formRouter` in `src/server/api/root.ts` as `form: formRouter`

- [x] Task 2: Write tRPC router tests (AC: 1, 3, 5, 6, 7, 8, 9, 10)
  - [x] Subtask 2.1: Create `src/server/api/routers/form.test.ts` — follow the `form-template.test.ts` pattern (makeCtx, appRouter.createCaller, CUID constants 28 chars)
  - [x] Subtask 2.2: Test `getAll` — returns forms with templateOrder count, tenantId scoping, ordered by name
  - [x] Subtask 2.3: Test `create` — creates form with correct fields; TECHNICIAN role → FORBIDDEN
  - [x] Subtask 2.4: Test `addTemplate` — happy path creates FormTemplateOrder at maxOrder+1; duplicate link → BAD_REQUEST; TECHNICIAN → FORBIDDEN
  - [x] Subtask 2.5: Test `reorderTemplates` — calls $transaction with correct update payloads
  - [x] Subtask 2.6: Test `removeTemplate` — deletes correct FormTemplateOrder, re-indexes remaining orders
  - [x] Subtask 2.7: Test `activate` — happy path: isActive → true + logAction called; 0 templates → BAD_REQUEST "Un formulaire doit contenir au moins un template."
  - [x] Subtask 2.8: Test `duplicate` — new form with "(copie)" suffix, isActive: false, all templateOrders copied
  - [x] Subtask 2.9: Test `delete` — happy path: form deleted; TECHNICIAN → FORBIDDEN

- [x] Task 3: Replace `FormulaireTab` stub with full implementation (AC: 1, 2, 3, 9, 10)
  - [x] Subtask 3.1: Replace `src/components/admin/FormulaireTab.tsx` with a full `"use client"` component that calls `api.form.getAll.useQuery()` and renders a `Table` showing: name, description (or "—"), template count (`_count.templateOrders`), active/inactive `Badge` — follow `TemplatesTab.tsx` pattern exactly
  - [x] Subtask 3.2: Add skeleton loading state (3 `bg-slate-800 animate-pulse h-10 w-full rounded` rows) when `isLoading: true`
  - [x] Subtask 3.3: Add `Sheet` with "+ Nouveau formulaire" trigger button; implement `FormulaireCreateForm` inside `SheetContent` with `name` (required) and `description` (optional) fields; on submit call `form.create.useMutation`; `onSuccess` navigates to `/admin/formulaires/[id]` via `router.push`; `onError` calls `toast.error(error.message)`
  - [x] Subtask 3.4: Add per-row action buttons: "Éditer" (navigates to `/admin/formulaires/${form.id}`), "Dupliquer" (calls `form.duplicate.mutate`; per-row `pendingDuplicateId` guard), `InlineConfirm` wrapping "Supprimer" button (calls `form.delete.mutate`)
  - [x] Subtask 3.5: Add "Activer"/"Désactiver" toggle: active forms show `InlineConfirm`-wrapped "Désactiver" button calling `form.activate` with `isActive: false`; draft forms show plain "Activer" button calling `form.activate` with `isActive: true` — use per-row `pendingActivateId` / `pendingDeactivateId` state

- [x] Task 4: Create `FormEditor` component and `/admin/formulaires/[id]` route (AC: 4, 5, 6, 7)
  - [x] Subtask 4.1: Create `src/app/(app)/admin/formulaires/[id]/page.tsx` — Server Component (no `"use client"`); awaits `params` Promise (Next.js 15 pattern); renders `<FormEditor formId={id} />` inside `<div className="p-6">`
  - [x] Subtask 4.2: Create `src/components/admin/FormEditor.tsx` — `"use client"` component; calls `api.form.getById.useQuery({ id: formId })`; split layout: left panel (w-80 fixed) for ordered template list + right panel (flex-1) for live preview; handles loading skeleton state
  - [x] Subtask 4.3: Left panel — renders ordered templates as draggable rows using `onMouseDown` drag or simple "↑ Monter" / "↓ Descendre" buttons (no external drag library required); "Retirer" button per row calls `form.removeTemplate.useMutation`; dropdown at bottom to add a template (populated via `api.formTemplate.getAll.useQuery()` — only active templates); "Ajouter" button calls `form.addTemplate.useMutation`
  - [x] Subtask 4.4: Right panel — uses `<TemplatePreview>` component (already exists at `src/components/admin/TemplatePreview.tsx`) for each template block rendering in order; show blocks from all templates in their template order, then block order within each template; placeholder text "Aucun template ajouté." when form has no templates

- [x] Task 5: Create `FormulaireTab.test.tsx` and `FormEditor.test.tsx` (AC: 1, 2, 3, 4)
  - [x] Subtask 5.1: Create `src/components/admin/FormulaireTab.test.tsx` — mock `api.form.*`, `useRouter`, `InlineConfirm`; test: (a) skeleton when loading, (b) renders table rows with name/description/template count/badge, (c) "—" for null description, (d) "+ Nouveau formulaire" button present, (e) "Éditer" calls `router.push` with `/admin/formulaires/${id}`, (f) "Dupliquer" calls `form.duplicate.mutate`
  - [x] Subtask 5.2: Create `src/components/admin/FormEditor.test.tsx` — mock `api.form.getById`, `api.form.addTemplate`, `api.form.removeTemplate`, `api.formTemplate.getAll`, `TemplatePreview`; test: (a) skeleton when loading, (b) renders template names in left panel, (c) "Aucun template ajouté." when no templates, (d) "Retirer" button calls `form.removeTemplate.mutate`

- [x] Task 6: Verification (AC: all)
  - [x] Subtask 6.1: `pnpm typecheck` → 0 errors
  - [x] Subtask 6.2: `pnpm lint` → 0 story-related errors
  - [x] Subtask 6.3: `pnpm test` → all tests passing

## Dev Notes

### Critical: What Already Exists — Do NOT Break

- **`Form` + `FormTemplateOrder` models** — fully migrated in Story 11.1 (migrations: `20260324030053_add_form_model` + `20260324031200_fix_form_template_order_pk`). `FormTemplateOrder` uses `@@id([formId, templateId])` — compound primary key, no `id` field.
- **`src/components/admin/FormulaireTab.tsx`** — currently a stub placeholder. **REPLACE its entire content** in Task 3. Do not create a new file.
- **`src/components/admin/TemplatesTab.tsx`**, **`CatalogueTab.tsx`**, **`TemplateEditor.tsx`**, **`BlockConfigPanel.tsx`**, **`TemplatePreview.tsx`** — untouched; use `TemplatePreview.tsx` in the right panel of FormEditor.
- **`src/app/(app)/admin/formulaires/page.tsx`** — already exists and imports `FormulaireTab`; do NOT modify.
- **`src/server/api/root.ts`** — add `form: formRouter` import + registration only.

[Source: src/components/admin/FormulaireTab.tsx:1-10; src/server/api/root.ts:1-58; prisma/schema.prisma:470-497]

---

### IMPORTANT: `Request.formId` Does Not Exist Yet

The `Request` model does **not** yet have a `formId` FK — that is added in Story 11.3. This means:

- `form.delete` **cannot** check `Request.formId` references (the field doesn't exist in schema).
- **Implement the delete procedure WITHOUT the usage check** — simply validate tenant ownership, then hard-delete.
- Story 11.3 will add the `formId` FK and will handle any deletion protection at that point.
- Do NOT add `formId` to the `Request` model in this story — it is Story 11.3 scope.

[Source: docs/planning-artifacts/epics.md#Story 11.3 AC5]

---

### Prisma Schema — Existing `Form` and `FormTemplateOrder` Models

Both models are already in schema and migrated. Key facts for router implementation:

```prisma
model Form {
    id          String   @id @default(cuid())
    name        String
    description String?
    isActive    Boolean  @default(false)
    tenantId    String
    createdById String

    createdBy      UserAccount        @relation("createdForms", ...)
    templateOrders FormTemplateOrder[]

    @@index([tenantId])
    @@index([tenantId, isActive])
}

model FormTemplateOrder {
    formId     String
    templateId String
    order      Int

    form     Form         @relation(...)
    template FormTemplate @relation(...)

    @@id([formId, templateId])   // compound PK — no separate id field!
    @@index([formId, order])
}
```

**Critical**: `FormTemplateOrder` has NO `id` field — use compound key `{ formId, templateId }` for delete/update operations:

```ts
// ✅ Correct
await ctx.prisma.formTemplateOrder.delete({
  where: {
    formId_templateId: { formId: input.formId, templateId: input.templateId },
  },
});

// ❌ Wrong — no id field
await ctx.prisma.formTemplateOrder.delete({ where: { id: "..." } });
```

[Source: prisma/schema.prisma:487-497]

---

### `form.ts` Router — Exact Structure

```ts
import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { adminProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import { z } from "zod";
import type { Prisma } from "@prisma/client";

export const formRouter = createTRPCRouter({
  getAll: adminProcedure.query(async ({ ctx }) => {
    return ctx.prisma.form.findMany({
      where: { tenantId: ctx.session.user.tenantId },
      include: { _count: { select: { templateOrders: true } } },
      orderBy: { name: "asc" },
    });
  }),

  getById: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
        include: {
          templateOrders: {
            orderBy: { order: "asc" },
            include: {
              template: {
                include: {
                  blocks: {
                    orderBy: { order: "asc" },
                    include: {
                      question: true,
                      taskSection: { include: { catalogItems: true } },
                    },
                  },
                },
              },
            },
          },
        },
      });
      if (!form)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Formulaire non trouvé.",
        });
      return form;
    }),

  create: adminProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        description: z.string().max(500).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.form.create({
        data: {
          name: input.name,
          description: input.description ?? null,
          isActive: false,
          tenantId: ctx.session.user.tenantId,
          createdById: ctx.session.user.id,
        },
      });
    }),

  addTemplate: adminProcedure
    .input(
      z.object({
        formId: z.string().cuid(),
        templateId: z.string().cuid(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Validate form belongs to tenant
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.formId, tenantId: ctx.session.user.tenantId },
        include: { templateOrders: { orderBy: { order: "desc" }, take: 1 } },
      });
      if (!form)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Formulaire non trouvé.",
        });

      // Validate template belongs to tenant
      const template = await ctx.prisma.formTemplate.findFirst({
        where: { id: input.templateId, tenantId: ctx.session.user.tenantId },
      });
      if (!template)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Template non trouvé.",
        });

      // Check for duplicate
      const existing = await ctx.prisma.formTemplateOrder.findUnique({
        where: {
          formId_templateId: {
            formId: input.formId,
            templateId: input.templateId,
          },
        },
      });
      if (existing)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Ce template est déjà dans le formulaire.",
        });

      const nextOrder =
        form.templateOrders.length > 0 ? form.templateOrders[0].order + 1 : 1;
      return ctx.prisma.formTemplateOrder.create({
        data: {
          formId: input.formId,
          templateId: input.templateId,
          order: nextOrder,
        },
      });
    }),

  reorderTemplates: adminProcedure
    .input(
      z.object({
        formId: z.string().cuid(),
        templateOrders: z.array(
          z.object({
            templateId: z.string().cuid(),
            order: z.number().int().positive(),
          }),
        ),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.formId, tenantId: ctx.session.user.tenantId },
      });
      if (!form)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Formulaire non trouvé.",
        });

      const updates = input.templateOrders.map(({ templateId, order }) =>
        ctx.prisma.formTemplateOrder.update({
          where: { formId_templateId: { formId: input.formId, templateId } },
          data: { order },
        }),
      );
      return ctx.prisma.$transaction(updates);
    }),

  removeTemplate: adminProcedure
    .input(
      z.object({ formId: z.string().cuid(), templateId: z.string().cuid() }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const form = await tx.form.findFirst({
          where: { id: input.formId, tenantId: ctx.session.user.tenantId },
        });
        if (!form)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Formulaire non trouvé.",
          });

        await tx.formTemplateOrder.delete({
          where: {
            formId_templateId: {
              formId: input.formId,
              templateId: input.templateId,
            },
          },
        });

        // Re-index remaining orders
        const remaining = await tx.formTemplateOrder.findMany({
          where: { formId: input.formId },
          orderBy: { order: "asc" },
        });
        for (let i = 0; i < remaining.length; i++) {
          await tx.formTemplateOrder.update({
            where: {
              formId_templateId: {
                formId: input.formId,
                templateId: remaining[i].templateId,
              },
            },
            data: { order: i + 1 },
          });
        }
      });
    }),

  activate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
        include: { _count: { select: { templateOrders: true } } },
      });
      if (!form)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Formulaire non trouvé.",
        });
      if (form._count.templateOrders === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Un formulaire doit contenir au moins un template.",
        });
      }
      const activated = await ctx.prisma.form.update({
        where: { id: input.id },
        data: { isActive: true },
      });
      await logAction(
        ctx,
        "FORM_ACTIVATED",
        { type: "Form", id: form.id },
        { name: form.name },
      );
      return activated;
    }),

  duplicate: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const original = await tx.form.findFirst({
          where: { id: input.id, tenantId: ctx.session.user.tenantId },
          include: { templateOrders: { orderBy: { order: "asc" } } },
        });
        if (!original)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Formulaire non trouvé.",
          });

        const copy = await tx.form.create({
          data: {
            name: `${original.name} (copie)`,
            description: original.description,
            isActive: false,
            tenantId: ctx.session.user.tenantId,
            createdById: ctx.session.user.id,
          },
        });

        for (const order of original.templateOrders) {
          await tx.formTemplateOrder.create({
            data: {
              formId: copy.id,
              templateId: order.templateId,
              order: order.order,
            },
          });
        }
        return copy;
      });
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const form = await ctx.prisma.form.findFirst({
        where: { id: input.id, tenantId: ctx.session.user.tenantId },
      });
      if (!form)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Formulaire non trouvé.",
        });
      // Note: Request.formId FK does not exist yet (Story 11.3). No usage check here.
      return ctx.prisma.form.delete({ where: { id: input.id } });
    }),
});
```

[Source: src/server/api/routers/form-template.ts — pattern reference]

---

### `root.ts` — Addition Required

Add after the existing `formResponseRouter` import and registration:

```ts
import { formRouter } from "~/server/api/routers/form";
// ...
form: formRouter,
```

[Source: src/server/api/root.ts:17-44]

---

### `FormulaireTab.tsx` — Full Replacement

The current stub exports `FormulaireTab()` — replace the **entire file contents** with the full implementation. The component must:

1. Be `"use client"` — it uses `useState`, `useRouter`, and tRPC query hooks
2. Import pattern: follow `TemplatesTab.tsx` exactly (Sheet, Table, Badge, Button, InlineConfirm, Loader2, Plus, Edit, toast)
3. Type alias: `type Form = RouterOutputs["form"]["getAll"][number]`
4. `useQuery`: `api.form.getAll.useQuery()`
5. Columns: Name | Description | Templates | Statut | Actions
6. Per-row pending state: `pendingDuplicateId: string | null` and `pendingDeleteId: string | null` — same pattern as `TemplatesTab.tsx`

**Important — Activate/Deactivate pattern:** Unlike `CatalogueTab` (which has separate `deactivate` and `activate` procedures), this story's `form.activate` procedure sets `isActive: true` only. There is no `form.deactivate` procedure in the epics spec. Only show "Activer" for draft forms; for active forms, show no deactivation option (or show a disabled state — keep it simple). Do NOT invent a `deactivate` procedure.

---

### `FormEditor.tsx` — Split Layout Architecture

```
+------------------------------------------+
| FormEditor (flex row at lg breakpoint)   |
+-------------------+----------------------+
| Left Panel (w-80) | Right Panel (flex-1) |
| Template list     | Live preview         |
| [↑][↓][Retirer]   | <TemplatePreview>    |
|                   | per template in order|
| [Template Select] |                      |
| [+ Ajouter]       |                      |
+-------------------+----------------------+
```

- **Left panel:** `api.form.getById` returns `templateOrders` sorted by `order`. Each row has:
  - Template name
  - "Monter" button (calls `form.reorderTemplates` with swapped orders; disabled for first item)
  - "Descendre" button (calls `form.reorderTemplates` with swapped orders; disabled for last item)
  - "Retirer" button (calls `form.removeTemplate.mutate({ formId, templateId })`)

- **Right panel:** Maps over `form.templateOrders` in order; for each, renders `<TemplatePreview template={order.template} />` — this component already exists and handles block rendering.

- **Add template:** `<Select>` populated from `api.formTemplate.getAll.useQuery()` (all templates for tenant, including inactive for admin visibility); button "Ajouter" calls `form.addTemplate.mutate`; on success invalidate `form.getById`.

- **Invalidation pattern:** After `addTemplate`, `removeTemplate`, `reorderTemplates` → invalidate `api.form.getById({ id: formId })`.

**`TemplatePreview` import path:** `~/components/admin/TemplatePreview`

[Source: src/components/admin/TemplatePreview.tsx — already implemented in Story 8.3]

---

### `/admin/formulaires/[id]/page.tsx` — Exact Pattern

```tsx
import { FormEditor } from "~/components/admin/FormEditor";

export default async function FormEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="p-6">
      <FormEditor formId={id} />
    </div>
  );
}
```

Next.js 15: `params` is a `Promise` — must `await params` before destructuring. Pattern established in Story 11.1 for `formulaires/templates/[id]/page.tsx`.

[Source: src/app/(app)/admin/formulaires/templates/[id]/page.tsx:1-15]

---

### Test Pattern for `form.test.ts`

Follow `src/server/api/routers/form-template.test.ts` exactly:

```ts
const ADMIN_ID = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const TENANT_ID = "clbbbbbbbbbbbbbbbbbbbbbbbbbb";
const FORM_ID = "clcccccccccccccccccccccccccc";
const TEMPLATE_ID = "cldddddddddddddddddddddddddd";

function makeCtx(role = "ADMIN") {
  const mockPrisma = {
    form: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    formTemplate: { findFirst: vi.fn() },
    formTemplateOrder: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  };
  return {
    prisma: mockPrisma as unknown as PrismaClient,
    session: {
      user: { id: ADMIN_ID, tenantId: TENANT_ID, role, isBackupAdmin: false },
    },
  };
}
```

**CUID rules (non-negotiable):**

- All test IDs must be exactly 28 characters
- `"claaaaaaaaaaaaaaaaaaaaaaaaaa"` = 28 chars (2 + 26 letters)
- Use distinct suffixes per ID: `...aaaa`, `...bbbb`, `...cccc`, `...dddd`

**$transaction mocking for `removeTemplate` and `duplicate`:**

```ts
(ctx.prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
  async (fn: (tx: unknown) => Promise<unknown>) => fn(ctx.prisma),
);
```

**`activate` test — count mock uses `_count.templateOrders`, not array length:**

```ts
(ctx.prisma.form.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
  id: FORM_ID,
  name: "Test Form",
  tenantId: TENANT_ID,
  _count: { templateOrders: 1 }, // ✅ correct
});
```

[Source: src/server/api/routers/form-template.test.ts:17-53]

---

### Test Pattern for `FormulaireTab.test.tsx`

Mock structure:

```ts
vi.mock("~/trpc/react", () => ({
  api: {
    form: {
      getAll: { useQuery: vi.fn() },
      create: { useMutation: vi.fn(() => ({ mutate: mockCreateMutate, isPending: false })) },
      duplicate: { useMutation: vi.fn(() => ({ mutate: mockDuplicateMutate, isPending: false })) },
      delete: { useMutation: vi.fn(() => ({ mutate: mockDeleteMutate, isPending: false })) },
      activate: { useMutation: vi.fn(() => ({ mutate: mockActivateMutate, isPending: false })) },
    },
    useUtils: vi.fn(() => ({
      form: { getAll: { invalidate: vi.fn() } },
    })),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}));

vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({ children, onConfirm }: { children: React.ReactNode; onConfirm: () => void }) => (
    <div>{children}<button onClick={onConfirm} data-testid="inline-confirm-btn">Confirmer</button></div>
  ),
}));
```

Mock data shape (match `RouterOutputs["form"]["getAll"][number]`):

```ts
const FORM_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa1";

const mockForms = [
  {
    id: FORM_ID_1,
    name: "Formulaire Onboarding",
    description: "Pour les intégrations",
    isActive: true,
    _count: { templateOrders: 3 },
    tenantId: "clbbbbbbbbbbbbbbbbbbbbbbbbbb",
    createdById: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];
```

---

### Previous Story Learnings (Non-Negotiable)

- **[Story 11.1 H2]** `FormTemplateOrder` uses `@@id([formId, templateId])` — compound PK. Use `where: { formId_templateId: { formId, templateId } }` for Prisma delete/update operations. Never use a separate `id` field.
- **[Story 8.3 M4]** `updateBlock` returned stale snapshot — always return the result of `tx.model.update()`, not a pre-update variable.
- **[Story 8.1 M4]** Page-level components using `<Tabs defaultValue="...">` must be Server Components. The `/admin/formulaires/[id]/page.tsx` wraps `FormEditor` which is a Client Component — the page itself can be a Server Component (no `"use client"`, just `await params` + render).
- **[Story 10.2 M1]** `SheetTrigger asChild` not supported in `@base-ui/react` — use `SheetTrigger > Button` pattern directly (no `asChild` prop).
- **[Story 10.2 H1]** Never call `onSuccess()` synchronously after `mutate()`. Always put sheet close / navigation inside mutation's `onSuccess` callback.
- **[Story 8.3 H2/H3]** CUID IDs in test constants must be exactly 28 chars. `_count` mocks must use the actual Prisma `_count` structure, not array length.
- **[Story 6.3 M1]** `SidebarNav` uses `key={item.href}` — no impact here, but the new `/admin/formulaires/[id]` route does not need a nav item.
- **[Multiple stories]** Dev Agent Record must be fully filled before marking done: status → done, all tasks [x], agent model, File List, Completion Notes.

---

### Scope Boundaries — What NOT to Do

| Feature                                         | Story         |
| ----------------------------------------------- | ------------- |
| `Request.formId` FK on Request model            | 11.3 (next)   |
| `form.getActive` procedure for request creation | 11.3 (next)   |
| Department extended info (address/phone/email)  | 11.4 (future) |
| `EQUIPMENT` block type in templates             | 11.5 (future) |
| Employee directory                              | 11.6 (future) |
| Drag-and-drop with external library             | Not in scope  |
| Any changes to `TemplatesTab.tsx`               | Do NOT touch  |
| Any changes to `CatalogueTab.tsx`               | Do NOT touch  |
| Any changes to `TemplateEditor.tsx`             | Do NOT touch  |
| `form.deactivate` procedure (not in spec)       | Do NOT create |
| Modify any existing migration                   | Do NOT touch  |

---

### Project Structure Notes

#### New Files to Create

```
src/server/api/routers/form.ts                       ← form tRPC router (8 procedures)
src/server/api/routers/form.test.ts                  ← router tests
src/app/(app)/admin/formulaires/[id]/page.tsx        ← FormEditor route (Server Component)
src/components/admin/FormEditor.tsx                  ← FormEditor client component
src/components/admin/FormulaireTab.test.tsx          ← FormulaireTab tests
```

#### Files to Modify

```
src/server/api/root.ts                               ← add form: formRouter
src/components/admin/FormulaireTab.tsx               ← full replacement (currently a stub)
```

#### Files That Should NOT Need Changes

```
prisma/schema.prisma                                 ← Form + FormTemplateOrder already migrated
src/app/(app)/admin/formulaires/page.tsx             ← already imports FormulaireTab
src/components/admin/TemplatesTab.tsx                ← untouched
src/components/admin/CatalogueTab.tsx                ← untouched
src/components/admin/TemplateEditor.tsx              ← untouched
src/components/admin/TemplatePreview.tsx             ← used by FormEditor but not modified
```

### References

- [Source: docs/planning-artifacts/epics.md#Story 11.2 — Form Builder UI (Formulaires Tab)]
- [Source: docs/planning-artifacts/epics.md#Epic 11 — Form System Improvements & Employee Directory]
- [Source: prisma/schema.prisma:470-497 — Form and FormTemplateOrder models]
- [Source: src/server/api/routers/form-template.ts — router pattern reference (transactions, logAction, adminProcedure)]
- [Source: src/server/api/routers/form-template.test.ts:1-53 — test pattern reference (makeCtx, CUID constants)]
- [Source: src/components/admin/TemplatesTab.tsx — UI pattern reference (Sheet, Table, per-row pending state)]
- [Source: src/components/admin/TemplatesTab.test.tsx — component test pattern reference]
- [Source: src/components/admin/FormulaireTab.tsx:1-10 — current stub to replace]
- [Source: src/components/admin/TemplatePreview.tsx — reused in FormEditor right panel]
- [Source: src/app/(app)/admin/formulaires/templates/[id]/page.tsx — Next.js 15 params pattern]
- [Source: src/server/api/root.ts:1-58 — root router (add form: formRouter)]
- [Source: src/lib/audit/logger.ts — logAction signature]
- [Source: docs/planning-artifacts/architecture.md#tRPC Procedure Protection — adminProcedure for all form procedures]
- [Source: docs/implementation-artifacts/11-1-rename-restructure-admin-form-page.md — Story 11.1 learnings]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

None.

### Completion Notes List

- `form.ts` router: all 9 procedures implemented with tenant scoping, adminProcedure guards, Zod validation, audit logging, and `$transaction` for atomic ops.
- `FormEditor.tsx`: split-panel layout with left template list (reorder/remove) and right live preview via `TemplatePreview`. All `any` casts replaced with proper `TemplateOrder` derived type.
- `FormulaireTab.tsx`: full replacement of stub with table listing, Sheet create form, duplicate/activate/delete mutations with per-row pending state and `InlineConfirm`.
- `/admin/formulaires/[id]/page.tsx`: Next.js 15 Server Component with `await params`.
- `root.ts`: `form: formRouter` registered.
- Code review fixes applied: `vi.hoisted()` pattern for test mock variables, `ctx as never` cast on `appRouter.createCaller()`, `$transaction(array)` assertion corrected, CUID length corrected (30→28 chars), `any` types eliminated from FormEditor.

### File List

- `src/server/api/routers/form.ts` ← new
- `src/server/api/routers/form.test.ts` ← new
- `src/app/(app)/admin/formulaires/[id]/page.tsx` ← new
- `src/components/admin/FormEditor.tsx` ← new
- `src/components/admin/FormEditor.test.tsx` ← new
- `src/components/admin/FormulaireTab.tsx` ← modified (full replacement)
- `src/components/admin/FormulaireTab.test.tsx` ← new
- `src/server/api/root.ts` ← modified (added form: formRouter)
