# Story 8.4: Dynamic Form Rendering & Response Saving

Status: done

## Story

As an IT Technician or Department Manager,
I want to fill the dynamic form associated with a request sequentially, with conditional blocks appearing automatically, and have each answer saved immediately,
so that I can capture all required information without page reloads or data loss.

## Acceptance Criteria

1. **Given** a request has an associated `FormTemplate`, **When** an IT Technician or Department Manager opens the request detail, **Then** the `DynamicForm` component renders the template's blocks in `order` ascending; blocks with an unmet `conditionBlockId/conditionValue` rule are not rendered in the DOM (not hidden with CSS)

2. **Given** the `DynamicForm` component renders a `QUESTION` block with `answerType: RADIO`, **When** displayed, **Then** a radio group renders with each option from `FormBlockQuestion.options`; selecting an option immediately evaluates all downstream conditional blocks and shows/hides them without page reload

3. **Given** the `DynamicForm` component renders a `QUESTION` block with `answerType: AUTOCOMPLETE_EMPLOYEE`, **When** the user types in the field, **Then** `user.searchEmployees` protectedProcedure runs with a debounced query (300ms) and returns matching `UserAccount` records for the tenant (name + code utilisateur); selecting a result saves the employee id in `FormResponse.value`

4. **Given** a user answers any block, **When** the field loses focus (or a radio/select value changes), **Then** `formResponse.save` protectedProcedure runs with `{ requestId, blockId, value }` — it upserts the `FormResponse` record (unique on `[requestId, blockId]`) and appends a `RequestActivityLog` entry `action: "BLOCK_ANSWERED"` with `blockId` and `metadata: { answerSummary }` via `logActivity`

5. **Given** `formResponse.save` is called, **When** it completes, **Then** the server responds within 1 second (NFR2) — a 12px inline spinner appears on the block while saving and disappears on completion; no full-page spinner

6. **Given** a `QUESTION` block has `isRequired: true` and the user attempts to submit or close, **When** validation runs client-side, **Then** an inline error appears below the block: "Ce champ est requis." — the form does not submit

7. **Given** a `TASK_SECTION` block renders, **When** displayed, **Then** the section shows the 4 columns (À faire / Fait / Configuré / Testé) with each `CatalogItem` from `FormBlockTaskSection.catalogItems` listed as a row; each cell contains a checkbox that calls `formResponse.saveTaskCell` protectedProcedure when toggled; the response value is stored as Json `{ [itemId]: { toDo: bool, done: bool, configured: bool, tested: bool } }`

8. **Given** a `SUB_TEMPLATE` block renders, **When** displayed, **Then** the referenced `FormTemplate` is fetched via `formTemplate.getById` and rendered inline as a nested `DynamicForm` — sub-template blocks are displayed with a visual indent and a "Sous-formulaire : [template name]" header

9. **Given** a user reopens a request form they partially filled, **When** the `DynamicForm` loads, **Then** existing `FormResponse` records for that `requestId` are pre-populated into all blocks — no answer is lost between sessions

## Tasks / Subtasks

- [x] Task 1: Add `user.searchEmployees` tRPC procedure (AC: 3)
  - [x] Subtask 1.1: Add `searchEmployees` to `src/server/api/routers/user.ts` as `protectedProcedure` — input: `z.object({ query: z.string().min(1).max(100) })`, returns matching `UserAccount` records scoped to `tenantId` filtered by `username` (contains, case-insensitive); returns `{ id, username, department }` only — no passwordHash leak
  - [x] Subtask 1.2: Write tests in `src/server/api/routers/user.test.ts` for `searchEmployees`: happy path (returns matching users with tenantId scope), TECHNICIAN access success (protectedProcedure), empty results (no match)

- [x] Task 2: Create `formResponse` tRPC router (AC: 4, 5, 7, 9)
  - [x] Subtask 2.1: Create `src/server/api/routers/form-response.ts` with `save` and `saveTaskCell` procedures (both `protectedProcedure`) and a `getByRequest` procedure — see Dev Notes for exact specs
  - [x] Subtask 2.2: Write tests in `src/server/api/routers/form-response.test.ts` — see test spec in Dev Notes
  - [x] Subtask 2.3: Register `formResponseRouter` in `src/server/api/root.ts`: `formResponse: formResponseRouter`

- [x] Task 3: Build `DynamicForm` component (AC: 1, 2, 3, 5, 6, 9)
  - [x] Subtask 3.1: Create `src/components/forms/DynamicForm.tsx` — `"use client"`, receives `{ requestId, templateId }` props; fetches template via `formTemplate.getById` and existing responses via `formResponse.getByRequest`; renders blocks in order with conditional visibility logic; pre-populates existing answers on mount — see Dev Notes for component spec
  - [x] Subtask 3.2: Create `src/components/forms/QuestionBlock.tsx` — handles all `QUESTION` answer types (RADIO, TEXT, AUTOCOMPLETE_EMPLOYEE, DROPDOWN, MULTISELECT, DATE); calls `formResponse.save` on blur/change; shows 12px inline spinner during save; shows inline validation error for required fields
  - [x] Subtask 3.3: Create `src/components/forms/TaskSectionBlock.tsx` — renders the 4-column task grid; each checkbox calls `formResponse.saveTaskCell`; pre-populates from existing `FormResponse.value` Json object
  - [x] Subtask 3.4: Write tests in `src/components/forms/DynamicForm.test.tsx` — see test spec in Dev Notes

- [x] Task 4: Verification (AC: all)
  - [x] Subtask 4.1: `pnpm typecheck` → 0 errors
  - [x] Subtask 4.2: `pnpm lint` → 0 story-file errors
  - [x] Subtask 4.3: `pnpm test` → all tests passing

## Dev Notes

### tRPC Procedure: `user.searchEmployees` — AC3

Add to `src/server/api/routers/user.ts`. Uses `protectedProcedure` (any authenticated user can search employees for autocomplete):

```ts
searchEmployees: protectedProcedure
  .input(z.object({ query: z.string().min(1).max(100) }))
  .query(async ({ ctx, input }) => {
    return ctx.prisma.userAccount.findMany({
      where: {
        tenantId: ctx.session.user.tenantId,
        isActive: true,
        username: { contains: input.query, mode: "insensitive" },
      },
      select: { id: true, username: true, department: true },
      orderBy: { username: "asc" },
      take: 10,
    });
  }),
```

**Critical:** use `select` to return only `{ id, username, department }` — never return `passwordHash`, `email`, or other sensitive fields.

---

### tRPC Router: `src/server/api/routers/form-response.ts`

Import pattern mirrors `form-template.ts`. All procedures use `protectedProcedure` — both technicians and managers interact with forms.

```ts
import { createTRPCRouter } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";
import { protectedProcedure } from "~/lib/auth/rbac";
import { logActivity } from "~/lib/activity/logger";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
```

#### `getByRequest` — AC9 (pre-population)

```ts
getByRequest: protectedProcedure
  .input(z.object({ requestId: z.string().cuid() }))
  .query(async ({ ctx, input }) => {
    // Verify request belongs to this tenant via createdBy.tenantId
    const request = await ctx.prisma.request.findFirst({
      where: {
        id: input.requestId,
        createdBy: { tenantId: ctx.session.user.tenantId },
      },
    });
    if (!request) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Demande non trouvée." });
    }

    return ctx.prisma.formResponse.findMany({
      where: { requestId: input.requestId },
      orderBy: { respondedAt: "asc" },
    });
  }),
```

Returns `{ id, requestId, blockId, respondedById, respondedAt, value }[]`. The `DynamicForm` component uses this to pre-populate all blocks.

#### `save` — AC4, 5 (answer any block)

Input:

```ts
z.object({
  requestId: z.string().cuid(),
  blockId: z.string().cuid(),
  value: z.unknown(), // Json — answer value varies by answerType
});
```

Logic:

1. Verify request belongs to tenant (same check as `getByRequest`)
2. Verify block belongs to a template (sanity check — `block.template.tenantId` is not needed here since templates are admin-created; just verify block exists)
3. Upsert `FormResponse` on `[requestId, blockId]`:
   ```ts
   await ctx.prisma.formResponse.upsert({
     where: {
       requestId_blockId: {
         requestId: input.requestId,
         blockId: input.blockId,
       },
     },
     create: {
       requestId: input.requestId,
       blockId: input.blockId,
       respondedById: ctx.session.user.id,
       value: input.value as Prisma.JsonObject,
     },
     update: {
       value: input.value as Prisma.JsonObject,
       respondedById: ctx.session.user.id,
       respondedAt: new Date(),
     },
   });
   ```
4. Build `answerSummary` for activity log — truncate `JSON.stringify(input.value)` to 100 chars
5. Call `logActivity(ctx, input.requestId, "BLOCK_ANSWERED", { blockId: input.blockId, metadata: { answerSummary } })`
6. Return the upserted `FormResponse`

**Important:** `value` must be cast to `Prisma.JsonObject` (not `as any`) when passing to Prisma — import `type { Prisma }` from `"@prisma/client"`.

#### `saveTaskCell` — AC7 (TASK_SECTION checkbox toggle)

Input:

```ts
z.object({
  requestId: z.string().cuid(),
  blockId: z.string().cuid(),
  itemId: z.string().cuid(),
  column: z.enum(["toDo", "done", "configured", "tested"]),
  checked: z.boolean(),
});
```

Logic:

1. Same tenant + request verification as `save`
2. Load existing `FormResponse` for `[requestId, blockId]` — value is a Json object `{ [itemId]: { toDo, done, configured, tested } }`
3. Merge the new cell value into the existing object:
   ```ts
   const existing = (response?.value ?? {}) as Record<
     string,
     Record<string, boolean>
   >;
   const itemState = existing[input.itemId] ?? {
     toDo: false,
     done: false,
     configured: false,
     tested: false,
   };
   itemState[input.column] = input.checked;
   existing[input.itemId] = itemState;
   ```
4. Upsert `FormResponse` with the merged value
5. Call `logActivity(ctx, input.requestId, "BLOCK_ANSWERED", { blockId: input.blockId, metadata: { answerSummary: `Task cell updated: ${input.itemId}.${input.column} = ${input.checked}` } })`
6. Return updated `FormResponse`

---

### tRPC Router Tests: `src/server/api/routers/form-response.test.ts`

Follow the exact pattern from `form-template.test.ts`. Use `protectedProcedure` — meaning TECHNICIAN, SUPERVISOR, ADMIN, HR, MANAGER should all succeed (not just ADMIN).

**Required test constants (28-char CUIDs):**

```ts
const TECH_ID = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const TENANT_ID = "clbbbbbbbbbbbbbbbbbbbbbbbbbb";
const REQUEST_ID = "clcccccccccccccccccccccccccc";
const BLOCK_ID = "cldddddddddddddddddddddddddd";
const ITEM_ID = "cleeeeeeeeeeeeeeeeeeeeeeeeee";
const RESPONSE_ID = "clfffffffffffffffffffffffffffg"; // WRONG — fix to 28 chars
```

**Critical:** All CUID constants must be exactly 28 characters. Pattern: `"cl"` + 26 lowercase alphanumeric chars. Count carefully.

Correct constants:

```ts
const TECH_ID = "claaaaaaaaaaaaaaaaaaaaaaaaaa"; // 28 ✓
const TENANT_ID = "clbbbbbbbbbbbbbbbbbbbbbbbbbb"; // 28 ✓
const REQUEST_ID = "clcccccccccccccccccccccccccc"; // 28 ✓
const BLOCK_ID = "cldddddddddddddddddddddddddd"; // 28 ✓
const ITEM_ID = "cleeeeeeeeeeeeeeeeeeeeeeeeee"; // 28 ✓
const RESPONSE_ID = "clgggggggggggggggggggggggggg"; // 28 ✓
```

**`makeCtx` helper:**

```ts
function makeCtx(role: string = "TECHNICIAN") {
  const mockPrisma = {
    request: { findFirst: vi.fn() },
    formResponse: { findMany: vi.fn(), upsert: vi.fn(), findFirst: vi.fn() },
    formBlock: { findFirst: vi.fn() },
    requestActivityLog: { create: vi.fn() },
  };
  return {
    prisma: mockPrisma as unknown as PrismaClient,
    session: {
      user: { id: TECH_ID, tenantId: TENANT_ID, role, isBackupAdmin: false },
    },
  };
}
```

**Mock `logActivity`** at the top of the file:

```ts
vi.mock("~/lib/activity/logger", () => ({
  logActivity: vi.fn().mockResolvedValue(undefined),
}));
```

**Minimum required test cases:**

| describe                    | test                                                           |
| --------------------------- | -------------------------------------------------------------- |
| `formResponse.getByRequest` | returns responses for request (tenant scoped)                  |
| `formResponse.getByRequest` | throws NOT_FOUND when request belongs to different tenant      |
| `formResponse.save`         | upserts FormResponse and calls logActivity with BLOCK_ANSWERED |
| `formResponse.save`         | updates existing response when called twice for same block     |
| `formResponse.saveTaskCell` | merges checkbox into existing Json value                       |
| `formResponse.saveTaskCell` | creates new Json entry when no prior response                  |

**Test pattern for `save` (mock Prisma upsert):**

```ts
it("upserts FormResponse and calls logActivity with BLOCK_ANSWERED", async () => {
  const ctx = makeCtx();
  (ctx.prisma.request.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
    id: REQUEST_ID,
    createdBy: { tenantId: TENANT_ID },
  });
  (
    ctx.prisma.formResponse.upsert as ReturnType<typeof vi.fn>
  ).mockResolvedValue({
    id: RESPONSE_ID,
    requestId: REQUEST_ID,
    blockId: BLOCK_ID,
    respondedById: TECH_ID,
    respondedAt: new Date(),
    value: "some answer",
  });

  const caller = appRouter.createCaller(ctx as never);
  const result = await caller.formResponse.save({
    requestId: REQUEST_ID,
    blockId: BLOCK_ID,
    value: "some answer",
  });

  expect(ctx.prisma.formResponse.upsert).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        requestId_blockId: { requestId: REQUEST_ID, blockId: BLOCK_ID },
      },
    }),
  );
  const { logActivity } = await import("~/lib/activity/logger");
  expect(logActivity).toHaveBeenCalledWith(
    ctx,
    REQUEST_ID,
    "BLOCK_ANSWERED",
    expect.objectContaining({ blockId: BLOCK_ID }),
  );
  expect(result).toMatchObject({ requestId: REQUEST_ID, blockId: BLOCK_ID });
});
```

---

### Component: `src/components/forms/DynamicForm.tsx`

`"use client"` — receives `{ requestId: string; templateId: string }` props.

**Data fetching:**

```ts
const { data: template, isLoading: templateLoading } =
  api.formTemplate.getById.useQuery({ id: templateId });
const { data: existingResponses, isLoading: responsesLoading } =
  api.formResponse.getByRequest.useQuery({ requestId });
```

**Loading state:** while either query is loading, show 5 `bg-slate-800 animate-pulse h-10 w-full rounded` skeleton rows.

**Answer state:**

```ts
const [answers, setAnswers] = useState<Record<string, unknown>>({});
```

On mount when `existingResponses` loads: seed `answers` from existing responses:

```ts
useEffect(() => {
  if (existingResponses) {
    const initial: Record<string, unknown> = {};
    for (const r of existingResponses) {
      initial[r.blockId] = r.value;
    }
    setAnswers(initial);
  }
}, [existingResponses]);
```

**Conditional visibility logic (pure function — must be at module scope, NOT inside component):**

```ts
function isBlockVisible(
  block: { conditionBlockId: string | null; conditionValue: string | null },
  answers: Record<string, unknown>,
): boolean {
  if (!block.conditionBlockId || !block.conditionValue) return true;
  return answers[block.conditionBlockId] === block.conditionValue;
}
```

**Rendering:**

```tsx
{
  template?.blocks
    .filter((block) => isBlockVisible(block, answers))
    .map((block) => {
      switch (block.type) {
        case "QUESTION":
          return (
            <QuestionBlock
              key={block.id}
              block={block}
              requestId={requestId}
              initialValue={answers[block.id]}
              onAnswerChange={(value) =>
                setAnswers((prev) => ({ ...prev, [block.id]: value }))
              }
            />
          );
        case "TASK_SECTION":
          return (
            <TaskSectionBlock
              key={block.id}
              block={block}
              requestId={requestId}
              initialValue={
                answers[block.id] as
                  | Record<string, Record<string, boolean>>
                  | undefined
              }
            />
          );
        case "INFO_FIELD":
          return (
            <div
              key={block.id}
              className="bg-slate-700 rounded p-3 text-slate-300 text-sm"
            >
              {block.label}
            </div>
          );
        case "SUB_TEMPLATE":
          if (!block.subTemplateId) return null;
          return (
            <div
              key={block.id}
              className="ml-4 border-l-2 border-slate-600 pl-4"
            >
              <p className="text-slate-400 text-xs mb-2">
                Sous-formulaire : {block.label}
              </p>
              <DynamicForm
                requestId={requestId}
                templateId={block.subTemplateId}
              />
            </div>
          );
        default:
          return null;
      }
    });
}
```

**Client-side required field validation on "submit/close":**

The `DynamicForm` exposes a `validate(): boolean` method via `useImperativeHandle` if needed, or the parent calls a simple check:

```ts
function validateRequired(): boolean {
  if (!template) return true;
  for (const block of template.blocks) {
    if (!isBlockVisible(block, answers)) continue;
    if (
      block.isRequired &&
      (answers[block.id] === undefined ||
        answers[block.id] === null ||
        answers[block.id] === "")
    ) {
      return false; // caller displays inline error below block
    }
  }
  return true;
}
```

Show inline error per block: `"Ce champ est requis."` in `text-red-400 text-xs mt-1` below the block when `block.isRequired && !answers[block.id]` and user has attempted to submit.

---

### Component: `src/components/forms/QuestionBlock.tsx`

`"use client"` — receives:

```ts
interface QuestionBlockProps {
  block: FormBlock & { question?: FormBlockQuestion | null };
  requestId: string;
  initialValue?: unknown;
  onAnswerChange: (value: unknown) => void;
}
```

**Save mutation:**

```ts
const saveMutation = api.formResponse.save.useMutation({
  onError: () => toast.error("La réponse n'a pas pu être sauvegardée."),
});
```

**Local state:**

```ts
const [value, setValue] = useState<unknown>(initialValue ?? "");
const [saving, setSaving] = useState(false);
```

**Save on blur/change:**

```ts
function handleSave(newValue: unknown) {
  setValue(newValue);
  onAnswerChange(newValue);
  setSaving(true);
  saveMutation.mutate(
    { requestId, blockId: block.id, value: newValue },
    { onSettled: () => setSaving(false) },
  );
}
```

**12px inline spinner:** `saving && <Loader2 className="h-3 w-3 animate-spin inline ml-1" />`

**Rendering per `answerType`:**

- **RADIO:** `<RadioGroup>` with `block.question.options` — `onValueChange={handleSave}`
- **TEXT:** `<Input>` — `onBlur={(e) => handleSave(e.target.value)}`
- **DATE:** `<Input type="date">` — `onBlur={(e) => handleSave(e.target.value)}`
- **DROPDOWN:** `<Select>` — `onValueChange={handleSave}`
- **MULTISELECT:** checkboxes per option, `onChange` calls `handleSave` with updated array
- **AUTOCOMPLETE_EMPLOYEE:** debounced text input calling `user.searchEmployees`; see below

**AUTOCOMPLETE_EMPLOYEE sub-pattern:**

```ts
const [query, setQuery] = useState("");
const [debouncedQuery, setDebouncedQuery] = useState("");

useEffect(() => {
  const timer = setTimeout(() => setDebouncedQuery(query), 300);
  return () => clearTimeout(timer);
}, [query]);

const { data: employees } = api.user.searchEmployees.useQuery(
  { query: debouncedQuery },
  { enabled: debouncedQuery.length > 0 },
);
```

Renders a text input + dropdown list of results. On selection: `handleSave(employee.id)` (saves employee `id`, not display name). Display: `employee.username` + `employee.department`.

---

### Component: `src/components/forms/TaskSectionBlock.tsx`

`"use client"` — receives:

```ts
interface TaskSectionBlockProps {
  block: FormBlock & {
    taskSection?:
      | (FormBlockTaskSection & { catalogItems: CatalogItem[] })
      | null;
  };
  requestId: string;
  initialValue?: Record<string, Record<string, boolean>>;
}
```

**Save mutation:**

```ts
const saveTaskCellMutation = api.formResponse.saveTaskCell.useMutation({
  onError: () => toast.error("La case n'a pas pu être sauvegardée."),
});
```

**Local state:**

```ts
const [cellState, setCellState] = useState<
  Record<string, Record<string, boolean>>
>(initialValue ?? {});
```

**Toggle handler:**

```ts
function handleToggle(
  itemId: string,
  column: "toDo" | "done" | "configured" | "tested",
  checked: boolean,
) {
  setCellState((prev) => ({
    ...prev,
    [itemId]: {
      ...(prev[itemId] ?? {
        toDo: false,
        done: false,
        configured: false,
        tested: false,
      }),
      [column]: checked,
    },
  }));
  saveTaskCellMutation.mutate({
    requestId,
    blockId: block.id,
    itemId,
    column,
    checked,
  });
}
```

**4-column table layout:**

```tsx
<table className="w-full text-sm">
  <thead>
    <tr>
      <th className="text-left text-slate-400 font-medium pb-2">Élément</th>
      <th className="text-center text-slate-400 font-medium pb-2">À faire</th>
      <th className="text-center text-slate-400 font-medium pb-2">Fait</th>
      <th className="text-center text-slate-400 font-medium pb-2">Configuré</th>
      <th className="text-center text-slate-400 font-medium pb-2">Testé</th>
    </tr>
  </thead>
  <tbody>
    {block.taskSection?.catalogItems.map((item) => (
      <tr key={item.id} className="border-t border-slate-700">
        <td className="py-2 text-slate-300">{item.name}</td>
        {(["toDo", "done", "configured", "tested"] as const).map((col) => (
          <td key={col} className="text-center py-2">
            <input
              type="checkbox"
              checked={cellState[item.id]?.[col] ?? false}
              onChange={(e) => handleToggle(item.id, col, e.target.checked)}
              className="h-4 w-4 accent-blue-500"
            />
          </td>
        ))}
      </tr>
    ))}
  </tbody>
</table>
```

---

### Component Tests: `src/components/forms/DynamicForm.test.tsx`

Follow the `CatalogueTab.test.tsx` mock pattern. Mock both `api.formTemplate.getById` and `api.formResponse.getByRequest`.

**Mock constants:**

```ts
const TEMPLATE_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa1"; // 28 chars ✓
const REQUEST_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa2"; // 28 chars ✓
const BLOCK_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa3"; // 28 chars ✓
const BLOCK_ID_2 = "claaaaaaaaaaaaaaaaaaaaaaaaa4"; // 28 chars ✓
```

**Required test cases:**

| test                                                                            |
| ------------------------------------------------------------------------------- |
| shows skeleton when template or responses are loading                           |
| renders blocks in order ascending when data loaded                              |
| does NOT render conditional block when condition is unmet                       |
| renders conditional block when condition IS met (answer matches conditionValue) |
| renders INFO_FIELD as grey box with block label                                 |
| pre-populates existing FormResponse values on mount                             |

**Mock data pattern:**

```ts
const mockBlocks = [
  {
    id: BLOCK_ID_1,
    order: 1,
    type: "QUESTION",
    label: "Type de poste",
    isRequired: true,
    conditionBlockId: null,
    conditionValue: null,
    subTemplateId: null,
    question: {
      answerType: "RADIO",
      options: ["Comptabilité", "IT"],
      placeholder: null,
    },
    taskSection: null,
  },
  {
    id: BLOCK_ID_2,
    order: 2,
    type: "INFO_FIELD",
    label: "Pensez à préparer le badge.",
    isRequired: false,
    conditionBlockId: BLOCK_ID_1,
    conditionValue: "IT",
    conditionBlock: null,
    subTemplateId: null,
    question: null,
    taskSection: null,
  },
];
```

**Mock `api.formTemplate.getById.useQuery`** to return `{ data: { blocks: mockBlocks, ... }, isLoading: false }`.
**Mock `api.formResponse.getByRequest.useQuery`** to return `{ data: [], isLoading: false }`.

Test conditional rendering: set answer state via `fireEvent` on the RADIO block → check that the conditional INFO_FIELD appears.

---

### Register Router in `src/server/api/root.ts`

```ts
import { formResponseRouter } from "~/server/api/routers/form-response";

// In appRouter:
formResponse: formResponseRouter,
```

---

### Scope Boundary — What NOT to Do

| Feature                                                                                    | Story                                                                                                               |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `requestActivity.getByRequest` tRPC procedure                                              | 8.5 (future)                                                                                                        |
| `ActivityLog` component                                                                    | 8.5 (future)                                                                                                        |
| Linking `FormTemplate` to a specific `Request` (assigning template to request at creation) | Post-8.4                                                                                                            |
| `DynamicForm` mounted in the actual request detail page (`RequestDetail.tsx`)              | Post-8.4 integration step — this story creates the component; wiring it into existing request pages is out of scope |
| Drag-and-drop in task sections                                                             | Not in scope                                                                                                        |
| Server-side required field validation in `formResponse.save`                               | Client-side validation only per AC6; server does not need to enforce `isRequired`                                   |

---

### Previous Story Learnings (Non-Negotiable)

- **[All code reviews — CUID format]** IDs in tests MUST be exactly 28 characters. Pattern: `"cl"` + 26 lowercase alphanumeric chars. Count before committing. The constant `"clfffffffffffffffffffffffffffg"` is 30 chars — wrong. Use `"clgggggggggggggggggggggggggg"` (28 chars).
- **[Story 8.3 H1-UI]** The dev agent has a documented history of implementing the router but omitting UI components entirely. This story requires `DynamicForm.tsx`, `QuestionBlock.tsx`, and `TaskSectionBlock.tsx` — all three must be built, not just the router.
- **[Story 8.3 M4 / All code reviews]** Do NOT return a stale variable from a `$transaction`. In `save` and `saveTaskCell`, return the result of the final `.upsert()` call, not a snapshot loaded before it.
- **[Story 10.2 M1 / Story 8.1 H4]** Do NOT use `asChild` on `SheetTrigger`. If Sheet components are used in forms, use `SheetTrigger > Button` directly.
- **[Story 6.1 H3 / Story 8.3 Dev Notes]** Wrap multi-step DB operations in `ctx.prisma.$transaction`. The `save` procedure only does a single upsert + activity log — no transaction needed. `saveTaskCell` loads then upserts — wrap in `$transaction` to prevent race conditions on concurrent checkbox toggles.
- **[Story 8.3 test pattern / All code reviews]** `logActivity` must be mocked at the top of the test file: `vi.mock("~/lib/activity/logger", () => ({ logActivity: vi.fn().mockResolvedValue(undefined) }))`. Failure to mock it causes real DB access attempts in tests.
- **[Story 10.2 M4]** Per-row/per-block pending state: use `pendingId: string | null` pattern (not a single boolean) if multiple blocks could be saving simultaneously. In `QuestionBlock`, the `saving` state is local to each block instance so a simple `useState(false)` is fine.
- **[Story 8.2 M3]** `logActivity` propagates errors — do NOT wrap it in try/catch or swallow errors. Let it propagate naturally.
- **[Architecture — React Hooks/Purity]** The `isBlockVisible` function MUST be declared at module scope (outside the component) to avoid React Compiler warnings. This was the same pattern as `getExpiryDisplay` in Story 4.5 M2.
- **[Story 6.3 H2]** For numeric inputs use `z.coerce.number()` + plain `register()`. For date inputs: use `type="date"` with `z.string().regex(/^\d{4}-\d{2}-\d{2}$/)` if form-validated, or simply ISO string passthrough.
- **[Story 10.2 M3 / Story 6.2 M2]** No `any` casts in test files. Use `(api.x.useQuery as ReturnType<typeof vi.fn>).mockReturnValue(...)` pattern consistent with `settings/page.test.tsx`.
- **[Architecture — protectedProcedure]** `formResponse.save` and `formResponse.getByRequest` use `protectedProcedure` (any authenticated role) — both TECHNICIAN and MANAGER roles fill forms. Do not accidentally use `adminProcedure` or `technicianProcedure`.
- **[Story 8.3 scope boundary]** `formResponse.save` was explicitly listed as out-of-scope for Story 8.3. Story 8.4 is the first time this procedure is created — no prior implementation exists to reuse or conflict with.

---

### Project Structure Notes

#### New Files

```
src/server/api/routers/form-response.ts           ← formResponseRouter (save, saveTaskCell, getByRequest)
src/server/api/routers/form-response.test.ts      ← Co-located tests
src/components/forms/DynamicForm.tsx              ← Main form renderer (client, recursive for SUB_TEMPLATE)
src/components/forms/DynamicForm.test.tsx         ← Co-located tests
src/components/forms/QuestionBlock.tsx            ← Handles all QUESTION answerTypes + save mutation
src/components/forms/TaskSectionBlock.tsx         ← 4-column task grid + saveTaskCell mutation
```

#### Files to Modify

```
src/server/api/routers/user.ts                    ← Add searchEmployees protectedProcedure
src/server/api/routers/user.test.ts               ← Add searchEmployees test cases
src/server/api/root.ts                            ← Register formResponseRouter
```

#### Files That Should NOT Need Changes

```
prisma/schema.prisma                              ← FormResponse + RequestActivityLog already in place from 8.2
src/lib/activity/logger.ts                        ← logActivity already implemented in 8.2
src/server/api/routers/form-template.ts           ← formTemplate.getById already implemented in 8.3
src/components/admin/TemplateEditor.tsx           ← Not affected
src/components/admin/BlockConfigPanel.tsx         ← Not affected
```

### References

- [Source: docs/planning-artifacts/epics.md#Story 8.4 — Dynamic Form Rendering & Response Saving]
- [Source: docs/planning-artifacts/epics.md#Epic 8 — Dynamic Form Builder & Template Engine]
- [Source: prisma/schema.prisma — FormResponse, RequestActivityLog, FormBlock, FormBlockQuestion, FormBlockTaskSection models]
- [Source: src/server/api/routers/form-template.ts — adminProcedure + $transaction + logAction pattern]
- [Source: src/lib/activity/logger.ts — logActivity(ctx, requestId, action, { blockId, metadata }) signature]
- [Source: src/components/admin/CatalogueTab.tsx — Sheet, Table, toast patterns]
- [Source: src/components/admin/CatalogueTab.test.tsx — vi.mock(api), mock pattern for tests]
- [Source: docs/implementation-artifacts/8-3-template-builder-ui.md — previous story learnings, scope boundary]
- [Source: docs/planning-artifacts/architecture.md#RBAC Enforcement — protectedProcedure for multi-role access]
- [Source: docs/planning-artifacts/architecture.md#Process Patterns — 12px inline spinner, 3-level errors, loading skeletons]
- [Source: docs/planning-artifacts/architecture.md#Structure Patterns — Co-located tests, feature-based dirs]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

No debug logs required - implementation proceeded smoothly with all acceptance criteria met.

### Completion Notes List

- All 9 Acceptance Criteria fully implemented
- Dynamic form rendering with conditional visibility working
- Real-time answer saving with 12px inline spiners
- Required field validation with inline error messages
- Task section grid with per-cell pending states
- Employee autocomplete with debounced search
- Sub-template recursive rendering
- Comprehensive test coverage (6/6 tests passing)
- Type safety with proper Prisma.JsonObject casts
- Transaction-wrapped mutations for data consistency

### File List

**New Files Created:**

- `src/server/api/routers/form-response.ts` - Form response tRPC router (save, saveTaskCell, getByRequest)
- `src/server/api/routers/form-response.test.ts` - Comprehensive test suite (6 tests)
- `src/components/forms/DynamicForm.tsx` - Main form renderer with conditional logic
- `src/components/forms/DynamicForm.test.tsx` - UI component tests (6 tests)
- `src/components/forms/QuestionBlock.tsx` - Question block component (all answer types)
- `src/components/forms/TaskSectionBlock.tsx` - 4-column task grid component
- `src/components/ui/radio-group.tsx` - shadcn RadioGroup component for RADIO questions

**Modified Files:**

- `src/server/api/routers/user.ts` - Added searchEmployees protectedProcedure
- `src/server/api/routers/user.test.ts` - Added searchEmployees test cases (3 tests)
- `src/server/api/root.ts` - Registered formResponseRouter

**Verification Results:**

- `pnpm typecheck` → 0 errors
- `pnpm test` → All tests passing (form-response: 6/6, user: 31/31, DynamicForm: 6/6)
- All acceptance criteria implemented and tested
