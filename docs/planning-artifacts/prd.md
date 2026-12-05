---
stepsCompleted:
  [
    "step-01-init",
    "step-02-discovery",
    "step-02b-vision",
    "step-02c-executive-summary",
    "step-03-success",
    "step-04-journeys",
    "step-05-domain",
    "step-06-innovation",
    "step-07-project-type",
    "step-08-scoping",
    "step-09-functional",
    "step-10-nonfunctional",
    "step-11-polish",
  ]
inputDocuments:
  - docs/planning-artifacts/product-brief-provisionflow-2026-03-07.md
workflowType: "prd"
briefCount: 1
researchCount: 0
brainstormingCount: 0
projectDocsCount: 0
classification:
  projectType: saas_b2b
  domain: general
  complexity: medium
  projectContext: greenfield
---

# Product Requirements Document - provisionflow

**Author:** Louis
**Date:** 2026-03-07

## Executive Summary

provisionflow is a web-based workflow and IT asset management platform that eliminates the operational debt of manual employee onboarding and offboarding. IT teams currently manage these transitions through email threads and Google Sheets that nobody keeps current — resulting in incomplete requests, missed tasks, stale inventory, and hours spent chasing information that should already be available. provisionflow replaces this with structured, role-aware workflows and a live IT asset inventory maintained as a byproduct of daily operations, not as a separate administrative burden.

Built first for an internal deployment (4 IT techs, 250 PCs, 44 sites), provisionflow targets SMBs and mid-market organizations (50–500 employees) where the problem is universal but enterprise ITSM tools are too costly and complex. Available as SaaS and on-premise.

**Primary users:** IT technicians (task execution), department managers (needs capture), HR staff (request initiation). **Secondary:** IT managers and directors (purchasing decision, ROI visibility).

### What Makes This Special

provisionflow's differentiation is **purpose-built simplicity**: unlike generic ITSM platforms (ServiceNow, FreshService), it solves one problem end-to-end — structured onboarding/offboarding with integrated IT asset tracking. Three factors make it distinctly valuable:

1. **Role clarity by design:** Each stakeholder sees only their tasks with full context. Managers complete a structured intake instead of getting an email. IT techs open a request with everything already present. HR triggers and monitors without managing follow-up.
2. **Inventory that maintains itself:** Asset and license tracking is a byproduct of the workflow, not a parallel spreadsheet. When a departure is completed, the inventory updates. No quarterly reconciliation cycle.
3. **Validated pain, accessible price point:** Solves a real internal problem in production from day one. Built for teams that can't justify enterprise ITSM licensing — not a stripped-down version of a complex tool, but a complete solution for a specific problem.

## Project Classification

- **Project Type:** SaaS B2B — web platform with role-based access, dashboard, multi-tenant architecture (roadmap), SaaS + on-premise deployment
- **Domain:** Enterprise Workflow / IT Service Management — no regulated domain; standard requirements (security, RBAC, data integrity, performance)
- **Complexity:** Medium — multi-role workflows, real-time state management, inventory lifecycle tracking, notification system
- **Project Context:** Greenfield — new product, no existing system to integrate at MVP stage

## Success Criteria

### User Success

- **IT Technicians:** Request prep time reduced by 15–20 min per onboarding; zero manual follow-up required to gather missing information; all requests accessed with complete context at open time; full inventory visible without cross-referencing external files.
- **Department Managers:** Needs questionnaire completed in < 5 minutes from any device; real-time request progress visible without contacting IT.
- **HR:** New request created in < 3 minutes; automatic notification received on badge access configuration — no manual email required.

### Business Success

- **Phase 1 (0–30 days):** IT team fully onboarded and validating workflows in production; all arrival/departure requests processed via provisionflow (zero email or verbal).
- **Phase 2 (30–60 days):** Full rollout to all roles (HR, managers, IT); existing employee + PC inventory populated into the system.
- **Short term (0–6 months):** Zero active licenses for departed employees; IT asset inventory consistent between provisionflow and third-party tools (RMM, antivirus); 100% of requests traceable.
- **Medium term (6–12 months):** Internal proof of value validated; ≥ 5 qualified external prospects identified (SMBs, lean IT teams, 100–500 PCs, multi-site).
- **Long term (12 months+):** First external clients signed; revenue model operational (license + annual support).

### Measurable Outcomes

| Outcome                 | Measure                                                        | Target                           |
| ----------------------- | -------------------------------------------------------------- | -------------------------------- |
| Request processing time | Minutes from creation to completion                            | 15–20 min reduction vs. baseline |
| Zero manual follow-up   | % requests completed without external contact for missing info | > 80% at 3 months                |
| Inventory consistency   | % of PCs in provisionflow = in RMM + antivirus                | 100% continuous                  |
| Ghost licenses          | Active licenses for departed employees                         | 0                                |
| Internal adoption       | % of arrivals/departures processed via platform                | 100% by day 60                   |

## User Journeys

### Journey 1 — Alex, IT Technician: New Employee Arrival (Happy Path)

**Opening Scene:** It's Monday morning. Alex opens provisionflow and sees a new arrival request created by Julie on Friday — Marie Tremblay, starting Wednesday, assigned to the Marketing department. Everything is already there: Sophie (her manager) has filled in the needs questionnaire over the weekend. Required software, workstation location, printer access, badge number.

**Rising Action:** Alex opens the request. The task list is pre-generated based on the department profile. He works through each task in order — account creation, software install, printer config — marking them complete one by one. The progress bar moves. No spreadsheet open in another tab. No email thread to dig through.

**Climax:** Alex assigns a PC from inventory directly within the request. The asset record updates automatically — the machine goes from "available" to "assigned to Marie Tremblay." The license count for the required software adjusts.

**Resolution:** Alex marks the request complete. Julie receives an automatic notification that onboarding is done. Sophie receives confirmation that Marie's workstation is ready for Wednesday. The inventory reflects the new state with zero manual entry elsewhere.

_Capabilities revealed: task generation, progress tracking, inventory assignment, role-based notifications, completion triggers._

---

### Journey 2 — Alex, IT Technician: Incomplete Request + Missing PC (Edge Case)

**Opening Scene:** Alex opens a new departure request for an employee leaving Friday. The manager hasn't filled in the needs section — no confirmation on which software to deactivate, no hardware return date indicated.

**Rising Action:** The system has already flagged the request as incomplete and sent a daily reminder email to the manager. Alex sees the pending status and the expected completion date set by HR (Thursday EOD, marked **Urgent**). He can see exactly what's missing — one field, one person.

**Climax:** Alex starts processing what he can. When he goes to return the assigned PC to inventory, the serial number doesn't match any existing record. The system flags it: **"PC not found in inventory — regularization required."** A notification is sent to Louis (admin/supervisor) to investigate and regularize the asset record before the departure is marked complete.

**Resolution:** The manager completes the questionnaire Thursday morning (prompted by the second daily reminder). Louis traces the PC discrepancy — it was registered under a different serial. He corrects the record. Alex completes the departure tasks and closes the request. The ghost license for the departed employee is confirmed revoked.

_Capabilities revealed: incomplete request detection, daily reminder emails, due dates, priority levels, missing asset flagging, admin notification, departure blocking until fully resolved._

---

### Journey 3 — Julie, HR: Employee Departure Request

**Opening Scene:** Julie learns on Tuesday that an employee is leaving in two weeks. She opens provisionflow, selects "New Departure Request," enters the employee name, department, and last working day. She sets the priority to **Standard** and confirms.

**Rising Action:** The system automatically routes the request: the employee's manager receives a notification to confirm hardware return and software access; IT receives the task list. Julie doesn't send a single email. She can see the request status in her dashboard.

**Climax:** A week later, Julie needs to confirm the badge access has been deactivated. She doesn't call IT — she opens the request and sees the badge task marked complete with a timestamp.

**Resolution:** On the last working day, the request is fully completed. Julie receives an automatic summary notification. Every step is traceable, timestamped, and auditable.

_Capabilities revealed: departure request creation, priority setting, automatic routing, badge access task tracking, automatic HR notifications._

---

### Journey 4 — Sophie, Department Manager: Needs Questionnaire

**Opening Scene:** Sophie gets a notification on her phone: "A new employee is joining your team — 3 questions to complete before Thursday." She taps the link during her lunch break.

**Rising Action:** The form is short and role-specific — not a generic 30-field spreadsheet. She confirms the required software, the workstation location, and whether the new hire needs VPN access. She sets the expected first-day delivery date.

**Climax:** She submits in under 4 minutes. The IT team receives her input immediately. No back-and-forth needed.

**Resolution:** Three days later, Sophie gets a notification: "Workstation ready for [employee name]." She never sent an email. She never got a call from IT asking for missing information.

_Capabilities revealed: role-scoped questionnaire, deadline setting, manager notifications, mobile-friendly form access._

---

### Journey 5 — Louis, Admin & IT Supervisor: System Configuration + Oversight

**Opening Scene:** provisionflow is being set up for the first time. Louis logs in as main admin. He creates user accounts for the 4 IT techs, the HR contact, and a set of department managers.

**Rising Action:** For each user, he assigns a role and configures section-level access — HR can create requests but can't see the inventory; managers can fill questionnaires and view their requests but not the full dashboard; IT techs have full access to tasks and inventory. One tech is designated as backup admin.

**Climax:** A month in, Louis reviews the dashboard. All active requests are visible at a glance — status, assigned tech, priority, due date. He spots a request flagged as overdue. He reassigns it.

**Resolution:** Louis also uses the supervisor view to run the quarterly inventory check — what used to take hours on a Google Sheet now takes minutes. Every PC is accounted for, assigned to a person, with a status and history.

_Capabilities revealed: user management, role assignment, per-section access control, supervisor dashboard, overdue request management, inventory oversight._

---

### Journey Requirements Summary

| Capability                                          | Journeys |
| --------------------------------------------------- | -------- |
| Role-based task routing & generation                | 1, 2, 3  |
| Progress tracking per task and request              | 1, 2     |
| IT asset assignment linked to requests              | 1, 2     |
| Incomplete request detection + daily email reminder | 2        |
| Due dates and priority levels (Urgent, Standard…)   | 2, 3     |
| Missing asset flagging + admin notification         | 2        |
| Automatic role-triggered notifications              | 1, 3, 4  |
| Role-scoped needs questionnaire                     | 4        |
| User management + per-section access control        | 5        |
| Supervisor/admin dashboard with full oversight      | 5        |
| Departure request stays open until fully resolved   | 2, 3     |

## SaaS B2B Specific Requirements

### Project-Type Overview

provisionflow is a focused SaaS B2B web application targeting SMBs and mid-market organizations. V1 is deployed as a single-tenant instance per client with per-company database isolation. The multi-tenant hosting model evolves in later versions toward a managed offering.

### Technical Architecture Considerations

- **Runtime:** Web application (browser-based), no native app in scope for V1
- **Database model:** One database per company — full data isolation by design, no shared schema across tenants
- **Deployment V1:** Manual provisioning by Louis (instance setup, database initialization, AD configuration if applicable)
- **Dev environment:** Local DB copy of company data on dev machine or dedicated dev server
- **Deployment roadmap:**
  - Option A — Self-hosted: client hosts their own database and infrastructure
  - Option B — Managed: Louis hosts the database, infrastructure costs billed to client
- **Browser targets:** Chrome (primary), Firefox (minimum required)
- **Performance target:** Page load < 2 seconds; no perceptible lag on workflow actions

### Tenant Model

- Each company = one isolated instance with its own database
- No shared data between tenants at any level
- V1: single-tenant deployment only, provisioned manually
- V2+: onboarding automation (self-service setup wizard or automated provisioning)

### RBAC Matrix

| Role               | Requests                 | Inventory | Dashboard | User Mgmt | Admin Config |
| ------------------ | ------------------------ | --------- | --------- | --------- | ------------ |
| Main Admin (Louis) | Full                     | Full      | Full      | Full      | Full         |
| IT Supervisor      | Full                     | Full      | Full      | Read      | —            |
| IT Technician      | Assigned tasks           | Full      | Full      | —         | —            |
| HR                 | Create/view own          | —         | —         | —         | —            |
| Department Manager | View own + questionnaire | —         | —         | —         | —            |

- Per-section access control configurable by main admin (override defaults per user)
- One designated main admin per instance; backup admin role assignable

### Subscription Tiers

- Not defined for V1 — internal deployment only
- To be defined before external commercialization (roadmap: per-employee, per-IT-seat, or flat annual fee)

### Integration List

| Integration              | Version | Type                                                                                                 |
| ------------------------ | ------- | ---------------------------------------------------------------------------------------------------- |
| Email (SMTP)             | V1      | Notifications — new request, task assigned, questionnaire, completion, badge access, daily reminders |
| Active Directory         | V2      | Account provisioning/deprovisioning automation                                                       |
| RMM (e.g. N-able, Ninja) | V2      | Inventory sync, software deployment                                                                  |
| antivirus               | V2      | License management sync                                                                              |
| MetaTracer               | V2      | Asset tracking sync                                                                                  |

### Compliance Requirements

- **RGPD (EU General Data Protection Regulation):** Required for future European commercialization — employee personal data (names, roles, assignments) must comply with data access, retention, and deletion rights
- **Loi 25 (Quebec — Law 25 / Bill 64):** Applies to current internal deployment and Canadian commercialization — governs collection, use, and storage of personal information; requires privacy impact assessments for new systems handling personal data
- **Practical implications for V1:**
  - Employee data stored only as necessary for workflow and inventory purposes
  - Data deletion capability required (employee offboarding = ability to anonymize or delete personal records)
  - No data shared between tenant instances
  - Access logs for sensitive operations (recommended)

### Implementation Considerations

- Auth system must be built first — all other features depend on role resolution
- DB-per-tenant model must be established in architecture before first deployment
- Email integration (SMTP) needed before any notification feature can be tested end-to-end
- Compliance requirements (RGPD/Loi 25) should inform data model design from day one, not retrofitted

## Project Scoping & Phased Development

### MVP Strategy & Philosophy

**MVP Approach:** Problem-solving MVP — replace the broken email/Google Sheets process with a structured, role-aware workflow tool. Success = internal IT team adopts it fully and never goes back to the old process.

**Resource Requirements:** Solo developer (Louis). Scope must be lean enough to ship to internal production within a realistic timeline. Auth system and data model must be built correctly from day one — they cannot be refactored easily later.

### MVP Feature Set (Phase 1 — V1)

**Core User Journeys Supported:**

- Journey 1: IT Technician processes a complete onboarding request
- Journey 2: IT Technician handles incomplete request + missing PC edge case
- Journey 3: HR creates and monitors a departure request
- Journey 4: Department manager completes the needs questionnaire
- Journey 5: Admin configures users, roles, and section access

**Must-Have Capabilities:** See [Functional Requirements](#functional-requirements) (FR1–FR49) for the complete capability contract.

### Post-MVP Features

**Phase 2 — V1.5 (Growth):**

- Sequential Q&A guided questionnaire for managers _(may accelerate to V1 if scope allows)_
- Step-by-step procedures attached to IT tasks

**Phase 3 — V2 (Automation):**

- Active Directory integration (automated account creation/deletion)
- Automated recurring software installations (VPN, antivirus, RMM, MetaTracer)
- Bidirectional sync with third-party tools

**Phase 4 — V3+ (Platform):**

- Full IT support ticketing module
- Mobile app (managers + IT)
- Multi-company B2B module with self-service onboarding
- Subscription/billing management
- Configurable automation per company

### Risk Mitigation Strategy

**Technical Risks:**

- _Auth + RBAC system complexity_ → Build this first, standalone, before any other feature. All other modules depend on it.
- _DB-per-tenant model_ → Establish the data architecture pattern before writing any business logic. Refactoring later is prohibitive.
- _Email deliverability_ → Use a reliable SMTP provider (e.g. Resend, SendGrid) from day one; avoid self-hosted email for notifications.

**Market Risks:**

- _Internal non-adoption_ → Phase 1 rollout (IT only, 30 days) acts as a controlled pilot. If IT doesn't adopt it, the problem isn't solved yet. This gives time to iterate before full rollout.
- _Over-engineering for V1_ → Scope is locked to problem-solving MVP. No features added "just in case."

**Resource Risks:**

- _Solo developer_ → If scope becomes unmanageable, Q&A questionnaire (V1.5) is the first feature to defer. Core workflow + inventory + auth is the irreducible minimum.
- _Time to production_ → Internal deployment has no hard external deadline but a soft 30-day adoption window. Prioritize working software over perfect software.

## Functional Requirements

Capabilities are organized across 8 areas: Authentication & Access Control, Request Management, Task & Workflow Management, IT Asset Inventory, Notification System, Dashboard & Oversight, User & System Administration, and Data & Compliance.

### Authentication & Access Control

- **FR1:** Users can authenticate with username/password credentials
- **FR2:** The system assigns a predefined role to each user (Main Admin, IT Supervisor, IT Technician, HR, Department Manager)
- **FR3:** Main Admin can configure per-section access permissions for each individual user, overriding role defaults
- **FR4:** The system restricts access to features and data based on each user's role and configured permissions
- **FR5:** Main Admin can designate another user as backup admin
- **FR6:** Users can only view requests, tasks, and data relevant to their role

### Request Management

- **FR7:** HR can create an onboarding request for an incoming employee
- **FR8:** HR can create a departure request for a leaving employee
- **FR9:** HR can set a due date and priority level (Urgent, Standard, etc.) on any request
- **FR10:** Department Manager can complete a needs questionnaire for a specific request
- **FR11:** Department Manager can set an expected delivery date within the questionnaire
- **FR12:** The system detects when required questionnaire fields for a request are not yet completed
- **FR13:** The system sends a daily email reminder to the responsible manager for any incomplete request
- **FR14:** A departure request cannot be closed until all associated tasks (hardware return, license deactivation, etc.) are confirmed complete
- **FR15:** HR can view the current status of any request they initiated

### Task & Workflow Management

- **FR16:** The system automatically generates a role-appropriate IT task list when an onboarding or departure request is created
- **FR17:** IT Technician can mark individual tasks as complete within a request
- **FR18:** IT Technician can access all information required to complete a task directly within the request, without consulting external sources
- **FR19:** The system displays a progress indicator at both the task level and the request level
- **FR20:** IT Supervisor can reassign a task or request to another IT team member
- **FR21:** IT Supervisor can view all active requests with status, assigned technician, priority, and due date
- **FR22:** The system flags overdue requests for IT Supervisor attention

### IT Asset Inventory

- **FR23:** IT Technicians and Supervisors can view the complete IT asset inventory
- **FR24:** Each PC record contains the assigned user, current status, and modification history
- **FR25:** IT Technician can assign a PC from inventory to an employee directly within an onboarding request
- **FR26:** IT Technician can unassign a PC from an employee directly within a departure request
- **FR27:** Asset assignment and unassignment automatically update the corresponding inventory record
- **FR28:** IT Technician can track software licenses per employee and per workstation
- **FR29:** The system flags a PC as unresolved and notifies Main Admin when a scanned asset is not found in inventory
- **FR30:** Main Admin can create, edit, and delete asset records in inventory
- **FR31:** IT Supervisor can filter the inventory by status, assigned user, and site

### Notification System

- **FR32:** The system sends email notifications to each role when a relevant event occurs (new request, task assigned, questionnaire to complete, request completed, badge access configured)
- **FR33:** The system sends a daily reminder email to managers who have not completed a required questionnaire before the due date
- **FR34:** HR receives an automatic notification when the badge access task is marked complete
- **FR35:** Main Admin receives a notification when a PC is flagged as not found in inventory
- **FR36:** IT Technicians receive a notification when a new request is assigned to their team

### Dashboard & Oversight

- **FR37:** IT Supervisor and Main Admin can view a centralized dashboard of all active requests (onboarding + departures)
- **FR38:** The dashboard displays each request's status, assigned technician, priority, due date, and completion percentage
- **FR39:** IT Supervisor and Main Admin can access the full asset inventory from the same workspace as the dashboard
- **FR40:** HR can view the current status of requests they initiated without contacting IT
- **FR41:** Department Manager can view the current status of requests related to their team

### User & System Administration

- **FR42:** Main Admin can create, edit, and deactivate user accounts
- **FR43:** Main Admin can assign and modify roles for any user
- **FR44:** Main Admin can configure per-section access permissions per user
- **FR45:** Main Admin can view and manage all user accounts within the instance

### Data & Compliance

- **FR46:** Main Admin can delete or anonymize personal data for a specific employee record
- **FR47:** The system stores only the employee data fields required to execute and track requests and asset assignments (name, role, department, assigned assets, last working day for departures)
- **FR48:** The system maintains access logs for sensitive operations (user management, data deletion, asset regularization)
- **FR49:** Data from one company instance is never accessible from another company instance

### Growth Features (Post-MVP)

- **FR50:** _(Growth — V1.5)_ Department Manager completes needs intake via a sequential guided Q&A form (one question at a time) rather than a full form

## Non-Functional Requirements

### Performance

- **NFR1:** All page loads complete within 2 seconds under normal usage conditions (Chrome and Firefox)
- **NFR2:** Workflow actions (task completion, request creation, asset assignment) respond within 1 second
- **NFR3:** Dashboard and inventory views load within 2 seconds for datasets up to 500 active requests and 1,000 asset records

### Security

- **NFR4:** All data in transit is encrypted using TLS 1.2 or higher
- **NFR5:** All data at rest is encrypted at the database level
- **NFR6:** User sessions expire after a configurable inactivity timeout (default: 30 minutes; adjustable by Main Admin)
- **NFR7:** Passwords are stored using a secure one-way hashing algorithm (e.g. bcrypt)
- **NFR8:** Each company's data is stored in an isolated database — no cross-tenant data access is possible at any layer
- **NFR9:** The system maintains tamper-evident audit logs for sensitive operations (user management, data deletion, asset regularization)

### Scalability

- **NFR10:** Each company instance supports up to 500 employee records and 1,000 asset records without performance degradation
- **NFR11:** The architecture supports provisioning new company instances without changes to the application codebase

### Accessibility

- **NFR12:** The application meets WCAG 2.1 Level AA for keyboard navigation and color contrast (minimum baseline for B2B internal tooling)

### Integration

- **NFR13:** Email notifications are delivered within 5 minutes of the triggering event under normal operating conditions
- **NFR14:** The email system supports standard SMTP configuration (host, port, authentication credentials) — no proprietary provider lock-in
