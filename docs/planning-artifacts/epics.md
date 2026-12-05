---
stepsCompleted:
  - step-01-validate-prerequisites
  - step-02-design-epics
  - step-03-create-stories
  - step-04-final-validation
inputDocuments:
  - docs/planning-artifacts/prd.md
  - docs/planning-artifacts/architecture.md
  - docs/planning-artifacts/ux-design-specification.md
---

# provisionflow - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for provisionflow, decomposing the requirements from the PRD, UX Design, and Architecture into implementable stories.

## Requirements Inventory

### Functional Requirements

**Authentication & Access Control**

FR1: Users can authenticate with username/password credentials
FR2: The system assigns a predefined role to each user (Main Admin, IT Supervisor, IT Technician, HR, Department Manager)
FR3: Main Admin can configure per-section access permissions for each individual user, overriding role defaults
FR4: The system restricts access to features and data based on each user's role and configured permissions
FR5: Main Admin can designate another user as backup admin
FR6: Users can only view requests, tasks, and data relevant to their role

**Request Management**

FR7: HR can create an onboarding request for an incoming employee
FR8: HR can create a departure request for a leaving employee
FR9: HR can set a due date and priority level (Urgent, Standard, etc.) on any request
FR10: Department Manager can complete a needs questionnaire for a specific request
FR11: Department Manager can set an expected delivery date within the questionnaire
FR12: The system detects when required questionnaire fields for a request are not yet completed
FR13: The system sends a daily email reminder to the responsible manager for any incomplete request
FR14: A departure request cannot be closed until all associated tasks (hardware return, license deactivation, etc.) are confirmed complete
FR15: HR can view the current status of any request they initiated

**Task & Workflow Management**

FR16: The system automatically generates a role-appropriate IT task list when an onboarding or departure request is created
FR17: IT Technician can mark individual tasks as complete within a request
FR18: IT Technician can access all information required to complete a task directly within the request, without consulting external sources
FR19: The system displays a progress indicator at both the task level and the request level
FR20: IT Supervisor can reassign a task or request to another IT team member
FR21: IT Supervisor can view all active requests with status, assigned technician, priority, and due date
FR22: The system flags overdue requests for IT Supervisor attention

**IT Asset Inventory**

FR23: IT Technicians and Supervisors can view the complete IT asset inventory
FR24: Each PC record contains the assigned user, current status, and modification history
FR25: IT Technician can assign a PC from inventory to an employee directly within an onboarding request
FR26: IT Technician can unassign a PC from an employee directly within a departure request
FR27: Asset assignment and unassignment automatically update the corresponding inventory record
FR28: IT Technician can track software licenses per employee and per workstation
FR29: The system flags a PC as unresolved and notifies Main Admin when a scanned asset is not found in inventory
FR30: Main Admin can create, edit, and delete asset records in inventory
FR31: IT Supervisor can filter the inventory by status, assigned user, and site

**Notification System**

FR32: The system sends email notifications to each role when a relevant event occurs (new request, task assigned, questionnaire to complete, request completed, badge access configured)
FR33: The system sends a daily reminder email to managers who have not completed a required questionnaire before the due date
FR34: HR receives an automatic notification when the badge access task is marked complete
FR35: Main Admin receives a notification when a PC is flagged as not found in inventory
FR36: IT Technicians receive a notification when a new request is assigned to their team

**Dashboard & Oversight**

FR37: IT Supervisor and Main Admin can view a centralized dashboard of all active requests (onboarding + departures)
FR38: The dashboard displays each request's status, assigned technician, priority, due date, and completion percentage
FR39: IT Supervisor and Main Admin can access the full asset inventory from the same workspace as the dashboard
FR40: HR can view the current status of requests they initiated without contacting IT
FR41: Department Manager can view the current status of requests related to their team

**User & System Administration**

FR42: Main Admin can create, edit, and deactivate user accounts
FR43: Main Admin can assign and modify roles for any user
FR44: Main Admin can configure per-section access permissions per user
FR45: Main Admin can view and manage all user accounts within the instance

**Data & Compliance**

FR46: Main Admin can delete or anonymize personal data for a specific employee record
FR47: The system stores only the employee data fields required to execute and track requests and asset assignments (name, role, department, assigned assets, last working day for departures)
FR48: The system maintains access logs for sensitive operations (user management, data deletion, asset regularization)
FR49: Data from one company instance is never accessible from another company instance

**Growth Features (Post-MVP)**

FR50 (Growth — V1.5): Department Manager completes needs intake via a sequential guided Q&A form (one question at a time) rather than a full form

### NonFunctional Requirements

**Performance**

NFR1: All page loads complete within 2 seconds under normal usage conditions (Chrome and Firefox)
NFR2: Workflow actions (task completion, request creation, asset assignment) respond within 1 second
NFR3: Dashboard and inventory views load within 2 seconds for datasets up to 500 active requests and 1,000 asset records

**Security**

NFR4: All data in transit is encrypted using TLS 1.2 or higher
NFR5: All data at rest is encrypted at the database level
NFR6: User sessions expire after a configurable inactivity timeout (default: 30 minutes; adjustable by Main Admin)
NFR7: Passwords are stored using a secure one-way hashing algorithm (e.g. bcrypt)
NFR8: Each company's data is stored in an isolated database — no cross-tenant data access is possible at any layer
NFR9: The system maintains tamper-evident audit logs for sensitive operations (user management, data deletion, asset regularization)

**Scalability**

NFR10: Each company instance supports up to 500 employee records and 1,000 asset records without performance degradation
NFR11: The architecture supports provisioning new company instances without changes to the application codebase

**Accessibility**

NFR12: The application meets WCAG 2.1 Level AA for keyboard navigation and color contrast (minimum baseline for B2B internal tooling)

**Integration**

NFR13: Email notifications are delivered within 5 minutes of the triggering event under normal operating conditions
NFR14: The email system supports standard SMTP configuration (host, port, authentication credentials) — no proprietary provider lock-in

### Additional Requirements

**From Architecture**

- **Starter template (Epic 1, Story 1):** T3 Stack — `npm create t3-app@latest provisionflow` (TypeScript, Tailwind CSS, Prisma, NextAuth.js, tRPC, App Router) + `npx shadcn@latest init` (New York style, slate base color, CSS variables)
- **DB-per-tenant factory:** Dynamic `PrismaClient` instantiation per request using tenant DB URL from `DATABASE_URL` env (V1 single-tenant); pattern must be established before any feature work — `src/server/db/index.ts`
- **Auth-first implementation sequence:** `src/lib/auth/config.ts` (NextAuth.js CredentialsProvider + database sessions) and `src/lib/auth/rbac.ts` (all tRPC procedure wrappers) must be complete before any protected feature
- **Manager questionnaire auth:** HMAC-SHA256 signed time-limited token (7-day TTL, scoped to one `requestId`) embedded in email link — allows questionnaire completion without full login flow
- **RGPD + Loi 25 compliance from day one:** Data minimization, employee data deletion/anonymization capability (FR46), access logging (FR48), no cross-tenant data (FR49) — must be designed into data model, not retrofitted
- **Email service dual setup:** Resend (primary for SaaS) + Nodemailer (on-premise fallback); `EMAIL_PROVIDER=resend|smtp` env switch; React Email templates shared between both providers
- **Daily reminder cron:** `POST /api/cron/daily-reminders` endpoint protected by `CRON_SECRET` header; host OS cron triggers at fixed time (e.g., 08:00); `Settings` model with `reminderFrequencyDays` (default: 1) configurable by Main Admin
- **Docker Compose deployment:** `docker-compose.yml` with `app` (Next.js Node.js) + `db` (PostgreSQL) services; Nginx reverse proxy for TLS; supports both SaaS and on-premise delivery from same config
- **GitHub Actions CI/CD:** Triggered on push to `main` — TypeScript typecheck → ESLint → `prisma migrate deploy` → Docker build + SSH deploy
- **Testing infrastructure:** Vitest for unit tests (co-located), Playwright for E2E — not in T3 scaffold, must be added separately
- **Prisma per-tenant migration runner:** `pnpm db:migrate:all` script applies `prisma migrate deploy` against all registered tenant DB URLs at deployment time

**From UX Design**

- **Mobile-first questionnaire flow:** Manager questionnaire must be completable from a phone notification link with no full login — responsive, touch targets ≥ 44×44px, minimal step count
- **Desktop-primary layout:** Split workspace (330px fixed list panel + flex detail panel) for IT techs and admins — active only at `lg:` breakpoint (1024px+)
- **Responsive breakpoints:** `lg` (≥1024px) full split layout; `md` (768–1023px) icon-only fixed sidebar; `sm` (<768px) bottom tab bar + single column
- **Skeleton loading states (no full-page spinner):** 3 `RequestCard` skeletons for list loading; header + 5 `TaskRow` skeletons for detail loading; 12px inline spinner for button actions only
- **Inline confirmation for destructive actions:** `InlineConfirm` (Popover-based) for unassign PC, revoke access, close request — non-blocking, no modal
- **Optimistic UI for task completion:** Immediate visual feedback on task check; progress bar increments without page reload; TanStack Query `onMutate`/`onError`/`onSettled` triplet pattern mandatory
- **Custom component set (Phase 1 MVP):** `SidebarNav` (icon-only hover-expand), `RequestCard` (compact list item with status), `TaskRow` (checkbox + metadata + action), `StatusBadge` (5 semantic variants), `InlineConfirm`, `ProgressHeader`
- **Custom component set (Phase 2):** `StatCard`, `ActivityFeed`, `FilterPanel`, `AssetTag` (monospace identifier)
- **3-level error handling:** Form field error (inline `text-red-400`), mutation error (Toast bottom-right 4s), page-level critical error (React Error Boundary `app/error.tsx`)
- **`prefers-reduced-motion` support:** All CSS transitions disabled when OS motion preference is set (sidebar expand, RequestCard disappear animation, progress bar fill)
- **Accessibility ARIA patterns:** `aria-live="polite"` on progress counter, `aria-expanded` on FilterPanel, `aria-current="page"` on SidebarNav, skip link for keyboard navigation, Escape closes all overlays

### FR Coverage Map

FR1: Epic 1 — Username/password authentication
FR2: Epic 1 — Role assignment at login (5-role RBAC)
FR3: Epic 1 — Per-user per-section permission config by Main Admin
FR4: Epic 1 — Role/permission-based access enforcement across all features
FR5: Epic 1 — Backup admin designation by Main Admin
FR6: Epic 1 — Role-scoped data visibility (users see only relevant data)
FR7: Epic 2 — HR creates onboarding request
FR8: Epic 2 — HR creates departure request
FR9: Epic 2 — Due date and priority level on requests
FR10: Epic 3 — Department Manager completes needs questionnaire
FR11: Epic 3 — Manager sets expected delivery date in questionnaire
FR12: Epic 3 — Incomplete questionnaire field detection
FR13: Epic 3 — Daily email reminder for incomplete questionnaire
FR14: Epic 2 — Departure request blocked until all tasks confirmed complete
FR15: Epic 2 — HR views current status of initiated requests
FR16: Epic 2 — Auto-generated role-appropriate IT task list per request type
FR17: Epic 2 — IT Technician marks individual tasks complete inline
FR18: Epic 2 — All task context accessible within request (no external sources)
FR19: Epic 2 — Progress indicator at task and request level
FR20: Epic 2 — Supervisor reassigns task/request to another team member
FR21: Epic 2 — Supervisor views all active requests with full metadata
FR22: Epic 2 — Overdue request flagging for Supervisor attention
FR23: Epic 4 — IT team views complete asset inventory
FR24: Epic 4 — PC record contains assigned user, status, modification history
FR25: Epic 4 — Assign PC from inventory within onboarding request
FR26: Epic 4 — Unassign PC from employee within departure request
FR27: Epic 4 — Asset assignment/unassignment auto-updates inventory record
FR28: Epic 4 — Software license tracking per employee and workstation
FR29: Epic 4 — Unresolved asset flag when scanned PC not found in inventory
FR30: Epic 4 — Main Admin creates, edits, deletes asset records
FR31: Epic 4 — Inventory filtering by status, assigned user, and site
FR32: Epic 3 — Email notifications for all relevant events (8+ trigger types)
FR33: Epic 3 — Daily reminder emails for incomplete questionnaires
FR34: Epic 3 — HR automatic notification on badge access task completion
FR35: Epic 3 — Admin notification when PC flagged as not found in inventory
FR36: Epic 3 — IT Technician notification on new request assigned to team
FR37: Epic 5 — Centralized active request dashboard for Supervisors/Admins
FR38: Epic 5 — Dashboard displays status, technician, priority, due date, completion%
FR39: Epic 5 — Full asset inventory accessible from same workspace as dashboard
FR40: Epic 5 — HR views initiated request status without contacting IT
FR41: Epic 5 — Manager views current status of requests related to their team
FR42: Epic 6 — Main Admin creates, edits, deactivates user accounts
FR43: Epic 6 — Main Admin assigns and modifies roles for any user
FR44: Epic 6 — Main Admin configures per-section access permissions per user
FR45: Epic 6 — Main Admin views and manages all user accounts within instance
FR46: Epic 7 — Main Admin deletes or anonymizes personal data for employee record
FR47: Epic 7 — Data minimization: only required fields stored per workflow/inventory
FR48: Epic 7 — Tamper-evident access logs for sensitive operations
FR49: Epic 7 — Cross-tenant data isolation enforced at all layers

## Epic List

### Epic 1: Authenticated Access & Role-Based Navigation

Users can log in, have their role assigned, see their role-appropriate workspace, and navigate the application securely. This epic delivers the complete authentication and access control foundation that all other epics depend on.
**FRs covered:** FR1, FR2, FR3, FR4, FR5, FR6

### Epic 2: Request Lifecycle — Creation to Completion

HR can create structured onboarding and departure requests; IT technicians open requests with all context pre-populated and complete tasks in execution order; supervisors monitor and manage active work. This epic delivers the core workflow loop end-to-end.
**FRs covered:** FR7, FR8, FR9, FR14, FR15, FR16, FR17, FR18, FR19, FR20, FR21, FR22

### Epic 3: Manager Questionnaire & Automated Notifications

Department managers can complete the needs questionnaire from a mobile email link without a full login; all roles automatically receive timely, targeted notifications for relevant events — eliminating all manual follow-up communication.
**FRs covered:** FR10, FR11, FR12, FR13, FR32, FR33, FR34, FR35, FR36

### Epic 4: IT Asset Inventory

IT team manages the complete asset inventory, assigns and unassigns assets directly within requests (with automatic inventory updates), tracks software licenses, and flags unresolved assets — making inventory a live byproduct of daily operations.
**FRs covered:** FR23, FR24, FR25, FR26, FR27, FR28, FR29, FR30, FR31

### Epic 5: Dashboard & Oversight

IT supervisors and admins see all active requests, overdue flags, and asset status at a glance; HR and managers can check request status without contacting IT — giving every role actionable visibility appropriate to their scope.
**FRs covered:** FR37, FR38, FR39, FR40, FR41

### Epic 6: User & System Administration

Main Admin fully configures the deployment — creating accounts, assigning roles, setting per-section permissions, and adjusting system settings — without developer intervention, giving complete operational control of the instance.
**FRs covered:** FR42, FR43, FR44, FR45

### Epic 7: Data Compliance & Audit

Main Admin fulfills RGPD/Loi 25 obligations by deleting or anonymizing personal data and reviewing tamper-evident audit logs for all sensitive operations — ensuring regulatory compliance from day one.
**FRs covered:** FR46, FR47, FR48, FR49

---

## Epic 1: Authenticated Access & Role-Based Navigation

Users can log in, have their role assigned, see their role-appropriate workspace, and navigate the application securely. This epic delivers the complete authentication and access control foundation that all other epics depend on.

### Story 1.1: Initialize Project Foundation

As a developer,
I want the project scaffolded with T3 Stack and shadcn/ui configured,
So that all subsequent development has a type-safe foundation with correct tooling from day one.

**Acceptance Criteria:**

**Given** a clean environment,
**When** `npm create t3-app@latest provisionflow` runs with TypeScript, Tailwind CSS, Prisma, NextAuth.js, tRPC, App Router selected,
**Then** the project scaffolds with all dependencies installed and `pnpm dev` starts without errors

**Given** the T3 scaffold exists,
**When** `npx shadcn@latest init` runs with New York style, slate base color, CSS variables,
**Then** shadcn is configured and dark theme tokens (`slate-950` background, `blue-500` accent) are available in `tailwind.config.ts`

**Given** the project is scaffolded,
**When** `pnpm typecheck` and `pnpm lint` run,
**Then** zero TypeScript errors and zero ESLint errors are reported

**Given** the project is scaffolded,
**When** the app starts and the default page loads,
**Then** a 200 response is returned with no console errors

### Story 1.2: Tenant-Aware Database Connection

As a developer,
I want a dynamic Prisma client factory that resolves the tenant database URL at request time,
So that all data access is strictly tenant-isolated with zero risk of cross-tenant leakage.

**Acceptance Criteria:**

**Given** `DATABASE_URL` is set in `.env.local`,
**When** a tRPC procedure accesses `ctx.prisma`,
**Then** the Prisma client connects to the correct tenant database URL resolved from that env variable

**Given** `src/server/db/index.ts`,
**When** called with a tenant database URL,
**Then** it returns a `PrismaClient` instantiated with `datasourceUrl` set to that URL — `PrismaClient` is never instantiated anywhere else in the codebase

**Given** the `.env.example` file,
**When** a developer sets up the project,
**Then** `DATABASE_URL` and `NEXTAUTH_SECRET` are listed as required variables with descriptions

**Given** the Prisma schema,
**When** `pnpm prisma migrate dev` runs against the dev tenant DB,
**Then** migrations apply successfully and Prisma Studio connects to the correct database

### Story 1.3: User Login & Secure Session Management

As an IT team member, HR staff, or Department Manager,
I want to log in with my username and password and have my session persist securely,
So that I can access my role-appropriate workspace without repeated authentication.

**Acceptance Criteria:**

**Given** a user with valid credentials exists in the DB,
**When** they submit the login form at `/login`,
**Then** they are authenticated, a database session is created containing `{ userId, role, tenantId, permissions }`, and they are redirected to `/dashboard`

**Given** a user submits incorrect credentials,
**When** the login form is submitted,
**Then** an inline error message "Identifiants incorrects." appears below the form — no session is created and no redirect occurs

**Given** an authenticated session has been inactive for 30 minutes (default),
**When** the user makes a request to any `(app)/` route,
**Then** the session is expired, the user is redirected to `/login`, and the expired session is removed from the DB

**Given** a user's password at account creation,
**When** it is stored in the database,
**Then** it is hashed with bcrypt — the plain-text password is never persisted at any layer

**Given** an unauthenticated request to any `(app)/` route,
**When** `src/middleware.ts` processes it,
**Then** the user is redirected to `/login` before any page component renders

### Story 1.4: Role-Based Access Control via tRPC Wrappers

As a developer,
I want all tRPC procedures protected by role-appropriate wrappers defined in a single file,
So that unauthorized API access is impossible at the application layer regardless of UI state.

**Acceptance Criteria:**

**Given** `src/lib/auth/rbac.ts`,
**When** defined,
**Then** it exports exactly these 7 wrappers: `publicProcedure`, `protectedProcedure`, `technicianProcedure`, `supervisorProcedure`, `hrProcedure`, `managerProcedure`, `adminProcedure` — no role checks exist anywhere else in the codebase

**Given** a user with role `HR` calls a `technicianProcedure`,
**When** the request reaches the tRPC handler,
**Then** a `FORBIDDEN` TRPCError is thrown with a French user-facing message before any procedure logic executes

**Given** a user with role `ADMIN` calls any procedure wrapper,
**When** the request is processed,
**Then** access is granted (Admin bypasses all role restrictions)

**Given** a `supervisorProcedure`,
**When** called by a user with role `SUPERVISOR` or `ADMIN`,
**Then** it executes; when called by `TECHNICIAN`, `HR`, or `MANAGER`, a `FORBIDDEN` error is returned

**Given** `technicianProcedure`,
**When** called by a user with role `TECHNICIAN`, `SUPERVISOR`, or `ADMIN`,
**Then** it executes successfully

### Story 1.5: Per-User Permission Overrides & Backup Admin

As a Main Admin,
I want per-user permission overrides stored in the database and embedded in sessions,
So that granular access exceptions are enforced on every request without additional database lookups.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated,
**Then** a `UserPermission` model exists with fields: `userId`, `section` (enum: `REQUESTS | INVENTORY | DASHBOARD | ADMIN | COMPLIANCE`), `canAccess` (Boolean), `grantedBy`, `grantedAt`

**Given** a user logs in,
**When** the NextAuth.js session callback runs,
**Then** `permissions` is embedded as `Record<string, boolean>` built from role defaults overridden by any `UserPermission` records for that user

**Given** a user has a `UserPermission` override `{ section: INVENTORY, canAccess: false }`,
**When** they call an inventory procedure,
**Then** the permission override takes precedence over their role default and access is denied

**Given** a `UserAccount` record with `isBackupAdmin: true`,
**When** that user's session is created,
**Then** the session includes `isBackupAdmin: true` and the `adminProcedure` wrapper grants them full admin access

**Given** the `NEXTAUTH_SECRET` environment variable,
**When** a session is signed,
**Then** the secret is used for cryptographic signing — the value is never committed to source control

### Story 1.6: Role-Scoped App Shell & Navigation

As a logged-in user,
I want an application shell with a sidebar showing only the sections relevant to my role,
So that I immediately see only what I need to act on with no irrelevant navigation noise.

**Acceptance Criteria:**

**Given** an IT Technician logs in,
**When** the `SidebarNav` renders,
**Then** it shows Dashboard, Requests, Inventory — and no Admin or Compliance links are present in the DOM

**Given** an HR user logs in,
**When** the `SidebarNav` renders,
**Then** it shows Dashboard and Requests — Inventory and Admin sections are absent

**Given** a Department Manager logs in,
**When** the `SidebarNav` renders,
**Then** only the Requests section is visible

**Given** a Main Admin logs in,
**When** the `SidebarNav` renders,
**Then** all sections are visible: Dashboard, Requests, Inventory, Admin, Compliance

**Given** a desktop viewport (≥1024px),
**When** the sidebar is in its default state,
**Then** it is 48px wide (icon-only); when hovered, it expands to 162px with labels using `transition: width 0.2s ease`

**Given** a mobile viewport (<768px),
**When** the app shell renders,
**Then** the sidebar is replaced by a bottom navigation bar with icons for the role's available sections

**Given** a user navigates to a section,
**When** the corresponding nav item is active,
**Then** it renders with `bg-[#1e3a5f]` background and `text-blue-400` label and icon color

**Given** a user navigates via keyboard,
**When** tabbing through the sidebar,
**Then** each item shows a visible focus ring (`ring-2 ring-blue-500 ring-offset-2`) and a skip link "Aller au contenu principal" is available at page load (WCAG 2.1 AA)

---

## Epic 2: Request Lifecycle — Creation to Completion

HR can create structured onboarding and departure requests; IT technicians open requests with all context pre-populated and complete tasks in execution order; supervisors monitor and manage active work. This epic delivers the core workflow loop end-to-end.

### Story 2.1: Core Request & Task Data Models

As a developer,
I want the Request and TaskItem domain entities defined in the Prisma schema with correct enums and relations,
So that all request and task features have a type-safe, migration-backed data foundation.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated,
**Then** a `Request` model exists with: `id`, `type` (`RequestType`: `ONBOARDING | DEPARTURE`), `status` (`RequestStatus`: `PENDING | IN_PROGRESS | COMPLETE | OVERDUE | BLOCKED`), `priority` (`Priority`: `URGENT | STANDARD | LOW`), `employeeName`, `employeeDepartment`, `employeeSite`, `dueDate` (nullable DateTime), `assignedTechnicianId` (nullable FK), `createdById` (FK), `createdAt`, `updatedAt`

**Given** the Prisma schema,
**When** migrated,
**Then** a `TaskItem` model exists with: `id`, `requestId` (FK), `title`, `description` (nullable), `order` (Int), `status` (`TaskStatus`: `PENDING | COMPLETE`), `completedAt` (nullable DateTime), `completedById` (nullable FK)

**Given** the schema is defined,
**When** `pnpm prisma migrate dev` runs,
**Then** migrations apply without errors and all tables are visible in Prisma Studio

### Story 2.2: HR Creates Onboarding & Departure Requests

As an HR staff member,
I want to create structured onboarding and departure requests with employee info, due date, and priority,
So that IT has a complete, trackable work item without any email or verbal communication.

**Acceptance Criteria:**

**Given** an HR user is authenticated,
**When** they click "+ Nouvelle demande" on the requests page,
**Then** a `NewRequestForm` appears with fields: employee name, department, site, request type (Onboarding/Departure), due date (date picker), priority (Urgent/Standard/Low), and optional technician assignment

**Given** the form is submitted with all required fields,
**When** the `request.create` hrProcedure executes,
**Then** a new `Request` record is created in the DB with `status: PENDING` and the HR user as `createdById`; a success Toast "Demande créée." appears bottom-right

**Given** the form is submitted with a missing required field,
**When** the submit button is clicked,
**Then** inline validation errors appear below each invalid field (`text-red-400 text-xs mt-1`) — no toast, no redirect

**Given** an HR user navigates to `/requests`,
**When** the `request.list` hrProcedure runs,
**Then** only requests they created are returned (role-scoped), each showing status, priority badge, due date, and employee name

**Given** a `request.create` call,
**When** it completes,
**Then** the server responds within 1 second (NFR2)

### Story 2.3: Auto-Generated Task List per Request Type

As a developer,
I want the system to automatically generate an ordered task list when a request is created,
So that IT techs open a request and find all tasks pre-organized in execution order with no manual setup.

**Acceptance Criteria:**

**Given** an Onboarding request is created,
**When** `request.create` executes,
**Then** `TaskItem` records are inserted in order: account creation → software install → hardware setup → peripherals → badge configuration — each with sequential `order` index and `status: PENDING`

**Given** a Departure request is created,
**When** `request.create` executes,
**Then** `TaskItem` records are inserted in order: account deactivation → software revocation → hardware return → badge deactivation — each with sequential `order` index and `status: PENDING`

**Given** task records are generated,
**When** a Technician queries `task.getByRequest`,
**Then** tasks are returned sorted by ascending `order` — never alphabetically or by insertion time

**Given** tasks are returned by the API,
**When** a Technician opens the request detail,
**Then** each task displays: `title`, `description`, `status`, `completedAt`, `completedBy` — all fields present with no null surprises

### Story 2.4: IT Request View with Split Workspace Layout

As an IT Technician,
I want to open a request in a split workspace and see all pre-populated context alongside my ordered task list,
So that I have everything needed to start working without consulting any external source.

**Acceptance Criteria:**

**Given** a Technician navigates to `/requests` on a ≥1024px viewport,
**When** the page loads,
**Then** a fixed 330px list panel and a flex detail panel are both visible simultaneously — no page navigation needed to switch between them

**Given** the request list is loading,
**When** data is fetching,
**Then** 3 `RequestCard` skeletons (`bg-slate-800 animate-pulse`) render immediately — no blank content flash

**Given** a Technician clicks a `RequestCard`,
**When** the detail panel loads,
**Then** it shows: employee name, department, site, request type, due date, priority `StatusBadge`, assigned technician, and the complete ordered task list — within 2 seconds (NFR1)

**Given** the detail panel is loading,
**When** data is fetching,
**Then** a header skeleton + 5 `TaskRow` skeletons render before content appears

**Given** the request list renders,
**When** sorted,
**Then** overdue requests appear first with `bg-[#1a0505]` background and solid red `StatusBadge`; completed requests appear last with `opacity: 0.55`

### Story 2.5: Task Completion with Optimistic Progress Tracking

As an IT Technician,
I want to mark tasks complete inline with immediate visual feedback and real-time progress updates,
So that I can work efficiently without page reloads or waiting for server confirmation.

**Acceptance Criteria:**

**Given** a Technician clicks a `TaskRow` checkbox,
**When** the click fires,
**Then** the checkbox fills `emerald-500`, the task label gains strikethrough in `slate-500`, and the progress bar increments — all before the server responds (optimistic update)

**Given** the `task.markComplete` mutation,
**When** defined,
**Then** it implements the full TanStack Query triplet: `onMutate` (snapshot + optimistic update), `onError` (rollback to snapshot), `onSettled` (invalidate `task.getByRequest`)

**Given** the server returns an error,
**When** `onError` fires,
**Then** the optimistic update is rolled back and a Toast error "La tâche n'a pas pu être mise à jour." appears bottom-right (4s)

**Given** `X` tasks are complete out of `Y`,
**When** the `ProgressHeader` renders,
**Then** it shows "X / Y tâches" with `aria-live="polite"` so screen readers announce each update

**Given** a task action is in progress,
**When** the mutation is pending,
**Then** a 12px inline spinner replaces the checkbox icon — no full-page spinner appears (NFR2)

### Story 2.6: Request Closure with Departure Blocking

As an IT Technician,
I want to close a completed request with a lightweight confirmation, with departure requests blocked until every task is done,
So that no request is incorrectly marked complete with outstanding work remaining.

**Acceptance Criteria:**

**Given** all tasks on a request are `COMPLETE`,
**When** the last task is checked,
**Then** the "Clôturer la demande" CTA transitions from `opacity-40 cursor-not-allowed` to active `bg-blue-500`

**Given** a Technician clicks "Clôturer la demande",
**When** the button is clicked,
**Then** an `InlineConfirm` popover appears: "Clôturer cette demande ? Cette action est irréversible." with [Confirmer] and [Annuler]

**Given** the user confirms closure,
**When** `request.close` executes,
**Then** the request `status` updates to `COMPLETE`, a Toast "Demande clôturée." appears, and the `RequestCard` exits the list with `opacity: 0` + slide animation (200ms)

**Given** a Departure request with at least one task still `PENDING`,
**When** a Technician inspects the "Clôturer" CTA,
**Then** it remains disabled with a `title` tooltip: "X tâche(s) non complétée(s)" — `request.close` cannot be called via API while tasks are pending

**Given** a request transitions to `COMPLETE`,
**When** the HR user's request list refreshes,
**Then** the updated status is reflected — satisfying FR15

### Story 2.7: Supervisor Request Management & Overdue Flagging

As an IT Supervisor,
I want to view all active requests across the team, reassign tasks, and see overdue items flagged prominently,
So that I can triage workload and address delays before they escalate.

**Acceptance Criteria:**

**Given** an IT Supervisor navigates to `/requests`,
**When** `request.getAll` supervisorProcedure runs,
**Then** all active requests across all technicians are returned — not scoped to the Supervisor's own assignments

**Given** a request whose `dueDate` has passed and `status ≠ COMPLETE`,
**When** the request list renders,
**Then** its `status` displays as `OVERDUE`, it appears at the top of the list, and the `RequestCard` renders with `bg-[#1a0505]` background and solid red `StatusBadge`

**Given** a Supervisor selects a request and triggers reassignment,
**When** `request.reassign` supervisorProcedure runs with a new `technicianId`,
**Then** `assignedTechnicianId` updates in the DB and a Toast "Demande réassignée." confirms the change

**Given** a Supervisor opens the FilterPanel,
**When** they filter by department, technician, status, or date,
**Then** the request list updates within 300ms to show only matching results with a result count below the filters

**Given** at least one filter is active,
**When** filter badges render,
**Then** each shows a `slate-700` badge with `×` to remove individually, plus a "Réinitialiser les filtres" `text-blue-400 text-xs` link

---

## Epic 3: Manager Questionnaire & Automated Notifications

Department managers can complete the needs questionnaire from a mobile email link without a full login; all roles automatically receive timely, targeted notifications for relevant events — eliminating all manual follow-up communication.

### Story 3.1: Email Infrastructure Setup

As a developer,
I want the email service configured with Resend (SaaS) and Nodemailer (on-premise) behind a unified interface,
So that all email notifications work reliably regardless of deployment type with a single env variable switch.

**Acceptance Criteria:**

**Given** `EMAIL_PROVIDER=resend` in env,
**When** `lib/email/send.ts` is called,
**Then** the Resend SDK sends the email using `RESEND_API_KEY` and `EMAIL_FROM`

**Given** `EMAIL_PROVIDER=smtp` in env,
**When** `lib/email/send.ts` is called,
**Then** Nodemailer sends via SMTP using `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` — no Resend dependency is invoked

**Given** `lib/email/send.ts`,
**When** defined,
**Then** it exports a single `sendEmail({ to, subject, template, data })` function — callers never import Resend or Nodemailer directly

**Given** a React Email template file in `emails/`,
**When** rendered server-side,
**Then** it produces valid HTML output and a plain-text fallback with no missing variable crashes

**Given** `.env.example`,
**When** a developer sets up the project,
**Then** all email variables are documented: `EMAIL_PROVIDER`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`

### Story 3.2: Manager Questionnaire via Secure Email Link

As a Department Manager,
I want to complete the needs questionnaire by clicking a secure link in my email without needing to log in,
So that I can provide the required information quickly from any device, including my phone.

**Acceptance Criteria:**

**Given** an onboarding request is created,
**When** `questionnaire.generateToken` runs,
**Then** an HMAC-SHA256 token is generated scoped to `{ requestId, managerId }` with a 7-day TTL and stored in a `QuestionnaireToken` model (`token`, `requestId`, `managerId`, `expiresAt`, `usedAt`)

**Given** a valid token URL `/questionnaire/[token]`,
**When** a manager opens it in any browser (no session required),
**Then** the questionnaire page loads displaying: employee name, request context, all required fields including expected delivery date — no login prompt appears

**Given** the questionnaire page loads on a mobile viewport (<768px),
**When** rendered,
**Then** all touch targets are ≥44×44px, font size is ≥16px (prevents iOS auto-zoom), and the form is single-column with no horizontal scroll

**Given** a manager submits the questionnaire with all required fields,
**When** `questionnaire.submit` runs,
**Then** the `Request` record is updated with questionnaire data including `expectedDeliveryDate`, the token is marked `usedAt: now()`, and the request `status` transitions from `PENDING` to `IN_PROGRESS`

**Given** a manager accesses a token older than 7 days,
**When** the page loads,
**Then** a clear error page renders: "Ce lien a expiré. Veuillez contacter votre équipe RH." — no 500 error, no JSON response

**Given** a manager accesses a token already marked `usedAt`,
**When** the page loads,
**Then** a "Questionnaire déjà complété." confirmation page renders — the form is not shown again

### Story 3.3: Questionnaire Completion Tracking & Daily Reminders

As an IT Supervisor,
I want the system to detect incomplete questionnaires and send daily email reminders automatically,
So that no onboarding request stalls due to a manager not completing the required form.

**Acceptance Criteria:**

**Given** a request with an associated manager where `questionnaire.usedAt` is null,
**When** `POST /api/cron/daily-reminders` is called with a valid `CRON_SECRET` header,
**Then** a reminder email is sent to the responsible manager containing a fresh questionnaire link (new token generated)

**Given** `POST /api/cron/daily-reminders` is called without a valid `CRON_SECRET` header,
**When** the request arrives,
**Then** a `401 Unauthorized` response is returned and no emails are sent

**Given** a questionnaire is marked complete (`usedAt` is set),
**When** the cron runs,
**Then** no reminder is sent for that request — it is skipped and counted in `skipped`

**Given** the cron endpoint processes a batch,
**When** it completes successfully,
**Then** it returns `{ sent: N, skipped: M }` JSON with HTTP 200

**Given** the `Settings` model with `reminderFrequencyDays` (default: 1),
**When** a request's last reminder was sent fewer than `reminderFrequencyDays` days ago,
**Then** the cron skips that request rather than re-sending

### Story 3.4: Event-Driven Notification Dispatcher

As a provisionflow user,
I want to automatically receive role-targeted email notifications for events relevant to my role,
So that I'm always informed of required actions or completions without manually checking the application.

**Acceptance Criteria:**

**Given** `lib/email/dispatcher.ts`,
**When** defined,
**Then** it exports a `dispatch(event: NotificationEvent, payload)` function that maps each event type to exactly one React Email template and a recipient resolver — no notification logic exists outside this file

**Given** a new request is created (FR36),
**When** `dispatch('REQUEST_CREATED', { request })` is called,
**Then** all IT Technicians for the tenant receive a "Nouvelle demande assignée" email within 5 minutes (NFR13)

**Given** the badge access `TaskItem` is marked complete (FR34),
**When** `dispatch('BADGE_ACCESS_COMPLETE', { request })` is called from `task.markComplete`,
**Then** the HR user who created the request receives: "L'accès badge a été configuré pour [employeeName]."

**Given** a PC is flagged as unresolved in inventory (FR35),
**When** `dispatch('ASSET_UNRESOLVED', { assetTag })` is called,
**Then** the Main Admin receives: "Un actif n'a pas été trouvé dans l'inventaire : [assetTag]."

**Given** a request transitions to `COMPLETE` (FR32),
**When** `dispatch('REQUEST_COMPLETE', { request })` is called,
**Then** the HR user who created the request receives a completion notification email

**Given** the deployment uses `EMAIL_PROVIDER=smtp`,
**When** all notifications are sent,
**Then** only `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` are required — no API key needed (NFR14)

---

## Epic 4: IT Asset Inventory

IT team manages the complete asset inventory, assigns and unassigns assets directly within requests (with automatic inventory updates), tracks software licenses, and flags unresolved assets — making inventory a live byproduct of daily operations.

### Story 4.1: Asset & License Data Models

As a developer,
I want the Asset, AssetHistory, and SoftwareLicense entities defined in the Prisma schema,
So that all inventory features have a type-safe, migration-backed data foundation.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated,
**Then** an `Asset` model exists with: `id`, `tag` (String, unique), `type` (String), `make`, `model`, `serialNumber` (nullable), `status` (`AssetStatus`: `AVAILABLE | ASSIGNED | IN_REPAIR | RETIRED | UNRESOLVED`), `assignedToId` (nullable FK), `site`, `notes` (nullable), `createdAt`, `updatedAt`

**Given** the Prisma schema,
**When** migrated,
**Then** an `AssetHistory` model exists with: `id`, `assetId` (FK), `action` (String), `performedById` (FK), `note` (nullable), `createdAt`

**Given** the Prisma schema,
**When** migrated,
**Then** a `SoftwareLicense` model exists with: `id`, `name`, `licenseKey` (nullable), `assignedToId` (nullable FK), `assignedAssetId` (nullable FK), `expiresAt` (nullable DateTime), `createdAt`, `updatedAt`

**Given** the schema is defined,
**When** `pnpm prisma migrate dev` runs,
**Then** migrations apply without errors and all tables appear in Prisma Studio

### Story 4.2: Asset Inventory View with Filtering & Admin CRUD

As an IT Technician or Supervisor,
I want to view the complete IT asset inventory with filtering,
And as Main Admin I want to create, edit, and delete asset records,
So that the inventory is always accurate and every team member has full visibility.

**Acceptance Criteria:**

**Given** an IT Technician, Supervisor, or Admin navigates to `/inventory`,
**When** `asset.getAll` runs,
**Then** all asset records load within 2 seconds for up to 1,000 records (NFR3), each row showing: `AssetTag` (monospace `font-mono bg-slate-700` pill), type, make/model, `StatusBadge`, assigned user, site

**Given** the inventory table is loading,
**When** data is fetching,
**Then** skeleton rows render immediately — no blank content flash

**Given** a Technician or Supervisor uses the FilterPanel,
**When** they filter by status, assigned user, or site,
**Then** the table updates within 300ms showing only matching records with a result count (FR31)

**Given** an asset row is clicked,
**When** the detail panel opens,
**Then** it shows full `AssetHistory` ordered by `createdAt` DESC — every assignment, unassignment, and status change is visible (FR24)

**Given** a Main Admin clicks "+ Nouvel actif",
**When** the form is submitted with all required fields,
**Then** `asset.create` adminProcedure saves the record with `status: AVAILABLE` and appends an `AssetHistory` entry `action: "CREATED"` (FR30)

**Given** a Main Admin edits an asset,
**When** `asset.update` adminProcedure runs,
**Then** the record updates and an `AssetHistory` entry is appended with a change summary

**Given** a Main Admin attempts to delete an asset with `status: ASSIGNED`,
**When** `asset.delete` is called,
**Then** a `BAD_REQUEST` TRPCError returns: "Impossible de supprimer un actif assigné." — no deletion occurs

**Given** a Main Admin deletes an asset with `status: AVAILABLE` after `InlineConfirm`,
**When** `asset.delete` runs,
**Then** the asset `status` transitions to `RETIRED` (soft delete) — no hard DELETE from DB

### Story 4.3: PC Assignment within Onboarding Requests

As an IT Technician,
I want to assign a PC from the inventory directly within an onboarding request,
So that hardware assignment is a natural part of request execution with automatic inventory update and no duplicate work.

**Acceptance Criteria:**

**Given** a Technician views the hardware setup task in an onboarding request,
**When** the `AssetAssignPanel` renders,
**Then** it shows a searchable dropdown of `AVAILABLE` assets filtered to the request's site

**Given** a Technician selects a PC and confirms,
**When** `asset.assign` technicianProcedure runs with `{ assetId, employeeId, requestId }`,
**Then** `Asset.status` → `ASSIGNED`, `Asset.assignedToId` is set, and an `AssetHistory` entry `action: "ASSIGNED"` is appended (FR27)

**Given** the assignment completes,
**When** the `AssetAssignPanel` refreshes,
**Then** it displays the assigned PC's `AssetTag` with make/model — the dropdown is replaced and no longer rendered

**Given** `asset.assign` is called,
**When** it completes,
**Then** the server responds within 1 second (NFR2)

**Given** a Technician cancels the `InlineConfirm`,
**When** [Annuler] is clicked,
**Then** no mutation fires and the inventory is unchanged

### Story 4.4: PC Unassignment within Departure Requests

As an IT Technician,
I want to unassign a PC from an employee directly within a departure request,
So that hardware return is tracked inline with automatic inventory update — no separate tool needed.

**Acceptance Criteria:**

**Given** a Technician views the hardware return task in a departure request,
**When** the `AssetAssignPanel` renders,
**Then** it shows the employee's currently assigned PC(s) with a "Désassigner" button per asset

**Given** a Technician clicks "Désassigner",
**When** the `InlineConfirm` appears,
**Then** it reads: "Désassigner cet actif ? L'inventaire sera mis à jour." with [Confirmer] and [Annuler]

**Given** the Technician confirms,
**When** `asset.unassign` technicianProcedure runs,
**Then** `Asset.status` → `AVAILABLE`, `Asset.assignedToId` → null, and an `AssetHistory` entry `action: "UNASSIGNED"` is appended (FR27)

**Given** the unassignment completes,
**When** the panel refreshes,
**Then** it shows "Aucun actif assigné" in `text-slate-400`

**Given** a departure request where all assets are unassigned,
**When** all other departure tasks are also complete,
**Then** the hardware return `TaskItem` can be marked `COMPLETE` — it was ineligible while assets remained `ASSIGNED`

### Story 4.5: Software License Tracking

As an IT Technician,
I want to view, assign, and revoke software licenses per employee and workstation,
So that license compliance is visible and manageable without external spreadsheets.

**Acceptance Criteria:**

**Given** a Technician views the software install task in an onboarding request,
**When** the `SoftwareLicensePanel` renders,
**Then** it shows all `SoftwareLicense` records with `assignedToId: null` as an assignable list with name and masked license key

**Given** a Technician assigns a license,
**When** `license.assign` technicianProcedure runs with `{ licenseId, employeeId, assetId }`,
**Then** `SoftwareLicense.assignedToId` and `assignedAssetId` are set and a success Toast appears

**Given** a Technician views the software revocation task in a departure request,
**When** the `SoftwareLicensePanel` renders,
**Then** it shows all licenses currently assigned to that employee with a "Révoquer" action per license

**Given** a Technician revokes a license,
**When** `license.revoke` technicianProcedure runs,
**Then** `assignedToId` and `assignedAssetId` are set to null and a success Toast appears

**Given** the `/inventory` page has a "Licences" tab,
**When** a Technician navigates to it,
**Then** all licenses are listed with: name, assigned user (or "Non assignée" in `text-slate-400`), assigned asset tag, expiry date — expiry ≤30 days renders in `text-amber-400`

### Story 4.6: Unresolved Asset Flagging & Admin Notification

As a Main Admin,
I want to be notified when a scanned asset tag is not found in inventory and see all flagged assets in one place,
So that unknown hardware is never silently ignored.

**Acceptance Criteria:**

**Given** a tag lookup via `asset.scan` finds no matching `Asset` record,
**When** `asset.scan` runs,
**Then** the tag is saved to an `UnresolvedAsset` model with: `tag`, `reportedById`, `reportedAt`, `status: OPEN`

**Given** an `UnresolvedAsset` is created,
**When** `dispatch('ASSET_UNRESOLVED', { assetTag })` fires,
**Then** the Main Admin receives: "Un actif n'a pas été trouvé dans l'inventaire : [tag]." within 5 minutes (NFR13, FR35)

**Given** a Main Admin views `/inventory`,
**When** they open the "Actifs non résolus" tab,
**Then** all `OPEN` unresolved assets are listed with: tag, reporter name, and reported date

**Given** a Main Admin clicks "Créer cet actif" on an unresolved entry,
**When** the `NewAssetForm` opens,
**Then** the `tag` field is pre-filled and on submission the `UnresolvedAsset.status` transitions to `RESOLVED`

**Given** a Main Admin dismisses an unresolved asset,
**When** `unresolvedAsset.dismiss` adminProcedure runs,
**Then** the status transitions to `DISMISSED` and it no longer appears in the `OPEN` list

---

## Epic 5: Dashboard & Oversight

IT supervisors and admins see all active requests, overdue flags, and asset status at a glance; HR and managers can check request status without contacting IT — giving every role actionable visibility appropriate to their scope.

### Story 5.1: Supervisor & Admin Centralized Dashboard

As an IT Supervisor or Main Admin,
I want a centralized dashboard showing all active requests with key metrics, overdue flags, and quick inventory access,
So that I can triage team workload and spot problems without switching between tools.

**Acceptance Criteria:**

**Given** a Supervisor or Admin navigates to `/dashboard`,
**When** the page loads,
**Then** it renders within 2 seconds (NFR1) showing: 4 `StatCard` widgets (Demandes actives, En retard, Complétées ce mois, Actifs disponibles), an `ActiveRequestsWidget` table, and an `ActivityFeed` with the 10 most recent events

**Given** the dashboard is loading,
**When** data is fetching,
**Then** each `StatCard` shows a `bg-slate-800 animate-pulse` skeleton rectangle — no blank content flash

**Given** the `ActiveRequestsWidget` table renders,
**When** data is loaded,
**Then** each row shows: employee name, request type, `StatusBadge`, assigned technician, priority, due date, and completion percentage (FR38)

**Given** a request in the `ActiveRequestsWidget` is overdue,
**When** the row renders,
**Then** the row background is `bg-[#1a0505]` and the due date renders in `text-red-400`

**Given** the "En retard" `StatCard` has a count > 0,
**When** it renders,
**Then** the count and label both render in `text-red-400` — it renders in `text-slate-400` when count is 0

**Given** a Supervisor or Admin is on `/dashboard`,
**When** they click "Voir l'inventaire" or navigate to the Inventory section,
**Then** the full asset inventory is accessible from the same workspace (FR39)

**Given** `dashboard.getSummary` runs with up to 500 active requests and 1,000 asset records,
**When** it completes,
**Then** all widgets load within 2 seconds (NFR3)

### Story 5.2: HR Request Status View

As an HR staff member,
I want to see the current status of all requests I initiated from my dashboard,
So that I can track IT progress without contacting anyone.

**Acceptance Criteria:**

**Given** an HR user navigates to `/dashboard`,
**When** the page loads,
**Then** they see a list of their initiated requests with: employee name, request type, current `StatusBadge`, creation date, and completion percentage — no requests from other HR users are visible

**Given** the HR request list is loading,
**When** data is fetching,
**Then** 3 `RequestCard` skeletons render before content

**Given** the HR request list renders,
**When** sorted,
**Then** active requests appear first (most recent first within each group); completed requests appear at the bottom with `opacity: 0.55`

**Given** a request has `status: COMPLETE`,
**When** it renders in the HR list,
**Then** the completion date is visible alongside the `StatusBadge`

**Given** `request.list` hrProcedure runs,
**When** it completes,
**Then** results load within 2 seconds (NFR1)

### Story 5.3: Manager Team Request Status View

As a Department Manager,
I want to see the current status of all requests related to my team in a read-only view,
So that I know what IT is handling for my department without interrupting anyone.

**Acceptance Criteria:**

**Given** a Department Manager navigates to `/requests`,
**When** `request.getByDepartment` managerProcedure runs,
**Then** all requests for their department are returned — read-only, with no create, edit, or close actions in the UI

**Given** the Manager request list renders,
**When** displayed,
**Then** each row shows: employee name, request type, `StatusBadge`, expected delivery date (from questionnaire), and assigned IT technician

**Given** a Manager clicks on a request row,
**When** the detail view opens,
**Then** it shows a read-only summary: task completion progress bar, questionnaire status, and key dates — no `TaskRow` checkboxes or action buttons are present in the DOM

**Given** there are no requests for the Manager's department,
**When** the list renders,
**Then** an empty state displays: "Aucune demande en cours pour votre équipe." with a supporting illustration

**Given** `request.getByDepartment` runs,
**When** it completes,
**Then** results load within 2 seconds (NFR1)

---

## Epic 6: User & System Administration

Main Admin fully configures the deployment — creating accounts, assigning roles, setting per-section permissions, and adjusting system settings — without developer intervention, giving complete operational control of the instance.

### Story 6.1: User Account Management & Audit Log Foundation

As a Main Admin,
I want to create, edit, deactivate, and list all user accounts from a single admin page — with every operation permanently recorded in an append-only audit log,
So that I have complete operational control over who can access the instance with a full tamper-evident trail.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** an `AuditLog` model exists with: `id`, `tenantId`, `action` (String), `performedById` (FK), `targetType` (String), `targetId` (String), `metadata` (Json, nullable), `createdAt` (`@default(now())` — server-set only)

**Given** `lib/audit/logger.ts`,
**When** defined as part of this story,
**Then** it exports a single `logAction(ctx, action, target, metadata?)` function — no direct `prisma.auditLog.create` calls exist anywhere outside this file

**Given** a Main Admin navigates to `/admin/users`,
**When** `user.getAll` adminProcedure runs,
**Then** all `UserAccount` records for the tenant are listed within 2 seconds (NFR1) showing: name, email, role badge, active/inactive status, and last login date (FR45)

**Given** a Main Admin clicks "+ Nouvel utilisateur",
**When** the `UserForm` is submitted with name, email, role, and initial password,
**Then** a new `UserAccount` is created with `isActive: true`, the password is hashed with bcrypt, and an `AuditLog` entry `action: "USER_CREATED"` is appended (NFR9)

**Given** the `UserForm` is submitted with a duplicate email,
**When** `user.create` runs,
**Then** a `CONFLICT` TRPCError returns: "Un compte avec cet email existe déjà." — no record is created

**Given** a Main Admin edits a user's name or email,
**When** `user.update` adminProcedure runs,
**Then** the record updates and an `AuditLog` entry `action: "USER_UPDATED"` is appended

**Given** a Main Admin clicks "Désactiver" on an active account,
**When** `user.deactivate` adminProcedure runs after `InlineConfirm`,
**Then** `UserAccount.isActive` → false, all active sessions for that user are invalidated immediately, and an `AuditLog` entry `action: "USER_DEACTIVATED"` is appended

**Given** a deactivated user attempts to log in,
**When** NextAuth.js credentials check runs,
**Then** authentication is rejected and the login form shows: "Ce compte a été désactivé. Contactez votre administrateur."

### Story 6.2: Role Assignment & Per-Section Permission Configuration

As a Main Admin,
I want to assign roles to users and configure per-section permission overrides individually,
So that granular access control is fully manageable through the UI without any direct database access.

**Acceptance Criteria:**

**Given** a Main Admin opens a user's detail page,
**When** the role dropdown renders,
**Then** it shows all 5 roles: Main Admin, IT Supervisor, IT Technician, HR, Department Manager — the current role is pre-selected

**Given** a Main Admin changes a user's role,
**When** `user.setRole` adminProcedure runs,
**Then** `UserAccount.role` updates, all active sessions for that user are invalidated (forcing re-login to get the new session shape), and an `AuditLog` entry `action: "ROLE_CHANGED"` is appended

**Given** a Main Admin opens the Permissions section for a user,
**When** the `PermissionsEditor` renders,
**Then** it shows a toggle grid for all 5 sections (REQUESTS, INVENTORY, DASHBOARD, ADMIN, COMPLIANCE) — toggles matching the role default render in `text-slate-400`; active overrides render in `text-blue-400`

**Given** a Main Admin toggles a permission override,
**When** `user.setPermission` adminProcedure runs,
**Then** a `UserPermission` record is upserted, all active sessions for that user are invalidated, and an `AuditLog` entry `action: "PERMISSION_CHANGED"` is appended

**Given** a Main Admin enables the "Admin de secours" toggle for a user,
**When** `user.setBackupAdmin` adminProcedure runs,
**Then** `UserAccount.isBackupAdmin` → true and on next login the target user's session grants full `adminProcedure` access

### Story 6.3: System Settings Configuration

As a Main Admin,
I want to configure system-level settings including session timeout and reminder frequency,
So that I can tune the application's behavior for our organization without developer intervention.

**Acceptance Criteria:**

**Given** a Main Admin navigates to `/admin/settings`,
**When** the settings form renders,
**Then** it shows current values for: session timeout (minutes, default 30), reminder frequency in days (default 1), and email from address — all pre-filled from the `Settings` record

**Given** a Main Admin updates the session timeout,
**When** `settings.update` adminProcedure runs,
**Then** `Settings.sessionTimeoutMinutes` updates and NextAuth.js applies the new value to all sessions created after the change (NFR6)

**Given** a Main Admin updates `reminderFrequencyDays`,
**When** `settings.update` runs,
**Then** the cron logic reads the updated value on its next execution

**Given** the settings form is submitted with an invalid value (e.g. session timeout = 0 or negative),
**When** validation runs,
**Then** an inline error appears: "La valeur minimale est 5 minutes." — `settings.update` is not called

**Given** a Main Admin saves settings successfully,
**When** `settings.update` completes,
**Then** a Toast "Paramètres sauvegardés." appears and an `AuditLog` entry `action: "SETTINGS_UPDATED"` is appended

### Story 6.4: Software & Equipment Catalog Management

As a Main Admin or IT Supervisor,
I want to manage configurable catalogs for software, equipment types, and IT task templates per department — and as a Main Admin I want to manage departments and their assigned managers,
So that all dropdown lists and auto-generated task lists across the application are driven by live configuration data rather than hardcoded values.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** the following models exist:

- `SoftwareCatalog`: `id`, `name`, `category` (String), `licenseType` (String, nullable), `isActive` (Boolean, `@default(true)`), `createdAt`, `updatedAt`
- `EquipmentType`: `id`, `name`, `make` (String, nullable), `model` (String, nullable), `serialNumber` (String, nullable), `isActive` (Boolean, `@default(true)`), `createdAt`, `updatedAt`
- `Department`: `id`, `name`, `isActive` (Boolean, `@default(true)`), `managerId` (nullable FK → `UserAccount`), `createdAt`, `updatedAt`
- `TaskTemplate`: `id`, `departmentId` (FK → `Department`), `requestType` (`RequestType`: `ONBOARDING | DEPARTURE`), `title`, `description` (String, nullable), `order` (Int), `createdAt`, `updatedAt`

**Given** a Main Admin or IT Supervisor navigates to `/admin/catalogs`,
**When** the page loads,
**Then** it shows four tabs: "Logiciels", "Équipements", "Tâches par département", "Départements" — the "Départements" tab is visible only to Main Admin

**Given** a Main Admin or IT Supervisor is on the "Logiciels" tab,
**When** `softwareCatalog.getAll` adminOrSupervisorProcedure runs,
**Then** all `SoftwareCatalog` records are listed showing: name, category, license type (or "—" if null), and active/inactive badge

**Given** a Main Admin or IT Supervisor clicks "+ Nouveau logiciel",
**When** the form is submitted with name and category (license type is optional),
**Then** `softwareCatalog.create` saves the record with `isActive: true` and an `AuditLog` entry `action: "CATALOG_SOFTWARE_CREATED"` is appended

**Given** a Main Admin or IT Supervisor edits or deactivates a software entry,
**When** `softwareCatalog.update` runs,
**Then** the record updates and an `AuditLog` entry `action: "CATALOG_SOFTWARE_UPDATED"` is appended — deactivated entries no longer appear in the license assignment dropdown within requests

**Given** a Main Admin or IT Supervisor is on the "Équipements" tab,
**When** `equipmentType.getAll` adminOrSupervisorProcedure runs,
**Then** all `EquipmentType` records are listed showing: name, make (or "—"), model (or "—"), serial number (or "—"), and active/inactive badge

**Given** a Main Admin or IT Supervisor creates or edits an equipment type,
**When** `equipmentType.create` or `equipmentType.update` runs (make, model, and serial number are optional),
**Then** the record saves and an `AuditLog` entry `action: "CATALOG_EQUIPMENT_CREATED"` or `"CATALOG_EQUIPMENT_UPDATED"` is appended — active equipment types populate the asset type dropdown in the inventory

**Given** a Main Admin or IT Supervisor is on the "Tâches par département" tab,
**When** the `TaskTemplateEditor` renders,
**Then** it shows a department selector; selecting a department displays two columns (Onboarding / Départ) each listing the ordered task templates for that department

**Given** a Main Admin or IT Supervisor adds, edits, reorders, or removes a task template for a department + request type combination,
**When** `taskTemplate.upsert` or `taskTemplate.delete` adminOrSupervisorProcedure runs,
**Then** the change persists and an `AuditLog` entry `action: "TASK_TEMPLATE_UPDATED"` is appended — the updated templates are used by `request.create` for new requests in that department from that point forward

**Given** a new request is created for a department that has at least one `TaskTemplate` for the matching `requestType`,
**When** `request.create` executes,
**Then** `TaskItem` records are generated from the department's `TaskTemplate` list (ordered by `order` ascending) instead of the hardcoded fallback — if no templates exist for that department, the hardcoded defaults are used as fallback

**Given** a Main Admin navigates to the "Départements" tab,
**When** `department.getAll` adminProcedure runs,
**Then** all `Department` records are listed showing: name, assigned manager (or "Aucun" in `text-slate-400`), and active/inactive badge

**Given** a Main Admin clicks "+ Nouveau département",
**When** the form is submitted with a name (manager assignment is optional),
**Then** `department.create` adminProcedure saves the record with `isActive: true` and an `AuditLog` entry `action: "DEPARTMENT_CREATED"` is appended — the new department is immediately available in the department dropdown of request creation forms

**Given** a Main Admin edits a department or assigns a manager,
**When** `department.update` adminProcedure runs,
**Then** the record updates and an `AuditLog` entry `action: "DEPARTMENT_UPDATED"` is appended — if a manager is assigned, that user's `UserAccount` must have role `MANAGER`

**Given** a Main Admin deactivates a department after `InlineConfirm`,
**When** `department.deactivate` adminProcedure runs,
**Then** `Department.isActive` → false, the department no longer appears in request creation forms, and an `AuditLog` entry `action: "DEPARTMENT_DEACTIVATED"` is appended — existing requests referencing that department are not affected

**Given** an IT Supervisor attempts any department management operation (create, update, deactivate),
**When** the corresponding procedure is called,
**Then** a `FORBIDDEN` TRPCError is returned — department management is restricted to `adminProcedure` only

---

## Epic 7: Data Compliance & Audit

Main Admin fulfills RGPD/Loi 25 obligations by deleting or anonymizing personal data and reviewing tamper-evident audit logs for all sensitive operations — ensuring regulatory compliance from day one.

### Story 7.1: Audit Coverage Completion

As a developer,
I want to verify and complete audit log coverage across all epics, ensuring every sensitive operation in the full application calls `logAction` within its transaction,
So that the tamper-evident trail is comprehensive — no privileged action goes unrecorded anywhere in the codebase.

**Acceptance Criteria:**

**Given** all tRPC routers across all epics (request, task, asset, license, questionnaire, compliance),
**When** each sensitive mutation is reviewed,
**Then** every operation listed below calls `logAction` within its transaction: asset assignment/unassignment, asset CRUD, license assign/revoke, questionnaire submission, data anonymization, data deletion

**Given** any tRPC procedure,
**When** it attempts to call `prisma.auditLog.update` or `prisma.auditLog.delete`,
**Then** no such procedures exist — `AuditLog` records are INSERT/SELECT only at the application layer (NFR9)

**Given** the audit log table after a full end-to-end test scenario (create user → create request → complete tasks → assign asset → close request → anonymize employee),
**When** `auditLog.getAll` is queried,
**Then** an entry exists for each sensitive operation in the scenario — no gaps in coverage

**Given** the audit log table after any combination of application operations,
**When** inspected,
**Then** `createdAt` values are consistent with operation order — no future-dated or backdated entries exist

### Story 7.2: Personal Data Deletion & Anonymization

As a Main Admin,
I want to delete or anonymize all personal data for a specific employee record on demand,
So that I can fulfill RGPD/Loi 25 data subject requests within required timeframes.

**Acceptance Criteria:**

**Given** a Main Admin navigates to `/admin/compliance`,
**When** they search for an employee by name,
**Then** matching employee records with their linked Requests and asset assignments are returned

**Given** a Main Admin selects "Anonymiser" for an employee,
**When** `compliance.anonymize` adminProcedure runs after `InlineConfirm`,
**Then** all PII fields are overwritten: `employeeName` → "Anonymisé", `employeeDepartment` → "N/A", `employeeSite` → "N/A" — linked Request and TaskItem records are preserved for workflow audit history

**Given** a Main Admin selects "Supprimer" for an employee,
**When** `compliance.delete` adminProcedure runs after two sequential `InlineConfirm` dialogs (second reads: "Cette action est définitive et irréversible."),
**Then** all records linked to that employee (Requests, TaskItems, asset assignments, license assignments) are hard-deleted in a single transaction

**Given** `compliance.anonymize` or `compliance.delete` completes,
**When** the transaction commits,
**Then** an `AuditLog` entry `action: "DATA_ANONYMIZED"` or `"DATA_DELETED"` is appended with `metadata: { targetEmployeeId, initiatedBy, timestamp }` — within the same transaction

**Given** the Prisma schema at definition time,
**When** only the fields required for workflow execution are present on `Request`,
**Then** no extraneous PII fields exist anywhere in the schema — data minimization is enforced structurally (FR47)

### Story 7.3: Compliance Dashboard & Audit Log UI

As a Main Admin,
I want to view a filterable audit log of all sensitive operations and confirm cross-tenant data isolation,
So that I can demonstrate regulatory compliance and investigate any security concern.

**Acceptance Criteria:**

**Given** a Main Admin opens the Audit Logs tab on `/admin/compliance`,
**When** `auditLog.getAll` adminProcedure runs,
**Then** all entries for the tenant are returned ordered by `createdAt` DESC, each showing: action type, performed by (name), target entity type + ID, and formatted timestamp

**Given** the audit log table renders,
**When** a row is inspected,
**Then** no delete or edit controls are present anywhere in the UI — all entries are display-only

**Given** a Main Admin filters audit logs by action type or date range,
**When** the filter is applied,
**Then** results update within 300ms showing only matching entries with a count

**Given** any tRPC data query in the application,
**When** it executes,
**Then** it uses `ctx.prisma` (the tenant-scoped Prisma client from `DATABASE_URL`) — no procedure constructs a cross-tenant database URL or raw SQL referencing another tenant's schema (FR49)

**Given** the compliance page data retention section,
**When** a Main Admin reviews it,
**Then** it lists all data fields stored per employee record, confirming data minimization compliance (FR47) and providing a printable summary

---

## Epic 8: Dynamic Form Builder & Template Engine

The static onboarding/departure request form is replaced by a configurable engine driven by admin-built templates. Admins compose reusable templates from typed blocks (questions, task sections, sub-templates) with optional conditional display logic. IT Technicians and Department Heads fill the generated form inline within each request; every answer and action is written to a tamper-evident activity log.

### Story 8.1: Software, Equipment & Task Catalogue

As a Main Admin,
I want to manage a centralized catalogue of software items, equipment items, and reusable tasks, with initial seed data pre-loaded,
So that template builders and task selectors always draw from a single authoritative list rather than ad-hoc free text.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** a `CatalogItem` model exists with: `id`, `name`, `type` (`CatalogItemType`: `LOGICIEL | EQUIPEMENT | TACHE_SYSTEME`), `category` (String, nullable), `departments` (String[], nullable — list of department names this item is associated with), `isActive` (Boolean, `@default(true)`), `tenantId` (FK), `createdById` (FK → `UserAccount`), `createdAt`, `updatedAt`

**Given** `pnpm db:seed` runs on a fresh tenant,
**When** the seed completes,
**Then** the following `CatalogItem` records exist with `isActive: true` and the correct `type`:

- **LOGICIEL — Poste standard:** Windows 11 Pro, Microsoft 365, Navigateur Chrome, Lecteur PDF
- **LOGICIEL — Sécurité:** Antivirus / EDR, Client VPN, Gestionnaire de mots de passe, Agent de gestion à distance
- **LOGICIEL — Métiers:** Logiciel comptable, Logiciel de paie, CRM, ERP / gestion des stocks
- **TACHE_SYSTEME — Session utilisateur:** Applications au démarrage, Imprimante par défaut, Numérisation vers courriel
- **TACHE_SYSTEME — Téléphonie:** Boîte vocale, Courriel sur cellulaire

**Given** a Main Admin navigates to `/admin/catalogue`,
**When** the page loads,
**Then** two tabs are visible: "Catalogue" and "Templates" — the Catalogue tab is active by default

**Given** a Main Admin is on the "Catalogue" tab,
**When** `catalogItem.getAll` adminProcedure runs,
**Then** all `CatalogItem` records for the tenant are listed showing: name, type badge (`LOGICIEL` / `EQUIPEMENT` / `TACHE_SYSTEME`), category (or "—"), associated departments (or "Tous"), and active/inactive badge — ordered by type then name

**Given** a Main Admin clicks "+ Nouvel élément",
**When** the inline form is submitted with name, type, and optional category/departments,
**Then** `catalogItem.create` adminProcedure saves the record with `isActive: true` and an `AuditLog` entry `action: "CATALOG_ITEM_CREATED"` is appended

**Given** a Main Admin edits a catalogue entry,
**When** `catalogItem.update` adminProcedure runs,
**Then** the record updates and an `AuditLog` entry `action: "CATALOG_ITEM_UPDATED"` is appended

**Given** a Main Admin deactivates a catalogue entry after `InlineConfirm`,
**When** `catalogItem.deactivate` adminProcedure runs,
**Then** `CatalogItem.isActive` → false, the item no longer appears in template block selectors, and an `AuditLog` entry `action: "CATALOG_ITEM_DEACTIVATED"` is appended — existing `FormBlockTaskSection` records referencing this item are not affected

**Given** a Main Admin re-activates a previously deactivated entry,
**When** `catalogItem.activate` adminProcedure runs,
**Then** `CatalogItem.isActive` → true and the item reappears in template block selectors

### Story 8.2: Form Template & Block Data Models

As a developer,
I want the `FormTemplate`, `FormBlock`, `FormBlockQuestion`, `FormBlockTaskSection`, `FormResponse`, and `RequestActivityLog` entities defined in the Prisma schema with correct enums, relations, and indexes,
So that all dynamic form features have a type-safe, migration-backed data foundation.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** a `FormTemplate` model exists with: `id`, `name` (String), `description` (String, nullable), `isActive` (Boolean, `@default(true)`), `tenantId` (FK), `createdById` (FK → `UserAccount`), `createdAt`, `updatedAt`

**Given** the Prisma schema,
**When** migrated,
**Then** a `FormBlock` model exists with: `id`, `templateId` (FK → `FormTemplate`, `onDelete: Cascade`), `order` (Int), `type` (`FormBlockType`: `QUESTION | TASK_SECTION | INFO_FIELD | SUB_TEMPLATE`), `label` (String), `isRequired` (Boolean, `@default(false)`), `conditionBlockId` (nullable FK → `FormBlock`), `conditionValue` (String, nullable), `subTemplateId` (nullable FK → `FormTemplate`), `createdAt`, `updatedAt` — and a composite index `@@index([templateId, order])`

**Given** the Prisma schema,
**When** migrated,
**Then** a `FormBlockQuestion` model exists with: `id`, `blockId` (FK → `FormBlock`, `onDelete: Cascade`, unique), `answerType` (`FormAnswerType`: `RADIO | TEXT | AUTOCOMPLETE_EMPLOYEE | DROPDOWN | MULTISELECT | DATE`), `options` (Json, nullable — array of option strings for `RADIO | DROPDOWN | MULTISELECT`), `placeholder` (String, nullable)

**Given** the Prisma schema,
**When** migrated,
**Then** a `FormBlockTaskSection` model exists with: `id`, `blockId` (FK → `FormBlock`, `onDelete: Cascade`, unique), `catalogItems` (many-to-many relation to `CatalogItem`)

**Given** the Prisma schema,
**When** migrated,
**Then** a `FormResponse` model exists with: `id`, `requestId` (FK → `Request`, `onDelete: Cascade`), `blockId` (FK → `FormBlock`), `respondedById` (FK → `UserAccount`), `respondedAt` (DateTime, `@default(now())`), `value` (Json) — and a unique composite constraint `@@unique([requestId, blockId])`

**Given** the Prisma schema,
**When** migrated,
**Then** a `RequestActivityLog` model exists with: `id`, `requestId` (FK → `Request`, `onDelete: Cascade`), `userId` (FK → `UserAccount`), `userRole` (String), `action` (String), `blockId` (nullable FK → `FormBlock`), `metadata` (Json, nullable), `createdAt` (`@default(now())`) — and an index `@@index([requestId, createdAt])`

**Given** the schema is defined,
**When** `pnpm prisma migrate dev` runs,
**Then** all migrations apply without errors and all tables are visible in Prisma Studio

**Given** `lib/activity/logger.ts`,
**When** defined as part of this story,
**Then** it exports a single `logActivity(ctx, requestId, action, options?: { blockId?, metadata? })` function — no direct `prisma.requestActivityLog.create` calls exist anywhere outside this file; internal logs are in English; the `userRole` field is populated from `ctx.session.user.role`

### Story 8.3: Template Builder UI

As a Main Admin,
I want a visual interface to create and manage form templates by adding, ordering, and configuring typed blocks — with a real-time preview,
So that I can build reusable request forms without any code changes.

**Acceptance Criteria:**

**Given** a Main Admin is on the "Templates" tab of `/admin/catalogue`,
**When** `formTemplate.getAll` adminProcedure runs,
**Then** all `FormTemplate` records for the tenant are listed showing: name, description (or "—"), block count, and active/inactive badge

**Given** a Main Admin clicks "+ Nouveau template",
**When** the inline form is submitted with a name and optional description,
**Then** `formTemplate.create` adminProcedure creates the record with `isActive: false` (draft) and navigates to the template editor at `/admin/catalogue/templates/[id]`

**Given** a Main Admin is in the template editor,
**When** the `TemplateEditor` renders,
**Then** the left panel shows the ordered block list with drag-and-drop handles and monter/descendre buttons; the right panel shows a live preview rendering each block as it would appear to a form filler

**Given** a Main Admin clicks "+ Ajouter un bloc",
**When** the block type selector appears,
**Then** it offers exactly 4 options: Question, Section de tâches, Champ info, Sous-template

**Given** a Main Admin adds a bloc of type `QUESTION`,
**When** the block configuration panel opens,
**Then** they must provide: label (String), answer type (`RADIO | TEXT | AUTOCOMPLETE_EMPLOYEE | DROPDOWN | MULTISELECT | DATE`), whether it is required; if `RADIO | DROPDOWN | MULTISELECT` is selected, an options editor allows adding/removing/reordering string options; if `TEXT | DATE`, a placeholder field is available

**Given** a Main Admin adds a bloc of type `TASK_SECTION`,
**When** the block configuration panel opens,
**Then** they can search and select multiple `CatalogItem` records (active only) from the tenant catalogue; the 4 task columns (À faire / Fait / Configuré / Testé) are always shown in the preview and cannot be removed

**Given** a Main Admin adds a bloc of type `SUB_TEMPLATE`,
**When** the block configuration panel opens,
**Then** a dropdown lists all active `FormTemplate` records for the tenant except the current one; selecting one sets `FormBlock.subTemplateId`

**Given** a Main Admin configures a conditional display rule on any block,
**When** they set `conditionBlockId` and `conditionValue`,
**Then** `formTemplate.setBlockCondition` adminProcedure saves `conditionBlockId` and `conditionValue` — the condition target must be a `QUESTION` block earlier in the same template's order; the preview immediately reflects the conditional logic by showing/hiding the block based on a simulated answer

**Given** a Main Admin reorders blocks using drag-and-drop or the monter/descendre buttons,
**When** `formTemplate.reorderBlocks` adminProcedure runs with the new order array,
**Then** all `FormBlock.order` values are updated atomically in a single `$transaction` and the preview re-renders in the new order

**Given** a Main Admin clicks "Dupliquer" on an existing template,
**When** `formTemplate.duplicate` adminProcedure runs,
**Then** a new `FormTemplate` is created with name "[original name] (copie)" and all `FormBlock`, `FormBlockQuestion`, and `FormBlockTaskSection` records are deep-copied — the copy starts as `isActive: false`

**Given** a Main Admin clicks "Activer" on a draft template,
**When** `formTemplate.activate` adminProcedure runs,
**Then** `FormTemplate.isActive` → true and an `AuditLog` entry `action: "TEMPLATE_ACTIVATED"` is appended — a template must have at least one block to be activated

**Given** a Main Admin clicks "Supprimer" on a template after `InlineConfirm`,
**When** `formTemplate.delete` adminProcedure runs,
**Then** the `FormTemplate` and all its `FormBlock` records are hard-deleted in a single transaction — deletion is blocked with a `BAD_REQUEST` TRPCError if any `Request` record references this template's responses

### Story 8.4: Dynamic Form Rendering & Response Saving

As an IT Technician or Department Manager,
I want to fill the dynamic form associated with a request sequentially, with conditional blocks appearing automatically, and have each answer saved immediately,
So that I can capture all required information without page reloads or data loss.

**Acceptance Criteria:**

**Given** a request has an associated `FormTemplate`,
**When** an IT Technician or Department Manager opens the request detail,
**Then** the `DynamicForm` component renders the template's blocks in `order` ascending; blocks with an unmet `conditionBlockId/conditionValue` rule are not rendered in the DOM (not hidden with CSS)

**Given** the `DynamicForm` component renders a `QUESTION` block with `answerType: RADIO`,
**When** displayed,
**Then** a radio group renders with each option from `FormBlockQuestion.options`; selecting an option immediately evaluates all downstream conditional blocks and shows/hides them without page reload

**Given** the `DynamicForm` component renders a `QUESTION` block with `answerType: AUTOCOMPLETE_EMPLOYEE`,
**When** the user types in the field,
**Then** `user.searchEmployees` protectedProcedure runs with a debounced query (300ms) and returns matching `UserAccount` records for the tenant (name + code utilisateur); selecting a result saves the employee id in `FormResponse.value`

**Given** a user answers any block,
**When** the field loses focus (or a radio/select value changes),
**Then** `formResponse.save` protectedProcedure runs with `{ requestId, blockId, value }` — it upserts the `FormResponse` record (unique on `[requestId, blockId]`) and appends a `RequestActivityLog` entry `action: "BLOCK_ANSWERED"` with `blockId` and `metadata: { answerSummary }` via `logActivity`

**Given** `formResponse.save` is called,
**When** it completes,
**Then** the server responds within 1 second (NFR2) — a 12px inline spinner appears on the block while saving and disappears on completion; no full-page spinner

**Given** a `QUESTION` block has `isRequired: true` and the user attempts to submit or close,
**When** validation runs client-side,
**Then** an inline error appears below the block: "Ce champ est requis." — the form does not submit

**Given** a `TASK_SECTION` block renders,
**When** displayed,
**Then** the section shows the 4 columns (À faire / Fait / Configuré / Testé) with each `CatalogItem` from `FormBlockTaskSection.catalogItems` listed as a row; each cell contains a checkbox that calls `formResponse.saveTaskCell` protectedProcedure when toggled; the response value is stored as Json `{ [itemId]: { toDo: bool, done: bool, configured: bool, tested: bool } }`

**Given** a `SUB_TEMPLATE` block renders,
**When** displayed,
**Then** the referenced `FormTemplate` is fetched via `formTemplate.getById` and rendered inline as a nested `DynamicForm` — sub-template blocks are displayed with a visual indent and a "Sous-formulaire : [template name]" header

**Given** a user reopens a request form they partially filled,
**When** the `DynamicForm` loads,
**Then** existing `FormResponse` records for that `requestId` are pre-populated into all blocks — no answer is lost between sessions

### Story 8.5: Request Activity Log UI

As an IT Technician, IT Supervisor, HR user, or Main Admin,
I want to see a chronological log of every action taken on a request — who answered which block, who checked which task, and when — directly in the request detail,
So that I have full traceability without consulting external tools.

**Acceptance Criteria:**

**Given** `requestActivity.getByRequest` protectedProcedure is called with a `requestId`,
**When** it runs,
**Then** all `RequestActivityLog` entries for that request are returned ordered by `createdAt` ASC, each including: `action`, `userId`, user name, user role, `blockId` (nullable), `metadata`, `createdAt` — tenantId scoping is enforced

**Given** a Technician, Supervisor, HR user, or Admin opens a request detail,
**When** the `ActivityLog` component renders,
**Then** entries are displayed chronologically (oldest first) in a feed layout; each entry shows: user name + role badge, a human-readable description of the action, and a formatted timestamp (`Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium', timeStyle: 'short' })`)

**Given** a `RequestActivityLog` entry with `action: "BLOCK_ANSWERED"`,
**When** rendered in the feed,
**Then** it displays: "[Prénom Nom — Rôle] a répondu à '[block label]' : [answerSummary]" with the formatted timestamp

**Given** a `RequestActivityLog` entry with `action: "TASK_COMPLETED"`,
**When** rendered in the feed,
**Then** it displays: "[Prénom Nom — Rôle] a coché '[task name]' — [formatted timestamp]"

**Given** a `RequestActivityLog` entry with `action: "REQUEST_CREATED"` or `"REQUEST_CLOSED"`,
**When** rendered in the feed,
**Then** it displays the corresponding system-level event with the initiating user's name, role, and timestamp

**Given** the `ActivityLog` component is loading,
**When** data is fetching,
**Then** 5 skeleton feed rows (`bg-slate-800 animate-pulse`) render — no blank flash

**Given** a Department Manager views a request in read-only mode,
**When** the `ActivityLog` renders,
**Then** it is visible in full — read-only, no delete or edit controls present in the DOM

**Given** any `RequestActivityLog` record,
**When** queried via the API,
**Then** no update or delete procedure exists for `RequestActivityLog` at the application layer — records are INSERT/SELECT only

---

## Epic 9: Enhanced Inventory View

The existing IT asset inventory table is extended with operational columns for Active Directory, RMM, and antivirus status; inline chip-based status editing with audit trail; clickable employee modal cards; and enriched asset fields for RMM link, user code, and OS. New filters and full-text search make it practical for day-to-day IT operations.

### Story 9.1: Extended Asset Data Model

As a developer,
I want the `Asset` model extended with operational fields (AD status, RMM status, antivirus status, OS, RMM strategy, RMM link, user code, serial number, IP) and all new enum values defined in the Prisma schema,
So that all enhanced inventory features have a type-safe, migration-backed data foundation.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** the following enums exist: `AdStatus { OUI | NON | A_SUPPRIMER | SUPPRIME }`, `RmmStatus { OUI | NON | A_SUPPRIMER | SUPPRIME }`, `AntivirusStatus { OUI | NON | A_SUPPRIMER | SUPPRIME }`

**Given** the Prisma schema,
**When** migrated,
**Then** the `Asset` model has the following new nullable fields added (no existing fields removed): `pcName` (String, nullable), `adStatus` (`AdStatus`, nullable), `rmmStatus` (`RmmStatus`, nullable), `antivirusStatus` (`AntivirusStatus`, nullable), `os` (String, nullable), `rmmStrategy` (String, nullable), `rmmLink` (String, nullable), `userCode` (String, nullable), `ipFixed` (String, nullable)

**Given** the schema is migrated,
**When** `pnpm prisma migrate dev` runs,
**Then** migrations apply without errors, all existing `Asset` records have the new fields set to `null` by default, and Prisma Studio reflects the new columns

**Given** any asset update that changes `adStatus`, `rmmStatus`, or `antivirusStatus`,
**When** `asset.updateStatus` technicianProcedure runs,
**Then** an `AssetHistory` entry is appended with `action: "STATUS_CHANGED"` and `note` formatted as: "[FieldName] changé de '[previousValue]' à '[newValue]'" — and an `AuditLog` entry `action: "ASSET_STATUS_CHANGED"` is appended with `metadata: { assetId, field, from, to }`

### Story 9.2: Enhanced Inventory Table with Chip Status Editing

As an IT Technician or Supervisor,
I want the inventory table to display all operational columns with inline chip-based status editing for AD, RMM, and antivirus,
So that I can assess and update device status directly from the inventory view without navigating to the asset detail.

**Acceptance Criteria:**

**Given** an IT Technician, Supervisor, or Admin navigates to `/inventory`,
**When** the enhanced `AssetTable` renders,
**Then** the following columns are visible: Nom PC, AD, RMM, Trend Micro, Utilisateur, Code utilisateur, OS, Stratégie RMM, Modèle, Numéro de série, IP Fixe, Notes — in addition to the existing Tag, Type, Statut, Site columns

**Given** the `Nom PC` column cell renders,
**When** a `pcName` value is present,
**Then** it renders as a clickable link (`<a target="_blank" rel="noopener noreferrer">`) that opens the asset's `rmmLink` URL in a new tab; if `rmmLink` is null the name renders as plain text in `text-slate-300`; if `pcName` is null the cell shows "—" in `text-slate-400`

**Given** an `AD`, `RMM`, or `Trend Micro` column cell renders,
**When** the status is set,
**Then** it displays a chip with the following color scheme: `OUI` → `bg-emerald-900 text-emerald-400`, `NON` → `bg-slate-700 text-slate-400`, `A_SUPPRIMER` → `bg-amber-900 text-amber-400`, `SUPPRIME` → `bg-red-900 text-red-400`; if the status is null the cell shows "—" in `text-slate-400`

**Given** a Technician or Admin clicks an `AD`, `RMM`, or `Trend Micro` chip (or "—"),
**When** the click fires,
**Then** an inline dropdown appears with the 4 status options (`Oui`, `Non`, `À supprimer`, `Supprimé`) — selecting one calls `asset.updateStatus` and closes the dropdown; Esc closes the dropdown without change

**Given** `asset.updateStatus` completes successfully,
**When** the mutation settles,
**Then** the chip updates optimistically before server confirmation; on error, the previous value is restored and a Toast error "Le statut n'a pas pu être mis à jour." appears (4s)

**Given** the `Notes` column cell renders,
**When** a Technician or Admin single-clicks the cell,
**Then** the cell transitions to an inline `<textarea>` (same width as the cell, min-height 1 row); on blur or Enter, `asset.updateNotes` technicianProcedure saves the value; a 12px inline spinner shows during save; clicking outside without change leaves the notes unchanged

**Given** a row in the table,
**When** a Technician uses keyboard navigation,
**Then** all chip dropdowns and the Notes inline editor are fully keyboard-accessible (Tab to focus, Enter/Space to open dropdown, arrow keys to navigate options, Esc to close) — WCAG 2.1 AA

### Story 9.3: Employee Modal Card

As an IT Technician or Supervisor,
I want to click on a user's name in the inventory table to open a modal card with that employee's profile and their assigned assets,
So that I can access employee context without leaving the inventory view.

**Acceptance Criteria:**

**Given** the `Utilisateur` column cell renders with an assigned user,
**When** displayed,
**Then** the user's name is a clickable button styled as an underline link in `text-blue-400`; clicking it opens an `EmployeeModal` overlay — it does not navigate away from the inventory page

**Given** the `EmployeeModal` opens,
**When** `user.getEmployeeCard` protectedProcedure runs with the `userId`,
**Then** it returns: full name, email, department, `userCode`, manager name (from `UserAccount.managerId` relation, or "—" if null), PC assignment date (from `AssetHistory` most recent `action: "ASSIGNED"` for this user), and the most recent `Request` linked to this employee (`employeeName` match) with its status and type

**Given** the `EmployeeModal` renders,
**When** data is loaded,
**Then** it displays: full name as the modal title, email (`text-slate-300`), department badge, code utilisateur, supérieur hiérarchique name, PC assignment date (formatted `fr-CA medium`), and a "Dernière demande" row showing request type + `StatusBadge` with a link to that request; if no request exists, "Aucune demande." in `text-slate-400`

**Given** the `EmployeeModal` is loading,
**When** data is fetching,
**Then** a skeleton layout renders (name + 5 row skeletons) — no blank flash

**Given** the user presses Escape or clicks the overlay backdrop,
**When** the Escape key fires or the backdrop click fires,
**Then** the `EmployeeModal` closes without any mutation

**Given** `user.getEmployeeCard` is called,
**When** it runs,
**Then** `tenantId` scoping is enforced — a Technician from tenant A cannot retrieve employee data from tenant B

### Story 9.4: Enhanced Inventory Filters & Search

As an IT Technician or Supervisor,
I want to filter the inventory by AD/RMM/antivirus status, department, OS, and RMM strategy, and full-text search by PC name or user name,
So that I can quickly isolate specific device groups without scrolling through hundreds of rows.

**Acceptance Criteria:**

**Given** an IT Technician or Supervisor is on `/inventory`,
**When** the enhanced `FilterPanel` renders,
**Then** the following filter controls are available: AD status (multi-select chips: Oui / Non / À supprimer / Supprimé), RMM status (same), Trend Micro status (same), Département (dropdown from active Department records), OS (dropdown, populated from distinct `Asset.os` values for the tenant), Stratégie RMM (dropdown, populated from distinct `Asset.rmmStrategy` values), and a text search input

**Given** a Technician types in the search input,
**When** the input changes (debounced 300ms),
**Then** the table filters to show only rows where `pcName` or the assigned user's name contains the search string (case-insensitive) — the filter applies client-side against the already-loaded dataset

**Given** one or more filters are active,
**When** the table re-renders,
**Then** it updates within 300ms showing only matching rows; a result count "X actif(s) trouvé(s)" renders below the filter panel in `text-slate-400 text-sm`

**Given** filters are active,
**When** filter badges render,
**Then** each active filter shows a `slate-700` badge with the filter label and a `×` button to remove it individually; a "Réinitialiser les filtres" `text-blue-400 text-xs` link resets all filters at once

**Given** `asset.getAll` runs with the enhanced filter parameters,
**When** server-side filtering applies,
**Then** `adStatus`, `rmmStatus`, `antivirusStatus`, `os`, `rmmStrategy`, and `department` filters are applied as `where` clauses in the Prisma query — text search on `pcName` uses `contains` + `mode: 'insensitive'`; user name search joins through the `assignedTo` relation

**Given** the enhanced inventory view loads with up to 1,000 asset records,
**When** all data is fetched and rendered,
**Then** the table renders within 2 seconds (NFR3)

### Story 9.5: Enriched Asset Detail Panel

As an IT Technician or Supervisor,
I want the asset detail panel to display all new fields (RMM link, user code, OS, RMM strategy, AD/RMM/antivirus status) and allow editing them inline,
So that asset records are kept up-to-date without navigating away from the inventory.

**Acceptance Criteria:**

**Given** a Technician or Admin clicks an asset row,
**When** the detail panel opens,
**Then** it displays all new fields in addition to existing fields: Nom PC, Lien RMM (clickable if set), Code utilisateur, OS, Stratégie RMM, État AD, État RMM, État Trend Micro, IP Fixe — null fields show "—" in `text-slate-400`

**Given** a Technician or Admin edits any of the new fields in the detail panel,
**When** the field loses focus,
**Then** `asset.update` technicianProcedure saves the change and an `AssetHistory` entry is appended with a change summary — no full form submission required; each field saves independently

**Given** `adStatus`, `rmmStatus`, or `antivirusStatus` is edited in the detail panel,
**When** `asset.updateStatus` technicianProcedure runs,
**Then** an `AuditLog` entry `action: "ASSET_STATUS_CHANGED"` is appended with `metadata: { field, from, to }` — consistent with the inline chip edit in Story 9.2

**Given** the `Lien RMM` field is populated,
**When** it renders in the detail panel,
**Then** it renders as a `<a href={rmmLink} target="_blank" rel="noopener noreferrer">` link with "Ouvrir dans l'outil RMM" label — clicking it does not navigate away from the application

**Given** the detail panel renders the `AssetHistory` section,
**When** displayed,
**Then** it shows all history entries ordered by `createdAt` DESC, including the new `STATUS_CHANGED` action entries with their formatted `note` string

---

## Epic 10: Department Management

Department records are managed through a dedicated admin interface. Each department has a name, an optionally assigned Manager, and an active/inactive state. Departments feed the request creation form, template conditions, and inventory filters. All changes are audit-logged.

### Story 10.1: Department Data Model

As a developer,
I want the `Department` model defined in the Prisma schema with the correct fields, relations, and indexes — separate from the `TaskTemplate` model introduced in Story 6.4,
So that all department management features have a type-safe, migration-backed data foundation with no forward dependencies on other stories.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** a `Department` model exists with: `id`, `name` (String, unique within tenant via `@@unique([tenantId, name])`), `isActive` (Boolean, `@default(true)`), `managerId` (nullable FK → `UserAccount`), `tenantId` (String), `createdAt`, `updatedAt`

**Given** the `Department` model is migrated,
**When** `UserAccount` is queried with the `managedDepartments` back-relation,
**Then** a user can be assigned as manager to multiple departments — the back-relation is `managedDepartments Department[]`

**Given** an existing `Request` record references `employeeDepartment` as a plain String,
**When** a department is deactivated,
**Then** existing `Request` records are not affected — the `Request.employeeDepartment` field remains a String (no FK), preserving historical data integrity

**Given** the schema is migrated,
**When** `pnpm prisma migrate dev` runs,
**Then** migrations apply without errors, Prisma Studio reflects the new `Department` table, and no existing data is affected

### Story 10.2: Department Management UI

As a Main Admin,
I want a dedicated department management page under `/admin/departments` where I can create, edit, assign managers to, and deactivate departments,
So that the canonical department list is always accurate and all downstream features draw from it.

**Acceptance Criteria:**

**Given** a Main Admin navigates to `/admin/departments`,
**When** `department.getAll` adminProcedure runs,
**Then** all `Department` records for the tenant are listed within 2 seconds (NFR1) showing: name, assigned manager (full name + `MANAGER` role badge, or "Aucun" in `text-slate-400`), and active/inactive badge — ordered by name ascending

**Given** the department list is loading,
**When** data is fetching,
**Then** skeleton rows render — no blank content flash

**Given** a Main Admin clicks "+ Nouveau département",
**When** the `DepartmentForm` (Sheet) is submitted with a name (manager assignment is optional),
**Then** `department.create` adminProcedure saves the record with `isActive: true` and an `AuditLog` entry `action: "DEPARTMENT_CREATED"` is appended — the department is immediately available in the department dropdown of request creation forms and template block conditions

**Given** the `DepartmentForm` is submitted with a name that already exists for the tenant,
**When** `department.create` runs,
**Then** a `CONFLICT` TRPCError returns: "Un département avec ce nom existe déjà." — no record is created

**Given** a Main Admin opens an existing department to edit,
**When** the `DepartmentForm` renders pre-filled,
**Then** they can update the name, or assign/reassign/remove the manager — the manager dropdown lists only `UserAccount` records with `role: MANAGER` and `isActive: true` for the tenant

**Given** a Main Admin saves an edit,
**When** `department.update` adminProcedure runs,
**Then** the record updates and an `AuditLog` entry `action: "DEPARTMENT_UPDATED"` is appended; if a manager was assigned or changed, the previous manager's `managedDepartments` relation is updated accordingly

**Given** a Main Admin clicks "Désactiver" on an active department after `InlineConfirm`,
**When** `department.deactivate` adminProcedure runs,
**Then** `Department.isActive` → false, the department no longer appears in request creation form dropdowns or template block condition selectors, and an `AuditLog` entry `action: "DEPARTMENT_DEACTIVATED"` is appended — existing requests and templates referencing that department are not altered

**Given** a Main Admin reactivates a previously deactivated department,
**When** `department.activate` adminProcedure runs,
**Then** `Department.isActive` → true, the department reappears in all dropdowns, and an `AuditLog` entry `action: "DEPARTMENT_ACTIVATED"` is appended

**Given** a non-Admin user (IT Supervisor, IT Technician, HR, Manager) attempts any department management operation,
**When** the corresponding procedure is called,
**Then** a `FORBIDDEN` TRPCError is returned — all department management procedures use `adminProcedure`

### Story 10.3: Department Integration Across Features

As an IT Technician, HR user, or Main Admin,
I want all department-consuming features (request creation form, inventory filters, template block conditions) to draw from the live `Department` table rather than hardcoded strings,
So that adding or deactivating a department in one place propagates consistently everywhere.

**Acceptance Criteria:**

**Given** an HR user opens the "Nouvelle demande" form,
**When** the department field renders,
**Then** it is populated from `department.getActive` hrProcedure (returns all `Department` records with `isActive: true` for the tenant, ordered by name) — deactivated departments do not appear

**Given** a Main Admin is building a template block condition in Story 8.3 (template editor),
**When** a `DROPDOWN` or `RADIO` block with department options is configured,
**Then** the option list for that block is sourced from `department.getActive` — adding a new department automatically makes it available as an option without template rebuilding

**Given** a Technician or Supervisor is on `/inventory` using the enhanced filter panel from Story 9.4,
**When** the "Département" filter dropdown renders,
**Then** it is populated from `department.getAll` supervisorProcedure (active and inactive, so historical assets remain filterable) — ordered by name

**Given** a department is deactivated while a Technician has the request creation form open,
**When** the Technician submits the form with that department selected,
**Then** `request.create` validates that the department `isActive: true` at submission time — if deactivated, a `BAD_REQUEST` TRPCError returns: "Ce département est inactif. Veuillez en sélectionner un autre."

**Given** `department.getActive` runs,
**When** it completes,
**Then** the server responds within 1 second (NFR2) — results are ordered by `name` ascending

**Given** a Department Manager logs in,
**When** their session is created,
**Then** the `managedDepartments` for their `UserAccount` are available in the session (or fetched via `department.getForManager` managerProcedure) — requests shown on their view are scoped to departments they manage

---

## Epic 11: Form System Improvements & Employee Directory

Suite aux tests de l'application, plusieurs améliorations rendent le système de formulaires pleinement fonctionnel et préparent ProvisionFlow à évoluer vers un système de tickets support IT. La hiérarchie Form → Template → Bloc est rendue navigable via une interface administrateur restructurée ; le flux de création de demande est transformé en sélecteur progressif avec aperçu du formulaire dynamique ; un répertoire d'employés indépendant des comptes ProvisionFlow fournit la vue équipement-par-personne.

### Story 11.1: Rename & Restructure Admin Form Page

As a Main Admin,
I want the `/admin/catalogue` page renamed to `/admin/formulaires` with 3 tabs (Formulaires, Templates, Catalogue) and a new `Form` data model,
So that the navigation reflects the actual hierarchy Formulaire → Template → Bloc, and Formulaires are a first-class entity separate from templates.

**Acceptance Criteria:**

**Given** a Main Admin navigates to `/admin/formulaires`,
**When** the page loads,
**Then** 3 tabs are visible in order: "Formulaires" (active by default), "Templates", "Catalogue" — all existing Template and Catalogue tab content from `/admin/catalogue` is preserved under their respective tabs

**Given** a request to the old route `/admin/catalogue`,
**When** Next.js processes it,
**Then** a redirect to `/admin/formulaires` is served — no broken links, no 404

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** a `Form` model exists with: `id`, `name` (String), `description` (String, nullable), `isActive` (Boolean, `@default(false)`), `tenantId` (FK), `createdById` (FK → `UserAccount`), `createdAt`, `updatedAt`

**Given** the Prisma schema,
**When** migrated,
**Then** a `FormTemplateOrder` join table exists with fields: `formId` (FK → `Form`, `onDelete: Cascade`), `templateId` (FK → `FormTemplate`, `onDelete: Cascade`), `order` (Int) — with `@@unique([formId, templateId])` and `@@index([formId, order])`

**Given** `pnpm prisma migrate dev` runs,
**When** migrations apply,
**Then** no existing `FormTemplate`, `FormBlock`, `CatalogItem`, or `FormResponse` data is affected — the migration is purely additive

### Story 11.2: Form Builder UI (Formulaires Tab)

As a Main Admin,
I want to create and manage Forms by assembling ordered Templates in the Formulaires tab — with a real-time interactive preview,
So that I can define the complete request forms that users will fill when creating a demand.

**Acceptance Criteria:**

**Given** a Main Admin is on the "Formulaires" tab,
**When** `form.getAll` adminProcedure runs,
**Then** all `Form` records for the tenant are listed showing: name, description (or "—"), number of templates, and active/inactive badge — ordered by name ascending

**Given** the form list is loading,
**When** data is fetching,
**Then** skeleton rows render — no blank content flash

**Given** a Main Admin clicks "+ Nouveau formulaire",
**When** the inline form is submitted with a name and optional description,
**Then** `form.create` adminProcedure creates the record with `isActive: false` (draft) and navigates to the form editor at `/admin/formulaires/[id]`

**Given** a Main Admin is in the form editor at `/admin/formulaires/[id]`,
**When** the `FormEditor` renders,
**Then** the left panel shows the ordered template list with drag-and-drop handles and monter/descendre buttons; the right panel shows a live interactive preview rendering each template's blocks in order as they would appear to a form filler — including conditional logic simulation based on current answer state

**Given** a Main Admin adds a template to the form,
**When** they select a template from the dropdown (populated from all active `FormTemplate` records for the tenant),
**Then** `form.addTemplate` adminProcedure creates a `FormTemplateOrder` record at the end of the current order; the preview updates immediately to include the new template's blocks

**Given** a Main Admin reorders templates in the form editor,
**When** `form.reorderTemplates` adminProcedure runs with the new order array (`[{ templateId, order }]`),
**Then** all `FormTemplateOrder.order` values are updated atomically in a single `$transaction` — no partial state is possible; the preview re-renders in the new order

**Given** a Main Admin removes a template from the form,
**When** `form.removeTemplate` adminProcedure runs,
**Then** the `FormTemplateOrder` record is deleted and remaining order values are re-indexed atomically in a `$transaction`

**Given** a Main Admin clicks "Activer" on a draft form,
**When** `form.activate` adminProcedure runs,
**Then** `Form.isActive` → true — activation is blocked with a `BAD_REQUEST` TRPCError "Un formulaire doit contenir au moins un template." if the form has no templates; on success an `AuditLog` entry `action: "FORM_ACTIVATED"` is appended

**Given** a Main Admin clicks "Dupliquer" on an existing form,
**When** `form.duplicate` adminProcedure runs,
**Then** a new `Form` record is created with name "[original name] (copie)" and all `FormTemplateOrder` records are copied — the copy starts as `isActive: false`; the original form and its templates are not affected

**Given** a Main Admin clicks "Supprimer" on a form after `InlineConfirm`,
**When** `form.delete` adminProcedure runs,
**Then** deletion is blocked with a `BAD_REQUEST` TRPCError "Ce formulaire est utilisé par une ou plusieurs demandes." if any `Request.formId` references this form — otherwise the `Form` and all its `FormTemplateOrder` records are hard-deleted in a single `$transaction`

### Story 11.3: Form Selection at Request Creation

As an HR user or Main Admin,
I want to select a Department and then a Form when creating a request — with the selected form rendered full-width using the DynamicForm component,
So that the request captures all required structured information before submission.

**Acceptance Criteria:**

**Given** an HR user or Admin opens the new request creation flow,
**When** the form renders,
**Then** it displays full-width (not constrained to a side panel) occupying the full available content area — minimum width: 100% of the content column

**Given** the request creation form renders (step 1),
**When** initially loaded,
**Then** only a department dropdown is visible (populated from `department.getActive` — active departments ordered by name) — no other fields are shown until a department is selected

**Given** a department is selected in step 1,
**When** the selection is made,
**Then** a department info card appears below the dropdown showing: name, address (or "—"), phone (or "—"), email (as `mailto:` link or "—"), manager name (or "Aucun") — AND a Form selector appears (populated from `form.getActive` adminProcedure: all `Form` records with `isActive: true` for the tenant, ordered by name) — no other fields are shown until a form is selected

**Given** a form is selected in step 2,
**When** the selection is made,
**Then** the selected department name and form name are shown as a persistent collapsible header at the top — the `DynamicForm` component (from Story 8.4) renders below using the selected form's assembled templates and blocks

**Given** the department/form header is visible,
**When** a user clicks "Modifier",
**Then** an `InlineConfirm` appears: "Changer le formulaire effacera vos réponses. Continuer ?" — confirming resets the selection to step 1 and clears any `FormResponse` records already saved for this draft; cancelling leaves everything unchanged

**Given** the dynamic form is filled and the user submits the request,
**When** `request.create` hrProcedure runs,
**Then** it stores: `departmentId` (FK → `Department`), `formId` (FK → `Form`), and all existing request fields — the `Request` model gains these two nullable FK fields as part of this story's migration

**Given** a request is created and its detail is opened,
**When** `departmentId` and `formId` are set on the request,
**Then** the department name and form name are displayed read-only in the request header — no controls to change them are present in the DOM (immutable after creation)

**Given** `form.getActive` runs,
**When** it completes,
**Then** the server responds within 1 second (NFR2)

### Story 11.4: Department Extended Info

As a Main Admin,
I want to add address, phone, and email fields to departments,
So that department contact info is available in request forms and the employee directory.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** the `Department` model has 3 new nullable fields: `address` (String, nullable), `phone` (String, nullable), `email` (String, nullable) — no existing `Department` data is affected; all 3 fields default to `null`

**Given** `pnpm prisma migrate dev` runs,
**When** migrations apply,
**Then** existing `Department` records have `address`, `phone`, and `email` set to `null` and Prisma Studio reflects the 3 new columns

**Given** a Main Admin creates or edits a department via the `DepartmentForm`,
**When** the form renders,
**Then** it includes 3 new optional fields: address (text input), phone (text input), email (email input) — all below the existing name and manager fields; inline validation for email format appears if a non-empty, invalid email is entered

**Given** a Main Admin saves a department with the new fields,
**When** `department.create` or `department.update` adminProcedure runs,
**Then** `address`, `phone`, and `email` are persisted; an `AuditLog` entry `action: "DEPARTMENT_CREATED"` or `"DEPARTMENT_UPDATED"` is appended — same as existing audit behavior

**Given** a department is displayed in the request creation form info card (Story 11.3),
**When** the department info card renders,
**Then** it shows: name (bold), address (or "—" in `text-slate-400`), phone (or "—"), email (as `<a href="mailto:...">` link styled `text-blue-400` or "—"), manager name (or "Aucun" in `text-slate-400`)

### Story 11.5: Equipment Block in Templates

As a Main Admin,
I want a new block type `EQUIPMENT` in the template builder that captures equipment details during a request,
So that new equipment is automatically added to inventory linked to the employee and department when the block is submitted.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** the `FormBlockType` enum gains a new value `EQUIPMENT` — all existing `FormBlock` records with previous types are unaffected

**Given** the Prisma schema,
**When** migrated,
**Then** a `FormBlockEquipment` model exists with: `id`, `blockId` (FK → `FormBlock`, unique, `onDelete: Cascade`), `requiresSerialNumber` (Boolean, `@default(true)`), `requiresPurchasePrice` (Boolean, `@default(false)`), `defaultType` (String, nullable)

**Given** a Main Admin clicks "+ Ajouter un bloc" in the template editor,
**When** the block type selector appears,
**Then** it offers 5 options: Question, Section de tâches, Champ info, Sous-template, Équipement — matching the existing 4 plus the new `EQUIPMENT` type

**Given** a Main Admin adds a block of type `EQUIPMENT`,
**When** the block configuration panel opens,
**Then** they can configure: label (String), whether serial number is required (`requiresSerialNumber` toggle, default on), whether purchase price is required (`requiresPurchasePrice` toggle, default off), and a default equipment type (dropdown from active `CatalogItem` records with `type: EQUIPEMENT` for the tenant)

**Given** an IT Technician or Manager fills an `EQUIPMENT` block in a request,
**When** the block renders,
**Then** it shows the following fields: type (dropdown from active `CatalogItem` records with `type: EQUIPEMENT`, pre-filled with `defaultType` if set), brand (text input), model (text input), serial number (text input — required if `requiresSerialNumber: true`, with inline error "Le numéro de série est requis."), purchase price (number input — visible only if `requiresPurchasePrice: true`), notes (textarea)

**Given** an IT Technician or Manager completes an `EQUIPMENT` block and blurs the last field or clicks an explicit "Ajouter l'équipement" button,
**When** `formResponse.saveEquipment` protectedProcedure runs,
**Then** it creates a new `Asset` record with: `tag` auto-generated (format: `[TYPE_PREFIX]-[6 random uppercase alphanumeric chars]`, e.g. `LPT-4X9R2K`), `type` from the selected CatalogItem name, `make` from brand, `model` from model field, `serialNumber` from serial number field (if provided), `status: ASSIGNED` if the form contains an `AUTOCOMPLETE_EMPLOYEE` block with a resolved answer — otherwise `AVAILABLE`, `assignedToId` from the `AUTOCOMPLETE_EMPLOYEE` block answer (if present and resolved), `site` from `Department.address` site field (or request site if unavailable), `notes` from notes field (purchase price appended as "Prix d'achat: [value]" if `requiresPurchasePrice: true`) — AND appends an `AssetHistory` entry `action: "CREATED_VIA_FORM"` — AND appends a `RequestActivityLog` entry `action: "EQUIPMENT_ADDED"` with `metadata: { assetId, tag }` via `logActivity`

**Given** the equipment is saved successfully,
**When** the `EQUIPMENT` block re-renders,
**Then** it shows a read-only summary of the created asset: the generated tag rendered as an `AssetTag` component (`font-mono bg-slate-700` pill), make/model, serial number (if present), and a "Voir dans l'inventaire" link to `/inventory` pre-filtered on that asset tag — the input fields are replaced by this summary; no re-submission is possible without explicitly clicking "Modifier"

**Given** a Technician clicks "Modifier" on a saved equipment block,
**When** the edit is confirmed via `InlineConfirm` ("Modifier cet équipement mettra à jour l'actif en inventaire. Continuer ?"),
**Then** the existing `Asset` record is updated (not deleted and re-created) with the new field values; the tag remains unchanged

### Story 11.6: Employee Directory

As an IT Technician, Supervisor, or Admin,
I want a dedicated Employee directory tab in the inventory page showing all company employees — independent from ProvisionFlow user accounts — with their assigned equipment,
So that I have a complete view of who has what equipment and can quickly prepare support interventions.

**Acceptance Criteria:**

**Given** the Prisma schema,
**When** migrated as part of this story,
**Then** an `Employee` model exists with: `id`, `firstName` (String), `lastName` (String), `title` (String, nullable), `email` (String, nullable), `site` (String, nullable), `departmentId` (nullable FK → `Department`), `startDate` (DateTime, nullable), `notes` (String, nullable), `isActive` (Boolean, `@default(true)`), `tenantId` (String), `createdAt`, `updatedAt` — `Employee` has no FK to `UserAccount`; they are independent entities

**Given** the Prisma schema,
**When** migrated,
**Then** an `EmployeeAsset` join table exists with: `employeeId` (FK → `Employee`, `onDelete: Cascade`), `assetId` (FK → `Asset`, `onDelete: Cascade`), `assetType` (enum `EmployeeAssetType`: `LAPTOP | PHONE | TABLET | OTHER`), `assignedAt` (DateTime, `@default(now())`) — with `@@unique([employeeId, assetId])`

**Given** an IT Technician, Supervisor, or Admin navigates to `/inventory`,
**When** the page renders,
**Then** the existing tabs are: "Actifs", "Non résolus", "Utilisateurs" — the "Licences" tab is replaced by "Utilisateurs"; all existing "Actifs" and "Non résolus" tab content is preserved unchanged

**Given** the "Utilisateurs" tab is active,
**When** `employee.getAll` technicianProcedure runs,
**Then** all `Employee` records for the tenant are returned (active and inactive) including: `firstName`, `lastName`, `title` (or "—"), `email`, `site`, department name via `department` relation (or "—"), `startDate` (formatted `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' })`), laptop tag from `EmployeeAsset` where `assetType: LAPTOP` (first one, as `AssetTag` component, or "—"), phone tag (`assetType: PHONE`, or "—"), tablet tag (`assetType: TABLET`, or "—") — ordered by `lastName` ascending then `firstName` ascending

**Given** the employee list is loading,
**When** data is fetching,
**Then** skeleton rows render — no blank content flash

**Given** a Technician clicks an employee row,
**When** the `EmployeeDetailSheet` (Sheet) opens,
**Then** it shows: full name (`firstName lastName`) as the sheet title, title (or "—"), email (as `<a href="mailto:...">` link or "—"), site (or "—"), department name (or "—"), start date (formatted `fr-CA medium`, or "—"), notes (or "—") — AND all assigned assets grouped by type (LAPTOP, PHONE, TABLET, OTHER): each asset shows `AssetTag`, make/model, serial number (or "—"), and `adStatus` / `rmmStatus` / `antivirusStatus` chips read-only

**Given** an Admin or Supervisor clicks "+ Nouvel employé",
**When** the `EmployeeForm` (Sheet) renders,
**Then** it shows fields: first name (required), last name (required), title (optional), email (optional, with email format validation), site (optional), department (dropdown from `department.getActive`, optional), start date (date picker, optional), notes (textarea, optional) — and an asset assignment section where existing `AVAILABLE` or `ASSIGNED` assets can be linked via a searchable dropdown (search calls `asset.search` technicianProcedure with a debounced query); each linked asset requires selecting an `assetType` (LAPTOP / PHONE / TABLET / OTHER)

**Given** the `EmployeeForm` is submitted,
**When** `employee.create` supervisorProcedure runs,
**Then** the `Employee` record is created and any linked assets are saved as `EmployeeAsset` records in the same `$transaction`; a Toast "Employé créé." appears

**Given** an employee is edited,
**When** `employee.update` supervisorProcedure runs,
**Then** the `Employee` record fields update — asset assignments are managed via explicit `employee.addAsset` and `employee.removeAsset` supervisorProcedure calls (add/remove one at a time, not bulk replace); a Toast "Employé mis à jour." appears

**Given** an Admin or Supervisor clicks "Désactiver" on an active employee after `InlineConfirm`,
**When** the deactivation flow runs,
**Then** a second dialog appears: "Que faire avec les équipements assignés ?" with 3 radio options:

1. "Conserver et marquer Disponible" — `Asset.status` → `AVAILABLE`, `Asset.assignedToId` → null, `AssetHistory` entry `action: "UNASSIGNED_DEPARTURE"` for each asset
2. "Conserver et marquer Vacant" — `Asset.status` → `AVAILABLE`, `Asset.assignedToId` → null, `Asset.notes` gets "Vacant — ancien : [firstName lastName]" appended for each asset
3. "Marquer À supprimer" — `Asset.status` → `RETIRED`, `AssetHistory` entry `action: "MARKED_FOR_DELETION"` for each asset

**Given** the Admin or Supervisor confirms the asset action choice,
**When** `employee.deactivate` supervisorProcedure runs with `{ employeeId, assetAction: "AVAILABLE" | "VACANT" | "RETIRE" }`,
**Then** `Employee.isActive` → false, all `EmployeeAsset` records for this employee are deleted, all linked assets are updated per the chosen action — all DB operations are wrapped in a single `$transaction`; an `AuditLog` entry `action: "EMPLOYEE_DEACTIVATED"` is appended with `metadata: { employeeId, assetAction, assetIds }` — a Toast "Employé désactivé." appears

**Given** a Technician views the `EmployeeDetailSheet` for an employee,
**When** the request history section renders,
**Then** all `Request` records where `formResponse` values contain this employee's id (from `AUTOCOMPLETE_EMPLOYEE` block answers) are listed showing: request type, `StatusBadge`, creation date (formatted `fr-CA medium`), and a link to the request detail — if no requests exist, "Aucune demande associée." in `text-slate-400`

**Given** an employee is selected via an `AUTOCOMPLETE_EMPLOYEE` block in a request form,
**When** the block resolves the employee from `UserAccount` (Story 8.4) AND an `Employee` record exists with a matching email or name,
**Then** the request context panel surfacing the employee's assets from `EmployeeAsset` is shown: laptop make/model + serial number, phone make/model, `adStatus` / `rmmStatus` / `antivirusStatus` chips — all read-only, collapsed by default with a "Voir l'équipement" expand toggle
