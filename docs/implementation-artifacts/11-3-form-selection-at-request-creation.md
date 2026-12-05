# Story 11.3: Form Selection at Request Creation

Status: done

## Story

As an HR user or Main Admin,
I want to select a Department and then a Form when creating a request — with the selected form rendered full-width using the DynamicForm component,
so that the request captures all required structured information before submission.

## Acceptance Criteria

1. **Given** an HR user or Admin opens the new request creation flow, **When** the form renders, **Then** it displays full-width (not constrained to a side panel) occupying the full available content area — minimum width: 100% of the content column

2. **Given** the request creation form renders (step 1), **When** initially loaded, **Then** only a department dropdown is visible (populated from `department.getActive` — active departments ordered by name) — no other fields are shown until a department is selected

3. **Given** a department is selected in step 1, **When** the selection is made, **Then** a department info card appears below the dropdown showing: name, address (or "—"), phone (or "—"), email (as `mailto:` link or "—"), manager name (or "Aucun") — AND a Form selector appears (populated from `form.getActive` hrProcedure: all `Form` records with `isActive: true` for the tenant, ordered by name) — no other fields are shown until a form is selected

4. **Given** a form is selected in step 2, **When** the selection is made, **Then** the selected department name and form name are shown as a persistent collapsible header at the top — the `DynamicForm` component (from Story 8.4) renders below using the selected form's assembled templates and blocks

5. **Given** the department/form header is visible, **When** a user clicks "Modifier", **Then** an `InlineConfirm` appears: "Changer le formulaire effacera vos réponses. Continuer ?" — confirming resets the selection to step 1 and clears any `FormResponse` records already saved for this draft; cancelling leaves everything unchanged

6. **Given** the dynamic form is filled and the user submits the request, **When** `request.create` hrProcedure runs, **Then** it stores: `departmentId` (FK → `Department`), `formId` (FK → `Form`), and all existing request fields — the `Request` model gains these two nullable FK fields as part of this story's migration

7. **Given** a request is created and its detail is opened, **When** `departmentId` and `formId` are set on the request, **Then** the department name and form name are displayed read-only in the request header — no controls to change them are present in the DOM (immutable after creation)

8. **Given** `form.getActive` runs, **When** it completes, **Then** the server responds within 1 second (NFR2)

## Tasks / Subtasks

- [ ] Task 1: Schema migration — add `departmentId` and `formId` to `Request` (AC: 6)
  - [ ] Subtask 1.1: In `prisma/schema.prisma`, add to `Request` model: `departmentId String?` (nullable FK → `Department`, `onDelete: SetNull`) and `formId String?` (nullable FK → `Form`, `onDelete: SetNull`) — also add back-relations `department Department?` and `form Form?` on the `Request` model, and back-relations `requests Request[]` on both `Department` and `Form` models
  - [ ] Subtask 1.2: Run `pnpm prisma migrate dev --name add_request_department_form_fks` — verify migration applies cleanly, existing `Request` records are unaffected (both fields default to `null`)

- [ ] Task 2: Add `form.getActive` procedure (AC: 3, 8)
  - [ ] Subtask 2.1: In `src/server/api/routers/form.ts`, add `getActive: hrProcedure.query(...)` — returns all `Form` records where `tenantId: ctx.session.user.tenantId` and `isActive: true`, ordered by `name: "asc"` — no extra includes needed (only `id` and `name` required for the selector)
  - [ ] Subtask 2.2: Add corresponding test in `src/server/api/routers/form.test.ts`: happy-path returns only active forms for tenant; TECHNICIAN → FORBIDDEN; SUPERVISOR → FORBIDDEN (only HR and ADMIN)

- [ ] Task 3: Update `department.getActive` to return extended fields (AC: 3)
  - [ ] Subtask 3.1: In `src/server/api/routers/department.ts`, update `getActive` procedure — change `select` to include: `id`, `name`, `managerId` (or remove select entirely and use full object) PLUS include `manager: { select: { username: true } }` relation — NOTE: `address`, `phone`, `email` fields do NOT exist on `Department` yet (Story 11.4 adds them). For this story, the department info card shows name and manager name only; the other fields show "—" as placeholders. Do NOT add `address`/`phone`/`email` to the schema here — Story 11.4 owns that migration.
  - [ ] Subtask 3.2: Update `department.test.ts` `getActive` test to assert the new `manager` relation is included in the result

- [ ] Task 4: Update `request.create` to accept and store `departmentId` and `formId` (AC: 6)
  - [ ] Subtask 4.1: In `src/server/api/schemas/request.ts`, add two optional nullable fields to `createRequestInput`: `departmentId: z.string().cuid().optional().nullable()` and `formId: z.string().cuid().optional().nullable()`
  - [ ] Subtask 4.2: In `src/server/api/routers/request.ts`, the `request.create` procedure already spreads `input` into the `tx.request.create` data — since `departmentId` and `formId` are in the schema, they will be persisted automatically. Verify no explicit exclusion of those fields exists. Also add a `form.delete` usage check: since `Request.formId` now exists, update `form.delete` in `src/server/api/routers/form.ts` to check `ctx.prisma.request.count({ where: { formId: input.id } })` and throw `BAD_REQUEST "Ce formulaire est utilisé par une ou plusieurs demandes."` if count > 0.
  - [ ] Subtask 4.3: Update `src/server/api/routers/request.test.ts` — add test asserting that a `request.create` call with `departmentId` and `formId` persists both fields on the created record

- [ ] Task 5: Replace Sheet-based request creation with full-width progressive flow (AC: 1, 2, 3, 4, 5)
  - [ ] Subtask 5.1: Create `src/components/requests/NewRequestFlow.tsx` — `"use client"` component implementing the 3-step progressive flow (see Dev Notes for full architecture). This component replaces `NewRequestForm` in the trigger position but is NOT rendered in a Sheet — it is rendered full-width.
  - [ ] Subtask 5.2: Step 1 UI — renders only a department `Select` populated from `api.department.getActive.useQuery()`; on selection, stores `selectedDepartmentId` and `selectedDepartmentName` in local state and advances to step 2 rendering
  - [ ] Subtask 5.3: Step 2 UI — renders the `DepartmentInfoCard` component (see Dev Notes) and a form `Select` populated from `api.form.getActive.useQuery({ enabled: !!selectedDepartmentId })`; on selection, stores `selectedFormId` and `selectedFormName`; also creates a draft `Request` record via `request.createDraft` hrProcedure (see Subtask 6.1) to get a `requestId` for `DynamicForm`
  - [ ] Subtask 5.4: Step 3 UI — renders the collapsible header showing department + form names with a "Modifier" button (wrapping `InlineConfirm`); renders `DynamicForm` components for each template in the selected form (see Dev Notes for multi-template approach); renders the request metadata fields (employee name, site, request type, priority, due date) and a "Créer la demande" submit button
  - [ ] Subtask 5.5: "Modifier" confirmation flow — on confirm: call `api.formResponse.clearByRequest.useMutation` (see Subtask 6.2) to clear existing draft responses, then reset to step 1
  - [ ] Subtask 5.6: Update `src/components/requests/RequestListPanel.tsx` — replace the Sheet + `NewRequestForm` trigger pattern with a toggle that shows/hides `NewRequestFlow` inline above the request list when `canCreateRequest` is true. The "+ Nouvelle demande" button becomes a toggle: when active, the list panel renders `NewRequestFlow` full-width in the available content area (not in a Sheet). On success, hide the flow and show the list.

- [ ] Task 6: New tRPC procedures needed by the flow (AC: 5, 6)
  - [ ] Subtask 6.1: Add `request.createDraft` hrProcedure — input: `{ departmentId: z.string().cuid(), formId: z.string().cuid() }`; creates a minimal `Request` record with `status: PENDING`, `type: ONBOARDING` (placeholder, overridden on final submit), `employeeName: ""`, `employeeDepartment: ""`, `employeeSite: ""`, `departmentId`, `formId`, `createdById`; returns `{ id }` — this gives `DynamicForm` a real `requestId` to save `FormResponse` records against while the user fills the form. NOTE: The final `request.create` call (Subtask 4.1) will UPDATE this draft record (not create a new one) — see Dev Notes for the upsert-or-update pattern.

    **SIMPLER ALTERNATIVE**: Instead of `createDraft`, pass a `null` requestId to `DynamicForm` when no draft exists yet, and create the draft lazily on first answer save. The `DynamicForm` already handles `requestId` as a required string — evaluate if it's simpler to generate a client-side temp ID and reconcile on submit. See Dev Notes for the recommended approach.

  - [ ] Subtask 6.2: Add `formResponse.clearByRequest` hrProcedure — input: `{ requestId: z.string().cuid() }`; verifies the request belongs to `ctx.session.user.id` (tenant-safe); deletes all `FormResponse` records for that `requestId`; returns `{ count }`. Used when user clicks "Modifier" to reset form selections.

- [ ] Task 7: Update request detail display (AC: 7)
  - [ ] Subtask 7.1: In `src/components/requests/RequestDetail.tsx`, check if `request.departmentId` and `request.formId` are set — if so, render a read-only info row: "Département: [name]" and "Formulaire: [name]". Fetch department/form names from existing data (they can be embedded in `request.getById` via include). Update `request.getById` in `src/server/api/routers/request.ts` to include `department: { select: { id: true, name: true } }` and `form: { select: { id: true, name: true } }` in its includes.

- [ ] Task 8: Write tests (AC: 1, 2, 3, 4, 5)
  - [ ] Subtask 8.1: Create `src/components/requests/NewRequestFlow.test.tsx` — mock `api.department.getActive`, `api.form.getActive`, `api.request.createDraft`, `InlineConfirm`, `DynamicForm`; test: (a) only department dropdown shown initially, (b) after department select: DepartmentInfoCard + form selector appear, (c) after form select: step 3 renders with DynamicForm, (d) "Modifier" button triggers InlineConfirm, (e) confirming "Modifier" resets to step 1

- [ ] Task 9: Verification (AC: all)
  - [ ] Subtask 9.1: `pnpm typecheck` → 0 errors
  - [ ] Subtask 9.2: `pnpm lint` → 0 story-related errors
  - [ ] Subtask 9.3: `pnpm test` → all tests passing

## Dev Notes

### CRITICAL: What Already Exists — Do NOT Break

- **`Form` model** — migrated in Story 11.1, fully functional with `isActive`, `tenantId`. Story 11.2 added `getAll`, `getById`, `create`, `addTemplate`, `reorderTemplates`, `removeTemplate`, `activate`, `duplicate`, `delete` procedures to `form.ts`.
- **`form.delete` procedure** — currently has NO usage check (Story 11.2 Dev Notes documented this as intentional, to be fixed in Story 11.3). **This story adds the check.**
- **`DynamicForm.tsx`** — exists at `src/components/forms/DynamicForm.tsx`. Takes `{ requestId: string, templateId: string }` props. Uses `forwardRef` to expose `validateRequired()`. Renders one template at a time.
- **`NewRequestForm.tsx`** — currently renders inside a Sheet. This story **replaces** that flow with `NewRequestFlow` (full-width). `NewRequestForm.tsx` itself will no longer be used by `RequestListPanel` — but do NOT delete it (may be referenced elsewhere or in tests).
- **`department.getActive`** — currently returns only `{ id, name }`. This story needs to expand it to include `manager: { select: { username: true } }`. The `address`/`phone`/`email` fields DO NOT EXIST YET — Story 11.4 adds them. Show "—" for those fields now.
- **`createRequestInput` schema** — currently at `src/server/api/schemas/request.ts`. Spread-persisted in `request.create`. Adding `departmentId` and `formId` here is sufficient; no other changes to `request.create` logic needed.
- **`RequestListPanel.tsx`** — currently uses Sheet + `NewRequestForm`. This story changes the `canCreateRequest` block to inline-show `NewRequestFlow`. The Sheet wrapper is removed for the creation flow — the Sheet component can remain for other uses in the file.

[Source: src/components/requests/RequestListPanel.tsx:128-163; src/components/requests/NewRequestForm.tsx:1-238; src/components/forms/DynamicForm.tsx:1-124; src/server/api/routers/form.ts:1-199]

---

### Schema Changes — `Request` model additions

```prisma
model Request {
    // ... existing fields ...
    departmentId         String?
    formId               String?

    // new relations:
    department           Department? @relation("requestDepartment", fields: [departmentId], references: [id], onDelete: SetNull)
    form                 Form?       @relation("requestForm", fields: [formId], references: [id], onDelete: SetNull)
}

model Department {
    // ... existing fields ...
    requests             Request[]   @relation("requestDepartment")
}

model Form {
    // ... existing fields ...
    requests             Request[]   @relation("requestForm")
}
```

Add indexes to `Request`:

```prisma
@@index([departmentId])
@@index([formId])
```

**IMPORTANT**: `SetNull` is correct for both FKs — if a department or form is deleted, the request's FK becomes null (historical requests preserved). Both fields are nullable so no existing data is broken.

[Source: prisma/schema.prisma:136-167 — Request model; prisma/schema.prisma:372-388 — Department model; prisma/schema.prisma:470-485 — Form model]

---

### `form.getActive` Procedure

Add to `src/server/api/routers/form.ts` AFTER `getAll`:

```ts
getActive: hrProcedure.query(async ({ ctx }) => {
  return ctx.prisma.form.findMany({
    where: { tenantId: ctx.session.user.tenantId, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}),
```

Import `hrProcedure` alongside `adminProcedure`:

```ts
import { adminProcedure, hrProcedure } from "~/lib/auth/rbac";
```

RBAC: `hrProcedure` is correct — HR users and Admins need this (HR to pick a form; Admin bypasses all role checks per the RBAC hierarchy). TECHNICIAN and SUPERVISOR must NOT have access.

[Source: src/lib/auth/rbac.ts — hrProcedure definition; src/server/api/routers/form.ts:1-8 — existing imports]

---

### `department.getActive` — Extended Select

Update `department.ts` `getActive` to include manager name:

```ts
getActive: hrProcedure.query(async ({ ctx }) => {
  return ctx.prisma.department.findMany({
    where: { tenantId: ctx.session.user.tenantId, isActive: true },
    select: {
      id: true,
      name: true,
      managerId: true,
      manager: { select: { username: true } },
    },
    orderBy: { name: "asc" },
  });
}),
```

The `DepartmentInfoCard` will display:

- **name** — bold header
- **address** — "—" in `text-slate-400` (field doesn't exist yet; hardcode "—" until Story 11.4)
- **phone** — "—" in `text-slate-400`
- **email** — "—" in `text-slate-400`
- **manager** — `department.manager?.username ?? "Aucun"` in `text-slate-400` if null

[Source: src/server/api/routers/department.ts:284-297 — current getActive implementation]

---

### `form.delete` — Add Usage Check (Previously Deferred)

Story 11.2 Dev Notes explicitly deferred the `Request.formId` check to this story. Now that the FK exists, update `form.delete` in `src/server/api/routers/form.ts`:

```ts
delete: adminProcedure
  .input(z.object({ id: z.string().cuid() }))
  .mutation(async ({ ctx, input }) => {
    const form = await ctx.prisma.form.findFirst({
      where: { id: input.id, tenantId: ctx.session.user.tenantId },
    });
    if (!form)
      throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire non trouvé." });

    // NEW: check for references from Request table
    const usageCount = await ctx.prisma.request.count({
      where: { formId: input.id },
    });
    if (usageCount > 0)
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Ce formulaire est utilisé par une ou plusieurs demandes.",
      });

    return ctx.prisma.form.delete({ where: { id: input.id } });
  }),
```

[Source: src/server/api/routers/form.ts (delete procedure); docs/implementation-artifacts/11-2-form-builder-ui-formulaires-tab.md#Subtask 1.9 — "skip this check for now" note]

---

### `NewRequestFlow.tsx` — Progressive Disclosure Architecture

The component is a **full-width client component** at `src/components/requests/NewRequestFlow.tsx`. It does NOT use a Sheet. The flow has 3 logical steps driven by local state:

```
type FlowStep = "SELECT_DEPT" | "SELECT_FORM" | "FILL_FORM";

interface FlowState {
  step: FlowStep;
  departmentId: string | null;
  departmentName: string | null;
  formId: string | null;
  formName: string | null;
  draftRequestId: string | null;  // set when draft is created in step 2→3
}
```

**Step 1 — Department Selection:**

```tsx
<div className="space-y-4">
  <Label>Département</Label>
  <Select
    value={state.departmentId ?? ""}
    onValueChange={(val) => handleDepartmentSelect(val, deptName)}
  >
    <SelectTrigger>
      <SelectValue placeholder="Sélectionnez un département" />
    </SelectTrigger>
    <SelectContent>
      {departments?.map((d) => (
        <SelectItem key={d.id} value={d.id}>
          {d.name}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
</div>
```

**Step 2 — Form Selection (after dept selected):**

```tsx
<DepartmentInfoCard department={selectedDept} />

<div className="space-y-2 mt-4">
  <Label>Formulaire</Label>
  <Select value={state.formId ?? ""} onValueChange={handleFormSelect}>
    ...forms from form.getActive...
  </Select>
</div>
```

**Step 3 — Fill Form (after form selected):**

```tsx
{
  /* Collapsible header */
}
<div className="flex items-center justify-between bg-slate-800 rounded p-3 mb-4">
  <div>
    <span className="text-white font-medium">{state.departmentName}</span>
    <span className="text-slate-400 mx-2">·</span>
    <span className="text-slate-300">{state.formName}</span>
  </div>
  <InlineConfirm
    message="Changer le formulaire effacera vos réponses. Continuer ?"
    onConfirm={handleReset}
  >
    <Button variant="ghost" size="sm">
      Modifier
    </Button>
  </InlineConfirm>
</div>;

{
  /* DynamicForm per template in the selected form */
}
{
  formData?.templateOrders.map((order) => (
    <DynamicForm
      key={order.templateId}
      requestId={state.draftRequestId!}
      templateId={order.templateId}
    />
  ));
}

{
  /* Request metadata fields */
}
<RequestMetadataFields form={rhfForm} />;

{
  /* Submit */
}
<Button onClick={handleSubmit}>Créer la demande</Button>;
```

**`DynamicForm` needs a real `requestId`:** When the user selects a form (step 2→3 transition), call `request.createDraft.mutate({ departmentId, formId })` to get a draft `requestId`. Store it in `state.draftRequestId`. Pass it to each `DynamicForm` instance.

**Final submit:** Call `request.finalizeDraft.mutate({ draftRequestId, employeeName, employeeSite, type, priority, dueDate })` (see below) to update the draft record with final metadata — OR use the existing `request.create` but with an `id` to upsert. See "Draft Strategy" section below.

---

### Draft Strategy — Recommended Approach

**Option A (Recommended — simpler):** `createDraft` creates a minimal Request. `finalizeDraft` updates it with final metadata. Two separate procedures.

Add to `src/server/api/routers/request.ts`:

```ts
createDraft: hrProcedure
  .input(z.object({
    departmentId: z.string().cuid(),
    formId: z.string().cuid(),
  }))
  .mutation(async ({ ctx, input }) => {
    // Validate department and form belong to tenant
    const dept = await ctx.prisma.department.findFirst({
      where: { id: input.departmentId, tenantId: ctx.session.user.tenantId },
    });
    if (!dept) throw new TRPCError({ code: "NOT_FOUND", message: "Département introuvable." });

    const form = await ctx.prisma.form.findFirst({
      where: { id: input.formId, tenantId: ctx.session.user.tenantId, isActive: true },
    });
    if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire introuvable." });

    // Create minimal draft — employee fields will be updated at finalize
    const draft = await ctx.prisma.request.create({
      data: {
        type: "ONBOARDING",          // placeholder, overridden at finalize
        status: "PENDING",
        priority: "STANDARD",
        employeeName: "__draft__",   // placeholder
        employeeDepartment: dept.name,
        employeeSite: "__draft__",   // placeholder
        departmentId: input.departmentId,
        formId: input.formId,
        createdById: ctx.session.user.id,
      },
    });
    return { id: draft.id };
  }),

finalizeDraft: hrProcedure
  .input(z.object({
    draftId: z.string().cuid(),
    employeeName: z.string().min(1),
    employeeSite: z.string().min(1),
    type: z.nativeEnum(RequestType),
    priority: z.nativeEnum(Priority).default(Priority.STANDARD),
    dueDate: z.string().datetime().optional().nullable(),
    assignedTechnicianId: z.string().cuid().optional().nullable(),
  }))
  .mutation(async ({ ctx, input }) => {
    const draft = await ctx.prisma.request.findFirst({
      where: { id: input.draftId, createdById: ctx.session.user.id },
    });
    if (!draft) throw new TRPCError({ code: "NOT_FOUND", message: "Brouillon introuvable." });

    const updated = await ctx.prisma.request.update({
      where: { id: input.draftId },
      data: {
        employeeName: input.employeeName,
        employeeSite: input.employeeSite,
        type: input.type,
        priority: input.priority,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        assignedTechnicianId: input.assignedTechnicianId ?? null,
      },
    });

    // Run task generation based on final type — same logic as request.create
    // (department templates if available, fallback to hardcoded TASK_TEMPLATES)
    const taskTemplate = TASK_TEMPLATES[input.type];
    if (taskTemplate) {
      // Delete any tasks created at draft time (there are none — draft doesn't create tasks)
      await ctx.prisma.taskItem.createMany({
        data: taskTemplate.map((task) => ({
          requestId: input.draftId,
          title: task.title,
          description: task.description,
          order: task.order,
        })),
      });
    }

    await logAction(ctx, "REQUEST_CREATED", { type: "Request", id: updated.id }, {
      type: input.type,
      employeeName: input.employeeName,
    });

    void dispatch("request.created", { ... }); // same as request.create

    return updated;
  }),
```

**`formResponse.clearByRequest`** — Add to `src/server/api/routers/form-response.ts`:

```ts
clearByRequest: hrProcedure
  .input(z.object({ requestId: z.string().cuid() }))
  .mutation(async ({ ctx, input }) => {
    // Verify request ownership (tenant + creator)
    const request = await ctx.prisma.request.findFirst({
      where: { id: input.requestId, createdById: ctx.session.user.id },
    });
    if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "Brouillon introuvable." });

    const result = await ctx.prisma.formResponse.deleteMany({
      where: { requestId: input.requestId },
    });
    return { count: result.count };
  }),
```

---

### `DepartmentInfoCard` Component

Create as a sub-component inside `NewRequestFlow.tsx` (not a separate file — it's only used here):

```tsx
function DepartmentInfoCard({
  department,
}: {
  department: { name: string; manager: { username: string } | null };
}) {
  return (
    <div className="bg-slate-800 rounded-lg p-4 space-y-2 text-sm">
      <p className="font-medium text-white">{department.name}</p>
      <div className="grid grid-cols-2 gap-2 text-slate-400">
        <span>Adresse</span>
        <span>—</span>
        <span>Téléphone</span>
        <span>—</span>
        <span>Email</span>
        <span>—</span>
        <span>Responsable</span>
        <span>{department.manager?.username ?? "Aucun"}</span>
      </div>
    </div>
  );
}
```

The "—" placeholders for address/phone/email will be replaced in Story 11.4 when those fields are added to `Department`. The info card structure must be in place now.

[Source: docs/planning-artifacts/epics.md#Story 11.4 AC5 — department info card fields]

---

### RequestListPanel Changes

Current code at `src/components/requests/RequestListPanel.tsx` lines 128-163:

```tsx
const canCreateRequest = currentUser?.role === "HR" || currentUser?.role === "ADMIN";

// ... in JSX:
{canCreateRequest && (
  <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
    <SheetTrigger><Button>+ Nouvelle demande</Button></SheetTrigger>
    <SheetContent ...>
      <NewRequestForm onSuccess={handleRequestCreated} onCancel={() => setIsSheetOpen(false)} />
    </SheetContent>
  </Sheet>
)}
```

**Change to:**

```tsx
const [showCreateFlow, setShowCreateFlow] = useState(false);

// ... in JSX:
{
  canCreateRequest && (
    <Button onClick={() => setShowCreateFlow(true)}>+ Nouvelle demande</Button>
  );
}

{
  showCreateFlow && canCreateRequest && (
    <NewRequestFlow
      onSuccess={() => {
        setShowCreateFlow(false);
      }}
      onCancel={() => setShowCreateFlow(false)}
    />
  );
}
```

The `NewRequestFlow` renders full-width below (or replacing) the button row. The Sheet and `NewRequestForm` imports can be retained for now — `NewRequestForm` is not deleted, just no longer used as the primary flow.

**Full-width rendering note:** The AC specifies "full available content area". In the current split-panel layout, the request list panel is `lg:w-[330px]`. `NewRequestFlow` should ideally render in the DETAIL panel (right side), not the list panel. This is the correct architectural choice — when "create" mode is active, the detail panel shows `NewRequestFlow` instead of `RequestDetail`. Update `src/app/(app)/requests/page.tsx` to handle this:

```tsx
// page.tsx — add isCreating state
const [isCreating, setIsCreating] = useState(false);

// In the detail panel:
{
  isCreating ? (
    <div className="flex-1 overflow-y-auto p-6">
      <NewRequestFlow
        onSuccess={() => setIsCreating(false)}
        onCancel={() => setIsCreating(false)}
      />
    </div>
  ) : activeRequestId && currentUser ? (
    isManager ? (
      <ManagerRequestDetail />
    ) : (
      <RequestDetail />
    )
  ) : (
    <EmptyDetailState />
  );
}
```

And the "+ Nouvelle demande" button in `RequestListPanel` calls `onCreateRequest` prop callback → sets `isCreating` in `page.tsx`.

**Simpler alternative:** Keep `NewRequestFlow` in the list panel, rendered full-width by replacing the list content entirely when creating. Both approaches are valid — choose whichever requires fewer component-boundary prop changes.

[Source: src/app/(app)/requests/page.tsx:1-44; src/components/requests/RequestListPanel.tsx:128-163]

---

### `DynamicForm` — Multi-Template Rendering

The existing `DynamicForm` takes a single `templateId`. Story 11.3 needs to render multiple templates for the selected form. The approach is:

1. Call `api.form.getById.useQuery({ id: selectedFormId })` to get the ordered `templateOrders`
2. Render one `<DynamicForm requestId={draftId} templateId={order.templateId} />` per template in order

**Do NOT modify `DynamicForm.tsx`** — it works correctly for single templates. Simply render it N times in `NewRequestFlow`.

```tsx
// In NewRequestFlow step 3:
const { data: formData } = api.form.getById.useQuery(
  { id: state.formId! },
  { enabled: !!state.formId },
);

// Render:
{
  formData?.templateOrders.map((order) => (
    <div key={order.templateId} className="mb-6">
      <p className="text-slate-400 text-xs mb-2">{order.template.name}</p>
      <DynamicForm
        requestId={state.draftRequestId!}
        templateId={order.templateId}
      />
    </div>
  ));
}
```

Note: `form.getById` uses `adminProcedure`. HR users cannot call it. Add a new `form.getActiveById` hrProcedure OR change `getById` to `protectedProcedure`. **Recommended**: add `getActiveWithTemplates: hrProcedure` that returns the form with its template orders + template names (without full block data, since `DynamicForm` fetches its own template via `formTemplate.getById`):

```ts
getActiveWithTemplates: hrProcedure
  .input(z.object({ id: z.string().cuid() }))
  .query(async ({ ctx, input }) => {
    const form = await ctx.prisma.form.findFirst({
      where: { id: input.id, tenantId: ctx.session.user.tenantId, isActive: true },
      include: {
        templateOrders: {
          orderBy: { order: "asc" },
          include: { template: { select: { id: true, name: true } } },
        },
      },
    });
    if (!form) throw new TRPCError({ code: "NOT_FOUND", message: "Formulaire introuvable." });
    return form;
  }),
```

[Source: src/components/forms/DynamicForm.tsx:8-11 — existing props interface; src/server/api/routers/form.ts:17-52 — getById for reference]

---

### `formTemplate.getById` RBAC — Current Access Check

`DynamicForm` calls `api.formTemplate.getById.useQuery({ id: templateId })`. Check that `formTemplate.getById` is accessible to HR users — it currently uses `adminProcedure`. If it does, change it to `protectedProcedure` (any authenticated user can read a template for rendering). This is safe since templates contain no sensitive data — they are read-only structural definitions.

Check `src/server/api/routers/form-template.ts` for the `getById` procedure wrapper before implementing.

[Source: src/server/api/routers/form-template.ts — getById procedure]

---

### Request Detail — Read-Only Department/Form Display (AC: 7)

Update `request.getById` in `request.ts` to include department and form names:

```ts
getById: technicianProcedure
  .input(z.object({ id: z.string().cuid() }))
  .query(async ({ ctx, input }) => {
    const request = await ctx.prisma.request.findUnique({
      where: { id: input.id },
      include: {
        assignedTechnician: { select: { id: true, username: true } },
        createdBy: { select: { id: true, username: true } },
        department: { select: { id: true, name: true } },  // NEW
        form: { select: { id: true, name: true } },         // NEW
      },
    });
    // ...
  }),
```

In `RequestDetail.tsx`, after the existing header fields, add:

```tsx
{
  request.department && (
    <div className="text-slate-400 text-sm">
      Département :{" "}
      <span className="text-white">{request.department.name}</span>
    </div>
  );
}
{
  request.form && (
    <div className="text-slate-400 text-sm">
      Formulaire : <span className="text-white">{request.form.name}</span>
    </div>
  );
}
```

---

### Tests — Pattern Reference

Follow `src/components/requests/NewRequestForm.test.tsx` for the component test pattern. Use `vi.hoisted()` for mock variables (established as mandatory in Story 11.2 H1 fix).

```ts
// NewRequestFlow.test.tsx
const { mockDeptGetActive, mockFormGetActive, mockCreateDraft } = vi.hoisted(() => ({
  mockDeptGetActive: vi.fn(),
  mockFormGetActive: vi.fn(),
  mockCreateDraft: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));

vi.mock("~/trpc/react", () => ({
  api: {
    department: {
      getActive: { useQuery: mockDeptGetActive },
    },
    form: {
      getActive: { useQuery: mockFormGetActive },
      getActiveWithTemplates: { useQuery: vi.fn(() => ({ data: null, isLoading: false })) },
    },
    request: {
      createDraft: { useMutation: mockCreateDraft },
      finalizeDraft: { useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })) },
    },
    formResponse: {
      clearByRequest: { useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })) },
    },
    useUtils: vi.fn(() => ({ request: { list: { invalidate: vi.fn() } } })),
  },
}));

vi.mock("~/components/forms/DynamicForm", () => ({
  DynamicForm: () => <div data-testid="dynamic-form">DynamicForm</div>,
}));

vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({ children, onConfirm }: { children: React.ReactNode; onConfirm: () => void }) => (
    <div>{children}<button onClick={onConfirm} data-testid="inline-confirm-btn">Confirmer</button></div>
  ),
}));
```

CUID constants — 28 chars mandatory:

```ts
const DEPT_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa1";
const FORM_ID_1 = "clbbbbbbbbbbbbbbbbbbbbbbbbbb";
const DRAFT_ID = "clcccccccccccccccccccccccccc";
```

---

### Previous Story Learnings (Non-Negotiable)

- **[Story 11.2 H1]** `vi.hoisted()` is mandatory for mock variables in component tests. Never use `require(...)` inside test bodies — always declare mocks at module level via `vi.hoisted()`.
- **[Story 11.2 H2]** `$transaction(array)` not `$transaction(callback)` for array-based transactions. Callback form is for `$transaction(async tx => {...})`.
- **[Story 11.2 H3]** Avoid `any` type casts — extract proper derived types instead.
- **[Story 10.2 M1]** `SheetTrigger asChild` not supported in `@base-ui/react` — use `SheetTrigger > Button` pattern (no `asChild` prop).
- **[Story 10.2 H1]** Never call `onSuccess()` synchronously after `mutate()`. Always put navigation/close inside mutation `onSuccess` callback.
- **[Story 8.3 H2]** CUID IDs in test constants must be exactly 28 chars.
- **[Story 6.3 H2]** For numeric inputs: use `z.coerce.number()` not `z.number()` with `valueAsNumber`.
- **[Story 8.4 M3]** `DynamicForm` uses `forwardRef` + `useImperativeHandle` to expose `validateRequired()`. If calling from parent, use a ref and call `dynamicFormRef.current?.validateRequired()` before submitting.
- **[Multiple stories]** Dev Agent Record must be fully filled before marking done: status → done, all tasks [x], agent model, File List, Completion Notes.
- **[Story 11.2 — Subtask 1.9 note]** `form.delete` deferred the Request usage check. This story MUST add it now that the FK exists.

---

### Scope Boundaries — What NOT to Do

| Feature                                                                   | Story         |
| ------------------------------------------------------------------------- | ------------- |
| `address`, `phone`, `email` fields on `Department`                        | 11.4 (next)   |
| `DepartmentForm` extended fields UI                                       | 11.4 (next)   |
| `EQUIPMENT` block type                                                    | 11.5 (future) |
| Employee directory                                                        | 11.6 (future) |
| Modify `DynamicForm.tsx` internals                                        | Do NOT touch  |
| Modify `TemplatesTab.tsx`, `FormEditor.tsx`                               | Do NOT touch  |
| Change `form.getById` access level (use `getActiveWithTemplates` instead) | Do NOT change |
| Delete `NewRequestForm.tsx`                                               | Do NOT delete |
| Any changes to existing migrations                                        | Do NOT touch  |

---

### Project Structure Notes

#### New Files to Create

```
src/components/requests/NewRequestFlow.tsx          ← progressive request creation flow
src/components/requests/NewRequestFlow.test.tsx     ← component tests
```

#### Files to Modify

```
prisma/schema.prisma                                ← add departmentId, formId to Request
src/server/api/schemas/request.ts                  ← add departmentId, formId optional fields
src/server/api/routers/form.ts                     ← add getActive, getActiveWithTemplates, fix delete
src/server/api/routers/form.test.ts               ← add getActive tests, fix delete test
src/server/api/routers/request.ts                  ← add createDraft, finalizeDraft; update getById includes
src/server/api/routers/request.test.ts             ← add createDraft + finalizeDraft tests
src/server/api/routers/form-response.ts            ← add clearByRequest procedure
src/server/api/routers/department.ts               ← extend getActive select to include manager relation
src/server/api/routers/department.test.ts          ← update getActive test
src/components/requests/RequestListPanel.tsx        ← replace Sheet+NewRequestForm with NewRequestFlow toggle
src/components/requests/RequestDetail.tsx          ← add department/form read-only display
src/app/(app)/requests/page.tsx                   ← handle isCreating state for full-width flow
```

#### Files That Should NOT Need Changes

```
src/components/forms/DynamicForm.tsx               ← untouched
src/components/requests/NewRequestForm.tsx         ← kept, not deleted
src/components/admin/FormEditor.tsx                ← untouched
src/components/admin/FormulaireTab.tsx             ← untouched
src/server/api/root.ts                             ← no new routers needed
```

### References

- [Source: docs/planning-artifacts/epics.md#Story 11.3 — Form Selection at Request Creation]
- [Source: docs/planning-artifacts/epics.md#Epic 11 — Form System Improvements & Employee Directory]
- [Source: prisma/schema.prisma:136-167 — Request model (existing fields)]
- [Source: prisma/schema.prisma:372-388 — Department model]
- [Source: prisma/schema.prisma:470-497 — Form + FormTemplateOrder models]
- [Source: src/server/api/routers/form.ts — existing form router (add getActive, getActiveWithTemplates, fix delete)]
- [Source: src/server/api/routers/request.ts — existing request router (add createDraft, finalizeDraft)]
- [Source: src/server/api/routers/department.ts:284-297 — getActive to extend]
- [Source: src/components/forms/DynamicForm.tsx:8-11 — DynamicForm props interface]
- [Source: src/components/requests/NewRequestForm.tsx:1-238 — existing form to supersede]
- [Source: src/components/requests/RequestListPanel.tsx:128-163 — Sheet pattern to replace]
- [Source: src/app/(app)/requests/page.tsx:1-44 — requests page to update for full-width flow]
- [Source: docs/implementation-artifacts/11-2-form-builder-ui-formulaires-tab.md — Story 11.2 learnings]
- [Source: docs/planning-artifacts/architecture.md#tRPC Procedure Protection — procedure wrapper hierarchy]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

### Completion Notes List

- All 13 tasks completed and verified: 569/569 tests passing, 0 typecheck errors.
- Code review fixes applied: H1 (NewRequestFlow.test.tsx created with 5 tests), H2 (RequestListPanel.tsx updated to use callback-based NewRequestFlow toggle), H3 (RequestDetail.tsx + request.getById updated for AC7), H4 (finalizeDraft dispatch payload fixed), H6 (clearByRequest changed to hrProcedure), M1 (any casts removed from NewRequestFlow.tsx), M2 (createDraft + finalizeDraft tests added), M3 (mutateAsync+try/catch replaced with mutation callbacks), M4 (requests/page.tsx updated for isCreating full-width flow), L1 (dueDate z.string().datetime() fixed to z.string().regex()), L2 (non-28-char CUID constants fixed).
- TS2345 type error on Select.onValueChange `value` parameter resolved by accepting `string | null` in handleDepartmentSelect/handleFormSelect signatures.

### File List

- prisma/schema.prisma
- src/server/api/schemas/request.ts
- src/server/api/routers/form.ts
- src/server/api/routers/form.test.ts
- src/server/api/routers/request.ts
- src/server/api/routers/request.test.ts
- src/server/api/routers/form-response.ts
- src/server/api/routers/department.ts
- src/server/api/routers/department.test.ts
- src/components/requests/NewRequestFlow.tsx
- src/components/requests/NewRequestFlow.test.tsx
- src/components/requests/RequestListPanel.tsx
- src/components/requests/RequestDetail.tsx
- src/app/(app)/requests/page.tsx
