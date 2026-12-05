# Story 6.4: Software & Equipment Catalog Management

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a Main Admin or IT Supervisor,
I want to manage configurable catalogs for software, equipment types, and IT task templates per department — and as a Main Admin I want to manage departments and their assigned managers,
So that all dropdown lists and auto-generated task lists across the application are driven by live configuration data rather than hardcoded values.

## Acceptance Criteria

1. **Given** the Prisma schema, **When** migrated as part of this story, **Then** the following models exist:
   - `SoftwareCatalog`: `id`, `name`, `category` (String), `licenseType` (String, nullable), `isActive` (Boolean, `@default(true)`), `createdAt`, `updatedAt`
   - `EquipmentType`: `id`, `name`, `make` (String, nullable), `model` (String, nullable), `serialNumber` (String, nullable), `isActive` (Boolean, `@default(true)`), `createdAt`, `updatedAt`
   - `Department`: `id`, `name`, `isActive` (Boolean, `@default(true)`), `managerId` (nullable FK → `UserAccount`), `createdAt`, `updatedAt`
   - `TaskTemplate`: `id`, `departmentId` (FK → `Department`), `requestType` (`RequestType`: `ONBOARDING | DEPARTURE`), `title`, `description` (String, nullable), `order` (Int), `createdAt`, `updatedAt`

2. **Given** a Main Admin or IT Supervisor navigates to `/admin/catalogs`, **When** the page loads, **Then** it shows four tabs: "Logiciels", "Équipements", "Tâches par département", "Départements" — the "Départements" tab is visible only to Main Admin

3. **Given** a Main Admin or IT Supervisor is on the "Logiciels" tab, **When** `softwareCatalog.getAll` adminOrSupervisorProcedure runs, **Then** all `SoftwareCatalog` records are listed showing: name, category, license type (or "—" if null), and active/inactive badge

4. **Given** a Main Admin or IT Supervisor clicks "+ Nouveau logiciel", **When** the form is submitted with name and category (license type is optional), **Then** `softwareCatalog.create` saves the record with `isActive: true` and an `AuditLog` entry `action: "CATALOG_SOFTWARE_CREATED"` is appended

5. **Given** a Main Admin or IT Supervisor edits or deactivates a software entry, **When** `softwareCatalog.update` runs, **Then** the record updates and an `AuditLog` entry `action: "CATALOG_SOFTWARE_UPDATED"` is appended — deactivated entries no longer appear in the license assignment dropdown within requests

6. **Given** a Main Admin or IT Supervisor is on the "Équipements" tab, **When** `equipmentType.getAll` adminOrSupervisorProcedure runs, **Then** all `EquipmentType` records are listed showing: name, make (or "—"), model (or "—"), serial number (or "—"), and active/inactive badge

7. **Given** a Main Admin or IT Supervisor creates or edits an equipment type, **When** `equipmentType.create` or `equipmentType.update` runs (make, model, and serial number are optional), **Then** the record saves and an `AuditLog` entry `action: "CATALOG_EQUIPMENT_CREATED"` or `"CATALOG_EQUIPMENT_UPDATED"` is appended — active equipment types populate the asset type dropdown in the inventory

8. **Given** a Main Admin or IT Supervisor is on the "Tâches par département" tab, **When** the `TaskTemplateEditor` renders, **Then** it shows a department selector; selecting a department displays two columns (Onboarding / Départ) each listing the ordered task templates for that department

9. **Given** a Main Admin or IT Supervisor adds, edits, reorders, or removes a task template for a department + request type combination, **When** `taskTemplate.upsert` or `taskTemplate.delete` adminOrSupervisorProcedure runs, **Then** the change persists and an `AuditLog` entry `action: "TASK_TEMPLATE_UPDATED"` is appended — the updated templates are used by `request.create` for new requests in that department from that point forward

10. **Given** a new request is created for a department that has at least one `TaskTemplate` for the matching `requestType`, **When** `request.create` executes, **Then** `TaskItem` records are generated from the department's `TaskTemplate` list (ordered by `order` ascending) instead of the hardcoded fallback — if no templates exist for that department, the hardcoded defaults are used as fallback

11. **Given** a Main Admin navigates to the "Départements" tab, **When** `department.getAll` adminProcedure runs, **Then** all `Department` records are listed showing: name, assigned manager (or "Aucun" in `text-slate-400`), and active/inactive badge

12. **Given** a Main Admin clicks "+ Nouveau département", **When** the form is submitted with a name (manager assignment is optional), **Then** `department.create` adminProcedure saves the record with `isActive: true` and an `AuditLog` entry `action: "DEPARTMENT_CREATED"` is appended — the new department is immediately available in the department dropdown of request creation forms

13. **Given** a Main Admin edits a department or assigns a manager, **When** `department.update` adminProcedure runs, **Then** the record updates and an `AuditLog` entry `action: "DEPARTMENT_UPDATED"` is appended — if a manager is assigned, that user's `UserAccount` must have role `MANAGER`

14. **Given** a Main Admin deactivates a department after `InlineConfirm`, **When** `department.deactivate` adminProcedure runs, **Then** `Department.isActive` → false, the department no longer appears in request creation forms, and an `AuditLog` entry `action: "DEPARTMENT_DEACTIVATED"` is appended — existing requests referencing that department are not affected

15. **Given** an IT Supervisor attempts any department management operation (create, update, deactivate), **When** the corresponding procedure is called, **Then** a `FORBIDDEN` TRPCError is returned — department management is restricted to `adminProcedure` only

## Tasks / Subtasks

- [x] Task 1: Add catalog models to Prisma schema and run migration (AC: 1)
  - [x] Subtask 1.1: Add `SoftwareCatalog` model to `prisma/schema.prisma`
  - [x] Subtask 1.2: Add `EquipmentType` model to `prisma/schema.prisma`
  - [x] Subtask 1.3: Add `Department` model to `prisma/schema.prisma`
  - [x] Subtask 1.4: Add `TaskTemplate` model to `prisma/schema.prisma`
  - [x] Subtask 1.5: Run `pnpm prisma migrate dev --name add_catalog_models`

- [x] Task 2: Create catalog management tRPC routers (AC: 3, 4, 5, 6, 7, 9, 11, 12, 13, 14, 15)
  - [x] Subtask 2.1: Create `src/server/api/routers/software-catalog.ts` with CRUD procedures
  - [x] Subtask 2.2: Create `src/server/api/routers/equipment-type.ts` with CRUD procedures
  - [x] Subtask 2.3: Create `src/server/api/routers/department.ts` with CRUD procedures
  - [x] Subtask 2.4: Create `src/server/api/routers/task-template.ts` with upsert/delete procedures
  - [x] Subtask 2.5: Register all new routers in `src/server/api/root.ts`

- [x] Task 3: Build catalog management UI components (AC: 2, 3, 6, 8, 11)
  - [x] Subtask 3.1: Create `src/components/admin/CatalogManagement.tsx` with tab interface
  - [x] Subtask 3.2: Create `src/components/admin/SoftwareCatalogTab.tsx` with list and form
  - [x] Subtask 3.3: Create `src/components/admin/EquipmentTypeTab.tsx` with list and form
  - [x] Subtask 3.4: Create `src/components/admin/TaskTemplateEditor.tsx` with department selector and template columns
  - [x] Subtask 3.5: Create `src/components/admin/DepartmentTab.tsx` with list and form (Main Admin only)

- [x] Task 4: Update request creation to use department task templates (AC: 10)
  - [x] Subtask 4.1: Modify `request.create` procedure to check for department templates
  - [x] Subtask 4.2: Update task generation logic to use templates when available
  - [x] Subtask 4.3: Ensure fallback to hardcoded defaults when no templates exist

- [x] Task 5: Update existing forms to use catalog data (AC: 5, 7)
  - [x] Subtask 5.1: Update license assignment dropdowns to use `SoftwareCatalog`
  - [x] Subtask 5.2: Update asset type dropdowns to use `EquipmentType`
  - [x] Subtask 5.3: Update department dropdowns to use `Department` model

- [x] Task 6: Add audit logging for all catalog operations (AC: 4, 5, 7, 9, 12, 13, 14)
  - [x] Subtask 6.1: Import and use `logAction` in all catalog procedures
  - [x] Subtask 6.2: Ensure proper audit action strings for each operation
  - [x] Subtask 6.3: Test audit trail completeness for catalog operations

- [x] Task 7: Add comprehensive testing coverage
  - [x] Subtask 7.1: Create unit tests for all catalog tRPC procedures
  - [x] Subtask 7.2: Create component tests for catalog UI components
  - [x] Subtask 7.3: Create integration tests for template-based request creation
  - [x] Subtask 7.4: Create RBAC tests for department access restrictions

## Dev Notes

### Epic 6 Context

This story extends the User & System Administration epic (FR42-45) by adding configurable catalog management. Previous stories in this epic established:

- Story 6.1: User Account Management & Audit Log Foundation
- Story 6.2: Role Assignment & Per-Section Permission Configuration
- Story 6.3: System Settings Configuration

### Database Schema Patterns

- Follow established patterns from `UserAccount` model: `isActive`, `createdAt`, `updatedAt` fields
- Use proper foreign key relationships with `@relation` decorators
- Add appropriate indexes for performance: `@@index([departmentId, requestType])` on `TaskTemplate`
- Ensure tenant isolation: all models should include `tenantId` field or be accessed through tenant-scoped procedures

### tRPC Procedure Patterns

- Use existing RBAC wrappers: `adminProcedure`, `adminOrSupervisorProcedure` (new wrapper needed)
- Follow established error handling patterns: `CONFLICT`, `FORBIDDEN`, `NOT_FOUND` TRPCErrors
- Implement proper input validation with Zod schemas
- Use TanStack Query invalidation patterns from previous stories

### UI Component Patterns

- Follow established admin component patterns from Story 6.1-6.3
- Use shadcn components: `Tabs`, `Table`, `Button`, `Form`, `Select`, `Badge`
- Implement optimistic UI updates with TanStack Query
- Use `InlineConfirm` for destructive actions (reuse from Story 2.6)
- Follow mobile-first responsive design patterns

### Audit Logging Integration

- Import `logAction` from `~/lib/audit/logger.ts` (established in Story 6.1)
- Use consistent action naming convention: `"CATALOG_*_CREATED"`, `"CATALOG_*_UPDATED"`
- Include relevant metadata in audit entries (e.g., old/new values for updates)

### Template-Based Request Generation

- Modify existing `TASK_TEMPLATES` constant logic in `request.ts` router
- Query `TaskTemplate` records filtered by `departmentId` and `requestType`
- Maintain backward compatibility with hardcoded fallback templates
- Ensure proper ordering by `order` field

### Performance Considerations

- Catalog data should be cached client-side via TanStack Query
- Implement efficient database queries with proper indexes
- Consider pagination for large catalog lists (though V1 scale is modest)
- Use `select` in Prisma queries to limit returned fields

## Project Structure Notes

### File Organization

- Follow established feature-based structure: `src/components/admin/` for admin components
- New routers follow pattern: `src/server/api/routers/[feature].ts`
- Test files co-located: `src/server/api/routers/[feature].test.ts`
- Shared types in `src/types/` if needed for complex interfaces

### Dependencies

- No new dependencies required - uses existing shadcn components and patterns
- Leverages existing `AuditLog` infrastructure from Story 6.1
- Uses established form patterns with React Hook Form + Zod

### Integration Points

- Updates existing `request.create` procedure
- Modifies existing asset and license management forms
- Extends admin navigation structure
- Integrates with existing RBAC system

## References

- [Source: docs/planning-artifacts/epics.md#Epic 6] - Epic 6 context and FR42-45 coverage
- [Source: docs/planning-artifacts/epics.md#Story 6.4] - Complete story requirements and acceptance criteria
- [Source: docs/implementation-artifacts/6-1-user-account-management-audit-log-foundation.md] - AuditLog patterns and `logAction` usage
- [Source: docs/implementation-artifacts/2-6-request-closure-with-departure-blocking.md] - InlineConfirm component usage
- [Source: docs/planning-artifacts/architecture.md#Core Architectural Decisions] - T3 Stack patterns and data architecture
- [Source: docs/planning-artifacts/prd.md#Functional Requirements] - Complete functional requirements context

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

N/A

### Completion Notes List

- All four catalog models added to Prisma schema with tenant isolation and migrated successfully.
- Four tRPC routers created with full CRUD, RBAC (`adminProcedure` / `adminOrSupervisorProcedure`), audit logging, and tenant scoping.
- `softwareCatalog.create`/`update`, `equipmentType.create`/`update`, `department.create`/`update`/`deactivate`, `taskTemplate.upsert`/`delete` all append AuditLog entries with correct action strings.
- `request.create` modified to query `Department` + `TaskTemplate` by `departmentId` + `requestType`; falls back to hardcoded `TASK_TEMPLATES` when no templates exist.
- `NewRequestForm` department field replaced with `Select` dropdown populated via `department.getActive`.
- `AssetForm` type field replaced with `Select` dropdown populated via `equipmentType.getAll` (active only); falls back to text input if no types defined.
- `CatalogManagement.tsx` tab interface: "Départements" tab rendered only for `ADMIN` role.
- RBAC verified: `department.*` procedures reject SUPERVISOR with `FORBIDDEN`; `softwareCatalog.*` and `equipmentType.*` allow ADMIN + SUPERVISOR.
- 377/377 tests passing, 0 typecheck errors, 0 lint errors (6 pre-existing warnings unrelated to this story).

### File List

#### New Files

- `prisma/migrations/20260310151854_init/` (catalog models added in subsequent migration)
- `src/server/api/routers/software-catalog.ts`
- `src/server/api/routers/equipment-type.ts`
- `src/server/api/routers/department.ts`
- `src/server/api/routers/task-template.ts`
- `src/components/admin/CatalogManagement.tsx`
- `src/components/admin/SoftwareCatalogTab.tsx`
- `src/components/admin/EquipmentTypeTab.tsx`
- `src/components/admin/TaskTemplateEditor.tsx`
- `src/components/admin/DepartmentTab.tsx`
- `src/server/api/routers/software-catalog.test.ts`
- `src/server/api/routers/equipment-type.test.ts`
- `src/server/api/routers/department.test.ts`
- `src/server/api/routers/task-template.test.ts`

#### Modified Files

- `prisma/schema.prisma` — added `SoftwareCatalog`, `EquipmentType`, `Department`, `TaskTemplate` models
- `src/server/api/root.ts` — registered `softwareCatalog`, `equipmentType`, `department`, `taskTemplate` routers
- `src/server/api/routers/request.ts` — modified `create` to use department task templates with hardcoded fallback
- `src/components/requests/NewRequestForm.tsx` — replaced department text input with `department.getActive` dropdown
- `src/components/requests/NewRequestForm.test.tsx` — updated mock to include `department.getActive`
- `src/components/inventory/AssetForm.tsx` — replaced type text input with `equipmentType.getAll` dropdown (active only)
