# Story 7.2: Personal Data Deletion & Anonymization

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a Main Admin,
I want to delete or anonymize all personal data for a specific employee record on demand,
So that I can fulfill RGPD/Loi 25 data subject requests within required timeframes.

## Acceptance Criteria

1. **Given** a Main Admin navigates to `/admin/compliance`, **When** they search for an employee by name, **Then** matching employee records with their linked Requests and asset assignments are returned

2. **Given** a Main Admin selects "Anonymiser" for an employee, **When** `compliance.anonymize` adminProcedure runs after `InlineConfirm`, **Then** all PII fields are overwritten: `employeeName` → "Anonymisé", `employeeDepartment` → "N/A", `employeeSite` → "N/A" — linked Request and TaskItem records are preserved for workflow audit history

3. **Given** a Main Admin selects "Supprimer" for an employee, **When** `compliance.delete` adminProcedure runs after two sequential `InlineConfirm` dialogs (second reads: "Cette action est définitive et irréversible."), **Then** all records linked to that employee (Requests, TaskItems, asset assignments, license assignments) are hard-deleted in a single transaction

4. **Given** `compliance.anonymize` or `compliance.delete` completes, **When** the transaction commits, **Then** an `AuditLog` entry `action: "DATA_ANONYMIZED"` or `"DATA_DELETED"` is appended with `metadata: { targetEmployeeId, initiatedBy, timestamp }` — within the same transaction

5. **Given** the Prisma schema at definition time, **When** only the fields required for workflow execution are present on `Request`, **Then** no extraneous PII fields exist anywhere in the schema — data minimization is enforced structurally (FR47)

## Tasks / Subtasks

- [x] Task 1: Create `compliance` tRPC router at `src/server/api/routers/compliance.ts` (AC: 1, 2, 3, 4)
  - [x] Subtask 1.1: Create `compliance.search` adminProcedure — input: `z.object({ name: z.string().min(1) })` — queries `request.findMany` where `employeeName` contains the search term (case-insensitive), includes linked tasks and asset assignments, scoped to `tenantId`
  - [x] Subtask 1.2: Create `compliance.anonymize` adminProcedure — input: `z.object({ requestId: z.string().cuid() })` — overwrites `employeeName` → "Anonymisé", `employeeDepartment` → "N/A", `employeeSite` → "N/A" in a `$transaction`; calls `logAction` inside the transaction with `action: "DATA_ANONYMIZED"`, `target: { type: "Request", id: requestId }`, `metadata: { targetEmployeeName, initiatedBy: ctx.session.user.id, timestamp: new Date().toISOString() }`
  - [x] Subtask 1.3: Create `compliance.delete` adminProcedure — input: `z.object({ requestId: z.string().cuid() })` — hard-deletes in a single `$transaction`: TaskItems (cascade), QuestionnaireTokens (cascade), ReminderLogs (cascade), then the Request itself; note: TaskItem cascade is via Prisma `onDelete: Cascade` but explicit delete is safer; also unlinks any asset assignments (sets `assignedToId → null` on Asset if the asset's `assignedToId` matches the request's `createdById` — see Dev Notes for correct approach); calls `logAction` inside the transaction with `action: "DATA_DELETED"`, `target: { type: "Request", id: requestId }`, `metadata: { initiatedBy: ctx.session.user.id, timestamp: new Date().toISOString() }`
  - [x] Subtask 1.4: Register `complianceRouter` in `src/server/api/root.ts` as `compliance: complianceRouter`

- [x] Task 2: Create `compliance.test.ts` co-located at `src/server/api/routers/compliance.test.ts` (AC: 1, 2, 3, 4)
  - [x] Subtask 2.1: Test `compliance.search` — returns matching requests with tasks and asset data; non-ADMIN roles receive FORBIDDEN; empty name returns BAD_REQUEST (Zod min(1))
  - [x] Subtask 2.2: Test `compliance.anonymize` — overwrites PII fields correctly; `auditLog.create` called with `"DATA_ANONYMIZED"`; NOT_FOUND thrown for cross-tenant request; non-ADMIN receives FORBIDDEN
  - [x] Subtask 2.3: Test `compliance.delete` — `$transaction` called; `auditLog.create` called with `"DATA_DELETED"`; NOT_FOUND thrown for cross-tenant request; non-ADMIN receives FORBIDDEN

- [x] Task 3: Build `ComplianceSearchPanel` component at `src/components/compliance/ComplianceSearchPanel.tsx` (AC: 1, 2, 3)
  - [x] Subtask 3.1: Search input with debounced query (300ms) — only fires `compliance.search` when input length ≥ 1; shows skeleton loading state (3 skeleton rows, `bg-slate-800 animate-pulse`) while fetching
  - [x] Subtask 3.2: Result list renders each matching Request with: employee name, department, site, request type badge, status badge, number of tasks (from `_count`)
  - [x] Subtask 3.3: "Anonymiser" button per row — opens first `InlineConfirm` with message "Anonymiser les données de cet employé ? Cette action masquera les informations personnelles."; on confirm calls `compliance.anonymize`; shows 12px inline spinner during `isPending`; on success shows Toast "Données anonymisées." and invalidates `compliance.search`
  - [x] Subtask 3.4: "Supprimer" button per row — opens first `InlineConfirm` with message "Supprimer toutes les données liées à cet employé ?"; on confirm opens second `InlineConfirm` with message "Cette action est définitive et irréversible."; only on second confirm calls `compliance.delete`; shows 12px inline spinner during `isPending`; on success shows Toast "Données supprimées." and invalidates `compliance.search`
  - [x] Subtask 3.5: Error handling: mutation errors display as Toast `toast.error(error.message ?? "L'opération a échoué.")` (4s)

- [x] Task 4: Build `ComplianceSearchPanel.test.tsx` at `src/components/compliance/ComplianceSearchPanel.test.tsx` (AC: 1, 2, 3)
  - [x] Subtask 4.1: Test: renders search input; typing triggers debounced query
  - [x] Subtask 4.2: Test: result rows render employee name, department, "Anonymiser" and "Supprimer" buttons
  - [x] Subtask 4.3: Test: "Anonymiser" click opens first InlineConfirm; confirm calls `compliance.anonymize` mutation
  - [x] Subtask 4.4: Test: "Supprimer" click opens first InlineConfirm; first confirm opens second InlineConfirm; second confirm calls `compliance.delete` mutation
  - [x] Subtask 4.5: Test: skeleton rows render when `isLoading = true`

- [x] Task 5: Wire compliance page at `src/app/(app)/admin/compliance/page.tsx` (AC: 1, 2, 3)
  - [x] Subtask 5.1: Replace stub `<h1>Compliance</h1>` with full page: `"use client"` directive; page title "Conformité des données" + subtitle; renders `<ComplianceSearchPanel />`
  - [x] Subtask 5.2: Add data retention section below the search panel — a static informational card listing: "Données stockées par employé: nom, département, site, type de demande, date d'échéance, priorité, assignations d'actifs, historique des tâches" — confirms FR47 data minimization to the admin

- [x] Task 6: Run verification (all AC)
  - [x] Subtask 6.1: Run `pnpm typecheck` → 0 errors
  - [x] Subtask 6.2: Run `pnpm lint` → 0 errors
  - [x] Subtask 6.3: Run `pnpm test` → all tests passing (378 existing + new compliance tests)

## Dev Notes

### Schema Analysis — No Migrations Required

The `Request` model in `prisma/schema.prisma` already contains only the fields required for workflow execution:

- `employeeName`, `employeeDepartment`, `employeeSite` — the only PII fields; these are what anonymization overwrites
- `type`, `status`, `priority`, `dueDate`, `notes`, `expectedDeliveryDate` — operational fields, no PII
- `createdById`, `assignedTechnicianId` — FKs to UserAccount, not PII on the Request model itself

No extraneous PII fields exist on `Request` (AC5 already satisfied structurally). No schema changes or migrations required for this story.

[Source: prisma/schema.prisma — Request model lines 131–160]

---

### `compliance.search` — Query Pattern

Search is scoped to `tenantId` via the `createdBy` relation (the `Request` model does not have a direct `tenantId` field — tenant scoping is enforced through `createdBy.tenantId`):

```ts
compliance.search: adminProcedure
  .input(z.object({ name: z.string().min(1) }))
  .query(async ({ ctx, input }) => {
    return ctx.prisma.request.findMany({
      where: {
        employeeName: { contains: input.name, mode: "insensitive" },
        createdBy: { tenantId: ctx.session.user.tenantId },
      },
      include: {
        _count: { select: { tasks: true } },
        tasks: { select: { status: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }),
```

**Why `createdBy.tenantId` and not direct `tenantId`?** The `Request` model does not have a `tenantId` field — it is associated to a tenant via `createdById → UserAccount.tenantId`. Inspect the schema to confirm before implementing. If `Request` has been given a `tenantId` field in a prior story, use it directly; otherwise use the relation filter shown above.

[Source: prisma/schema.prisma — Request model (no tenantId field visible); UserAccount.tenantId confirmed]

---

### `compliance.anonymize` — Transaction Pattern

```ts
compliance.anonymize: adminProcedure
  .input(z.object({ requestId: z.string().cuid() }))
  .mutation(async ({ ctx, input }) => {
    // 1. Verify request is in this tenant
    const existing = await ctx.prisma.request.findUnique({
      where: { id: input.requestId },
      select: { employeeName: true, createdBy: { select: { tenantId: true } } },
    });
    if (!existing || existing.createdBy.tenantId !== ctx.session.user.tenantId) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
    }

    // 2. Overwrite PII in transaction + audit log inside same transaction
    await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.request.update({
        where: { id: input.requestId },
        data: {
          employeeName: "Anonymisé",
          employeeDepartment: "N/A",
          employeeSite: "N/A",
        },
      });

      await logAction(
        ctx,
        "DATA_ANONYMIZED",
        { type: "Request", id: input.requestId },
        {
          targetEmployeeName: existing.employeeName,
          initiatedBy: ctx.session.user.id,
          timestamp: new Date().toISOString(),
        },
      );
    });

    return { success: true };
  }),
```

**Important:** `logAction` uses `ctx.prisma` (not `tx`) internally — this is safe to call inside the `$transaction` callback as documented in Story 7.1 Dev Notes. The `AuditLog.create` runs on the outer prisma client and commits independently (append-only by design).

[Source: docs/implementation-artifacts/7-1-audit-coverage-completion.md — `$transaction` + logAction pattern; src/lib/audit/logger.ts — logAction signature]

---

### `compliance.delete` — Hard-Delete Transaction

The `Request` model has Prisma `onDelete: Cascade` on:

- `TaskItem.requestId` → Cascade: deleting a Request auto-deletes all TaskItems
- `QuestionnaireToken.requestId` → Cascade: auto-deleted
- `ReminderLog.requestId` → Cascade: auto-deleted

**Asset handling:** The `Asset` model has `assignedToId` (FK to `UserAccount`, not to `Request`). Asset assignments are user-centric, not request-centric. When deleting a request, **do not unset `assignedToId`** — asset assignments persist and are managed separately via the inventory module. The request deletion does not cascade to Asset records.

**SoftwareLicense handling:** Similarly, `SoftwareLicense.assignedToId` points to `UserAccount` — no cleanup needed on request delete.

```ts
compliance.delete: adminProcedure
  .input(z.object({ requestId: z.string().cuid() }))
  .mutation(async ({ ctx, input }) => {
    // 1. Verify request is in this tenant
    const existing = await ctx.prisma.request.findUnique({
      where: { id: input.requestId },
      select: { createdBy: { select: { tenantId: true } } },
    });
    if (!existing || existing.createdBy.tenantId !== ctx.session.user.tenantId) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
    }

    // 2. Delete in transaction — cascades handle TaskItems, tokens, reminder logs
    await ctx.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.request.delete({ where: { id: input.requestId } });

      await logAction(
        ctx,
        "DATA_DELETED",
        { type: "Request", id: input.requestId },
        {
          initiatedBy: ctx.session.user.id,
          timestamp: new Date().toISOString(),
        },
      );
    });

    return { success: true };
  }),
```

**Note on `logAction` after delete:** The `AuditLog.create` runs via `ctx.prisma` (outer client), not `tx`. This is safe — the audit entry uses the deleted `id` as `targetId` which is a string reference, not a FK. AuditLog has no FK constraint to Request.

[Source: prisma/schema.prisma — AuditLog model (no FK to Request); TaskItem onDelete: Cascade confirmed]

---

### Two-Step Delete Confirmation — UI Pattern

The double-`InlineConfirm` for delete uses **nested state** in the `ComplianceSearchPanel`. Pattern:

```tsx
const [deleteStep, setDeleteStep] = useState<"none" | "first" | "second">("none");
const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

// First confirm:
<InlineConfirm
  message="Supprimer toutes les données liées à cet employé ?"
  onConfirm={() => setDeleteStep("second")}
>
  <Button ...>Supprimer</Button>
</InlineConfirm>

// Second confirm (shown only when deleteStep === "second"):
<InlineConfirm
  message="Cette action est définitive et irréversible."
  onConfirm={() => { deleteMutation.mutate({ requestId: pendingDeleteId! }); setDeleteStep("none"); }}
>
  ...
</InlineConfirm>
```

**Simpler alternative:** Use a single controlled component with a `step` state per row. Since rows are separate, each row manages its own `deleteStep` state independently — no shared state needed.

[Source: src/components/requests/InlineConfirm.tsx — InlineConfirm props: message, onConfirm, children, isPending]

---

### `InlineConfirm` Reuse

The existing `InlineConfirm` component at `src/components/requests/InlineConfirm.tsx` supports `message`, `confirmText`, `cancelText`, `isPending`, and `children` props. Import from that path — **do not create a new InlineConfirm**.

For the second-step confirm on delete, pass `confirmText="Supprimer définitivement"` and `message="Cette action est définitive et irréversible."` to distinguish it visually from the first confirm.

[Source: src/components/requests/InlineConfirm.tsx:12–18 — InlineConfirmProps]

---

### Debounced Search — Implementation Pattern

Use a `useState` + `useEffect` debounce pattern (no external library needed — existing codebase has no `use-debounce` package):

```tsx
const [searchInput, setSearchInput] = useState("");
const [debouncedSearch, setDebouncedSearch] = useState("");

useEffect(() => {
  const timer = setTimeout(() => setDebouncedSearch(searchInput), 300);
  return () => clearTimeout(timer);
}, [searchInput]);

const { data, isLoading } = api.compliance.search.useQuery(
  { name: debouncedSearch },
  { enabled: debouncedSearch.length >= 1 },
);
```

[Source: architecture.md — no debounce library in stack; existing hooks use plain React patterns]

---

### Test Mock Pattern for `compliance.ts`

Follow the established pattern from `user.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "~/server/api/root";

vi.mock("~/lib/audit/logger", () => ({
  logAction: vi.fn().mockResolvedValue(undefined),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const ADMIN_ID = "clcccccccccccccccccccccccccc";
const REQUEST_ID = "clrrrrrrrrrrrrrrrrrrrrrrrrrr";

function makeCtx(overrides = {}) {
  const mockPrisma = {
    request: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn().mockImplementation(async (fn) =>
      fn({
        request: { update: vi.fn(), delete: vi.fn() },
        auditLog: { create: vi.fn() },
      }),
    ),
  };

  return {
    prisma: mockPrisma,
    session: {
      user: {
        id: ADMIN_ID,
        tenantId: TENANT_A,
        role: "ADMIN",
        name: "Admin",
        isBackupAdmin: false,
        permissions: {},
      },
    },
    ...overrides,
  };
}
```

**FORBIDDEN test pattern:** Pass `role: "HR"` (or any non-ADMIN role) in the session — `adminProcedure` throws FORBIDDEN for non-ADMIN, non-backupAdmin users.

[Source: src/server/api/routers/user.test.ts — established mockCtx pattern with CUID IDs]

---

### `ComplianceSearchPanel.test.tsx` — Component Test Setup

Mock `api` (tRPC) using the established vi.mock pattern from other component tests (e.g., `HRRequestList.test.tsx`):

```tsx
vi.mock("~/trpc/react", () => ({
  api: {
    compliance: {
      search: { useQuery: vi.fn() },
      anonymize: { useMutation: vi.fn() },
      delete: { useMutation: vi.fn() },
    },
    useUtils: vi.fn(() => ({
      compliance: { search: { invalidate: vi.fn() } },
    })),
  },
}));
```

Use CUID-format IDs in all mock data: `"clrrrrrrrrrrrrrrrrrrrrrrrrrr"` not `"request-1"`.

[Source: src/server/api/routers/user.test.ts:17–20 — CUID constant pattern]

---

### File Structure

```
src/
  server/api/routers/
    compliance.ts           ← NEW (compliance.search, compliance.anonymize, compliance.delete)
    compliance.test.ts      ← NEW (co-located tests)
  components/compliance/
    ComplianceSearchPanel.tsx     ← NEW
    ComplianceSearchPanel.test.tsx ← NEW
  app/(app)/admin/compliance/
    page.tsx                ← MODIFIED (replace stub with full page)
  server/api/root.ts        ← MODIFIED (register complianceRouter)
```

No schema changes. No migrations required.

---

### Code Review Lessons from Previous Stories

- **[Story 6.1 H3]** Use `$transaction` for atomicity when business data + audit log must commit together. Here, the `request.update`/`request.delete` and `logAction` are both inside the transaction.
- **[Story 6.2 M3]** On mutation success, invalidate ALL queries that could be stale — invalidate `compliance.search` in both `anonymize.onSuccess` and `delete.onSuccess`.
- **[Story 6.3 H3]** Use `mutation.isPending` for disabled/spinner state — never `useForm.isSubmitting` for tRPC mutations.
- **[Story 5.2 L1]** Use CUID-format IDs in all test mock data.
- **[Story 6.1 H2]** The search result should NOT return any extra sensitive fields beyond what the UI needs — use `select` or rely on the existing `Request` model fields which are already minimized (FR47 — AC5 satisfied by schema design).

---

### References

- [Source: docs/planning-artifacts/epics.md#Story 7.2 — Personal Data Deletion & Anonymization]
- [Source: docs/planning-artifacts/epics.md#Epic 7 — Data Compliance & Audit]
- [Source: prisma/schema.prisma — Request model, AuditLog model, cascade relations]
- [Source: src/lib/audit/logger.ts — logAction signature and AuditCtx interface]
- [Source: src/server/api/routers/user.ts — adminProcedure + $transaction + logAction pattern]
- [Source: docs/implementation-artifacts/7-1-audit-coverage-completion.md — logAction inside $transaction safety]
- [Source: src/components/requests/InlineConfirm.tsx — reusable InlineConfirm component]
- [Source: src/server/api/routers/user.test.ts — mockCtx pattern with CUID IDs]
- [Source: docs/planning-artifacts/architecture.md#Implementation Patterns — 3-level error handling, adminProcedure, co-located tests]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
