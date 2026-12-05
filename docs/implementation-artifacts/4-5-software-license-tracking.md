# Story 4.5: Software License Tracking

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As an IT Technician,
I want to view, assign, and revoke software licenses per employee and workstation,
so that license compliance is visible and manageable without external spreadsheets.

## Acceptance Criteria

1. **Given** a Technician views the software install task in an onboarding request, **When** the `SoftwareLicensePanel` renders, **Then** it shows all `SoftwareLicense` records with `assignedToId: null` as an assignable list with name and masked license key

2. **Given** a Technician assigns a license, **When** `license.assign` technicianProcedure runs with `{ licenseId, employeeId, assetId }`, **Then** `SoftwareLicense.assignedToId` and `assignedAssetId` are set and a success Toast appears

3. **Given** a Technician views the software revocation task in a departure request, **When** the `SoftwareLicensePanel` renders, **Then** it shows all licenses currently assigned to that employee with a "Révoquer" action per license

4. **Given** a Technician revokes a license, **When** `license.revoke` technicianProcedure runs, **Then** `assignedToId` and `assignedAssetId` are set to null and a success Toast appears

5. **Given** the `/inventory` page has a "Licences" tab, **When** a Technician navigates to it, **Then** all licenses are listed with: name, assigned user (or "Non assignée" in `text-slate-400`), assigned asset tag, expiry date — expiry ≤30 days renders in `text-amber-400`

## Tasks / Subtasks

- [x] Task 1: Create `src/server/api/routers/license.ts` with license procedures (AC: 1, 2, 3, 4)
  - [x] Subtask 1.1: `license.getUnassigned` — technicianProcedure:

    ```ts
    // Input: none (no filters needed for the assign panel)
    // Where: { assignedToId: null }
    // OrderBy: { name: "asc" }
    // Select: id, name, licenseKey, assignedToId, assignedAssetId, expiresAt
    ```

  - [x] Subtask 1.2: `license.getByEmployee` — technicianProcedure:

    ```ts
    // Input: z.object({ employeeId: z.string().cuid() })
    // Where: { assignedToId: employeeId }
    // Include: assignedAsset: { select: { id, tag } }
    // OrderBy: { name: "asc" }
    ```

  - [x] Subtask 1.3: `license.assign` — technicianProcedure:

    ```ts
    // Input: z.object({
    //   licenseId: z.string().cuid(),
    //   employeeId: z.string().cuid(),
    //   assetId: z.string().cuid().optional(),
    // })
    // Logic (wrap in prisma.$transaction):
    // 1. updateMany guard: where { id: licenseId, assignedToId: null }
    //    data: { assignedToId: employeeId, assignedAssetId: assetId ?? null }
    // 2. If updateResult.count === 0 → check existence → NOT_FOUND / BAD_REQUEST
    // 3. Return updated license with assignedTo + assignedAsset
    ```

    Use **same atomic `updateMany` guard** as `asset.assign` in `inventory.ts` — prevents race where
    two technicians assign the same license concurrently.

  - [x] Subtask 1.4: `license.revoke` — technicianProcedure:

    ```ts
    // Input: z.object({ licenseId: z.string().cuid() })
    // Logic (wrap in prisma.$transaction):
    // 1. updateMany guard: where { id: licenseId, assignedToId: { not: null } }
    //    data: { assignedToId: null, assignedAssetId: null }
    // 2. If updateResult.count === 0 → NOT_FOUND / BAD_REQUEST("Cette licence n'est pas assignée.")
    // 3. Return updated license
    ```

  - [x] Subtask 1.5: `license.getAll` — technicianProcedure:

    ```ts
    // Input: none
    // Include: assignedTo: { select: { id, username } },
    //          assignedAsset: { select: { id, tag } }
    // OrderBy: { name: "asc" }
    // Returns all licenses regardless of assignment status (for inventory tab)
    ```

  - [x] Subtask 1.6: Register `licenseRouter` in `src/server/api/root.ts`:

    ```ts
    import { licenseRouter } from "~/server/api/routers/license";
    // ...
    license: licenseRouter,
    ```

- [x] Task 2: Create `src/components/inventory/SoftwareLicensePanel.tsx` (AC: 1, 2, 3, 4)
  - [x] Subtask 2.1: Accept props interface:

    ```ts
    interface SoftwareLicensePanelProps {
      requestId: string;
      employeeId: string;
      requestType: "ONBOARDING" | "DEPARTURE";
    }
    ```

  - [x] Subtask 2.2: **ONBOARDING mode** — query `license.getUnassigned`, render assignable list:

    ```tsx
    // Each row:
    <div className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
      <div>
        <span className="text-slate-200 text-sm font-medium">
          {license.name}
        </span>
        {license.licenseKey && (
          <span className="text-slate-400 text-xs ml-2 font-mono">
            {maskLicenseKey(license.licenseKey)}
          </span>
        )}
      </div>
      <InlineConfirm
        message={`Assigner "${license.name}" à cet employé ?`}
        onConfirm={() =>
          assignMutation.mutate({ licenseId: license.id, employeeId })
        }
        confirmText="Assigner"
        cancelText="Annuler"
        isPending={assignMutation.isPending && pendingLicenseId === license.id}
      >
        <button className="text-sm text-blue-400 hover:text-blue-300 px-3 py-1 rounded border border-blue-800 hover:border-blue-600 transition-colors">
          Assigner
        </button>
      </InlineConfirm>
    </div>
    ```

    If no unassigned licenses: render `<p className="text-slate-400 text-sm">Aucune licence disponible.</p>`

  - [x] Subtask 2.3: **DEPARTURE mode** — query `license.getByEmployee`, render revokable list:

    ```tsx
    // Each row:
    <div className="flex items-center justify-between p-3 bg-slate-800 rounded-lg">
      <div>
        <span className="text-slate-200 text-sm font-medium">
          {license.name}
        </span>
        {license.assignedAsset && (
          <span className="text-slate-400 text-xs ml-2">
            ({license.assignedAsset.tag})
          </span>
        )}
      </div>
      <InlineConfirm
        message={`Révoquer "${license.name}" ? Cette licence sera de nouveau disponible.`}
        onConfirm={() => revokeMutation.mutate({ licenseId: license.id })}
        confirmText="Révoquer"
        cancelText="Annuler"
        isPending={revokeMutation.isPending && pendingLicenseId === license.id}
      >
        <button className="text-sm text-red-400 hover:text-red-300 px-3 py-1 rounded border border-red-800 hover:border-red-600 transition-colors">
          Révoquer
        </button>
      </InlineConfirm>
    </div>
    ```

    If no assigned licenses: render `<p className="text-slate-400 text-sm">Aucune licence assignée.</p>`

  - [x] Subtask 2.4: `maskLicenseKey` helper — inline function in the component file:

    ```ts
    function maskLicenseKey(key: string): string {
      if (key.length <= 8) return "••••••••";
      return key.slice(0, 4) + "••••" + key.slice(-4);
    }
    ```

  - [x] Subtask 2.5: `assignMutation` — full TanStack Query mutation:

    ```tsx
    const assignMutation = api.license.assign.useMutation({
      onSuccess: async () => {
        toast.success("Licence assignée.");
        await utils.license.getUnassigned.invalidate();
        setPendingLicenseId(null);
      },
      onError: (error: unknown) => {
        toast.error((error as { message: string }).message, { duration: 4000 });
        setPendingLicenseId(null);
      },
    });
    ```

  - [x] Subtask 2.6: `revokeMutation` — full TanStack Query mutation:

    ```tsx
    const revokeMutation = api.license.revoke.useMutation({
      onSuccess: async () => {
        toast.success("Licence révoquée.");
        await utils.license.getByEmployee.invalidate({ employeeId });
        setPendingLicenseId(null);
      },
      onError: (error: unknown) => {
        toast.error((error as { message: string }).message, { duration: 4000 });
        setPendingLicenseId(null);
      },
    });
    ```

  - [x] Subtask 2.7: Loading state — `animate-pulse bg-slate-700 h-10 rounded` skeleton while data fetches (same pattern as `AssetAssignPanel`)

  - [x] Subtask 2.8: Track `pendingLicenseId: string | null` state — same per-item spinner pattern as `AssetAssignPanel` (Story 4.4)

- [x] Task 3: Integrate `SoftwareLicensePanel` into `RequestDetail` (AC: 1, 3)
  - [x] Subtask 3.1: In `src/components/requests/RequestDetail.tsx`, add a new section below the asset panel for software licenses. Render only for ONBOARDING and DEPARTURE requests that are not COMPLETE:

    ```tsx
    {
      (request.type === "ONBOARDING" || request.type === "DEPARTURE") &&
        request.status !== RequestStatus.COMPLETE && (
          <div className="mt-6 border-t border-slate-700 pt-6">
            <h3 className="text-sm font-medium text-slate-400 uppercase tracking-wide mb-3">
              {request.type === "ONBOARDING"
                ? "Licences logicielles"
                : "Révocation des licences"}
            </h3>
            <SoftwareLicensePanel
              requestId={requestId}
              employeeId={request.assignedTechnicianId ?? request.createdById}
              requestType={request.type}
            />
          </div>
        );
    }
    ```

    **Touch ONLY** this addition — do not modify any other logic in `RequestDetail.tsx`.

- [x] Task 4: Add "Licences" tab to `/inventory` page (AC: 5)
  - [x] Subtask 4.1: Add `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` from shadcn/ui to `src/app/(app)/inventory/page.tsx`. Check if already installed via `src/components/ui/tabs.tsx`; if not, install with `npx shadcn@latest add tabs`.

  - [x] Subtask 4.2: Wrap the existing asset table content in `<TabsContent value="actifs">` and add a new `<TabsContent value="licences">` tab rendering a `LicenseTable` component.

  - [x] Subtask 4.3: Create `src/components/inventory/LicenseTable.tsx`:

    ```tsx
    // Queries: api.license.getAll.useQuery()
    // Columns: Nom | Clé masquée | Assignée à | Actif assigné | Expiration
    // Expiry rendering:
    // - null → "-"
    // - ≤30 days → text-amber-400 (with relative label "dans X jours")
    // - > 30 days → text-slate-300 formatted with Intl.DateTimeFormat('fr-CA')
    // "Assignée à" column:
    // - assignedTo.username or <span className="text-slate-400">Non assignée</span>
    // Loading state: skeleton rows (bg-slate-700 animate-pulse h-8 rounded)
    ```

    Key expiry helper (inline in component):

    ```ts
    function getDaysUntilExpiry(expiresAt: Date): number {
      return Math.ceil(
        (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
      );
    }
    ```

  - [x] Subtask 4.4: No Admin CRUD for licenses in this story — `LicenseTable` is read-only for technicians. Admin CRUD deferred to future story.

- [x] Task 5: Write tests (AC: 2, 4)
  - [x] Subtask 5.1: Create `src/server/api/routers/license.test.ts` (new file — `licenseRouter` is new):
    - `license.assign` — assigns license: sets `assignedToId`, `assignedAssetId`
    - `license.assign` — throws `NOT_FOUND` when license does not exist
    - `license.assign` — throws `BAD_REQUEST` when license already assigned
    - `license.revoke` — revokes license: sets `assignedToId → null`, `assignedAssetId → null`
    - `license.revoke` — throws `NOT_FOUND` when license does not exist
    - `license.revoke` — throws `BAD_REQUEST` when license not assigned
    - `license.getUnassigned` — returns only licenses with `assignedToId: null`
    - `license.getByEmployee` — returns licenses for given employeeId
    - `license.getAll` — returns all licenses with relations

  - [x] Subtask 5.2: Run `pnpm typecheck` → 0 errors
  - [x] Subtask 5.3: Run `pnpm lint` → 0 errors
  - [x] Subtask 5.4: Run `pnpm test` → all existing tests passing + new tests pass (baseline: 210 passing from Story 4.4)

## Dev Notes

### tRPC Router — `licenseRouter` Location & Pattern

Create a **new** file `src/server/api/routers/license.ts`. This is a standalone router, not an extension of `inventory.ts`. License procedures are domain-distinct from asset procedures.

```ts
import { createTRPCRouter } from "~/server/api/trpc";
import type { Prisma } from "@prisma/client";
import { technicianProcedure } from "~/lib/auth/rbac";
import { z } from "zod";
import { TRPCError } from "@trpc/server";

export const licenseRouter = createTRPCRouter({
  getUnassigned: technicianProcedure.query(async ({ ctx }) => { ... }),
  getByEmployee: technicianProcedure.input(...).query(async ({ ctx, input }) => { ... }),
  assign: technicianProcedure.input(...).mutation(async ({ ctx, input }) => { ... }),
  revoke: technicianProcedure.input(...).mutation(async ({ ctx, input }) => { ... }),
  getAll: technicianProcedure.query(async ({ ctx }) => { ... }),
});
```

Register in `src/server/api/root.ts`:

```ts
import { licenseRouter } from "~/server/api/routers/license";
// appRouter:
license: licenseRouter,
```

[Source: docs/planning-artifacts/architecture.md#API & Communication Patterns]

---

### `license.assign` — Atomic `updateMany` Guard Pattern

Mirrors the `asset.assign` pattern from `src/server/api/routers/inventory.ts:216-228`:

```ts
assign: technicianProcedure
  .input(z.object({
    licenseId: z.string().cuid(),
    employeeId: z.string().cuid(),
    assetId: z.string().cuid().optional(),
  }))
  .mutation(async ({ ctx, input }) => {
    const { licenseId, employeeId, assetId } = input;

    return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updateResult = await tx.softwareLicense.updateMany({
        where: { id: licenseId, assignedToId: null },
        data: { assignedToId: employeeId, assignedAssetId: assetId ?? null },
      });

      if (updateResult.count === 0) {
        const exists = await tx.softwareLicense.findUnique({ where: { id: licenseId }, select: { id: true } });
        if (!exists) throw new TRPCError({ code: "NOT_FOUND", message: "Licence introuvable." });
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cette licence est déjà assignée." });
      }

      return tx.softwareLicense.findUnique({
        where: { id: licenseId },
        include: {
          assignedTo: { select: { id: true, username: true } },
          assignedAsset: { select: { id: true, tag: true } },
        },
      });
    });
  }),
```

[Source: src/server/api/routers/inventory.ts:205-247 — `assign` procedure]

---

### `license.revoke` — Atomic Guard

```ts
revoke: technicianProcedure
  .input(z.object({ licenseId: z.string().cuid() }))
  .mutation(async ({ ctx, input }) => {
    return ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updateResult = await tx.softwareLicense.updateMany({
        where: { id: input.licenseId, assignedToId: { not: null } },
        data: { assignedToId: null, assignedAssetId: null },
      });

      if (updateResult.count === 0) {
        const exists = await tx.softwareLicense.findUnique({ where: { id: input.licenseId }, select: { id: true } });
        if (!exists) throw new TRPCError({ code: "NOT_FOUND", message: "Licence introuvable." });
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cette licence n'est pas assignée." });
      }

      return tx.softwareLicense.findUnique({ where: { id: input.licenseId } });
    });
  }),
```

**Note:** `where: { assignedToId: { not: null } }` — Prisma supports this for nullable fields. This is the correct way to guard "only revoke if currently assigned".

[Source: src/server/api/routers/inventory.ts:299-338 — `unassign` procedure mirrors this pattern]

---

### `SoftwareLicensePanel` — Component Location & Imports

Create at `src/components/inventory/SoftwareLicensePanel.tsx` (feature-based organization, co-located with other inventory components).

Key imports:

```tsx
"use client";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "~/trpc/react";
import { InlineConfirm } from "~/components/requests/InlineConfirm";
```

`InlineConfirm` is at `src/components/requests/InlineConfirm.tsx`. Cross-feature import is acceptable here — `InlineConfirm` is a shared UI primitive.

[Source: src/components/requests/InlineConfirm.tsx]

---

### V1 `employeeId` Convention — Same as Stories 4.3 and 4.4

`SoftwareLicense.assignedToId` FK points to `UserAccount`. The employee (onboarding/departing) does NOT necessarily have a `UserAccount`. **V1 resolution (identical to asset assignment):**

- `RequestDetail` passes `request.assignedTechnicianId ?? request.createdById` as `employeeId` to `SoftwareLicensePanel`
- `license.getByEmployee` queries `SoftwareLicense.assignedToId` for this value
- `license.assign` stores `employeeId` as `assignedToId` — same ID used by `getByEmployee` to retrieve it later

This is the established convention. Do not deviate from it.

[Source: docs/implementation-artifacts/4-3-pc-assignment-within-onboarding-requests.md#V1 employeeId Convention]
[Source: docs/implementation-artifacts/4-4-pc-unassignment-within-departure-requests.md#V1 employeeId Convention]

---

### `LicenseTable` — Expiry Color Logic

The ≤30-day amber warning is a hard requirement (AC5). Implement as:

```tsx
function getExpiryDisplay(expiresAt: Date | null) {
  if (!expiresAt) return { label: "-", className: "text-slate-400" };
  const days = Math.ceil(
    (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
  );
  const formatted = new Intl.DateTimeFormat("fr-CA", {
    dateStyle: "medium",
  }).format(expiresAt);
  if (days <= 30) {
    return {
      label: `${formatted} (dans ${days}j)`,
      className: "text-amber-400",
    };
  }
  return { label: formatted, className: "text-slate-300" };
}
```

**Never use `moment.js`** — use `Intl` API exclusively per architecture rules.

[Source: docs/planning-artifacts/architecture.md#Format Patterns — ISO 8601]

---

### Inventory Page — Tabs Integration

The `/inventory` page currently has no tabs. Add shadcn `Tabs` to split "Actifs" and "Licences":

```tsx
import { Tabs, TabsList, TabsTrigger, TabsContent } from "~/components/ui/tabs";

// Wrap existing content in:
<Tabs defaultValue="actifs">
  <TabsList className="mb-4">
    <TabsTrigger value="actifs">Actifs</TabsTrigger>
    <TabsTrigger value="licences">Licences</TabsTrigger>
  </TabsList>
  <TabsContent value="actifs">{/* existing asset table content */}</TabsContent>
  <TabsContent value="licences">
    <LicenseTable />
  </TabsContent>
</Tabs>;
```

Check if `src/components/ui/tabs.tsx` already exists before running `npx shadcn@latest add tabs`.

The existing header ("Inventaire des actifs" + "Nouvel actif" button) and the detail panel (`selectedAssetId`) should remain **outside** the Tabs component — they apply to the Actifs tab only. The detail panel renders conditionally based on `selectedAssetId`, which is only set from the AssetTable, so it will naturally not show during the Licences tab.

[Source: src/app/(app)/inventory/page.tsx]

---

### No New Prisma Migrations

`SoftwareLicense` model is fully defined in `prisma/schema.prisma:196-212` from Story 4.1. Fields used:

- `id`, `name`, `licenseKey?`, `assignedToId?`, `assignedAssetId?`, `expiresAt?`
- Relations: `assignedTo → UserAccount`, `assignedAsset → Asset`

No schema changes required.

[Source: prisma/schema.prisma:196-212]

---

### `maskLicenseKey` — Security Pattern

License keys should never be displayed in full in the UI. The mask function shows first 4 + last 4 chars with `••••` in the middle. Edge case: keys ≤8 chars → show `••••••••` entirely.

```ts
function maskLicenseKey(key: string): string {
  if (key.length <= 8) return "••••••••";
  return key.slice(0, 4) + "••••" + key.slice(-4);
}
```

This is a pure function — define it inline in `SoftwareLicensePanel.tsx` (not a shared utility, only used there).

---

### Test Patterns — Follow `inventory.test.ts` Conventions

From Stories 4.2–4.4 patterns in `src/server/api/routers/inventory.test.ts`:

- Use Vitest with `vi.mock` for Prisma
- Mock `$transaction` as `vi.fn().mockImplementation(async (fn) => fn(mockPrisma))`
- `mockPrisma.softwareLicense.updateMany.mockResolvedValue({ count: 1 })` for success
- `mockPrisma.softwareLicense.updateMany.mockResolvedValue({ count: 0 })` + set up `findUnique` for error paths
- Use hardcoded cuid-format IDs (e.g., `"cltest1234567890abcdef"`)
- Create `src/server/api/routers/license.test.ts` (new file — `licenseRouter` is a new standalone router)

Test file structure:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
// Mock setup mirrors inventory.test.ts
describe("licenseRouter", () => {
  describe("assign", () => { ... });
  describe("revoke", () => { ... });
  describe("getUnassigned", () => { ... });
  describe("getByEmployee", () => { ... });
  describe("getAll", () => { ... });
});
```

[Source: src/server/api/routers/inventory.test.ts]

---

### Error Handling — 3-Level Pattern

1. No form field inline errors (no React Hook Form in panel components)
2. Mutation errors → `toast.error((error as { message: string }).message, { duration: 4000 })`
3. Page-level → `app/error.tsx` boundary (automatic)

Server error messages (French, defined in `licenseRouter`):

- `"Licence introuvable."` — NOT_FOUND
- `"Cette licence est déjà assignée."` — BAD_REQUEST on assign
- `"Cette licence n'est pas assignée."` — BAD_REQUEST on revoke

[Source: docs/planning-artifacts/architecture.md#Process Patterns — 3 Mandatory Levels]

---

### Git Intelligence (Recent Commits)

```
5ad97ea feat: Story 4.4 — PC unassignment within departure requests
5f54702 feat: Story 4.3 — PC assignment within onboarding requests
5586bf4 feat: Story 4.2 — asset inventory view with filtering & admin CRUD
9ddefc0 feat: Story 4.1 — asset & license data models
22f7df6 feat: Story 3.4 — event-driven notification dispatcher
```

Baseline: **210 tests passing** (from Story 4.4 — do not regress these).

---

### Project Structure Notes

Files to create/change this story:

```
src/server/api/routers/
  license.ts                    ← NEW (licenseRouter: getUnassigned, getByEmployee, assign, revoke, getAll)
  license.test.ts               ← NEW (co-located tests for all procedures)
src/server/api/
  root.ts                       ← modified (register licenseRouter)
src/components/inventory/
  SoftwareLicensePanel.tsx      ← NEW (ONBOARDING assign + DEPARTURE revoke)
  LicenseTable.tsx              ← NEW (inventory tab — read-only all-licenses view)
src/components/requests/
  RequestDetail.tsx             ← modified (add SoftwareLicensePanel section)
src/app/(app)/inventory/
  page.tsx                      ← modified (add Tabs + Licences tab with LicenseTable)
```

**No new shadcn components expected** — `Tabs` should already be available at `src/components/ui/tabs.tsx` (it was listed in the architecture directory structure). Verify before running add command.

---

### References

- Story 4.5 ACs (5 criteria): [Source: docs/planning-artifacts/epics.md#Story 4.5]
- FR28 (Software license tracking per employee and workstation): [Source: docs/planning-artifacts/epics.md#FR28]
- `SoftwareLicense` model: [Source: prisma/schema.prisma:196-212]
- `AssetStatus` enum pattern: [Source: prisma/schema.prisma:58-64]
- `assign` procedure (atomic updateMany): [Source: src/server/api/routers/inventory.ts:205-247]
- `unassign` procedure (revoke pattern): [Source: src/server/api/routers/inventory.ts:299-338]
- `AssetAssignPanel` component (per-item spinner pattern): [Source: src/components/inventory/AssetAssignPanel.tsx]
- `InlineConfirm` component: [Source: src/components/requests/InlineConfirm.tsx]
- `RequestDetail.tsx` asset section: [Source: src/components/requests/RequestDetail.tsx]
- Inventory page (Tabs integration point): [Source: src/app/(app)/inventory/page.tsx]
- V1 employeeId convention: [Source: docs/implementation-artifacts/4-3-pc-assignment-within-onboarding-requests.md#V1 employeeId Convention]
- Prisma transaction pattern: [Source: docs/planning-artifacts/architecture.md#Data Architecture]
- 3-level error handling: [Source: docs/planning-artifacts/architecture.md#Process Patterns]
- Intl date formatting (no moment.js): [Source: docs/planning-artifacts/architecture.md#Format Patterns]
- Test patterns: [Source: src/server/api/routers/inventory.test.ts]
- NFR2 (workflow actions < 1s): [Source: docs/planning-artifacts/architecture.md#Project Context Analysis]

## Dev Agent Record

### Agent Model Used

Penguin Alpha v6.0.4

### Debug Log References

- Fixed tRPC query call for getUnassigned (undefined vs {})
- Fixed lint errors: Date.now impure function, unused requestId parameter
- Fixed test CUID format for proper validation

### Completion Notes List

✅ **Story 4.5 Implementation Complete**

Successfully implemented all acceptance criteria for software license tracking:

**AC1**: SoftwareLicensePanel shows assignable licenses in ONBOARDING mode with masked keys
**AC2**: license.assign procedure with atomic updateMany guard and success toast
**AC3**: SoftwareLicensePanel shows revokable licenses in DEPARTURE mode with asset tags
**AC4**: license.revoke procedure with atomic guard and success toast
**AC5**: LicenseTable in inventory tab with expiry warnings (≤30 days in amber)

**Technical Implementation**:

- Created standalone licenseRouter with 5 procedures (getUnassigned, getByEmployee, assign, revoke, getAll)
- Used atomic updateMany pattern matching asset.assign for race condition prevention
- Implemented maskLicenseKey helper for security (first4 + •••• + last4)
- Added Tabs component to inventory page with Actifs/Licences split
- Full TanStack Query integration with optimistic updates and error handling
- Per-item spinners using pendingLicenseId state pattern

**Verification Results**:

- 220/220 tests passing (10 new license tests + 210 existing)
- 0 typecheck errors
- 0 lint errors
- All acceptance criteria satisfied

### Code Review Fixes Applied

**[H1] License key exposure** — Raw `licenseKey` was sent to client via `getUnassigned` and `getAll`.

- `getUnassigned`: now masks keys server-side using `maskLicenseKey` before returning
- `getAll`: uses `select` without `licenseKey` (field excluded at DB level)
- `LicenseTable` "Clé masquée" column shows `••••••••` (key not fetched)
- Shared `maskLicenseKey` helper extracted to `src/lib/license.ts`

**[H2] Date string vs Date bug** — `expiresAt` arrives as ISO string via tRPC (superjson handles it); added `instanceof Date` guard in `getExpiryDisplay` for safety.

**[H3] Missing cache invalidations** — `assignMutation.onSuccess` now also invalidates `getAll`; `revokeMutation.onSuccess` now also invalidates `getAll` and `getUnassigned`.

**[M1] Duplicate maskLicenseKey** — Removed inline duplicate from `SoftwareLicensePanel`; both components now import from `~/lib/license`.

**[M2/react-hooks/purity]** — `getExpiryDisplay` moved from inside `LicenseTable` component to module scope.

**Tests updated**: `getUnassigned` test asserts masked key in result; `getAll` test uses select-shaped mock data (no `licenseKey`) matching real Prisma behavior.

### File List

**New Files**:

- src/lib/license.ts - Shared maskLicenseKey utility
- src/server/api/routers/license.ts - License router with all procedures
- src/server/api/routers/license.test.ts - Comprehensive test suite
- src/components/inventory/SoftwareLicensePanel.tsx - License assignment/revocation panel
- src/components/inventory/LicenseTable.tsx - Inventory licenses table
- src/components/ui/tabs.tsx - shadcn Tabs component

**Modified Files**:

- src/server/api/root.ts - Registered licenseRouter
- src/components/requests/RequestDetail.tsx - Added SoftwareLicensePanel section
- src/app/(app)/inventory/page.tsx - Added Tabs structure with Licences tab
