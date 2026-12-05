---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8]
inputDocuments:
  - docs/planning-artifacts/prd.md
  - docs/planning-artifacts/ux-design-specification.md
  - docs/planning-artifacts/product-brief-provisionflow-2026-03-07.md
workflowType: "architecture"
lastStep: 8
status: "complete"
completedAt: "2026-03-09"
project_name: "provisionflow"
user_name: "Louis"
date: "2026-03-09"
---

# Architecture Decision Document

_This document builds collaboratively through step-by-step discovery. Sections are appended as we work through each architectural decision together._

## Project Context Analysis

### Requirements Overview

**Functional Requirements:**

49 functional requirements across 8 categories (FR1–FR49):

- **Authentication & Access Control (FR1–FR6):** 5-role RBAC (Main Admin, IT Supervisor, IT Technician, HR, Department Manager) with per-user, per-section permission overrides. Auth is the foundational dependency — all other modules depend on role resolution at runtime.
- **Request Management (FR7–FR15):** Onboarding and departure request lifecycle — creation by HR, questionnaire completion by managers, incomplete detection, daily reminder emails, departure blocking until all tasks confirmed.
- **Task & Workflow Management (FR16–FR22):** Auto-generated role-appropriate task lists per request type; inline task completion with progress tracking; supervisor reassignment and overdue flagging.
- **IT Asset Inventory (FR23–FR31):** PC records with assignment history; inline asset assignment/unassignment within requests (auto-updates inventory); software license tracking per employee and workstation; missing asset flagging with admin notification.
- **Notification System (FR32–FR36):** Event-driven email notifications for 8+ trigger types; daily reminders for incomplete questionnaires; role-targeted (no broadcast).
- **Dashboard & Oversight (FR37–FR41):** Centralized active request dashboard for supervisors/admins; HR and manager read-only status visibility on their own requests.
- **User & System Administration (FR42–FR45):** Full user lifecycle management by Main Admin; role and permission assignment.
- **Data & Compliance (FR46–FR49):** Personal data deletion/anonymization; data minimization (only fields required for workflow/inventory); tamper-evident audit logs for sensitive operations; strict cross-tenant data isolation.

**Non-Functional Requirements:**

- **Performance (NFR1–NFR3):** Page load < 2s; workflow actions < 1s; dashboard/inventory < 2s for datasets up to 500 requests / 1,000 assets.
- **Security (NFR4–NFR9):** TLS 1.2+ in transit; encrypted at rest; configurable session timeout (default 30 min); bcrypt passwords; DB-per-tenant isolation at all layers; tamper-evident audit logs.
- **Scalability (NFR10–NFR11):** Up to 500 employee records and 1,000 asset records per instance without degradation; new instances provisionable without codebase changes.
- **Accessibility (NFR12):** WCAG 2.1 Level AA — keyboard navigation, color contrast, ARIA compliance.
- **Integration (NFR13–NFR14):** Email delivery within 5 minutes of trigger; standard SMTP configuration (no proprietary lock-in).

**Scale & Complexity:**

- **Primary domain:** Full-stack web application (SaaS + on-premise deployment)
- **Complexity level:** Medium — multi-role workflows, real-time state management, inventory lifecycle tracking, notification system, regulatory compliance
- **Estimated architectural components:** Auth/RBAC, Request engine, Task workflow engine, Asset inventory module, Notification service, Dashboard/reporting, User administration, Audit logging
- **Solo developer constraint:** Scope discipline is critical. Auth and DB-per-tenant model must be established before any business logic — refactoring either later is prohibitive.

### Technical Constraints & Dependencies

- **DB-per-tenant is a hard architectural constraint:** Each company instance requires its own isolated database. No shared schema or data at any layer (FR49, NFR8). Must be established before first feature is built.
- **Auth-first sequence:** Authentication and RBAC must be fully operational before any other module. Every API endpoint, every page, every data access depends on role resolution.
- **SMTP email V1:** Notifications are a core V1 requirement. Reliable SMTP provider (e.g., Resend, SendGrid) required from day one — self-hosted email not viable for notification delivery guarantees (NFR13).
- **Manager questionnaire flow:** Must be completable via a notification email link without a full desktop login — implies a lightweight auth mechanism (signed token or magic link) for this specific touchpoint.
- **RGPD + Loi 25:** Personal data handling must be designed into the data model from day one — deletion/anonymization capability (FR46), access logging (FR48), data minimization (FR47). Not retrofittable.
- **Greenfield, no existing integrations at V1:** No AD, no RMM, no antivirus sync in scope. V2 integrations must not constrain V1 data model design.
- **Browser targets:** Chrome (primary), Firefox (minimum). No native app in V1 scope.
- **On-premise support:** Architecture must support self-hosted deployment (client hosts DB + infrastructure) in addition to managed SaaS hosting.

### Cross-Cutting Concerns Identified

1. **RBAC** — Affects every request, every page, every API endpoint. Role resolution is a runtime concern that crosses all modules.
2. **Audit Logging** — Sensitive operations (user management, data deletion, asset regularization) require tamper-evident logs. Spans admin, inventory, and compliance modules.
3. **Notification System** — Event-driven triggers span request management, task workflow, asset inventory, and admin modules. Must be loosely coupled to avoid tight dependencies.
4. **DB-per-tenant Isolation** — All data access patterns must route through tenant context. Affects ORM configuration, query construction, and connection management.
5. **Optimistic UI / Real-time State** — Task completion and progress updates must reflect immediately without page reload (UX contract, NFR2). Affects frontend state management strategy.
6. **Compliance Data Handling** — Data minimization, deletion capability, and anonymization touch the user, employee, and request data models globally.

## Starter Template Evaluation

### Primary Technology Domain

Full-stack web application based on project requirements analysis — SaaS + on-premise deployment, DB-per-tenant, 5-role RBAC, real-time UI, SMTP notifications.

### Starter Options Considered

**Option A — T3 Stack (`create-t3-app`):** Next.js 15 + TypeScript + Tailwind + tRPC + Prisma + NextAuth.js. End-to-end type safety, Prisma for dynamic multi-tenant DB connections, NextAuth.js CredentialsProvider for username/password auth, shadcn/ui init post-scaffold in one command. Self-hostable on any VPS/Docker with no Vercel dependency.

**Option B — create-next-app (bare):** Next.js 15 + TypeScript + Tailwind + App Router + Turbopack only. Maximum flexibility but zero foundation for auth, ORM, or API layer — significant additional setup cost for a solo developer.

### Selected Starter: T3 Stack

**Rationale for Selection:**

Three project-specific factors drive this choice:

1. **Prisma + DB-per-tenant:** Prisma supports dynamic datasource URLs at the `PrismaClient` constructor level — `new PrismaClient({ datasourceUrl: tenantDbUrl })`. This is the exact pattern required for per-company database isolation (FR49, NFR8) without any workarounds.
2. **NextAuth.js CredentialsProvider:** Direct support for username/password authentication (FR1) with configurable session timeout (NFR6) and role/permission injection via session callbacks. Extends naturally to the 5-role RBAC model without additional auth infrastructure.
3. **tRPC for solo developer velocity:** Eliminates frontend/backend type duplication — all API procedures are automatically typed on the client. For a solo developer, this is a significant reduction in boilerplate and a source of correctness guarantees across the full stack.

**Initialization Command:**

```bash
npm create t3-app@latest provisionflow
# Select: TypeScript, Tailwind CSS, Prisma, NextAuth.js, tRPC, App Router
npx shadcn@latest init
# Select: New York style, slate base color, CSS variables
```

**Architectural Decisions Provided by Starter:**

**Language & Runtime:**
TypeScript strict mode throughout — frontend, backend, API layer, database schema. Single language eliminates context-switching for solo development.

**Styling Solution:**
Tailwind CSS configured out of the box. shadcn/ui initialized post-scaffold with slate base color and CSS variables — directly matches the dark theme token system defined in the UX specification.

**Build Tooling:**
Next.js 15 App Router with Turbopack for development. Production build via `next build` — outputs a Node.js server compatible with self-hosted deployment (VPS, Docker, PM2).

**Testing Framework:**
Not included by default — to be added separately (Vitest for unit tests, Playwright for E2E).

**Code Organization:**
Next.js App Router conventions: `app/` for routes and layouts, `server/` for tRPC routers and Prisma client, `components/` for React components, `lib/` for shared utilities. tRPC routers map directly to feature domains (requests, tasks, inventory, notifications, users).

**Development Experience:**
Hot reloading via Turbopack, TypeScript compiler for type checking, ESLint + Prettier pre-configured, Prisma Studio for database inspection during development.

**Note:** Project initialization using this command should be the first implementation story.

## Core Architectural Decisions

### Decision Priority Analysis

**Critical Decisions (Block Implementation):**

- DB-per-tenant routing pattern — must be established before any data model or feature
- Auth + RBAC enforcement — must be fully operational before any protected feature
- Session strategy — defines how role/permission state is carried across requests
- Manager questionnaire auth — required before notification system can be end-to-end tested

**Important Decisions (Shape Architecture):**

- Email service strategy (Resend + Nodemailer fallback)
- Frontend state management (Zustand for UI state)
- Real-time update strategy (Optimistic UI V1)
- Deployment model (Docker, zero-cost V1)

**Deferred Decisions (Post-MVP):**

- Redis for caching / job queue (V2 — when email volume or session load justifies it)
- Server-Sent Events or WebSockets for multi-user real-time collaboration (V2)
- CI/CD beyond lint + type-check + deploy (V2 — test suite automation)

### Data Architecture

**DB-per-tenant Pattern — Dynamic PrismaClient per Request**

- Decision: Option A — dynamic `PrismaClient` instantiation per request using tenant DB URL resolved from request context (subdomain or session metadata)
- Implementation: Next.js middleware resolves `tenantId` → looks up `DATABASE_URL` for that tenant → passes to tRPC context → Prisma client instantiated with `datasourceUrl`
- Rationale: Only pattern that satisfies strict DB isolation (FR49, NFR8) without workarounds. PostgreSQL per tenant, no shared schema.
- V2 addition: PgBouncer or Prisma Accelerate for connection pooling at scale
- Affects: tRPC context setup, all Prisma queries, migration runner, tenant provisioning script

**Data Validation — Zod**

- Decision: Zod for all input/output validation across the stack
- Version: included in T3 scaffold (latest Zod v3.x)
- Rationale: Shared schemas between tRPC procedures and React Hook Form — single source of truth for validation rules, automatic TypeScript inference
- Affects: all tRPC routers, all forms, API boundary contracts

**Caching Strategy**

- Decision V1: TanStack Query (React Query) only — client-side cache with mutation-triggered invalidation
- Decision V2: Redis for server-side session cache, daily reminder job queue, potential rate limiting
- Rationale: V1 use cases (single-user sessions, moderate data volume) are fully covered by TanStack Query invalidation. No infrastructure overhead for solo dev V1.
- Affects: all tRPC query hooks, mutation handlers

**Database Migrations**

- Decision: Prisma Migrate per-tenant — migration runner script applies `prisma migrate deploy` against each registered tenant DB URL at deployment time
- Affects: deployment pipeline, tenant provisioning workflow

### Authentication & Security

**Session Strategy — Database Sessions**

- Decision: NextAuth.js v5 (beta, production-viable) with database session strategy via Prisma adapter
- Version: next-auth@5 (beta) — included in T3 stack; widely used in production despite beta label
- Rationale: Database sessions allow instant session revocation (critical for employee departure security), configurable timeout (NFR6), and session-embedded role/permission data via `session` callback. JWT stateless sessions cannot be revoked without additional infrastructure.
- Session model: `{ userId, role, tenantId, permissions }` embedded in session record — zero additional DB lookup per request for RBAC checks
- Affects: NextAuth.js config, Prisma session schema, all protected pages and tRPC procedures

**RBAC Enforcement — tRPC Middleware**

- Decision: Custom tRPC middleware extending `protectedProcedure` with role and permission guards
- Pattern: `adminProcedure`, `supervisorProcedure`, `technicianProcedure`, `hrProcedure`, `managerProcedure` — each wrapping `protectedProcedure` with role check. Per-section permission override checked from session `permissions` object.
- Rationale: 5 roles + per-section permission overrides = manageable complexity without a dedicated RBAC library. tRPC middleware is the correct enforcement layer — permissions are checked at the API boundary, not just UI.
- Affects: all tRPC routers, session shape, user management procedures

**Manager Questionnaire Auth — Signed Token**

- Decision: HMAC-signed time-limited token embedded in notification email link
- Pattern: `?token=<HMAC-SHA256(requestId + managerId + expiry, SECRET_KEY)>` — server validates signature and expiry, grants scoped access to that questionnaire only
- Token TTL: 7 days (configurable), scoped to one `requestId` — cannot be used for any other operation
- Rationale: No dependency on the full NextAuth.js session flow for low-frequency manager touchpoint. Full control over scope and lifetime. Aligns with the UX goal of friction-free questionnaire completion from email link.
- Affects: notification email templates, questionnaire page route, token validation middleware

**Encryption**

- Data in transit: TLS 1.2+ enforced at Nginx/reverse proxy layer (NFR4)
- Data at rest: PostgreSQL-level encryption via hosting provider disk encryption (NFR5)
- Passwords: bcrypt via NextAuth.js CredentialsProvider (NFR7)
- Audit log integrity: append-only table with server-set timestamps — no client-writable timestamp fields (NFR9)

### API & Communication Patterns

**API Layer — tRPC**

- Decision: tRPC for all client-server communication (confirmed by starter)
- Pattern: feature-domain routers (`requestRouter`, `taskRouter`, `inventoryRouter`, `notificationRouter`, `userRouter`, `auditRouter`) composed into `appRouter`
- Error handling: tRPC `TRPCError` with typed error codes (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `BAD_REQUEST`, `INTERNAL_SERVER_ERROR`) — mapped to user-facing messages on the client
- Affects: all frontend data fetching, all backend business logic, type safety across the stack

**Email Service — Resend (SaaS) + Nodemailer (on-premise fallback)**

- Decision: Resend as primary email provider for managed SaaS deployment; Nodemailer with configurable SMTP as fallback for on-premise clients
- Version: `resend` npm package (latest), `nodemailer` npm package (latest, zero-dependency)
- Email templates: React Email components (compatible with both Resend and Nodemailer HTML output)
- Configuration: `EMAIL_PROVIDER=resend|smtp` env variable; on-premise clients configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (satisfies NFR14)
- Rationale: Resend provides delivery reliability and logs for the managed deployment; Nodemailer gives on-premise clients full control without cloud dependency
- Affects: notification service, daily reminder job, all email trigger points (8+ event types)

**Real-time Updates — Optimistic UI + TanStack Query Invalidation**

- Decision V1: Client-side optimistic mutations — task completion updates UI immediately, TanStack Query invalidates and refetches in background to confirm server state
- Rationale: V1 is effectively single-user per session (one technician per request at a time). Optimistic UI satisfies the UX contract (NFR2: actions < 1s response) without any additional infrastructure. If task mutation fails, TanStack Query reverts the optimistic update automatically.
- V2 upgrade path: Server-Sent Events if multi-technician real-time collaboration is required
- Affects: all task completion handlers, request status updates, progress bar components

### Frontend Architecture

**UI State Management — Zustand**

- Decision: Zustand for shared UI state; TanStack Query for all server/async state
- Version: Zustand v5 (latest stable)
- Scope: sidebar expand/collapse state, active request selection in split view, filter panel open/close state, selected filters — all state that is shared between non-adjacent components
- Rationale: The split workspace layout (sidebar + 330px list panel + flex detail panel) requires shared state between components that are not in a direct parent-child relationship. Zustand provides this without the verbosity of React Context + useReducer.
- Affects: `SidebarNav`, `RequestCard` selection state, `FilterPanel`, split view layout

**Forms — React Hook Form + Zod**

- Decision: React Hook Form for all form state management, Zod schemas shared with tRPC for validation (confirmed by shadcn/ui standard)
- Validation: on submit only (per UX spec form pattern)
- Affects: HR request creation form, manager questionnaire form, user management forms, asset creation form

**Component Architecture**

- Server Components: route layouts, data-fetching wrappers, static page shells
- Client Components: all interactive elements (task rows, request cards, sidebar, filter panel, forms)
- Custom components from UX spec: `SidebarNav`, `RequestCard`, `TaskRow`, `StatusBadge`, `InlineConfirm`, `StatCard`, `ActivityFeed`, `AssetTag` — all built as Client Components on shadcn/ui primitives

### Infrastructure & Deployment

**Hosting Strategy — Docker, Zero Cloud Cost V1**

- Decision: Docker Compose deployment on existing infrastructure — either Cirrus (existing org infrastructure) or local Windows 11 machine with Docker Desktop
- V1 cost: €0 — no cloud provider required; app runs on available hardware
- Stack per deployment: `docker-compose.yml` with two services: `app` (Next.js Node.js server) + `db` (PostgreSQL per tenant, one container per instance or one container with multiple databases)
- Nginx reverse proxy for TLS termination and routing
- On-premise delivery: same `docker-compose.yml` shipped to client — zero additional architecture work
- Affects: deployment scripts, environment variable management, tenant provisioning

**CI/CD — GitHub Actions (main branch only)**

- Decision: GitHub Actions pipeline triggered on push to `main` only
- Pipeline steps: (1) TypeScript type-check, (2) ESLint, (3) `prisma migrate deploy` against target instance, (4) Docker build + deploy to target host via SSH
- Rationale: Minimal viable pipeline for solo developer — catches type errors and lint issues before deploy, automates the push-to-production flow
- Affects: `.github/workflows/deploy.yml`, environment secrets management

### Decision Impact Analysis

**Implementation Sequence (dependency order):**

1. Project scaffold (`create-t3-app` + `shadcn init`) — establishes all tooling
2. DB-per-tenant middleware + Prisma tenant client factory — all data access depends on this
3. Auth system (NextAuth.js sessions + CredentialsProvider + RBAC middleware) — all features depend on this
4. Core data models (Prisma schema: User, Request, Task, Asset, AuditLog, Notification)
5. Request management (creation, task generation, status lifecycle)
6. IT Asset Inventory (CRUD + assignment/unassignment within requests)
7. Notification system (Resend/Nodemailer integration + event triggers)
8. Dashboard + oversight views
9. User administration (Main Admin CRUD)
10. Compliance features (data deletion, audit log UI)

**Cross-Component Dependencies:**

- RBAC session shape → consumed by every tRPC procedure and every page
- Tenant context (from DB-per-tenant middleware) → consumed by every Prisma query
- Notification triggers → depend on Request, Task, and Asset modules being complete
- Manager questionnaire token → depends on Notification system (email delivery) + Request module
- Audit logging → cross-cutting; hooks into User, Asset, and Compliance modules simultaneously

## Implementation Patterns & Consistency Rules

### Pattern Categories Defined

**Critical Conflict Points Identified:** 6 zones where AI agents could make incompatible choices without explicit rules — naming, structure, formats, communication, state management, and process patterns.

### Naming Patterns

**Database Naming Conventions (Prisma):**

- Models: PascalCase — `Request`, `TaskItem`, `AssetRecord`, `UserAccount`
- Fields: camelCase — `createdAt`, `tenantId`, `assignedTo`, `dueDate`
- PostgreSQL tables: snake_case generated by Prisma — `request`, `task_item`, `asset_record`
- Relations: camelCase, explicit descriptive name — `assignedTechnician`, `parentRequest`, `relatedAsset`
- Enums: PascalCase type + SCREAMING_SNAKE values — `RequestStatus { PENDING, IN_PROGRESS, COMPLETE, OVERDUE, BLOCKED }`

**tRPC Procedure Naming Conventions:**

- Pattern: `verbNoun` in camelCase, grouped by domain router
- ✅ Correct: `requestRouter.getById`, `requestRouter.create`, `requestRouter.updateStatus`, `taskRouter.markComplete`, `inventoryRouter.assignAsset`
- ❌ Forbidden: PascalCase (`GetById`), snake_case (`get_by_id`), inconsistent verb prefix (`fetchRequest`)

**File & Directory Naming Conventions:**

| Type                  | Convention                  | Example                                    |
| --------------------- | --------------------------- | ------------------------------------------ |
| React components      | PascalCase.tsx              | `RequestCard.tsx`, `TaskRow.tsx`           |
| Component directories | kebab-case                  | `components/request-card/`                 |
| Hooks                 | camelCase, `use` prefix     | `useRequestStore.ts`, `useTenantClient.ts` |
| Utilities             | camelCase                   | `formatDate.ts`, `tokenUtils.ts`           |
| tRPC routers          | camelCase + `Router` suffix | `requestRouter.ts`, `taskRouter.ts`        |
| Zustand stores        | camelCase + `Store` suffix  | `uiStore.ts`, `filterStore.ts`             |

### Structure Patterns

**Project Organization — Feature-Based:**

```
src/
  components/
    requests/          # feature: request-related UI
      RequestCard.tsx
      RequestCard.test.tsx
      RequestDetail.tsx
      TaskRow.tsx
    inventory/
      AssetTable.tsx
      AssetTag.tsx
    dashboard/
      StatCard.tsx
      ActivityFeed.tsx
    ui/                # shadcn/ui components (CLI-generated)
      button.tsx
      badge.tsx
  server/
    routers/
      request.ts
      task.ts
      inventory.ts
      notification.ts
      user.ts
      audit.ts
    db/
      tenant-client.ts    # dynamic PrismaClient factory
      migrations.ts
  lib/
    auth/
      rbac.ts             # tRPC role guard middleware
      token.ts            # HMAC questionnaire token utils
    email/
      resend.ts
      nodemailer.ts
      templates/          # React Email components
    utils.ts
  store/
    ui.ts               # layout state (sidebar expand, active panel)
    filters.ts          # request list filter state
```

**Test Placement — Co-located (mandatory):**

- ✅ `components/requests/RequestCard.test.tsx` — co-located with source file
- ❌ Forbidden: `__tests__/RequestCard.test.tsx` — separate test directory

### Format Patterns

**Date Format — ISO 8601 everywhere in transit:**

- ✅ In JSON/tRPC: `{ dueDate: "2026-03-15T00:00:00.000Z" }` — always ISO 8601 with timezone
- ✅ In Prisma schema: `DateTime` type (stored as UTC)
- ✅ Display: `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' }).format(new Date(dueDate))`
- ❌ Forbidden: Unix timestamp `1741996800`, date-only string `"2026-03-15"` without timezone
- ❌ Forbidden: moment.js — use `Intl` API exclusively

**tRPC Error Structure:**

- Always use `TRPCError` with a typed `code` + French user-facing `message`
- Internal logs always in English; user-facing messages always in French
- Valid codes: `UNAUTHORIZED` | `FORBIDDEN` | `NOT_FOUND` | `BAD_REQUEST` | `INTERNAL_SERVER_ERROR`
- Example: `throw new TRPCError({ code: 'FORBIDDEN', message: 'Vous n\'avez pas accès à cette demande.' })`

**Null vs Undefined:**

- `null` = intentionally absent value (nullable DB field) — `{ assignedTo: null }` for unassigned PC
- `undefined` = field not included in response payload
- ❌ Forbidden: using `undefined` to represent a missing DB value

### Communication Patterns

**Notification Event Naming — `domain.event` snake_case:**

- ✅ Correct: `request.created`, `request.completed`, `task.assigned`, `questionnaire.pending`, `asset.unresolved`, `badge.configured`
- ❌ Forbidden: `RequestCreated` (PascalCase), `newRequest` (verb prefix), `REQUEST_CREATED` (SCREAMING)

**Zustand Stores — One Store Per UI Domain:**

```ts
// store/ui.ts — layout state
interface UIStore {
  sidebarExpanded: boolean;
  setSidebarExpanded: (v: boolean) => void;
  activeRequestId: string | null;
  setActiveRequestId: (id: string | null) => void;
}

// store/filters.ts — request list filter state
interface FilterStore {
  department: string | null;
  technician: string | null;
  status: RequestStatus | null;
  setFilter: (key: keyof FilterStore, value: unknown) => void;
  resetFilters: () => void;
}
```

- ❌ Forbidden: single global mega-store combining all UI state domains

### Process Patterns

**Loading States — Skeleton Only, No Full-Page Spinner:**

- Request list loading → 3 `RequestCard` skeleton (`bg-slate-800 animate-pulse`)
- Detail panel loading → skeleton header + 5 `TaskRow` skeleton
- Inline actions → 12px spinner replacing button icon only
- ❌ Forbidden: full-page spinner component, flash of empty content before skeleton

**Error Handling — 3 Mandatory Levels:**

1. **Form field error** → inline below field: `<p className="text-red-400 text-xs mt-1">{error.message}</p>`
2. **Mutation error** → Toast (shadcn, bottom-right, 4s): `toast.error("La demande n'a pas pu être créée.")`
3. **Page-level critical error** → React Error Boundary: `app/error.tsx` (Next.js App Router convention)

- ❌ Forbidden: toast for form validation errors, modal for inline errors, mixing levels

**Optimistic Updates — Standard TanStack Query Pattern:**

All optimistic mutations MUST implement `onMutate` / `onError` / `onSettled` triplet:

```ts
const mutation = api.task.markComplete.useMutation({
  onMutate: async ({ taskId }) => {
    await utils.task.getByRequest.cancel()
    const prev = utils.task.getByRequest.getData(...)
    utils.task.getByRequest.setData(..., (old) => applyOptimisticUpdate(old, taskId))
    return { prev }
  },
  onError: (_, __, ctx) => utils.task.getByRequest.setData(..., ctx?.prev),
  onSettled: () => utils.task.getByRequest.invalidate(),
})
```

**tRPC Procedure Protection — Mandatory Wrapper Hierarchy:**

Every procedure MUST use exactly one of these wrappers — no inline role checks permitted:

```ts
publicProcedure; // manager questionnaire only (token validated separately)
protectedProcedure; // any authenticated user
technicianProcedure; // IT Technician + Supervisor + Admin
supervisorProcedure; // IT Supervisor + Admin
hrProcedure; // HR + Admin
managerProcedure; // Department Manager + Admin
adminProcedure; // Main Admin only
```

- ❌ Forbidden: role check inside procedure body
- ❌ Forbidden: procedure without an explicit protection wrapper

### Enforcement Guidelines

**All AI Agents MUST:**

1. Use the correct tRPC procedure wrapper for every procedure — never inline role checks
2. Place tests co-located with the source file — never in a separate `__tests__/` directory
3. Use ISO 8601 strings for all dates in transit — never Unix timestamps
4. Name notification events as `domain.event` snake_case — no other format
5. Apply the 3-level error handling pattern consistently — never mix levels
6. Organize components by feature directory — never by component type
7. Use `null` for absent DB values, `undefined` only for omitted fields
8. Implement the full `onMutate`/`onError`/`onSettled` triplet for all optimistic mutations

**Pattern Verification:**

- TypeScript strict mode catches most structural inconsistencies at compile time
- ESLint rules enforce naming conventions (configured in `.eslintrc`)
- Code review checklist: verify wrapper usage, test co-location, error level application
- Prisma schema is the single source of truth for data model naming — never diverge from it in application code

### Pattern Examples

**Good Example — Protected tRPC procedure:**

```ts
// server/routers/task.ts
export const taskRouter = createTRPCRouter({
  markComplete: technicianProcedure
    .input(z.object({ taskId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      // ctx.session.user.role is guaranteed to be TECHNICIAN | SUPERVISOR | ADMIN
      // ctx.prisma is the tenant-scoped PrismaClient
      return ctx.prisma.taskItem.update({
        where: { id: input.taskId },
        data: { completedAt: new Date(), completedBy: ctx.session.user.id },
      });
    }),
});
```

**Anti-Patterns:**

```ts
// ❌ Inline role check — forbidden
export const taskRouter = createTRPCRouter({
  markComplete: protectedProcedure.mutation(async ({ ctx, input }) => {
    if (ctx.session.user.role !== "TECHNICIAN")
      throw new TRPCError({ code: "FORBIDDEN" });
    // ...
  }),
});

// ❌ Wrong date format
{
  dueDate: Date.now();
} // Unix timestamp
{
  dueDate: new Date().toLocaleDateString();
} // locale string

// ❌ Wrong error level
onError: () => toast.error(fieldError); // toast for form error
```

## Project Structure & Boundaries

### Complete Project Directory Structure

```
provisionflow/
├── .env.example
├── .env.local                          # gitignored
├── .eslintrc.cjs
├── .gitignore
├── .prettierrc.js
├── .github/
│   └── workflows/
│       └── deploy.yml                  # typecheck + lint + deploy on main push
├── docker-compose.yml                  # app (Next.js) + postgres
├── Dockerfile
├── next.config.js
├── package.json
├── postcss.config.cjs
├── tailwind.config.ts
├── tsconfig.json
├── README.md
├── prisma/
│   ├── schema.prisma                   # single schema, applied per-tenant
│   ├── migrations/                     # versioned migration files
│   └── seed.ts                         # dev seed (admin user + sample data)
├── public/
│   └── favicon.ico
└── src/
    ├── middleware.ts                    # tenant resolution + auth session guard
    ├── env.js                          # T3 env validation (t3-env)
    │
    ├── app/                            # Next.js App Router
    │   ├── globals.css
    │   ├── layout.tsx                  # root: TRPCProvider, SessionProvider
    │   ├── error.tsx                   # global React error boundary (level 3)
    │   ├── not-found.tsx
    │   │
    │   ├── (auth)/                     # public auth routes
    │   │   ├── layout.tsx
    │   │   └── login/
    │   │       └── page.tsx            # FR1 — username/password login
    │   │
    │   ├── (app)/                      # protected: auth + tenant required
    │   │   ├── layout.tsx              # SidebarNav + TopBar shell
    │   │   ├── dashboard/
    │   │   │   └── page.tsx            # FR37-FR41 — dashboard & oversight
    │   │   ├── requests/
    │   │   │   └── page.tsx            # FR7-FR22 — split workspace
    │   │   ├── inventory/
    │   │   │   └── page.tsx            # FR23-FR31 — IT asset inventory
    │   │   └── admin/
    │   │       ├── page.tsx            # FR42-FR45 — user management
    │   │       └── compliance/
    │   │           └── page.tsx        # FR46-FR49 — data deletion + audit log
    │   │
    │   ├── questionnaire/
    │   │   └── [token]/
    │   │       └── page.tsx            # FR10 — manager questionnaire (no login)
    │   │
    │   └── api/
    │       ├── auth/
    │       │   └── [...nextauth]/
    │       │       └── route.ts        # NextAuth.js handler
    │       └── trpc/
    │           └── [trpc]/
    │               └── route.ts        # tRPC HTTP handler
    │
    ├── components/
    │   ├── ui/                         # shadcn/ui (CLI-generated, never edited directly)
    │   │   ├── badge.tsx
    │   │   ├── button.tsx
    │   │   ├── card.tsx
    │   │   ├── checkbox.tsx
    │   │   ├── dialog.tsx
    │   │   ├── dropdown-menu.tsx
    │   │   ├── input.tsx
    │   │   ├── popover.tsx
    │   │   ├── progress.tsx
    │   │   ├── select.tsx
    │   │   ├── sheet.tsx
    │   │   ├── table.tsx
    │   │   ├── tabs.tsx
    │   │   ├── toast.tsx
    │   │   └── tooltip.tsx
    │   │
    │   ├── layout/
    │   │   ├── SidebarNav.tsx          # icon-only, hover-expand (UX spec D3+D4)
    │   │   ├── SidebarNav.test.tsx
    │   │   └── TopBar.tsx
    │   │
    │   ├── requests/                   # FR7-FR22
    │   │   ├── RequestCard.tsx
    │   │   ├── RequestCard.test.tsx
    │   │   ├── RequestListPanel.tsx
    │   │   ├── RequestDetail.tsx
    │   │   ├── RequestDetail.test.tsx
    │   │   ├── TaskRow.tsx
    │   │   ├── TaskRow.test.tsx
    │   │   ├── ProgressHeader.tsx
    │   │   ├── InlineConfirm.tsx
    │   │   ├── FilterPanel.tsx
    │   │   └── NewRequestForm.tsx
    │   │
    │   ├── inventory/                  # FR23-FR31
    │   │   ├── AssetTable.tsx
    │   │   ├── AssetTable.test.tsx
    │   │   ├── AssetTag.tsx
    │   │   ├── AssetAssignPanel.tsx
    │   │   └── AssetForm.tsx
    │   │
    │   ├── dashboard/                  # FR37-FR41
    │   │   ├── StatCard.tsx
    │   │   ├── StatCard.test.tsx
    │   │   ├── ActivityFeed.tsx
    │   │   └── ActiveRequestsWidget.tsx
    │   │
    │   ├── admin/                      # FR42-FR45
    │   │   ├── UserTable.tsx
    │   │   ├── UserForm.tsx
    │   │   └── PermissionsEditor.tsx
    │   │
    │   ├── compliance/                 # FR46-FR49
    │   │   └── AuditLogTable.tsx
    │   │
    │   └── questionnaire/              # FR10
    │       ├── QuestionnaireForm.tsx
    │       └── QuestionnaireForm.test.tsx
    │
    ├── server/
    │   ├── api/
    │   │   ├── root.ts                 # appRouter: composes all routers
    │   │   ├── trpc.ts                 # createTRPCRouter + all procedure wrappers
    │   │   └── routers/
    │   │       ├── request.ts          # FR7-FR15
    │   │       ├── task.ts             # FR16-FR22
    │   │       ├── inventory.ts        # FR23-FR31
    │   │       ├── notification.ts     # FR32-FR36
    │   │       ├── user.ts             # FR1-FR6 + FR42-FR45
    │   │       ├── audit.ts            # FR46-FR49
    │   │       └── questionnaire.ts    # FR10 (publicProcedure)
    │   └── db/
    │       ├── index.ts                # tenant-aware PrismaClient factory
    │       └── migrate.ts              # per-tenant migration runner
    │
    ├── lib/
    │   ├── auth/
    │   │   ├── config.ts               # NextAuth.js config
    │   │   ├── rbac.ts                 # all tRPC role procedure wrappers
    │   │   └── token.ts                # HMAC-SHA256 questionnaire token
    │   ├── email/
    │   │   ├── index.ts                # provider router (resend|nodemailer via env)
    │   │   ├── resend.ts
    │   │   ├── nodemailer.ts
    │   │   └── templates/
    │   │       ├── NewRequest.tsx
    │   │       ├── QuestionnairePending.tsx
    │   │       ├── QuestionnaireReminder.tsx
    │   │       ├── RequestComplete.tsx
    │   │       ├── BadgeConfigured.tsx
    │   │       └── AssetUnresolved.tsx
    │   ├── notifications.ts            # event dispatcher: domain.event → email
    │   ├── compliance.ts               # anonymize/delete helpers (FR46-FR47)
    │   └── utils.ts                    # formatDate (Intl), cn(), shared helpers
    │
    ├── store/
    │   ├── ui.ts                       # Zustand: sidebarExpanded, activeRequestId
    │   └── filters.ts                  # Zustand: department, technician, status
    │
    └── types/
        ├── index.ts                    # shared domain types, RequestStatus enum
        └── next-auth.d.ts             # session augmentation: role, tenantId, permissions
```

### Architectural Boundaries

**API Boundary — Single tRPC entry point:**

- `src/server/api/trpc.ts` is the only file that defines procedures
- `src/server/api/root.ts` is the only place `appRouter` is composed
- No component or page makes direct HTTP calls — all data access via tRPC hooks
- NextAuth.js `/api/auth/[...nextauth]` is the sole exception (framework-managed)

**Database Boundary — Tenant factory exclusive:**

- `src/server/db/index.ts` is the **only** place `PrismaClient` is instantiated
- No direct `PrismaClient` imports anywhere else in the codebase
- Tenant client always injected via `ctx.prisma` in tRPC procedures
- Never passed as a function argument — always via context

**Auth Boundary — Centralized config:**

- `src/lib/auth/config.ts` contains all NextAuth.js configuration
- `src/lib/auth/rbac.ts` contains all procedure wrappers — no role checks elsewhere
- `src/middleware.ts` enforces session guard for all `(app)/` routes

**Email Boundary — Abstract provider interface:**

- `src/lib/email/index.ts` exposes a single `sendEmail(event, payload)` interface
- `src/lib/notifications.ts` is the only caller — no tRPC router calls email provider directly
- Provider switch (Resend / Nodemailer) is transparent to all other code

### Requirements to Structure Mapping

| FR Category                       | tRPC Router            | App Route                | Components                  |
| --------------------------------- | ---------------------- | ------------------------ | --------------------------- |
| Auth & RBAC (FR1–FR6)             | `user.ts`              | `(auth)/login`           | `lib/auth/`                 |
| Request Management (FR7–FR15)     | `request.ts`           | `(app)/requests`         | `components/requests/`      |
| Task Workflow (FR16–FR22)         | `task.ts`              | `(app)/requests`         | `TaskRow`, `ProgressHeader` |
| IT Asset Inventory (FR23–FR31)    | `inventory.ts`         | `(app)/inventory`        | `components/inventory/`     |
| Notifications (FR32–FR36)         | `notification.ts`      | —                        | `lib/email/templates/`      |
| Dashboard & Oversight (FR37–FR41) | `request.ts` (queries) | `(app)/dashboard`        | `components/dashboard/`     |
| User Administration (FR42–FR45)   | `user.ts`              | `(app)/admin`            | `components/admin/`         |
| Data & Compliance (FR46–FR49)     | `audit.ts`             | `(app)/admin/compliance` | `components/compliance/`    |
| Manager Questionnaire (FR10)      | `questionnaire.ts`     | `questionnaire/[token]`  | `components/questionnaire/` |

### Integration Points

**Internal Data Flow:**

```
Browser request
  → src/middleware.ts           (1. tenant resolution + session check)
  → Next.js page (Server Component shell)
  → tRPC React hook (Client Component)
  → src/app/api/trpc/[trpc]    (2. tRPC HTTP handler)
  → procedure wrapper (rbac.ts) (3. role guard)
  → router procedure            (4. business logic + Zod validation)
  → ctx.prisma                  (5. tenant-scoped Prisma query)
  → PostgreSQL tenant DB

Notification trigger (post-mutation):
  → router procedure
  → lib/notifications.ts        (event dispatcher)
  → lib/email/index.ts          (provider router)
  → Resend API or SMTP           (delivery)
```

**External Integrations (V1):**

- SMTP / Resend: outbound only, triggered by `lib/notifications.ts`
- PostgreSQL: one isolated DB per tenant, accessed via dynamic Prisma client
- Docker host: Next.js Node.js server + PostgreSQL container(s) via `docker-compose.yml`

### Development Workflow Integration

**Development server:** `pnpm dev` — Next.js Turbopack + Prisma Studio (`pnpm prisma studio`) on separate port

**Database management:**

- `pnpm prisma migrate dev` — creates and applies migration for active dev tenant
- `pnpm db:seed` — populates dev DB with admin user + sample requests
- `pnpm db:migrate:all` — applies pending migrations to all registered tenant DBs

**Deployment (main branch push → GitHub Actions):**

1. `pnpm typecheck` — TypeScript compiler check
2. `pnpm lint` — ESLint
3. SSH to host → `docker compose pull && docker compose up -d`
4. `pnpm db:migrate:all` — applies Prisma migrations to all tenant DBs

## Architecture Validation Results

### Coherence Validation ✅

**Decision Compatibility:**
All technology choices are mutually compatible. T3 stack (Next.js 15 + tRPC + Prisma + NextAuth.js) is a validated production combination. Zustand v5 and TanStack Query operate in distinct state domains with no conflicts. shadcn/ui, Tailwind, and Radix UI integrate natively. React Hook Form + Zod + tRPC shared schemas form a standard, well-documented integration. Docker + Next.js standalone output is production-supported. NextAuth.js v5 beta is accepted as a known, documented risk — widely used in production despite beta label.

**Pattern Consistency:**
tRPC role wrappers, feature-based component organization, 3-level error handling, ISO 8601 date format, and Zustand/TanStack state separation are all internally consistent and aligned with the chosen stack. No contradictory conventions identified.

**Structure Alignment:**
Project directory structure reflects architectural boundaries exactly — tRPC routers map 1:1 to FR categories, component feature directories mirror router domains, and integration boundaries (DB factory, auth config, email abstraction) are properly isolated.

### Requirements Coverage Validation ✅

**Functional Requirements Coverage:**

| FR Category                     | Coverage | Mechanism                                                                      |
| ------------------------------- | -------- | ------------------------------------------------------------------------------ |
| FR1–FR6 Auth & RBAC             | ✅       | NextAuth.js CredentialsProvider + `lib/auth/rbac.ts` wrappers                  |
| FR7–FR15 Request Management     | ✅       | `requestRouter.ts` + `components/requests/` + split workspace                  |
| FR10 Manager Questionnaire      | ✅       | `questionnaire/[token]` route + HMAC token (lib/auth/token.ts)                 |
| FR13 Daily Reminders            | ✅       | API cron endpoint + host cron + DB-configurable frequency (see gap resolution) |
| FR16–FR22 Task Workflow         | ✅       | `taskRouter.ts` + `TaskRow` + optimistic UI pattern                            |
| FR23–FR31 IT Asset Inventory    | ✅       | `inventoryRouter.ts` + `AssetTable` + `AssetAssignPanel`                       |
| FR32–FR36 Notification System   | ✅       | `lib/notifications.ts` + React Email templates + Resend/Nodemailer             |
| FR37–FR41 Dashboard & Oversight | ✅       | `dashboard/page.tsx` + `StatCard` + `ActivityFeed`                             |
| FR42–FR45 User Administration   | ✅       | `admin/page.tsx` + `UserTable` + `PermissionsEditor`                           |
| FR46–FR49 Data & Compliance     | ✅       | `audit.ts` + `lib/compliance.ts` + `AuditLogTable`                             |

**Non-Functional Requirements Coverage:**

| NFR                            | Coverage | Mechanism                                                       |
| ------------------------------ | -------- | --------------------------------------------------------------- |
| NFR1–NFR3 Performance          | ✅       | Optimistic UI + TanStack Query cache + Next.js Turbopack        |
| NFR4 TLS in transit            | ✅       | Nginx reverse proxy at deployment layer                         |
| NFR5 Encryption at rest        | ✅       | PostgreSQL + Docker host disk encryption                        |
| NFR6 Session timeout           | ✅       | NextAuth.js session `maxAge` config (default 30 min)            |
| NFR7 bcrypt passwords          | ✅       | NextAuth.js CredentialsProvider hash                            |
| NFR8 DB isolation              | ✅       | DB-per-tenant dynamic PrismaClient factory                      |
| NFR9 Tamper-evident audit logs | ✅       | Append-only table, server-set timestamps                        |
| NFR10–NFR11 Scalability        | ✅       | Prisma + PostgreSQL handles 500 emp / 1,000 assets per instance |
| NFR12 WCAG 2.1 AA              | ✅       | Radix UI primitives (keyboard + ARIA) + Tailwind focus-visible  |
| NFR13 Email < 5 min            | ✅       | Resend (SaaS) / Nodemailer SMTP (on-premise)                    |
| NFR14 SMTP configurable        | ✅       | `EMAIL_PROVIDER=smtp` env + `SMTP_*` variables                  |

### Implementation Readiness Validation ✅

**Decision Completeness:** All critical decisions documented with rationale and versions. tRPC wrapper hierarchy fully specified. DB-per-tenant factory pattern defined. HMAC token mechanism documented. Deployment pipeline defined.

**Structure Completeness:** Full directory tree with 60+ files specified. All FR categories mapped to exact file locations. All integration boundaries named and constrained.

**Pattern Completeness:** 6 conflict zones addressed. Naming conventions cover DB, tRPC, files, and directories. Format patterns cover dates, errors, null/undefined. Process patterns cover loading states, error levels, optimistic updates, and procedure protection.

### Gap Analysis Results

**Gap 1 — FR13 Daily Reminder Cron Mechanism (Critical — Resolved)**

- **Resolution:** Option B — host OS cron calls `POST /api/cron/daily-reminders` daily at a fixed time (e.g., 08:00). Endpoint protected by `CRON_SECRET` header. Application logic inside the handler reads `settings.reminderFrequencyDays` from the tenant DB and sends reminders only for questionnaires pending ≥ N days.
- **Admin configurability:** Main Admin can adjust `reminderFrequencyDays` (default: 1) from the admin settings UI. The cron schedule stays fixed; the send logic is frequency-aware.
- **Structure additions:**
  - `src/app/api/cron/daily-reminders/route.ts` — POST handler (protected by CRON_SECRET)
  - `Settings` model added to `prisma/schema.prisma` with `reminderFrequencyDays Int @default(1)`
  - Admin settings section added under `(app)/admin`
  - `CRON_SECRET` added to `.env.example`

**Gap 2 — Tenant Registry for DB-per-tenant (Important — Resolved)**

- **Resolution V1:** `DATABASE_URL` environment variable resolves to the single tenant DB. The middleware reads from env directly. Zero infrastructure overhead for V1 single-tenant deployment.
- **V2 upgrade path:** A `provisionflow_master` registry DB with a `tenants` table (`id`, `subdomain`, `databaseUrl`) replaces the env variable approach when multi-tenant provisioning is required. Migration path is non-breaking — only `src/server/db/index.ts` and `src/middleware.ts` need updating.

### Validation Issues Addressed

No blocking issues found. Two gaps identified and fully resolved above. Architecture is internally consistent and complete.

### Architecture Completeness Checklist

**✅ Requirements Analysis**

- [x] Project context thoroughly analyzed (49 FRs, 14 NFRs)
- [x] Scale and complexity assessed (medium, solo developer)
- [x] Technical constraints identified (DB-per-tenant, auth-first, RGPD/Loi 25)
- [x] Cross-cutting concerns mapped (RBAC, audit logging, notifications, tenant isolation, compliance)

**✅ Architectural Decisions**

- [x] Critical decisions documented with versions (T3 stack, Prisma v7, NextAuth.js v5, Zustand v5)
- [x] Technology stack fully specified
- [x] Integration patterns defined (tRPC, email abstraction, tenant factory)
- [x] Performance considerations addressed (optimistic UI, TanStack Query, NFR targets)

**✅ Implementation Patterns**

- [x] Naming conventions established (DB, tRPC, files, components)
- [x] Structure patterns defined (feature-based, co-located tests)
- [x] Communication patterns specified (event naming, Zustand slice pattern)
- [x] Process patterns documented (loading states, 3-level errors, optimistic mutations, procedure wrappers)

**✅ Project Structure**

- [x] Complete directory structure defined (60+ files)
- [x] Component boundaries established (4 isolation boundaries)
- [x] Integration points mapped (tRPC, DB factory, auth, email)
- [x] Requirements to structure mapping complete (all 9 FR categories mapped)

### Architecture Readiness Assessment

**Overall Status: READY FOR IMPLEMENTATION**

**Confidence Level: High** — all requirements covered, no unresolved critical gaps, patterns are enforceable via TypeScript strict mode and ESLint.

**Key Strengths:**

- DB-per-tenant pattern fully resolved with Prisma dynamic datasource — the hardest architectural constraint is cleanly solved
- End-to-end type safety (tRPC + Zod + TypeScript strict) eliminates entire classes of runtime bugs for solo developer
- Single deployment model (Docker Compose) serves both SaaS and on-premise without code changes
- RBAC enforced at API boundary (tRPC wrappers) — cannot be bypassed at UI layer
- Email provider abstraction makes Resend ↔ SMTP switch transparent to all business logic

**Areas for Future Enhancement (V2):**

- Tenant registry DB (master database) for multi-tenant provisioning at scale
- Redis for session cache, daily reminder job queue, and rate limiting
- Server-Sent Events for multi-technician real-time collaboration
- CI/CD test suite automation (Vitest + Playwright in pipeline)
- PgBouncer or Prisma Accelerate for connection pooling at scale

### Implementation Handoff

**AI Agent Guidelines:**

- Follow all architectural decisions exactly as documented in this file
- Use implementation patterns consistently — refer to Section “Implementation Patterns & Consistency Rules” for every new file
- Respect the 4 isolation boundaries: tRPC-only API, DB-factory-only Prisma, centralized auth config, abstract email interface
- Refer to this document for all architectural questions before making independent decisions

**First Implementation Priority:**

```bash
npm create t3-app@latest provisionflow
# Select: TypeScript, Tailwind CSS, Prisma, NextAuth.js, tRPC, App Router
npx shadcn@latest init
# Select: New York style, slate base color, CSS variables
```

Then immediately implement `src/server/db/index.ts` (tenant-aware Prisma factory) and `src/lib/auth/rbac.ts` (procedure wrappers) before any feature work.
