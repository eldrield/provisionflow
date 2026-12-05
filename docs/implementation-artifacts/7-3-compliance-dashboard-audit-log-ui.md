# Story 7.3: Compliance Dashboard & Audit Log UI

Status: in-progress

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a Main Admin,
I want to view a filterable audit log of all sensitive operations and confirm cross-tenant data isolation,
So that I can demonstrate regulatory compliance and investigate any security concern.

## Acceptance Criteria

1. **Given** a Main Admin opens the Audit Logs tab on `/admin/compliance`, **When** `auditLog.getAll` adminProcedure runs, **Then** all entries for the tenant are returned ordered by `createdAt` DESC, each showing: action type, performed by (name), target entity type + ID, and formatted timestamp

2. **Given** the audit log table renders, **When** a row is inspected, **Then** no delete or edit controls are present anywhere in the UI — all entries are display-only

3. **Given** a Main Admin filters audit logs by action type or date range, **When** the filter is applied, **Then** results update within 300ms showing only matching entries with a count

4. **Given** any tRPC data query in the application, **When** it executes, **Then** it uses `ctx.prisma` (the tenant-scoped Prisma client from `DATABASE_URL`) — no procedure constructs a cross-tenant database URL or raw SQL referencing another tenant's schema (FR49)

5. **Given** the compliance page data retention section, **When** a Main Admin reviews it, **Then** it lists all data fields stored per employee record, confirming data minimization compliance (FR47) and providing a printable summary

## Tasks / Subtasks

- [x] Task 1: Create `auditLog.getAll` adminProcedure in `compliance.ts` (AC: 1)
  - [x] Subtask 1.1: Add `auditLog.getAll` adminProcedure to `src/server/api/routers/compliance.ts` — input: `z.object({ actionType: z.string().optional(), dateFrom: z.string().optional(), dateTo: z.string().optional() })` — queries `auditLog.findMany` scoped to `tenantId` with `performedBy` relation, ordered by `createdAt: "desc"`
  - [x] Subtask 1.2: Apply filters: if `actionType` provided, filter by `action`; if `dateFrom`/`dateTo` provided, filter by `createdAt` range (ISO date strings)
  - [x] Subtask 1.3: Return entries with: `id`, `action`, `createdAt`, `performedBy { username, role }`, `targetType`, `targetId`, `metadata`

- [x] Task 2: Build `AuditLogTable` component at `src/components/compliance/AuditLogTable.tsx` (AC: 1, 2, 3)
  - [x] Subtask 2.1: Create table with columns: "Date" (formatted timestamp), "Action", "Utilisateur", "Cible", "Détails" — use shadcn `Table` components with dark theme styling
  - [x] Subtask 2.2: Render rows with data from `auditLog.getAll` — format timestamps as `dd/mm/yyyy HH:mm:ss` using `date-fns` French locale
  - [x] Subtask 2.3: Show "Cible" as `{targetType} #{targetId.slice(-8)}` (last 8 chars of ID for readability)
  - [x] Subtask 2.4: "Détails" column shows relevant metadata: for `DATA_*` actions show target employee name; for `ASSET_*` actions show asset tag if available; otherwise show "—"
  - [x] Subtask 2.5: No edit/delete controls anywhere — display-only table with read-only styling (no interactive row actions)

- [x] Task 3: Build `AuditLogFilters` component at `src/components/compliance/AuditLogFilters.tsx` (AC: 3)
  - [x] Subtask 3.1: Filter by action type: `Select` dropdown populated with all distinct action types from current data (derived client-side from `auditLog.getAll` results)
  - [x] Subtask 3.2: Filter by date range: two `DatePicker` inputs (from/to) using shadcn `Calendar` with French locale
  - [x] Subtask 3.3: "Effacer les filtres" button to reset all filters
  - [x] Subtask 3.4: Debounced filter application (300ms) — filters update table without full page reload
  - [x] Subtask 3.5: Show result count above table: "Affichage de X entrée(s) sur Y total"

- [ ] Task 4: Create `AuditLogTabs` component and integrate into compliance page (AC: 1, 5)
  - [ ] Subtask 4.1: Create `src/components/compliance/AuditLogTabs.tsx` with Tabs from shadcn — two tabs: "Recherche d'employé" and "Journal d'audit"
  - [ ] Subtask 4.2: Tab 1 renders existing `ComplianceSearchPanel`; Tab 2 renders `AuditLogFilters` + `AuditLogTable`
  - [ ] Subtask 4.3: Update `src/app/(app)/admin/compliance/page.tsx` to use `AuditLogTabs` instead of direct `ComplianceSearchPanel`
  - [ ] Subtask 4.4: Add printable styles to data retention section — `@media print` CSS to hide tabs/filters and show only data fields list

- [x] Task 5: Add comprehensive test coverage (AC: 1, 2, 3, 4)
  - [x] Subtask 5.1: Create `src/server/api/routers/compliance.test.ts` additions — test `auditLog.getAll` with filters, tenant scoping, action type filtering, date range filtering
  - [x] Subtask 5.2: Create `src/components/compliance/AuditLogTable.test.tsx` — test table rendering, timestamp formatting, no edit controls, metadata display
  - [x] Subtask 5.3: Create `src/components/compliance/AuditLogFilters.test.tsx` — test filter interactions, debounced updates, clear filters

- [ ] Task 6: Verify cross-tenant data isolation (AC: 4)
  - [ ] Subtask 6.1: Grep codebase for any raw SQL or dynamic database URL construction — confirm zero occurrences
  - [ ] Subtask 6.2: Verify all tRPC procedures use `ctx.prisma` which resolves to tenant-scoped client from `DATABASE_URL`
  - [ ] Subtask 6.3: Add comment in `src/server/db/index.ts` reinforcing cross-tenant isolation pattern

- [ ] Task 7: Run verification (all AC)
  - [ ] Subtask 7.1: Run `pnpm typecheck` → 0 errors
  - [ ] Subtask 7.2: Run `pnpm lint` → 0 errors
  - [ ] Subtask 7.3: Run `pnpm test` → all tests passing (379 existing + new audit UI tests)

## Dev Notes

### Pre-Analysis: Current Audit Infrastructure

**Existing Foundation (from Stories 6.1, 7.1, 7.2):**

- `AuditLog` model in Prisma schema with fields: `id`, `tenantId`, `action`, `performedById`, `targetType`, `targetId`, `metadata`, `createdAt`
- `logAction` function in `src/lib/audit/logger.ts` for creating audit entries
- `complianceRouter` in `src/server/api/routers/compliance.ts` with `search`, `anonymize`, `delete` procedures
- Comprehensive audit coverage across all sensitive operations (completed in Story 7.1)
- Compliance page at `/admin/compliance` with employee search functionality (completed in Story 7.2)

**Missing Components for Story 7.3:**

- `auditLog.getAll` procedure for retrieving and filtering audit entries
- UI components for displaying audit logs in a filterable table
- Tab system to switch between employee search and audit log views
- Cross-tenant isolation verification

[Source: src/lib/audit/logger.ts — logAction function; src/server/api/routers/compliance.ts — existing procedures; prisma/schema.prisma — AuditLog model]

---

### `auditLog.getAll` Procedure Design

**Input Schema:**

```ts
{
  actionType: z.string().optional(),    // Filter by specific action
  dateFrom: z.string().optional(),       // ISO date string start
  dateTo: z.string().optional(),         // ISO date string end
}
```

**Query Pattern:**

```ts
auditLog.getAll: adminProcedure
  .input(z.object({
    actionType: z.string().optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
  }))
  .query(async ({ ctx, input }) => {
    const where: any = { tenantId: ctx.session.user.tenantId };

    if (input.actionType) {
      where.action = input.actionType;
    }

    if (input.dateFrom || input.dateTo) {
      where.createdAt = {};
      if (input.dateFrom) where.createdAt.gte = new Date(input.dateFrom);
      if (input.dateTo) where.createdAt.lte = new Date(input.dateTo);
    }

    return ctx.prisma.auditLog.findMany({
      where,
      include: {
        performedBy: {
          select: { username: true, role: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }),
```

**Performance Considerations:**

- Leverages existing `@@index([createdAt])` for ordering
- Uses `@@index([action])` for action type filtering
- Uses `@@index([tenantId])` for tenant scoping
- Date range filtering uses `createdAt` index efficiently

[Source: prisma/schema.prisma — AuditLog indexes]

---

### UI Component Architecture

**Component Hierarchy:**

```
CompliancePage
└── AuditLogTabs
    ├── Tab 1: ComplianceSearchPanel (existing)
    └── Tab 2: AuditLogFilters + AuditLogTable
```

**Styling Requirements:**

- Dark theme consistency with existing compliance page (`bg-slate-800`, `border-slate-700`)
- shadcn Table components with custom dark theme overrides
- Typography: `text-white` for headers, `text-slate-300` for content, `text-slate-400` for secondary
- Responsive design: table scrolls horizontally on mobile (`<768px`)

**Data Display Patterns:**

- Timestamps: French format `dd/mm/yyyy HH:mm:ss` using `date-fns` `fr` locale
- Target display: `{targetType} #{targetId.slice(-8)}` for readability
- Metadata extraction: conditional display based on action type
- No row actions or controls — strictly display-only

[Source: src/app/(app)/admin/compliance/page.tsx — existing styling patterns]

---

### Filter Implementation Strategy

**Action Type Filter:**

- Derive distinct action types from current audit data client-side
- Use `Array.from(new Set(data.map(entry => entry.action)))` to populate dropdown
- Store selected action type in local state

**Date Range Filter:**

- Use shadcn `Calendar` components with `Popover` integration
- Store dates as ISO strings in state
- Apply server-side filtering via `auditLog.getAll` input

**Debouncing:**

- Use `useDebounce` hook (300ms) for filter inputs
- Prevent excessive API calls during typing
- Show loading state during filter application

**Result Count:**

- Display "Affichage de X entrée(s) sur Y total" above table
- Update count whenever filters change

[Source: src/components/compliance/ComplianceSearchPanel.tsx — existing filter patterns]

---

### Cross-Tenant Data Isolation Verification

**Requirement AC4 Verification:**
All tRPC procedures must use `ctx.prisma` which resolves to the tenant-scoped Prisma client. No procedure should construct database URLs or use raw SQL that could access other tenants.

**Verification Steps:**

1. Grep for `DATABASE_URL` usage — should only appear in `src/server/db/index.ts`
2. Grep for raw SQL patterns — should not exist anywhere
3. Verify all procedures use `ctx.prisma` from context
4. Add enforcement comment in database factory

**Expected Pattern:**

```ts
// All procedures should use this pattern:
export const someRouter = createTRPCRouter({
  someProcedure: protectedProcedure.query(async ({ ctx }) => {
    // ✅ Correct: uses tenant-scoped client
    return ctx.prisma.someModel.findMany();

    // ❌ NEVER: direct database URL construction
    // const client = new PrismaClient({ datasources: { db: { url: otherTenantUrl } } });
  }),
});
```

[Source: src/server/db/index.ts — tenant-scoped client factory]

---

### Test Coverage Requirements

**Backend Tests (`compliance.test.ts`):**

- `auditLog.getAll` returns tenant-scoped entries
- Action type filtering works correctly
- Date range filtering works correctly
- Cross-tenant access returns FORBIDDEN or empty results
- Non-ADMIN roles receive FORBIDDEN

**Frontend Tests:**

- `AuditLogTable.test.tsx`: Table renders correctly, timestamps formatted, no edit controls
- `AuditLogFilters.test.tsx`: Filter interactions, debouncing, clear functionality
- `AuditLogTabs.test.tsx`: Tab switching, content rendering

**Mock Data Requirements:**

- Use CUID-format IDs for all test data
- Include varied action types for filter testing
- Include metadata for different action types
- Test with French locale for date formatting

[Source: src/server/api/routers/compliance.test.ts — existing test patterns]

---

### Performance Requirements

**NFR Compliance:**

- Filter application: < 300ms (AC3 requirement)
- Page load: < 2 seconds (NFR1)
- Database queries: Use existing indexes efficiently

**Optimization Strategies:**

- Client-side debouncing for filter inputs
- Server-side filtering (not client-side) for large datasets
- Efficient database queries using proper indexes
- Minimal re-renders through proper React state management

[Source: docs/planning-artifacts/architecture.md#Performance Requirements]

---

### Data Minimization Confirmation (AC5)

The existing data retention section in compliance page already lists stored fields. Add printable CSS styling to ensure it can be printed as a compliance summary:

```css
@media print {
  .no-print {
    display: none !important;
  }
  .print-only {
    display: block !important;
  }
}
```

Fields to list (confirming FR47 compliance):

- Nom, département et site de l'employé
- Type de demande (intégration ou départ)
- Date d'échéance et priorité
- Assignations d'actifs et de logiciels
- Historique complet des tâches d'intégration/depart

[Source: src/app/(app)/admin/compliance/page.tsx — existing data retention section]

---

### File Structure

```
src/server/api/routers/
  compliance.ts          ← MODIFIED (add auditLog.getAll procedure)
  compliance.test.ts     ← MODIFIED (add auditLog.getAll tests)

src/components/compliance/
  AuditLogTable.tsx      ← NEW (display-only table component)
  AuditLogTable.test.tsx ← NEW (table component tests)
  AuditLogFilters.tsx    ← NEW (filter controls component)
  AuditLogFilters.test.tsx ← NEW (filter component tests)
  AuditLogTabs.tsx       ← NEW (tab container component)
  AuditLogTabs.test.tsx  ← NEW (tabs component tests)
  ComplianceSearchPanel.tsx ← EXISTING (no changes)

src/app/(app)/admin/compliance/
  page.tsx               ← MODIFIED (use AuditLogTabs instead of direct panel)

src/server/db/
  index.ts               ← MODIFIED (add cross-tenant isolation comment)
```

---

### Code Review Lessons from Previous Stories

Apply these non-negotiable lessons:

- **[Story 7.1]** Audit logs are append-only — no update/delete operations anywhere
- **[Story 7.2]** Tenant scoping uses `createdBy.tenantId` relation pattern for requests
- **[Story 6.2]** Use CUID-format IDs in all test mocks: `"cluser1abc234567890123"` not `"user-1"`
- **[Story 5.2]** Admin procedures must verify tenant ownership before operations
- **[Story 4.5]** Date formatting must handle both Date objects and ISO strings defensively

---

### References

- [Source: docs/planning-artifacts/epics.md#Story 7.3 — Compliance Dashboard & Audit Log UI]
- [Source: docs/planning-artifacts/epics.md#Epic 7 — Data Compliance & Audit]
- [Source: src/lib/audit/logger.ts — logAction function and AuditLog model]
- [Source: src/server/api/routers/compliance.ts — existing compliance procedures]
- [Source: prisma/schema.prisma — AuditLog model with indexes]
- [Source: docs/planning-artifacts/architecture.md#Audit Logging — NFR9 requirements]
- [Source: src/app/(app)/admin/compliance/page.tsx — existing compliance page structure]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
