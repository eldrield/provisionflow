# Story 4.6: Unresolved Asset Flagging & Admin Notification

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a Main Admin,
I want to be notified when a scanned asset tag is not found in inventory and see all flagged assets in one place,
so that unknown hardware is never silently ignored.

## Acceptance Criteria

1. **Given** a tag lookup via `asset.scan` finds no matching `Asset` record, **When** `asset.scan` runs, **Then** the tag is saved to an `UnresolvedAsset` model with: `tag`, `reportedById`, `reportedAt`, `status: OPEN`

2. **Given** an `UnresolvedAsset` is created, **When** `dispatch('asset.unresolved', { assetTag })` fires, **Then** the Main Admin receives: "Un actif n'a pas été trouvé dans l'inventaire : [tag]." within 5 minutes (NFR13, FR35)

3. **Given** a Main Admin views `/inventory`, **When** they open the "Actifs non résolus" tab, **Then** all `OPEN` unresolved assets are listed with: tag, reporter name, and reported date

4. **Given** a Main Admin clicks "Créer cet actif" on an unresolved entry, **When** the `NewAssetForm` opens (i.e. `AssetForm`), **Then** the `tag` field is pre-filled and on submission the `UnresolvedAsset.status` transitions to `RESOLVED`

5. **Given** a Main Admin dismisses an unresolved asset, **When** `unresolvedAsset.dismiss` adminProcedure runs, **Then** the status transitions to `DISMISSED` and it no longer appears in the `OPEN` list

## Tasks / Subtasks

- [ ] Task 1: Add `asset.scan` and `unresolvedAsset` procedures to `inventory.ts` (AC: 1, 5)
  - [ ] Subtask 1.1: `inventory.scan` — technicianProcedure:

    ```ts
    // Input: z.object({ tag: z.string().min(1) })
    // Logic:
    // 1. Look up Asset by tag: ctx.prisma.asset.findUnique({ where: { tag: input.tag } })
    // 2. If found → return { found: true, asset }
    // 3. If not found:
    //    a. Create UnresolvedAsset: { tag, reportedById: ctx.session.user.id, status: OPEN }
    //    b. Fire dispatch('asset.unresolved', { assetTag: input.tag, prisma: ctx.prisma })
    //    c. Return { found: false, unresolvedAssetId: created.id }
    // Return type discriminated union — do NOT throw TRPCError for not-found (it's a valid scan outcome)
    ```

  - [ ] Subtask 1.2: `inventory.getUnresolved` — adminProcedure:

    ```ts
    // Input: none
    // Where: { status: UnresolvedAssetStatus.OPEN }
    // Include: reportedBy: { select: { id, username } }
    // OrderBy: { reportedAt: "desc" }
    ```

  - [ ] Subtask 1.3: `inventory.dismissUnresolved` — adminProcedure:

    ```ts
    // Input: z.object({ id: z.string().cuid() })
    // Logic:
    // 1. findUnique to verify existence and current status
    // 2. If not found → NOT_FOUND: "Actif non résolu introuvable."
    // 3. If already DISMISSED or RESOLVED → BAD_REQUEST: "Cet actif a déjà été traité."
    // 4. update: { status: DISMISSED }
    // Return updated record
    ```

  - [ ] Subtask 1.4: `inventory.resolveUnresolved` — adminProcedure:

    ```ts
    // Input: z.object({ id: z.string().cuid() })
    // Called after asset.create completes successfully (from UI layer)
    // Logic: update UnresolvedAsset.status to RESOLVED
    // If not found → NOT_FOUND: "Actif non résolu introuvable."
    // Return updated record
    ```

    **Note:** The transition to RESOLVED is triggered by the UI (after `asset.create` succeeds with pre-filled tag), not automatically server-side, because linking by tag requires a separate roundtrip. V1 resilience: if `resolveUnresolved` fails after `asset.create` succeeds, the `UnresolvedAsset` stays `OPEN` — the admin can dismiss it manually. Do not roll back the asset creation.

- [ ] Task 2: Implement `asset.unresolved` notification handler in `src/lib/notifications.ts` (AC: 2)
  - [ ] Subtask 2.1: Add `"asset.unresolved"` case to the `dispatch` switch — currently a `console.warn` stub:

    ```ts
    case "asset.unresolved":
      await handleAssetUnresolved(payload);
      break;
    ```

  - [ ] Subtask 2.2: Implement `handleAssetUnresolved`:

    ```ts
    async function handleAssetUnresolved(
      payload: NotificationPayload,
    ): Promise<void> {
      const { assetTag, prisma } = payload;
      if (!assetTag) return;

      // Find all ADMIN users with an email address
      const admins = await prisma.userAccount.findMany({
        where: { role: Role.ADMIN, isActive: true },
        select: { email: true },
      });

      const recipients = admins.filter(
        (a: { email?: string | null }): a is { email: string } =>
          typeof a.email === "string" && a.email.length > 0,
      );

      if (recipients.length === 0) return;

      const { html, text } = await renderAssetUnresolved({ assetTag });

      await Promise.allSettled(
        recipients.map((a: { email: string }) =>
          sendEmail({
            to: a.email,
            subject: `Actif non trouvé en inventaire — ${assetTag}`,
            html,
            text,
          }),
        ),
      );
    }
    ```

  - [ ] Subtask 2.3: Add import at top of `notifications.ts`:

    ```ts
    import { renderTemplate as renderAssetUnresolved } from "~/lib/email/templates/AssetUnresolved";
    ```

    `AssetUnresolved.tsx` already exists at `src/lib/email/templates/AssetUnresolved.tsx` with `renderTemplate` exported — **do not recreate it**.

- [ ] Task 3: Create `src/components/inventory/UnresolvedAssetPanel.tsx` (AC: 3, 4, 5)
  - [ ] Subtask 3.1: Accept no props (admin-only, queries directly):

    ```ts
    // Queries: api.inventory.getUnresolved.useQuery()
    // Mutations: dismissUnresolved, resolveUnresolved
    ```

  - [ ] Subtask 3.2: Render table with columns: Tag | Signalé par | Date signalée | Actions

    ```tsx
    // Each row:
    <tr key={item.id} className="border-b border-slate-700">
      <td>
        <span className="font-mono text-slate-200 text-sm bg-slate-700 px-2 py-1 rounded">
          {item.tag}
        </span>
      </td>
      <td className="text-slate-300 text-sm">{item.reportedBy.username}</td>
      <td className="text-slate-400 text-sm">{formatDate(item.reportedAt)}</td>
      <td>
        {/* "Créer cet actif" button — opens AssetForm with pre-filled tag */}
        {/* "Ignorer" button — triggers InlineConfirm → dismissUnresolved */}
      </td>
    </tr>
    ```

  - [ ] Subtask 3.3: "Créer cet actif" action — opens `AssetForm` with `initialTag={item.tag}`:
    - Track `creatingForEntry: { id: string; tag: string } | null` state
    - When `AssetForm.onSuccess` fires → call `resolveUnresolved({ id: creatingForEntry.id })` → invalidate `getUnresolved` → close form

  - [ ] Subtask 3.4: "Ignorer" (dismiss) action — use `InlineConfirm`:

    ```tsx
    <InlineConfirm
      message={`Ignorer l'actif "${item.tag}" ? Il ne réapparaîtra plus dans cette liste.`}
      onConfirm={() => dismissMutation.mutate({ id: item.id })}
      confirmText="Ignorer"
      cancelText="Annuler"
      isPending={dismissMutation.isPending && pendingDismissId === item.id}
    >
      <button className="text-sm text-slate-400 hover:text-slate-200 px-3 py-1 rounded border border-slate-700 hover:border-slate-500 transition-colors">
        Ignorer
      </button>
    </InlineConfirm>
    ```

    Track `pendingDismissId: string | null` — same per-item spinner pattern as `SoftwareLicensePanel`.

  - [ ] Subtask 3.5: Loading state — skeleton rows (`bg-slate-700 animate-pulse h-8 rounded`) while loading

  - [ ] Subtask 3.6: Empty state — `<p className="text-slate-400 text-sm py-4">Aucun actif non résolu.</p>`

  - [ ] Subtask 3.7: `dismissMutation` cache invalidation:

    ```ts
    onSuccess: async () => {
      toast.success("Actif ignoré.");
      await utils.inventory.getUnresolved.invalidate();
      setPendingDismissId(null);
    };
    ```

  - [ ] Subtask 3.8: `resolveUnresolved` mutation cache invalidation:

    ```ts
    onSuccess: async () => {
      toast.success("Actif créé et résolu.");
      await utils.inventory.getUnresolved.invalidate();
      await utils.inventory.getAll.invalidate();
      setCreatingForEntry(null);
    };
    ```

- [ ] Task 4: Modify `AssetForm` to accept optional `initialTag` prop (AC: 4)
  - [ ] Subtask 4.1: Add `initialTag?: string` to `AssetFormProps`:

    ```ts
    interface AssetFormProps {
      asset?: RouterOutputs["inventory"]["getAll"][0];
      initialTag?: string; // ← new: pre-fills tag field for unresolved asset resolution
      onSuccess: () => void;
      onCancel: () => void;
      isOpen: boolean;
    }
    ```

  - [ ] Subtask 4.2: Use `initialTag` as `defaultValues.tag` when no `asset` prop is provided:

    ```ts
    defaultValues: asset ? { tag: asset.tag, ... } : {
      tag: initialTag ?? "",
      type: "",
      make: "",
      model: "",
      serialNumber: "",
      site: "",
      notes: "",
    },
    ```

    **Touch ONLY** the `defaultValues` section and the `AssetFormProps` interface — do not modify any other logic in `AssetForm.tsx`.

- [ ] Task 5: Add "Actifs non résolus" tab to `/inventory` page (AC: 3)
  - [ ] Subtask 5.1: Import `UnresolvedAssetPanel` in `src/app/(app)/inventory/page.tsx`

  - [ ] Subtask 5.2: Add third tab to the existing `Tabs` component (after "Licences"):

    ```tsx
    <TabsTrigger value="non-resolus">Non résolus</TabsTrigger>
    // ...
    <TabsContent value="non-resolus">
      {isAdmin ? (
        <UnresolvedAssetPanel
          onCreateAsset={(tag) => {
            /* handled internally by UnresolvedAssetPanel */
          }}
        />
      ) : (
        <p className="text-slate-400 text-sm py-4">Accès réservé aux administrateurs.</p>
      )}
    </TabsContent>
    ```

    **Simpler approach:** `UnresolvedAssetPanel` handles everything internally (no prop drilling needed). Just render `<UnresolvedAssetPanel />` inside the tab, gated by `isAdmin`. The `AssetForm` used inside the panel handles its own Sheet open/close state.

  - [ ] Subtask 5.3: Pass `initialTag` from `UnresolvedAssetPanel` state to `AssetForm` — the panel tracks `creatingForEntry` and renders its own `AssetForm` instance. Do **not** reuse the existing `isCreateFormOpen` / `AssetForm` from the parent page — the panel owns its own form lifecycle.

- [ ] Task 6: Write tests (AC: 1, 5)
  - [ ] Subtask 6.1: Add tests to `src/server/api/routers/inventory.test.ts` (extend existing file):

    Mock additions needed:

    ```ts
    unresolvedAsset: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
    ```

    Also mock `notifications` module:

    ```ts
    vi.mock("~/lib/notifications", () => ({
      dispatch: vi.fn().mockResolvedValue(undefined),
    }));
    ```

    Test cases to add:
    - `inventory.scan` — returns `{ found: true, asset }` when asset exists by tag
    - `inventory.scan` — creates UnresolvedAsset and calls `dispatch('asset.unresolved', ...)` when tag not found
    - `inventory.scan` — returns `{ found: false }` when tag not found
    - `inventory.getUnresolved` — returns only OPEN unresolved assets
    - `inventory.dismissUnresolved` — transitions status to DISMISSED
    - `inventory.dismissUnresolved` — throws NOT_FOUND when id does not exist
    - `inventory.dismissUnresolved` — throws BAD_REQUEST when already DISMISSED
    - `inventory.resolveUnresolved` — transitions status to RESOLVED
    - `inventory.resolveUnresolved` — throws NOT_FOUND when id does not exist

  - [ ] Subtask 6.2: Run `pnpm typecheck` → 0 errors
  - [ ] Subtask 6.3: Run `pnpm lint` → 0 errors
  - [ ] Subtask 6.4: Run `pnpm test` → all existing tests passing + new tests pass (baseline: 220 passing)

## Dev Notes

### `UnresolvedAsset` Model — Already Exists in Schema

`UnresolvedAsset` is fully defined in `prisma/schema.prisma:214-226`:

```prisma
model UnresolvedAsset {
    id           String               @id @default(cuid())
    tag          String
    reportedById String
    reportedAt   DateTime             @default(now())
    status       UnresolvedAssetStatus @default(OPEN)

    reportedBy UserAccount @relation("reportedUnresolvedAssets", fields: [reportedById], references: [id])

    @@index([status])
    @@index([reportedAt])
    @@index([tag])
}
```

`UnresolvedAssetStatus` enum: `OPEN | RESOLVED | DISMISSED` — already in schema at line 66.

**No new Prisma migrations required.**

`UserAccount.reportedUnresolvedAssets` back-relation already declared at `schema.prisma:90`.

[Source: prisma/schema.prisma:66-70, 214-226]

---

### `asset.scan` — Return Shape (Not an Error Path)

A not-found scan result is **not** an error — it is a valid business outcome (technician scanned a barcode not yet in inventory). Do **not** throw `TRPCError`. Return a discriminated union:

```ts
// Found:
return { found: true as const, asset: updatedAsset };

// Not found:
return { found: false as const, unresolvedAssetId: created.id };
```

This preserves type safety on the client without error boundary trapping.

[Source: docs/planning-artifacts/epics.md#Story 4.6, AC1]

---

### `asset.scan` — `dispatch` Call Pattern

Mirrors the pattern used after `request.close` in `src/server/api/routers/request.ts`. Fire-and-forget within the procedure after the DB write:

```ts
// After creating UnresolvedAsset:
void dispatch("asset.unresolved", { assetTag: input.tag, prisma: ctx.prisma });
```

Use `void` (not `await`) — consistent with Story 3.4 notification pattern where dispatch errors are caught internally in `notifications.ts` and do not block the procedure response.

Import at top of `inventory.ts`:

```ts
import { dispatch } from "~/lib/notifications";
```

[Source: src/lib/notifications.ts — dispatch catches all errors internally]

---

### Notification Handler — `asset.unresolved` Stub Already Exists

`src/lib/notifications.ts:49` currently stubs this event with `console.warn`:

```ts
case "asset.unresolved":
  console.warn("[notifications] asset.unresolved handler not yet implemented (Epic 4)");
  break;
```

Replace this stub with a real handler — `renderTemplate` is already exported from `AssetUnresolved.tsx`. **Do not recreate the template.**

The `NotificationPayload` interface already includes `assetTag?: string` at `notifications.ts:29`.

[Source: src/lib/notifications.ts:12-59]
[Source: src/lib/email/templates/AssetUnresolved.tsx:48-52]

---

### `UnresolvedAssetStatus` — Import Pattern

Import at runtime (same pattern as `AssetStatus` in `inventory.ts`):

```ts
import { AssetStatus, UnresolvedAssetStatus } from "~/server/db";
```

`src/server/db/index.ts` exports all Prisma enums as runtime values (established in Story 2.1 code review). Do not use `@prisma/client` direct enum import.

[Source: src/server/db/index.ts — `export { ..., UnresolvedAssetStatus }` pattern]
[Source: src/server/api/routers/inventory.ts:4 — `import { AssetStatus } from "~/server/db"`]

---

### `UnresolvedAssetPanel` — Component Location & Imports

Create at `src/components/inventory/UnresolvedAssetPanel.tsx` (co-located with other inventory components).

Key imports:

```tsx
"use client";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "~/trpc/react";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
import { AssetForm } from "~/components/inventory/AssetForm";
```

`InlineConfirm` cross-feature import is acceptable — established in Story 4.5 (`SoftwareLicensePanel` does the same).

[Source: src/components/inventory/SoftwareLicensePanel.tsx — cross-feature InlineConfirm import]

---

### `AssetForm` Pre-fill — Minimal Touch Rule

`AssetForm` uses React Hook Form `defaultValues`. Since `defaultValues` are only read on mount (not on prop change), the `initialTag` prop only works when the form is freshly opened. The `UnresolvedAssetPanel` must unmount/remount the form between different entries — track `creatingForEntry` as `{ id: string; tag: string } | null` and key the `AssetForm` on `creatingForEntry?.id` if needed to force remount.

**Touch ONLY** the `AssetFormProps` interface and the `defaultValues` block in `AssetForm.tsx`. Do not modify form submission logic, field layout, or validation.

[Source: src/components/inventory/AssetForm.tsx:26-60]

---

### `inventory.ts` — `UnresolvedAsset` Prisma Access Pattern

`ctx.prisma.unresolvedAsset` follows the camelCase Prisma model accessor convention. The model is `UnresolvedAsset` in schema → Prisma client accessor is `ctx.prisma.unresolvedAsset`.

```ts
// Create:
const created = await ctx.prisma.unresolvedAsset.create({
  data: { tag: input.tag, reportedById: ctx.session.user.id },
});

// Query OPEN entries:
await ctx.prisma.unresolvedAsset.findMany({
  where: { status: UnresolvedAssetStatus.OPEN },
  include: { reportedBy: { select: { id: true, username: true } } },
  orderBy: { reportedAt: "desc" },
});

// Dismiss/resolve:
await ctx.prisma.unresolvedAsset.update({
  where: { id: input.id },
  data: { status: UnresolvedAssetStatus.DISMISSED },
});
```

[Source: prisma/schema.prisma:214-226]

---

### Date Formatting in `UnresolvedAssetPanel`

Use `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' })` — **no moment.js**:

```ts
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fr-CA", { dateStyle: "medium" }).format(
    date instanceof Date ? date : new Date(date),
  );
}
```

The `instanceof Date` guard is mandatory — superjson may deliver dates as strings in some edge cases (established in Story 4.5 code review fix [H2]).

[Source: docs/planning-artifacts/architecture.md#Format Patterns — ISO 8601]
[Source: docs/implementation-artifacts/4-5-software-license-tracking.md#Code Review Fixes — H2]

---

### Error Messages — French, Server-Defined

All `TRPCError` messages in French:

- `"Actif non résolu introuvable."` — NOT_FOUND (dismissUnresolved, resolveUnresolved)
- `"Cet actif a déjà été traité."` — BAD_REQUEST (dismiss/resolve on non-OPEN status)

Toast messages (client-side French):

- `"Actif ignoré."` — after successful dismiss
- `"Actif créé et résolu."` — after successful create+resolve flow

[Source: docs/planning-artifacts/architecture.md#tRPC Error Structure]

---

### Test File — Extend `inventory.test.ts`, Do Not Create New File

Story 4.6 adds procedures to `inventoryRouter` (not a new router). Extend the existing `src/server/api/routers/inventory.test.ts` with new `describe` blocks for `scan`, `getUnresolved`, `dismissUnresolved`, and `resolveUnresolved`.

Add `unresolvedAsset` mock to `mockPrisma`:

```ts
const mockPrisma = {
  asset: { findMany, findUnique, create, update, updateMany },
  assetHistory: { findMany, create },
  unresolvedAsset: {
    // ← add this
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  $transaction: vi.fn(),
};
```

Mock `~/lib/notifications` at the top of the file:

```ts
vi.mock("~/lib/notifications", () => ({
  dispatch: vi.fn().mockResolvedValue(undefined),
}));
```

[Source: src/server/api/routers/inventory.test.ts:1-65]

---

### `inventory.ts` Import Block — Additions Required

```ts
import { dispatch } from "~/lib/notifications";
import { AssetStatus, UnresolvedAssetStatus } from "~/server/db";
```

Replace current single-enum import line:

```ts
// Before:
import { AssetStatus } from "~/server/db";
// After:
import { AssetStatus, UnresolvedAssetStatus } from "~/server/db";
```

[Source: src/server/api/routers/inventory.ts:4]

---

### `root.ts` — No Changes Required

`inventoryRouter` is already registered in `src/server/api/root.ts:22`. New procedures added to `inventoryRouter` are automatically available on the client as `api.inventory.scan`, `api.inventory.getUnresolved`, etc.

[Source: src/server/api/root.ts:21]

---

### Git Intelligence (Recent Commits)

```
e509cde feat: Story 4.5 — software license tracking
5ad97ea feat: Story 4.4 — PC unassignment within departure requests
5f54702 feat: Story 4.3 — PC assignment within onboarding requests
5586bf4 feat: Story 4.2 — asset inventory view with filtering & admin CRUD
9ddefc0 feat: Story 4.1 — asset & license data models
```

Baseline: **220 tests passing** (from Story 4.5 — do not regress these).

---

### Project Structure Notes

Files to create/change this story:

```
src/server/api/routers/
  inventory.ts                  ← modified (add scan, getUnresolved, dismissUnresolved, resolveUnresolved)
  inventory.test.ts             ← modified (extend with new describe blocks + unresolvedAsset mock)
src/lib/
  notifications.ts              ← modified (implement asset.unresolved handler, remove console.warn stub)
src/components/inventory/
  UnresolvedAssetPanel.tsx      ← NEW (OPEN list + dismiss + create-and-resolve flow)
  AssetForm.tsx                 ← modified (add initialTag prop to AssetFormProps + defaultValues)
src/app/(app)/inventory/
  page.tsx                      ← modified (add "Non résolus" tab + UnresolvedAssetPanel)
```

**No new Prisma migrations.** `UnresolvedAsset` model and `UnresolvedAssetStatus` enum already migrated in Story 4.1.

**No new shadcn components.** All required UI primitives already installed.

**No changes to `root.ts`** — `inventoryRouter` already registered.

---

### References

- Story 4.6 ACs (5 criteria): [Source: docs/planning-artifacts/epics.md#Story 4.6]
- FR29 (unresolved asset flag + admin notification): [Source: docs/planning-artifacts/epics.md#FR29]
- FR35 (Main Admin notification when PC flagged as not found): [Source: docs/planning-artifacts/epics.md#FR35]
- `UnresolvedAsset` model: [Source: prisma/schema.prisma:214-226]
- `UnresolvedAssetStatus` enum: [Source: prisma/schema.prisma:66-70]
- `asset.assign` atomic pattern (reference for `scan` dispatch flow): [Source: src/server/api/routers/inventory.ts:205-247]
- `dispatch` function signature: [Source: src/lib/notifications.ts:33-59]
- `asset.unresolved` stub location: [Source: src/lib/notifications.ts:49]
- `AssetUnresolved` email template (already exists): [Source: src/lib/email/templates/AssetUnresolved.tsx]
- `InlineConfirm` component: [Source: src/components/requests/InlineConfirm.tsx]
- `AssetForm` component (to be modified): [Source: src/components/inventory/AssetForm.tsx:26-60]
- Inventory page (Tabs integration point): [Source: src/app/(app)/inventory/page.tsx]
- Per-item spinner pattern: [Source: src/components/inventory/SoftwareLicensePanel.tsx]
- superjson Date guard (instanceof Date): [Source: docs/implementation-artifacts/4-5-software-license-tracking.md#Code Review Fixes — H2]
- 3-level error handling: [Source: docs/planning-artifacts/architecture.md#Process Patterns — 3 Mandatory Levels]
- Intl date formatting (no moment.js): [Source: docs/planning-artifacts/architecture.md#Format Patterns]
- Test patterns: [Source: src/server/api/routers/inventory.test.ts]
- NFR2 (workflow actions < 1s): [Source: docs/planning-artifacts/architecture.md#NFR2]
- NFR13 (email < 5 min): [Source: docs/planning-artifacts/architecture.md#NFR13]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
