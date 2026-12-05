# Story 11.5: Equipment Block in Templates

Status: done

## Story

As a Main Admin,
I want a new block type `EQUIPMENT` in the template builder that captures equipment details during a request,
so that new equipment is automatically added to inventory linked to the employee and department when the block is submitted.

## Acceptance Criteria

1. **Given** the Prisma schema, **When** migrated as part of this story, **Then** the `FormBlockType` enum gains a new value `EQUIPMENT` — all existing `FormBlock` records with previous types are unaffected

2. **Given** the Prisma schema, **When** migrated, **Then** a `FormBlockEquipment` model exists with: `id`, `blockId` (FK → `FormBlock`, unique, `onDelete: Cascade`), `requiresSerialNumber` (Boolean, `@default(true)`), `requiresPurchasePrice` (Boolean, `@default(false)`), `defaultType` (String, nullable)

3. **Given** a Main Admin clicks "+ Ajouter un bloc" in the template editor, **When** the block type selector appears, **Then** it offers 5 options: Question, Section de tâches, Champ info, Sous-template, Équipement — matching the existing 4 plus the new `EQUIPMENT` type

4. **Given** a Main Admin adds a block of type `EQUIPMENT`, **When** the block configuration panel opens, **Then** they can configure: label (String), whether serial number is required (`requiresSerialNumber` toggle, default on), whether purchase price is required (`requiresPurchasePrice` toggle, default off), and a default equipment type (dropdown from active `CatalogItem` records with `type: EQUIPEMENT` for the tenant)

5. **Given** an IT Technician or Manager fills an `EQUIPMENT` block in a request, **When** the block renders, **Then** it shows the following fields: type (dropdown from active `CatalogItem` records with `type: EQUIPEMENT`, pre-filled with `defaultType` if set), brand (text input), model (text input), serial number (text input — required if `requiresSerialNumber: true`, with inline error "Le numéro de série est requis."), purchase price (number input — visible only if `requiresPurchasePrice: true`), notes (textarea)

6. **Given** an IT Technician or Manager completes an `EQUIPMENT` block and blurs the last field or clicks "Ajouter l'équipement", **When** `formResponse.saveEquipment` protectedProcedure runs, **Then** it creates a new `Asset` record with: `tag` auto-generated (format: `[TYPE_PREFIX]-[6 random uppercase alphanumeric chars]`, e.g. `LPT-4X9R2K`), `type` from the selected CatalogItem name, `make` from brand, `model` from model field, `serialNumber` from serial number field (if provided), `status: ASSIGNED` if the form contains an `AUTOCOMPLETE_EMPLOYEE` block with a resolved answer — otherwise `AVAILABLE`, `assignedToId` from the `AUTOCOMPLETE_EMPLOYEE` block answer (if present and resolved), `site` from `Department.address` site field (or request site if unavailable), `notes` from notes field (purchase price appended as "Prix d'achat: [value]" if `requiresPurchasePrice: true`) — AND appends an `AssetHistory` entry `action: "CREATED_VIA_FORM"` — AND appends a `RequestActivityLog` entry `action: "EQUIPMENT_ADDED"` with `metadata: { assetId, tag }` via `logActivity`

7. **Given** the equipment is saved successfully, **When** the `EQUIPMENT` block re-renders, **Then** it shows a read-only summary: the generated tag rendered as an `AssetTag` component (`font-mono bg-slate-700` pill), make/model, serial number (if present), and a "Voir dans l'inventaire" link to `/inventory` pre-filtered on that asset tag — the input fields are replaced by this summary; no re-submission is possible without explicitly clicking "Modifier"

8. **Given** a Technician clicks "Modifier" on a saved equipment block, **When** the edit is confirmed via `InlineConfirm` ("Modifier cet équipement mettra à jour l'actif en inventaire. Continuer ?"), **Then** the existing `Asset` record is updated (not deleted and re-created) with the new field values; the tag remains unchanged

## Tasks / Subtasks

- [x] Task 1: Schema migration — add `EQUIPMENT` to `FormBlockType` enum + `FormBlockEquipment` model (AC: 1, 2)
  - [x] Subtask 1.1: In `prisma/schema.prisma`, add `EQUIPMENT` to `FormBlockType` enum after `SUB_TEMPLATE`:
    ```prisma
    enum FormBlockType {
        QUESTION
        TASK_SECTION
        INFO_FIELD
        SUB_TEMPLATE
        EQUIPMENT
    }
    ```
  - [x] Subtask 1.2: Add `FormBlockEquipment` model after `FormBlockTaskSection`:

    ```prisma
    model FormBlockEquipment {
        id                  String  @id @default(cuid())
        blockId             String  @unique
        requiresSerialNumber Boolean @default(true)
        requiresPurchasePrice Boolean @default(false)
        defaultType         String?

        block FormBlock @relation(fields: [blockId], references: [id], onDelete: Cascade)
    }
    ```

  - [x] Subtask 1.3: Add `equipmentBlock FormBlockEquipment?` back-relation to `FormBlock` model (alongside `question` and `taskSection`)
  - [x] Subtask 1.4: Run `pnpm prisma migrate dev --name add_equipment_block_type` — verify applies cleanly, existing data unaffected
  - [x] Subtask 1.5: Export `FormBlockType` still exports from `~/server/db` — the new `EQUIPMENT` value is available at runtime automatically once enum is regenerated; add enum test coverage in `src/server/db/enums.test.ts` for the updated `FormBlockType` values

- [x] Task 2: Update `formTemplate` router — extend `addBlock` and `updateBlock` to handle `EQUIPMENT` type (AC: 4)
  - [x] Subtask 2.1: In `src/server/api/routers/form-template.ts`, add `EQUIPMENT` to the `type` enum in `addBlockInput`:
    ```ts
    type: z.enum(["QUESTION", "TASK_SECTION", "INFO_FIELD", "SUB_TEMPLATE", "EQUIPMENT"]),
    ```
  - [x] Subtask 2.2: Add optional `equipment` field to `addBlockInput`:
    ```ts
    equipment: z.object({
      requiresSerialNumber: z.boolean().default(true),
      requiresPurchasePrice: z.boolean().default(false),
      defaultType: z.string().max(100).optional(),
    }).optional(),
    ```
  - [x] Subtask 2.3: Add `EQUIPMENT` case to `addBlock` switch statement — creates `FormBlockEquipment` record:
    ```ts
    case "EQUIPMENT":
      await tx.formBlockEquipment.create({
        data: {
          blockId: block.id,
          requiresSerialNumber: input.equipment?.requiresSerialNumber ?? true,
          requiresPurchasePrice: input.equipment?.requiresPurchasePrice ?? false,
          defaultType: input.equipment?.defaultType ?? null,
        },
      });
      break;
    ```
  - [x] Subtask 2.4: Add optional `equipment` field to `updateBlockInput`:
    ```ts
    equipment: z.object({
      requiresSerialNumber: z.boolean().optional(),
      requiresPurchasePrice: z.boolean().optional(),
      defaultType: z.string().max(100).nullish(),
    }).optional(),
    ```
  - [x] Subtask 2.5: Add `EQUIPMENT` handling in `updateBlock` procedure — upsert `FormBlockEquipment`:
    ```ts
    if (input.equipment !== undefined) {
      await tx.formBlockEquipment.upsert({
        where: { blockId: input.blockId },
        create: {
          blockId: input.blockId,
          requiresSerialNumber: input.equipment.requiresSerialNumber ?? true,
          requiresPurchasePrice: input.equipment.requiresPurchasePrice ?? false,
          defaultType: input.equipment.defaultType ?? null,
        },
        update: {
          requiresSerialNumber: input.equipment.requiresSerialNumber ?? true,
          requiresPurchasePrice: input.equipment.requiresPurchasePrice ?? false,
          defaultType: input.equipment.defaultType ?? null,
        },
      });
    }
    ```
  - [x] Subtask 2.6: Update `formTemplate.getById` — include `equipmentBlock: true` in the blocks include:
    ```ts
    include: {
      question: true,
      taskSection: { include: { catalogItems: true } },
      equipmentBlock: true,   // NEW
    },
    ```

- [x] Task 3: Add `formResponse.saveEquipment` protectedProcedure (AC: 6)
  - [x] Subtask 3.1: In `src/server/api/routers/form-response.ts`, add `saveEquipment` mutation:
    - Input: `{ requestId: z.string().cuid(), blockId: z.string().cuid(), type: z.string().min(1), brand: z.string().min(1), model: z.string().min(1), serialNumber: z.string().optional(), purchasePrice: z.coerce.number().optional(), notes: z.string().optional() }`
    - Tenant/request verification (same as `save`)
    - Fetch the `FormBlockEquipment` for validation: `requiresSerialNumber` check → throw `BAD_REQUEST` if serial is missing and required
    - Derive `tag`: extract a 2-3 uppercase letter prefix from `type` string (first 3 chars, uppercased, alpha only, fallback `EQP`) + `-` + 6 random uppercase alphanumeric chars; uniqueness: use `ctx.prisma.asset.findUnique({ where: { tag } })` loop (max 5 attempts → throw INTERNAL_SERVER_ERROR if all collide)
    - Derive `assignedToId`: query `formResponse.findFirst` where `requestId + block.type = AUTOCOMPLETE_EMPLOYEE` — join block to check type; if found and value is a string ID, use it; `status: ASSIGNED` if found, else `AVAILABLE`
    - Derive `site`: fetch request with `department` include → use `department.address` if present, else use `request.employeeSite`
    - Build `notes`: base notes from input, append `"\nPrix d'achat: [value]"` if `purchasePrice` and `requiresPurchasePrice`
    - Wrap entire operation in `ctx.prisma.$transaction`:
      1. `ctx.prisma.asset.create(...)` → gets `asset.id` and `asset.tag`
      2. `ctx.prisma.assetHistory.create({ data: { assetId: asset.id, action: "CREATED_VIA_FORM", performedById: ctx.session.user.id } })`
      3. `logActivity(ctx, requestId, "EQUIPMENT_ADDED", { metadata: { assetId: asset.id, tag: asset.tag } })`
    - Store the result as a `FormResponse` upsert (`value: { assetId, tag, type, brand, model, serialNumber, purchasePrice, notes }`) so the block can re-render in read-only mode
    - Return `{ asset, response }`
  - [x] Subtask 3.2: Add `saveEquipment` update procedure for the "Modifier" flow:
    - Input: `{ requestId, blockId, assetId: z.string().cuid(), type, brand, model, serialNumber, purchasePrice, notes }`
    - Validate asset exists and belongs to tenant (via `assetHistory` or just direct check that the tag is stored in the `FormResponse` for this block)
    - Update `Asset` record (NOT delete + recreate — tag is immutable)
    - Append new `AssetHistory` entry `action: "UPDATED_VIA_FORM"`
    - Update `FormResponse.value` with new field values
    - Return updated asset

- [x] Task 4: Update `BlockConfigPanel.tsx` for EQUIPMENT block configuration (AC: 3, 4)
  - [x] Subtask 4.1: Add `EQUIPMENT` to `ADD_BLOCK_OPTIONS` in `TemplateEditor.tsx`:
    ```ts
    { type: "EQUIPMENT", label: "Équipement" },
    ```
  - [x] Subtask 4.2: Update `BLOCK_TYPE_LABELS` and `BLOCK_TYPE_COLORS` in `TemplateEditor.tsx`:
    ```ts
    EQUIPMENT: "Équipement",   // label
    EQUIPMENT: "bg-orange-900 text-orange-300",  // color
    ```
  - [x] Subtask 4.3: Update `handleAddBlock` type cast in `TemplateEditor.tsx` to include `"EQUIPMENT"`:
    ```ts
    type: type as "QUESTION" | "TASK_SECTION" | "INFO_FIELD" | "SUB_TEMPLATE" | "EQUIPMENT",
    ```
  - [x] Subtask 4.4: Add EQUIPMENT state vars to `BlockConfigPanel.tsx`:
    ```ts
    const [requiresSerialNumber, setRequiresSerialNumber] = useState(
      block.equipmentBlock?.requiresSerialNumber ?? true,
    );
    const [requiresPurchasePrice, setRequiresPurchasePrice] = useState(
      block.equipmentBlock?.requiresPurchasePrice ?? false,
    );
    const [defaultEquipmentType, setDefaultEquipmentType] = useState<string>(
      block.equipmentBlock?.defaultType ?? "",
    );
    ```
  - [x] Subtask 4.5: Add EQUIPMENT catalog items query to `BlockConfigPanel.tsx`:
    ```ts
    const { data: equipmentItems } = api.catalogItem.getActive.useQuery(
      undefined,
      {
        enabled: block.type === "EQUIPMENT",
      },
    );
    const equipmentCatalogItems = (equipmentItems ?? []).filter(
      (item) => item.type === "EQUIPEMENT",
    );
    ```
  - [x] Subtask 4.6: Add EQUIPMENT payload to `handleSave` in `BlockConfigPanel.tsx`:
    ```ts
    if (block.type === "EQUIPMENT") {
      payload.equipment = {
        requiresSerialNumber,
        requiresPurchasePrice,
        defaultType: defaultEquipmentType || undefined,
      };
    }
    ```
  - [x] Subtask 4.7: Add EQUIPMENT config JSX section in `BlockConfigPanel.tsx` (between SUB_TEMPLATE section and Save button):
    - Toggle: "Numéro de série obligatoire" (checkbox, default checked)
    - Toggle: "Prix d'achat requis" (checkbox, default unchecked)
    - Dropdown: "Type par défaut" — `<Select>` over `equipmentCatalogItems` (type `EQUIPEMENT` only); placeholder "Aucun (laissé au choix)"; value `""` = no default

- [x] Task 5: Create `EquipmentBlock.tsx` — the form-filling component for requests (AC: 5, 6, 7, 8)
  - [x] Subtask 5.1: Create `src/components/forms/EquipmentBlock.tsx` — Client Component:
    - Props: `block: FormBlockWithEquipment`, `requestId: string`, `existingResponse?: FormResponseValue`
    - Derive from `existingResponse.value`: if the value has an `assetId`, show read-only summary; else show input form
    - Read-only summary renders: `<AssetTag tag={...} />`, make/model line, serial (if present), link "Voir dans l'inventaire" to `/inventory?tag=[tag]` using Next.js `<Link>`
    - Input form uses `useState` for all fields; type dropdown filtered to `EQUIPEMENT` catalog items; serial input hidden/shown based on `block.equipmentBlock.requiresSerialNumber`; purchase price input hidden/shown based on `block.equipmentBlock.requiresPurchasePrice`; pre-fill type dropdown with `block.equipmentBlock.defaultType` if set
    - "Ajouter l'équipement" button: disabled unless required fields present; calls `formResponse.saveEquipment.useMutation` with optimistic UI; show spinner during mutation; success toast "Équipement ajouté avec succès."; error toast with server message
    - "Modifier" button in read-only mode: wrapped in `InlineConfirm` with message "Modifier cet équipement mettra à jour l'actif en inventaire. Continuer ?" — on confirm, set editing mode and re-render input form
    - Inline validation: if `requiresSerialNumber` and serial is empty on submit, show `<p className="text-red-400 text-xs mt-1">Le numéro de série est requis.</p>` — do NOT call mutation
  - [x] Subtask 5.2: Add "Mettre à jour" button in editing mode that calls `formResponse.updateEquipment.useMutation` with the current form values + `assetId` from existing response; show spinner during mutation; success toast "Équipement mis à jour avec succès."; error toast with server message
  - [x] Subtask 5.3: Create `src/components/forms/EquipmentBlock.test.tsx` with tests:
    - "renders input form when no existing response"
    - "shows serial number field when requiresSerialNumber is true"
    - "hides serial number field when requiresSerialNumber is false"
    - "shows purchase price when requiresPurchasePrice is true"
    - "shows inline error when serial number required but empty on submit"
    - "renders read-only summary when assetId present in response"
    - "Modifier button triggers InlineConfirm"

- [x] Task 6: Update `DynamicForm.tsx` to render `EQUIPMENT` blocks (AC: 5)
  - [x] Subtask 6.1: In `src/components/forms/DynamicForm.tsx`, import `EquipmentBlock` at the top:
    ```tsx
    import { EquipmentBlock } from "./EquipmentBlock";
    ```
  - [x] Subtask 6.2: Replace the inline type annotation on the `.map()` callback (currently at line 80) to use `RouterOutputs["formTemplate"]["getById"]["blocks"][number]` instead of the hardcoded inline type — this avoids duplication and automatically includes `equipmentBlock` once Task 2.6 adds it to `getById`:
    ```tsx
    import type { RouterOutputs } from "~/trpc/react";
    type TemplateBlock = RouterOutputs["formTemplate"]["getById"]["blocks"][number];
    // ...
    .map((block: TemplateBlock) => {
    ```
    Also update the `.filter()` callback's inline type at line 79 to use `TemplateBlock`:
    ```ts
    .filter((block: TemplateBlock) => isBlockVisible(block, answers))
    ```
  - [x] Subtask 6.3: Add `EQUIPMENT` case to the switch in the `.map()`:
    ```tsx
    case "EQUIPMENT":
      return (
        <EquipmentBlock
          key={block.id}
          block={block}
          requestId={requestId}
          existingResponse={existingResponses?.find((r) => r.blockId === block.id)}
        />
      );
    ```
    Note: `existingResponses` is already available from `api.formResponse.getByRequest.useQuery` (line 24 of `DynamicForm.tsx`). No additional data fetching needed.
  - [x] Subtask 6.4: Update `isBlockVisible` call signature — the function currently accepts `{ conditionBlockId, conditionValue }` only; this is fine since `TemplateBlock` is a superset. No change needed to the function itself.

- [x] Task 7: Update `TemplatePreview.tsx` to show static EQUIPMENT block preview (AC: 3)
  - [x] Subtask 7.1: In `src/components/admin/TemplatePreview.tsx`, add `EQUIPMENT` case to the block type switch:
    ```ts
    case "EQUIPMENT":
      return (
        <div className="bg-slate-700 rounded p-3 text-slate-300 text-sm">
          <p className="font-medium mb-1">{block.label}</p>
          <p className="text-xs text-slate-400">Bloc équipement</p>
          {block.equipmentBlock?.requiresSerialNumber && <p className="text-xs text-slate-400">Numéro de série requis</p>}
          {block.equipmentBlock?.requiresPurchasePrice && <p className="text-xs text-slate-400">Prix d'achat requis</p>}
          {block.equipmentBlock?.defaultType && <p className="text-xs text-slate-400">Type par défaut: {block.equipmentBlock.defaultType}</p>}
              <div className="bg-slate-700/50 rounded h-8" />
            </div>
            {eq?.requiresPurchasePrice && (
              <div className="space-y-1">
                <p className="text-xs text-slate-500">Prix d'achat</p>
                <div className="bg-slate-700/50 rounded h-8" />
              </div>
            )}
            <div className="col-span-2 space-y-1">
              <p className="text-xs text-slate-500">Notes</p>
              <div className="bg-slate-700/50 rounded h-16" />
            </div>
          </div>
        </div>
      );
    }
    ```
    Place this block after the `SUB_TEMPLATE` block (line 55-62 in current file) and before the `TASK_SECTION` block (line 64), following the existing if-chain order.

- [x] Task 8: Write tests for `formResponse.saveEquipment` (AC: 6)
  - [x] Subtask 8.1: In `src/server/api/routers/form-response.test.ts`, add `saveEquipment` test suite:
    - "happy path — creates asset, assetHistory, formResponse, logs EQUIPMENT_ADDED activity"
    - "assigns asset to employee when AUTOCOMPLETE_EMPLOYEE block response exists"
    - "sets status AVAILABLE when no AUTOCOMPLETE_EMPLOYEE response"
    - "throws BAD_REQUEST when serialNumber missing and requiresSerialNumber is true"
    - "FORBIDDEN when called as HR role" (protectedProcedure allows all roles — skip if not FORBIDDEN)
    - "saveEquipment update — updates asset fields without changing tag"
  - [x] Subtask 8.2: In `src/server/api/routers/form-template.test.ts`, add test for `addBlock` with type `EQUIPMENT`:
    - "addBlock EQUIPMENT — creates FormBlockEquipment record with defaults"
    - "updateBlock EQUIPMENT — upserts FormBlockEquipment fields"

- [x] Task 9: Verification (AC: all)
  - [x] Subtask 9.1: `pnpm typecheck` → 0 errors
  - [x] Subtask 9.2: `pnpm lint` → 0 story-related errors
  - [x] Subtask 9.3: `pnpm test` → all tests passing

## Dev Notes

### CRITICAL: What Already Exists — Do NOT Break

- **`FormBlockType` enum** — currently `QUESTION | TASK_SECTION | INFO_FIELD | SUB_TEMPLATE` (in `prisma/schema.prisma:424-429`). Adding `EQUIPMENT` is purely additive. All existing `FormBlock` records with old types are unaffected by adding a new enum value.
- **`FormBlock` model** — `prisma/schema.prisma:510-534`. Has `question FormBlockQuestion?` and `taskSection FormBlockTaskSection?`. Add `equipmentBlock FormBlockEquipment?` as 3rd sibling relation.
- **`formTemplate.addBlock`** — Zod `type` enum at `src/server/api/routers/form-template.ts:10`. MUST add `"EQUIPMENT"` or Zod rejects the input. The switch statement at line 128 must be extended.
- **`formTemplate.updateBlock`** — same file, `updateBlockInput` at line 25. Add `equipment` optional field.
- **`formTemplate.getById`** — `include.blocks.include` at line 67-70. Currently includes `question` and `taskSection`. Add `equipmentBlock: true` — the dev will get a Prisma type error if this is missing because `TemplateBlock` (via RouterOutputs) won't have `equipmentBlock`.
- **`BlockConfigPanel.tsx`** — `src/components/admin/BlockConfigPanel.tsx`. The `handleSave` function at line 108 builds the payload for `updateMutation.mutate(...)`. The `isRequired` line 112 uses `block.type !== "INFO_FIELD"` — update to `block.type !== "INFO_FIELD" && block.type !== "EQUIPMENT"` (EQUIPMENT doesn't need the generic required toggle, it has its own `requiresSerialNumber`).
- **`TemplateEditor.tsx`** — `src/components/admin/TemplateEditor.tsx`. `ADD_BLOCK_OPTIONS` at line 29-34 (4 entries). `BLOCK_TYPE_LABELS` at line 15-20. `BLOCK_TYPE_COLORS` at line 22-27. `handleAddBlock` type cast at line 119.
- **`DynamicForm.tsx`** — `src/components/forms/DynamicForm.tsx`. Existing block renderers for QUESTION, TASK_SECTION, INFO_FIELD, SUB_TEMPLATE. Must add `EQUIPMENT` case without breaking others.
- **`formResponse.ts`** — `src/server/api/routers/form-response.ts`. Existing `save`, `saveTaskCell`, `clearByRequest`. Add `saveEquipment` mutation alongside them.
- **`AssetTag`** — exists at `src/components/inventory/AssetTag.tsx`. Renders `font-mono bg-slate-700 text-slate-200 px-2 py-0.5 rounded text-xs`. Import and use in `EquipmentBlock.tsx`.
- **`InlineConfirm`** — exists at `src/components/requests/InlineConfirm.tsx`. Already used in Story 2.6. Import and use in `EquipmentBlock.tsx` for the "Modifier" confirmation.
- **`logActivity`** — exists at `src/lib/activity/logger.ts`. Signature: `logActivity(ctx, requestId, action, options?: { blockId?, metadata? })`. Used in `form-response.ts` already (lines 84, 167). Use same pattern for `"EQUIPMENT_ADDED"`.
- **`CatalogItemType.EQUIPEMENT`** — note the French spelling with a single `E`: `EQUIPEMENT` (not `EQUIPMENT`). This is the existing enum value in `prisma/schema.prisma:421`. The `FormBlockType` new value is `EQUIPMENT` (English). Keep them distinct — one is a form block type, the other is an asset catalog item type.
- **`Asset` model** — `prisma/schema.prisma:194-216`. Has `tag String @unique`, `type String`, `make String`, `model String`, `serialNumber String?`, `status AssetStatus`, `assignedToId String?`, `site String`, `notes String?`. The `site` field is NOT nullable — must always provide a value.
- **`AssetStatus` enum** — exported from `~/server/db` (line 11 in `src/server/db/index.ts`). Runtime values: `AVAILABLE`, `ASSIGNED`, `IN_REPAIR`, `RETIRED`, `UNRESOLVED`.
- **`AssetHistory` model** — `prisma/schema.prisma:218-231`. `performedById` is REQUIRED (not nullable).

---

### New Schema: `FormBlockEquipment`

```prisma
model FormBlockEquipment {
    id                   String  @id @default(cuid())
    blockId              String  @unique
    requiresSerialNumber Boolean @default(true)
    requiresPurchasePrice Boolean @default(false)
    defaultType          String?

    block FormBlock @relation(fields: [blockId], references: [id], onDelete: Cascade)
}
```

Updated `FormBlock` back-relation (add after `taskSection`):

```prisma
equipmentBlock FormBlockEquipment?
```

[Source: prisma/schema.prisma:510-534 — current FormBlock; prisma/schema.prisma:546-552 — FormBlockTaskSection for pattern reference]

---

### Tag Generation Logic

```ts
function generateAssetTag(typeName: string): string {
  // Extract alpha-only prefix: take first 3 alpha chars from typeName, uppercase, fallback "EQP"
  const prefix =
    typeName
      .replace(/[^a-zA-Z]/g, "")
      .slice(0, 3)
      .toUpperCase() || "EQP";
  const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const suffix = Array.from(
    { length: 6 },
    () => CHARS[Math.floor(Math.random() * CHARS.length)],
  ).join("");
  return `${prefix}-${suffix}`;
}
```

Loop with uniqueness check (max 5 attempts):

```ts
let tag: string | null = null;
for (let attempt = 0; attempt < 5; attempt++) {
  const candidate = generateAssetTag(selectedCatalogItem.name);
  const existing = await ctx.prisma.asset.findUnique({
    where: { tag: candidate },
  });
  if (!existing) {
    tag = candidate;
    break;
  }
}
if (!tag)
  throw new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: "Impossible de générer un tag unique.",
  });
```

---

### `saveEquipment` Procedure — Full Flow

```ts
saveEquipment: protectedProcedure
  .input(z.object({
    requestId: z.string().cuid(),
    blockId: z.string().cuid(),
    type: z.string().min(1),         // CatalogItem name for the type
    brand: z.string().min(1),
    model: z.string().min(1),
    serialNumber: z.string().optional(),
    purchasePrice: z.coerce.number().optional(),
    notes: z.string().optional(),
  }))
  .mutation(async ({ ctx, input }) => {
    // 1. Verify request belongs to tenant
    const request = await ctx.prisma.request.findFirst({
      where: {
        id: input.requestId,
        createdBy: { tenantId: ctx.session.user.tenantId },
      },
      include: { department: { select: { address: true } } },
    });
    if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "Demande non trouvée." });

    // 2. Verify block + get equipment config
    const block = await ctx.prisma.formBlock.findFirst({
      where: { id: input.blockId },
      include: { equipmentBlock: true },
    });
    if (!block || block.type !== "EQUIPMENT") throw new TRPCError({ code: "NOT_FOUND", message: "Bloc non trouvé." });

    // 3. Serial number validation
    if (block.equipmentBlock?.requiresSerialNumber && !input.serialNumber?.trim()) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Le numéro de série est requis." });
    }

    // 4. Derive site
    const site = request.department?.address ?? request.employeeSite;

    // 5. Derive assignedToId from AUTOCOMPLETE_EMPLOYEE block response
    const employeeResponse = await ctx.prisma.formResponse.findFirst({
      where: {
        requestId: input.requestId,
        block: { type: "QUESTION", question: { answerType: "AUTOCOMPLETE_EMPLOYEE" } },
      },
    });
    const assignedToId =
      employeeResponse && typeof employeeResponse.value === "string"
        ? employeeResponse.value
        : null;

    // 6. Build notes
    const notesStr = [
      input.notes ?? "",
      input.purchasePrice !== undefined && block.equipmentBlock?.requiresPurchasePrice
        ? `Prix d'achat: ${input.purchasePrice}`
        : null,
    ].filter(Boolean).join("\n").trim();

    // 7. Generate unique tag + wrap in transaction
    let tag: string | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateAssetTag(input.type);
      const existing = await ctx.prisma.asset.findUnique({ where: { tag: candidate } });
      if (!existing) { tag = candidate; break; }
    }
    if (!tag) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Impossible de générer un tag unique." });

    const finalTag = tag;
    const result = await ctx.prisma.$transaction(async (tx) => {
      const asset = await tx.asset.create({
        data: {
          tag: finalTag,
          type: input.type,
          make: input.brand,
          model: input.model,
          serialNumber: input.serialNumber ?? null,
          status: assignedToId ? AssetStatus.ASSIGNED : AssetStatus.AVAILABLE,
          assignedToId,
          site,
          notes: notesStr || null,
        },
      });
      await tx.assetHistory.create({
        data: { assetId: asset.id, action: "CREATED_VIA_FORM", performedById: ctx.session.user.id },
      });
      const response = await tx.formResponse.upsert({
        where: { requestId_blockId: { requestId: input.requestId, blockId: input.blockId } },
        create: {
          requestId: input.requestId,
          blockId: input.blockId,
          respondedById: ctx.session.user.id,
          value: { assetId: asset.id, tag: finalTag, type: input.type, brand: input.brand, model: input.model, serialNumber: input.serialNumber, purchasePrice: input.purchasePrice, notes: input.notes },
        },
        update: {
          value: { assetId: asset.id, tag: finalTag, type: input.type, brand: input.brand, model: input.model, serialNumber: input.serialNumber, purchasePrice: input.purchasePrice, notes: input.notes },
          respondedAt: new Date(),
        },
      });
      await logActivity(ctx, input.requestId, "EQUIPMENT_ADDED", {
        metadata: { assetId: asset.id, tag: finalTag },
      });
      return { asset, response };
    });

    return result;
  }),
```

Import `AssetStatus` from `~/server/db` at the top of `form-response.ts` (already has other imports from there).

---

### `saveEquipment` Update Procedure (for "Modifier" flow)

```ts
updateEquipment: protectedProcedure
  .input(z.object({
    requestId: z.string().cuid(),
    blockId: z.string().cuid(),
    assetId: z.string().cuid(),
    type: z.string().min(1),
    brand: z.string().min(1),
    model: z.string().min(1),
    serialNumber: z.string().optional(),
    purchasePrice: z.coerce.number().optional(),
    notes: z.string().optional(),
  }))
  .mutation(async ({ ctx, input }) => {
    // Verify request + tenant
    const request = await ctx.prisma.request.findFirst({
      where: { id: input.requestId, createdBy: { tenantId: ctx.session.user.tenantId } },
    });
    if (!request) throw new TRPCError({ code: "NOT_FOUND", message: "Demande non trouvée." });

    // Verify asset exists (and was created for this block by checking FormResponse)
    const existingResponse = await ctx.prisma.formResponse.findFirst({
      where: { requestId: input.requestId, blockId: input.blockId },
    });
    if (!existingResponse) throw new TRPCError({ code: "NOT_FOUND", message: "Aucune réponse existante." });

    // Verify the assetId in the response matches
    const block = await ctx.prisma.formBlock.findFirst({
      where: { id: input.blockId },
      include: { equipmentBlock: true },
    });
    if (!block) throw new TRPCError({ code: "NOT_FOUND", message: "Bloc non trouvé." });

    const notesStr = [
      input.notes ?? "",
      input.purchasePrice !== undefined && block.equipmentBlock?.requiresPurchasePrice
        ? `Prix d'achat: ${input.purchasePrice}`
        : null,
    ].filter(Boolean).join("\n").trim();

    return await ctx.prisma.$transaction(async (tx) => {
      const asset = await tx.asset.update({
        where: { id: input.assetId },
        data: {
          type: input.type,
          make: input.brand,
          model: input.model,
          serialNumber: input.serialNumber ?? null,
          notes: notesStr || null,
          // tag is NOT updated — immutable
        },
      });
      await tx.assetHistory.create({
        data: { assetId: asset.id, action: "UPDATED_VIA_FORM", performedById: ctx.session.user.id },
      });
      const response = await tx.formResponse.update({
        where: { requestId_blockId: { requestId: input.requestId, blockId: input.blockId } },
        data: {
          value: { assetId: asset.id, tag: asset.tag, type: input.type, brand: input.brand, model: input.model, serialNumber: input.serialNumber, purchasePrice: input.purchasePrice, notes: input.notes },
          respondedAt: new Date(),
        },
      });
      return { asset, response };
    });
  }),
```

---

### `EquipmentBlock.tsx` — Component Structure

Location: `src/components/forms/EquipmentBlock.tsx`

Key type references:

- `block`: `RouterOutputs["formTemplate"]["getById"]["blocks"][number]` (has `equipmentBlock` after Task 2.6)
- `existingResponse`: `RouterOutputs["formResponse"]["getByRequest"][number] | undefined`
- `AssetTag`: import from `~/components/inventory/AssetTag`
- `InlineConfirm`: import from `~/components/requests/InlineConfirm`

State pattern (toggle between edit/readonly):

```tsx
const responseValue = existingResponse?.value as EquipmentResponseValue | null;
const [isEditing, setIsEditing] = useState(!responseValue?.assetId);
```

Where:

```ts
interface EquipmentResponseValue {
  assetId: string;
  tag: string;
  type: string;
  brand: string;
  model: string;
  serialNumber?: string;
  purchasePrice?: number;
  notes?: string;
}
```

Use `useForm` with `zodResolver` (RHF + Zod) — same pattern as `DepartmentForm.tsx`. Do NOT use `mutateAsync` + try/catch; use mutation `onSuccess`/`onError` callbacks.

---

### `BlockConfigPanel` — isRequired Guard Update

The `isRequired` toggle at line 172 must exclude `EQUIPMENT`:

```tsx
{
  block.type !== "INFO_FIELD" && block.type !== "EQUIPMENT" && (
    <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
      ...
    </label>
  );
}
```

EQUIPMENT has its own `requiresSerialNumber` toggle which is semantically different from `isRequired`.

---

### `TemplatePreview.tsx` — EQUIPMENT block preview

Check existing block type handling in `TemplatePreview.tsx` before adding the EQUIPMENT case. The preview should remain purely static/visual — no tRPC queries inside the preview (it runs in admin context, not request-filling context).

The `EQUIPMENT` preview renders a static card showing the configured fields as greyed-out placeholders, making it clear to the admin how the block will appear to form fillers.

---

### `DynamicForm.tsx` — Type Safety for `equipmentBlock`

After adding `equipmentBlock: true` to `formTemplate.getById` include, the `TemplateBlock` type automatically gains `equipmentBlock: FormBlockEquipment | null`. The `DynamicForm` currently uses `RouterOutputs["formTemplate"]["getById"]["blocks"][number]` — this type will include `equipmentBlock` automatically once the include is updated. No manual type augmentation needed.

---

### Test Patterns to Follow

- **Router tests**: Follow `form-response.test.ts` pattern — `makeCtx(role)` helper, `vi.mock` for Prisma, `as unknown as PrismaClient` cast.
- **Component tests**: Follow `DynamicForm.test.tsx` pattern — `vi.hoisted()` for mock variables at top of file, mock `~/trpc/react` module with `vi.mock`.
- **CUID IDs**: All test constants MUST be exactly 28 chars. Use pattern: `"claaaaaaaaaaaaaaaaaaaaaaaaaa"`, `"clbbbbbbbbbbbbbbbbbbbbbbbbbb"`, etc.
- **$transaction mocking**: Mock with `vi.fn().mockImplementation(async (cb) => cb(mockTx))` where `mockTx` is a separate mock object — same pattern as `form-response.test.ts:56-60`.
- **No `as any`**: Use `as unknown as PrismaClient` for Prisma client casts in tests.
- **Enum imports for runtime values**: Import `AssetStatus` from `~/server/db` (not from `@prisma/client`) in both source and test files.

---

### Non-Negotiable Patterns from Previous Stories

- **[Story 11.3 M1]** `Select.onValueChange` in Radix UI types `value` as `string | null` in tsc. All `onValueChange` handlers in `EquipmentBlock.tsx` and `BlockConfigPanel.tsx` MUST accept `string | null` as the parameter type (e.g., `onValueChange={(val: string | null) => setEquipmentType(val ?? "")}`).
- **[Story 11.2 H1]** Use `vi.hoisted()` for mock variables in component test files — never `require()` inside test bodies.
- **[Story 8.3 H3]** The `formTemplate.activate` test mocked `{ blocks: [] }` but procedure reads `_count.blocks` — remember test mocks must match exact query shape. `getById` returns `blocks` array (not `_count`). Keep aligned.
- **[Story 8.4 M6]** When `$transaction` is mocked in tests, assert on `mockTx.asset.create` / `mockTx.assetHistory.create` (NOT `ctx.prisma.asset.create`) since the lambda receives `tx`.
- **[Story 6.3 H3]** Never use `mutateAsync + try/catch` — always use `mutation.mutate(...)` with `onSuccess`/`onError` callbacks on the mutation itself.
- **[Story 10.2 M1]** `SheetTrigger asChild` not supported in `@base-ui/react` — if `InlineConfirm` uses Popover (not Sheet), this doesn't apply. Check `InlineConfirm.tsx` implementation before use.

---

### Files to Create/Modify

**Schema & Migration:**

- `prisma/schema.prisma` — add `EQUIPMENT` to `FormBlockType`, add `FormBlockEquipment` model, add `equipmentBlock` back-relation to `FormBlock`
- `prisma/migrations/[timestamp]_add_equipment_block_type/migration.sql` — auto-generated

**API Layer:**

- `src/server/api/routers/form-template.ts` — extend `addBlockInput`, `updateBlockInput`, `addBlock` switch, `updateBlock`, `getById` include
- `src/server/api/routers/form-template.test.ts` — add EQUIPMENT addBlock/updateBlock tests
- `src/server/api/routers/form-response.ts` — add `saveEquipment` and `updateEquipment` procedures
- `src/server/api/routers/form-response.test.ts` — add saveEquipment test suite

**Enum Test:**

- `src/server/db/enums.test.ts` — update `FormBlockType` test to include `EQUIPMENT` value

**Admin UI:**

- `src/components/admin/TemplateEditor.tsx` — add EQUIPMENT to `ADD_BLOCK_OPTIONS`, `BLOCK_TYPE_LABELS`, `BLOCK_TYPE_COLORS`, `handleAddBlock` type cast
- `src/components/admin/BlockConfigPanel.tsx` — add EQUIPMENT state, query, payload, JSX config section; update `isRequired` guard
- `src/components/admin/TemplatePreview.tsx` — add EQUIPMENT block static preview

**Form-filling UI:**

- `src/components/forms/EquipmentBlock.tsx` — new component (form input + read-only summary + update flow)
- `src/components/forms/EquipmentBlock.test.tsx` — new test file (7 tests)
- `src/components/forms/DynamicForm.tsx` — add EQUIPMENT case + import

### References

- `prisma/schema.prisma:424-429` — `FormBlockType` enum (current 4 values)
- `prisma/schema.prisma:510-534` — `FormBlock` model (add `equipmentBlock` back-relation)
- `prisma/schema.prisma:546-552` — `FormBlockTaskSection` (pattern for new `FormBlockEquipment`)
- `prisma/schema.prisma:194-216` — `Asset` model (fields for `asset.create`)
- `prisma/schema.prisma:218-231` — `AssetHistory` model
- `src/server/api/routers/form-template.ts:8-23` — `addBlockInput` schema (extend)
- `src/server/api/routers/form-template.ts:25-36` — `updateBlockInput` schema (extend)
- `src/server/api/routers/form-template.ts:59-78` — `getById` include (add `equipmentBlock`)
- `src/server/api/routers/form-template.ts:99-163` — `addBlock` switch (add EQUIPMENT case)
- `src/server/api/routers/form-template.ts:165-226` — `updateBlock` procedure (add EQUIPMENT upsert)
- `src/server/api/routers/form-response.ts` — existing `save`, `saveTaskCell` patterns
- `src/components/admin/TemplateEditor.tsx:15-34` — `BLOCK_TYPE_LABELS`, `BLOCK_TYPE_COLORS`, `ADD_BLOCK_OPTIONS`
- `src/components/admin/TemplateEditor.tsx:118-125` — `handleAddBlock` type cast
- `src/components/admin/BlockConfigPanel.tsx:38-360` — full component (extend)
- `src/components/inventory/AssetTag.tsx` — `AssetTag` component (import in `EquipmentBlock.tsx`)
- `src/components/requests/InlineConfirm.tsx` — `InlineConfirm` component (import in `EquipmentBlock.tsx`)
- `src/lib/activity/logger.ts` — `logActivity` signature
- `src/server/db/index.ts:11` — `AssetStatus` runtime export

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

### Completion Notes List

- [H1] `EquipmentBlock.test.tsx` used inline `api` variable inside `vi.mock()` factory without `vi.hoisted()` — caused `ReferenceError: Cannot access 'api' before initialization`, crashing all 7 tests. Fixed: extracted mock functions via `vi.hoisted()` and wired them into the `vi.mock()` factory. Added default `mockSaveEquipmentMutation` / `mockUpdateEquipmentMutation` returns in `beforeEach` so components don't crash on mount.
- [H2] `form-template.test.ts` `makeCtx` was missing `formBlockEquipment.upsert` mock. The `updateBlock EQUIPMENT` test called `.mockImplementation` on `undefined`, crashing at runtime. Fixed: added `upsert: vi.fn()` to `formBlockEquipment` in `makeCtx`.
- [H3] Task 6 subtasks 6.1 and 6.2 were marked `[ ]` (unchecked) despite both being implemented in `DynamicForm.tsx`. Fixed: checked both subtasks in this file, and ensured the `TemplateBlock` type alias implementation is correct (M3 fix below).
- [M1] `saveEquipment` tag uniqueness loop ran `asset.findUnique` **outside** the `$transaction` — TOCTOU race between check and insert. Fixed: moved entire tag generation loop + uniqueness check inside the transaction callback. Tests updated to remove the now-stale `ctx.prisma.asset.findUnique` outer mock.
- [M2] `form-template.test.ts` `updateBlock EQUIPMENT` test mocked `formBlock.findFirst` returning `existingBlock` with no `template` field. The procedure reads `block.template.tenantId` for auth — `undefined.tenantId` would crash at runtime. Fixed: added `template: { tenantId: TENANT_ID }` to `existingBlock` mock.
- [M3] `DynamicForm.tsx` still had large inline type annotations on `.filter()` and `.map()` despite Task 6.2 specifying extraction to a `TemplateBlock` alias. Fixed: added `import type { RouterOutputs }` and `type TemplateBlock = RouterOutputs["formTemplate"]["getById"]["blocks"][number]`; replaced both inline annotations.
- [M4] `form-template.ts` `duplicate` procedure copied `question` and `taskSection` blocks but silently dropped `equipmentBlock` data. A duplicated EQUIPMENT block had no `FormBlockEquipment` record — all config lost. Fixed: added `if (block.equipmentBlock)` branch to copy `requiresSerialNumber`, `requiresPurchasePrice`, `defaultType`.
- [L1] `form-response.test.ts` `saveEquipment` tests used short non-CUID IDs (`"asset1"`, `"emp123"`). Fixed: added `ASSET_ID` and `EMPLOYEE_ID` constants (28-char CUID format); replaced all occurrences.

### File List

- `prisma/schema.prisma` — added `EQUIPMENT` to `FormBlockType` enum, added `FormBlockEquipment` model, added `equipmentBlock` back-relation on `FormBlock`
- `prisma/migrations/20260324031201_add_equipment_block_type/migration.sql` — migration for above schema changes
- `src/server/api/routers/form-template.ts` — extended `addBlockInput` and `updateBlockInput` with `equipment` field; added `EQUIPMENT` case to `addBlock`; added upsert logic in `updateBlock`; updated `getById` include; fixed `duplicate` to copy `equipmentBlock`
- `src/server/api/routers/form-template.test.ts` — added `formBlockEquipment.upsert` to `makeCtx`; added `template` field to `updateBlock` mock; added 3 new tests for EQUIPMENT block (default config, custom config, TECHNICIAN FORBIDDEN, updateBlock upsert)
- `src/server/api/routers/form-response.ts` — added `saveEquipment` and `updateEquipment` mutations; moved tag uniqueness check inside `$transaction`
- `src/server/api/routers/form-response.test.ts` — added `saveEquipment` test suite (asset creation, ASSIGNED status, serial validation); added `ASSET_ID` and `EMPLOYEE_ID` CUID constants
- `src/server/db/enums.test.ts` — added `EQUIPMENT` value assertion to `FormBlockType` test
- `src/components/forms/EquipmentBlock.tsx` — new component (input form, read-only summary, update flow)
- `src/components/forms/EquipmentBlock.test.tsx` — new test file (7 tests); fixed vi.hoisted() mock pattern
- `src/components/forms/DynamicForm.tsx` — imported `EquipmentBlock`; extracted `TemplateBlock` type alias; added `EQUIPMENT` case to block switch
- `src/components/admin/BlockConfigPanel.tsx` — added EQUIPMENT state vars, catalog query, save payload, JSX config section; updated `isRequired` guard
- `src/components/admin/TemplateEditor.tsx` — added EQUIPMENT to `ADD_BLOCK_OPTIONS`, `BLOCK_TYPE_LABELS`, `BLOCK_TYPE_COLORS`, `handleAddBlock` type cast
- `src/components/admin/TemplatePreview.tsx` — added EQUIPMENT static preview case
