---
stepsCompleted: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]
inputDocuments:
  - docs/planning-artifacts/product-brief-provisionflow-2026-03-07.md
  - docs/planning-artifacts/prd.md
  - docs/planning-artifacts/prd-validation-report.md
---

# UX Design Specification provisionflow

**Author:** Louis
**Date:** 2026-03-07

---

<!-- UX design content will be appended sequentially through collaborative workflow steps -->

## Executive Summary

### Project Vision

provisionflow replaces fragmented email/Google Sheets-based onboarding and offboarding with a structured, role-aware workflow platform and integrated IT asset inventory. Built first for an internal deployment (4 IT techs, 250 PCs, 44 sites), it targets SMBs and mid-market organizations (50–500 employees) where the problem is universal but enterprise ITSM tools are too costly and complex. Available as SaaS and on-premise.

### Target Users

Five distinct roles with deeply different UX needs:

- **IT Technician (Alex):** Primary task executor. Needs complete, pre-organized request context at open time — no chasing information. Execution-focused, desktop-primary.
- **Department Manager (Sophie):** Needs capture role. Wants a fast, targeted questionnaire from any device — not a generic form. Low-frequency, mobile-friendly touchpoint.
- **HR (Julie):** Request initiator. Needs a sub-3-minute request creation flow and automatic notifications. Minimal ongoing interaction required.
- **IT Supervisor / Admin (Louis):** System configurator and oversight. Needs a full dashboard view of all active requests, overdue flags, inventory oversight, and user management.
- **Director (Marie):** Purchase decision maker. Needs visible ROI, ease of adoption, low admin overhead.

### Key Design Challenges

1. **Multi-role contextual separation:** Five roles with radically different needs must each experience a tailored, scoped interface — showing only what is relevant to them without overwhelming shared information.
2. **Role-first information architecture:** The information hierarchy must be built role-first: techs see tasks, managers see questionnaires, HR sees their requests. Generic views are the anti-pattern to avoid.
3. **Form vs. guided experience:** The department manager flow must break from the "generic spreadsheet" pattern of today — the UX must feel like a targeted conversation, not a form.
4. **Progress visibility without noise:** Each role needs actionable status — not raw data — to know where a request stands without contacting anyone.

### Design Opportunities

1. **Role-scoped home screens as a differentiator:** A personalized, context-aware home for each role is the first "aha!" moment — opening the app and seeing exactly what requires attention, nothing more.
2. **Manager questionnaire as signature experience:** A short, mobile-first Q&A flow (completable in < 5 minutes) is the most demonstrable differentiator in B2B sales demos.
3. **Progress narrative over status labels:** Rather than raw status fields, surface progress as a human-readable narrative per role ("2 tasks remaining before Marie's workstation is ready").

## Core User Experience

### Defining Experience

The core of provisionflow is the IT technician opening a request and completing it without friction — all information pre-populated, organized in execution order, with no need to consult external sources. This is the most frequent action in the system and the one whose failure would undermine the entire product value proposition. If a tech opens a request and finds missing information, provisionflow is no better than the current Google Sheet.

### Platform Strategy

- **Primary platform:** Web application, browser-based (Chrome primary, Firefox minimum) — no native app in V1 scope.
- **Desktop-primary:** IT technicians and administrators work in structured, multi-task contexts that benefit from desktop screen real estate.
- **Mobile-friendly required:** Department managers must be able to complete the needs questionnaire from a phone notification link with zero friction — no complex login, no navigation, just respond and submit.
- **HR:** Desktop for initial request creation; mobile-capable for receiving and acting on status notifications.

### Effortless Interactions

- **Opening a request:** All required information is pre-populated and organized in execution order — no chasing, no cross-referencing external sources.
- **Task completion:** Single-click mark-complete with immediate visual feedback; progress indicator updates in real time.
- **Manager questionnaire:** Notification link → focused form → submit in under 5 minutes — no navigation required, accessible without a full desktop login flow.
- **Asset assignment:** PC assigned to an employee directly within the request — no context switch to a separate inventory screen required.
- **HR request creation:** Structured, minimal guided form completable in under 3 minutes.

### Critical Success Moments

1. **Alex's first "aha!":** Opening his first provisionflow request and finding the employee name, department, required software, workstation location, and VPN access — all present, organized in execution order. Zero emails needed. This moment determines IT adoption.
2. **Sophie's first "aha!":** Receiving a targeted notification, clicking through, answering 3 questions in under 5 minutes from her phone, submitting — and never being contacted again for missing information.
3. **Julie's badge confirmation:** Opening the request and seeing the badge access task marked complete with a timestamp — without making a single phone call.
4. **Admin dashboard clarity:** Louis opens the app and immediately sees an overdue request flagged. He reassigns it in 2 clicks. No late discovery, no surprise.

### Experience Principles

1. **Role-first, always:** Every screen, every piece of information, every action is filtered through the user's role. No generic views. Each user sees exactly what they need to act — nothing more.
2. **Context at open time:** All information required to complete an action must be present when the user arrives at that action — never discovered as missing mid-flow.
3. **Effortless low-frequency touchpoints:** The roles that interact least often (managers, HR) must have the simplest, most frictionless flows — because they have the least tolerance for learning curve.
4. **Visible progress, no noise:** Progress indicators surface actionable status, not raw data. The goal is confidence ("on track") or urgency ("action needed") — not information overload.

## Desired Emotional Response

### Primary Emotional Goals

- **IT Technician (Alex) — Relief + Confidence:** The core frustration is uncertainty: "do I have everything I need?" provisionflow must eliminate this at request open time. Target emotion: "I can start right now."
- **Department Manager (Sophie) — Ease + Reassurance:** Low-frequency, low-tolerance-for-effort interaction. Must feel guided, not overwhelmed. Target emotion: "That was quick, and I know it's done."
- **HR (Julie) — Control + Serenity:** She initiates and lets the system route. Must have certainty nothing falls through. Target emotion: "I don't have to chase anyone anymore."
- **Admin / IT Supervisor (Louis) — Clarity + Mastery:** Full picture, zero surprise. Target emotion: "I see everything, I act fast."

### Emotional Journey Mapping

| Moment                                  | Target Emotion                                                    |
| --------------------------------------- | ----------------------------------------------------------------- |
| First login                             | Immediate clarity — "I understand what I need to do"              |
| First core action (open/create request) | Confidence — "everything is here, I can move forward"             |
| Task or questionnaire completion        | Accomplishment — visible feedback, concrete progress              |
| Error or incomplete request             | Calm awareness — "I know exactly what's missing and who must act" |
| Returning to the app                    | Reliability — "the app always reflects reality"                   |

### Micro-Emotions

- **Confidence vs. Confusion:** Always surface the next expected action — no ambiguity about what to do next.
- **Accomplishment vs. Frustration:** Task completion feedback must be immediate and satisfying — visual progress updates in real time.
- **Calm vs. Anxiety:** Role-scoped views eliminate noise; users only see what concerns them, reducing cognitive load.
- **Reliability vs. Skepticism:** Visible timestamps, audit trail, and status history prove the system has acted — building trust over time.

### Design Implications

- **Relief → Pre-populated context:** Request views must arrive fully loaded — no "loading" states on critical information, no empty fields that signal missing data.
- **Confidence → Clear completion feedback:** Checkmarks, progress bars, and state transitions must be unambiguous and immediate.
- **Ease → Minimal step counts:** Manager and HR flows must minimize screen count and decision points — guided, linear, with no dead ends.
- **Calm → Role-scoped information architecture:** No cross-role data visible by default; notifications targeted, not broadcast.
- **Reliability → Explicit state visibility:** Every action has a confirmed state (pending, in progress, complete, blocked) visible to the relevant role at all times.

### Emotional Design Principles

1. **Eliminate uncertainty before the user notices it:** Pre-populate, pre-route, pre-notify — users should never discover that something is missing mid-flow.
2. **Make completion feel earned:** Every task check, every form submission, every request closure should carry visible, satisfying feedback — small moments of accomplishment compound into trust in the system.
3. **Calm through scoping, not simplification:** Don't remove complexity — hide it from the roles that don't need it. The app can be powerful and still feel calm to each individual user.
4. **Reliability is an emotion:** Consistent timestamps, audit trails, and status accuracy are not just technical requirements — they are the foundation of the emotional experience for every role.

## UX Pattern Analysis & Inspiration

### Inspiring Products Analysis

**Excel / Google Sheets — The replaced tool:**
Users are cognitively anchored to tabular views: rows, columns, status visible at a glance.
This is the mental model provisionflow inherits. Strengths to preserve: information density,
list scanability. Failures to fix: no role scoping, no guided flow, everything visible to
everyone, no integrated workflow.

**outil RMM — Daily tool for IT technicians:**
Dense, alert-driven dashboard with real-time device status, inventory panels, and color-coded
state indicators. IT techs are accustomed to informationally dense interfaces with visual
status signals. Pattern to extract: the "asset with status + modification history" view,
colored status badges, and the device → detail drill-down hierarchy.

**MantisBT — Functional issue tracker:**
Simple, list-based ticket management with priority, status, and assignee visible directly in
the list. No overload, direct navigation. Close to what provisionflow needs for its request
list view. Inspires: compact request list with at-a-glance status, compact detail views.

**ServiceNow — Anti-reference:**
Labyrinthine navigation, overwhelming forms, enterprise complexity imposed on simple use
cases. Cited explicitly as a product users hate.

**Visual direction — Dark + blue (Windsurf IDE aesthetic):**
Dark background theme with blue accent palette. Clean, modern, not corporate grey.
Closest reference: Linear.app — dark UI, blue accents, minimal chrome, strong typographic
hierarchy. Targets the aesthetic familiarity of developer/IT tools while remaining accessible
to non-technical roles.

### Transferable UX Patterns

**Navigation Patterns:**

- **List → Detail drill-down** (outil RMM, MantisBT): Request list with status badges →
  click to open full request detail. Familiar to IT users, no learning curve.
- **Sidebar navigation with role-scoped sections** (Linear): Persistent left sidebar showing
  only the sections relevant to the logged-in role. Reduces cognitive load on first load.

**Interaction Patterns:**

- **Inline task completion** (Linear): Mark tasks complete directly in the list without
  opening a separate screen. Single interaction, immediate visual feedback.
- **Status badge system** (outil RMM, MantisBT): Color-coded status visible in all list views
  (pending / in progress / complete / urgent / blocked). Scannable without reading.
- **Tabular inventory view** (Excel mental model + outil RMM): IT users expect asset inventory
  as a sortable, filterable table — familiar pattern, low friction adoption.

**Visual Patterns:**

- **Dark theme with blue accents** (Windsurf, Linear): Reduces eye strain for IT techs on
  long sessions; communicates "professional tool" to IT and admin roles.
- **Strong typographic hierarchy** (Linear): Large, clear headers for request names; smaller
  supporting metadata. Scannable at a glance without reading every word.
- **Minimal chrome** (Linear): UI elements recede so content leads. No decorative borders,
  no card shadows competing for attention.

### Anti-Patterns to Avoid

- **The ServiceNow effect:** Multi-level navigation, sub-menus within sub-menus, settings
  buried 4 levels deep. Every action in provisionflow must be reachable in ≤ 2 clicks from
  the role's home screen.
- **The Google Sheet trap:** Showing all fields to all roles. Every view must be filtered to
  the role's actual needs — no "scroll past the irrelevant parts" experience.
- **Generic form walls:** Long, sequential forms with no guidance or progress indication.
  Especially damaging for the manager questionnaire flow — must feel like a conversation,
  not a spreadsheet.
- **Ambiguous status labels:** Text-only status without visual reinforcement are missed in
  dense lists. Always pair status text with color and/or icon.
- **Notification spam:** Sending all events to all roles destroys trust in notifications.
  Only send role-relevant, actionable notifications.

### Design Inspiration Strategy

**Adopt:**

- List → detail navigation pattern (MantisBT + outil RMM) — directly maps to request and
  inventory browsing flows.
- Color-coded status badge system (outil RMM) — zero learning curve for IT techs.
- Dark + blue visual theme (Windsurf/Linear aesthetic) — aligns with user environment and
  emotional goal of "professional mastery."
- Inline task completion (Linear) — core IT technician interaction must be effortless.

**Adapt:**

- Tabular list view (Excel mental model) — preserve the familiar grid structure for
  inventory and request lists, but add role-scoping, filtering, and status indicators that
  spreadsheets lack.
- MantisBT request list density — simplify further for non-IT roles; managers and HR need
  less density, more clarity.

**Avoid:**

- ServiceNow navigation depth and form complexity — any feature requiring more than 2 clicks
  to reach from the role home screen should be redesigned.
- Generic multi-role views — no screen shows data outside the user's role scope by default.

## Design System Foundation

### Design System Choice

**Selected:** shadcn/ui + Tailwind CSS

shadcn/ui is a component library built on Radix UI primitives, styled with Tailwind CSS.
Components are copied into the project (not imported from a package), giving full control
over every element. Paired with a dark theme and blue accent tokens, this system produces
the Linear/Windsurf aesthetic defined in the inspiration analysis.

### Rationale for Selection

- **Solo developer velocity:** shadcn/ui components (tables, badges, forms, sidebars,
  dialogs) cover 95% of V1 UI needs out of the box — no time spent building primitives.
- **Dark + blue aesthetic alignment:** Native dark mode support and Tailwind token system
  map directly to the target visual direction (Windsurf/Linear aesthetic) with minimal
  customization effort.
- **Full ownership:** Components live in the codebase, not behind a version-locked package —
  no breaking upgrades, no design constraints imposed by the library.
- **Accessibility baseline:** Radix UI primitives provide keyboard navigation and ARIA
  compliance, satisfying NFR12 (WCAG 2.1 AA) without custom implementation.
- **B2B tool ecosystem fit:** shadcn/ui is the de facto standard for exactly this category
  of product (data-dense, role-based, professional B2B web app).

### Implementation Approach

- **Design tokens:** Define a custom Tailwind theme with a dark background scale
  (slate-900 base), blue accent palette (blue-500/600 primary), and semantic color tokens
  for status states (success/warning/error/info).
- **Component strategy:** Use shadcn/ui components as the base layer; override only where
  provisionflow-specific patterns diverge (e.g., status badge variants, inline task
  completion interactions).
- **Dark mode:** Default to dark theme for V1 (IT tool context); light mode optional in
  future iterations.

### Customization Strategy

- **Status badge palette:** Extend default shadcn/ui Badge variants to cover provisionflow
  states: pending (slate), in-progress (blue), complete (green), urgent (red), blocked
  (orange).
- **Typography scale:** Use Inter or Geist (consistent with Linear aesthetic) — large
  request/employee names, smaller metadata, monospace for asset serials/IDs.
- **Sidebar navigation:** Implement role-scoped persistent left sidebar using shadcn/ui
  Sheet/NavigationMenu primitives — sections visible per role only.
- **Data tables:** Use shadcn/ui Table with TanStack Table for sortable, filterable
  inventory and request list views — familiar tabular pattern for IT users.

## Defining Experience

### The Defining Interaction

> "Open a request — everything is already there."

An IT technician clicks an onboarding request. They see: employee name, department,
required software, workstation location, VPN access, expected delivery date — all assembled
by the system from HR's request creation and the manager's questionnaire responses. They
work through the task list top to bottom, marking each complete. They close the request.
Zero emails sent, zero phone calls made, zero spreadsheet open in another tab.

If provisionflow gets this single interaction right, adoption follows automatically.

### User Mental Model

- **Current model:** email → chase missing info → Google Sheet → track progress mentally
- **Inherited reference:** issue tracker (MantisBT-like) — list of items with status,
  assignee, priority — but pre-filled and scoped to the tech's exact needs
- **Expected flow:** open → see what to do → do it → mark done → next
- **Key insight:** IT techs are comfortable with dense, list-based interfaces (outil RMM,
  spreadsheets). The challenge is not teaching a new pattern — it's removing the friction
  that exists within a familiar one.

### Success Criteria

- Request detail view loads in < 2 seconds with all fields populated (no "loading" state
  on critical information)
- Task list is pre-ordered in logical execution sequence (account creation → software →
  hardware → peripherals → badge)
- Each task completion registers immediately with visual feedback — no page reload required
- Progress indicator updates after each task completion
- All information needed to complete every task is visible within the request view —
  zero navigation outside the request required
- Closing a completed request triggers all role-appropriate notifications automatically —
  no manual follow-up action by the tech

### Novel UX Patterns

**Established patterns used:**

- Checkbox task list with completion state (Linear, MantisBT)
- Color-coded status badges (outil RMM)
- Progress bar showing request completion percentage

**The novel element — contextual pre-assembly:**
The key innovation is not the task list itself — it is that the task list arrives fully
populated. In existing tools, the technician must first gather context before executing.
In provisionflow, the system assembles context from three sources (HR input, manager
questionnaire, employee profile) before the tech ever opens the request. This inverts
the workflow without requiring any new interaction pattern to learn — the absence of
friction is invisible until users experience its opposite.

### Experience Mechanics

**1. Initiation:**

- Entry via email notification link (direct deep link to request) or dashboard request
  list → click request name row
- No intermediate screens between list and detail view

**2. Interaction:**

- Request detail layout: employee info summary panel (top bar) + ordered task list
  (main content area) + asset assignment panel (inline, within relevant task)
- Per task: read task label + context, execute the real-world action, click
  "Mark complete" — single click, no confirmation dialog for standard tasks
- Asset assignment: search/select PC from inventory inline within the assignment task —
  no navigation to inventory screen

**3. Confirmation Rules:**

- **Standard tasks (mark complete, update status):** No confirmation dialog — immediate
  feedback via visual state change only. Speed is the priority.
- **Critical / destructive actions (unassign PC, revoke software access, delete a record,
  close a departure request):** Lightweight confirmation required — a single inline prompt
  ("Unassign PC-00142 from Marie Tremblay? This will update the inventory. Confirm / Cancel")
  rather than a modal dialog. Prevents accidental irreversible changes without adding
  friction to the standard flow.

**4. Feedback:**

- Task row: checkbox fills instantly, task label dims, row visually recedes
- Progress bar: increments smoothly after each completion
- Completion count: "X of Y tasks complete" updates in real time
- Critical action confirmation: inline prompt, not a blocking modal

**5. Completion:**

- When all tasks are marked complete: "Close Request" primary CTA appears (was previously
  disabled/absent)
- Click → lightweight confirmation (critical action) → request status updates to
  "Completed" → automatic notifications dispatched to all relevant roles
- Tech returns to dashboard with closed request removed from active list

## Visual Design Foundation

### Color System

Base palette: dark theme with blue accent (Windsurf/Linear aesthetic).
Implemented via Tailwind CSS custom theme tokens.

| Role               | Token                   | Tailwind Value | Usage                               |
| ------------------ | ----------------------- | -------------- | ----------------------------------- |
| Background base    | `bg-background`         | `slate-950`    | Page body                           |
| Elevated surface   | `bg-card`               | `slate-900`    | Cards, sidebars, panels             |
| Borders            | `border`                | `slate-800`    | Separators, outlines                |
| Primary text       | `text-foreground`       | `slate-50`     | Body text                           |
| Secondary text     | `text-muted-foreground` | `slate-400`    | Metadata, labels                    |
| Primary accent     | `primary`               | `blue-500`     | CTAs, links, progress bars          |
| Primary hover      | —                       | `blue-400`     | Hover states                        |
| Success            | `success`               | `emerald-500`  | Complete tasks, closed requests     |
| Destructive        | `destructive`           | `red-500`      | Urgent, errors, destructive actions |
| Warning            | `warning`               | `amber-500`    | Blocked, overdue                    |
| Info / In-progress | `info`                  | `blue-500`     | Active/in-progress states           |
| Neutral / Pending  | `muted`                 | `slate-600`    | Not started, pending                |

**Status badge color mapping:**

- Pending → `slate-600` background, `slate-300` text
- In Progress → `blue-500/20` background, `blue-400` text
- Complete → `emerald-500/20` background, `emerald-400` text
- Urgent → `red-500/20` background, `red-400` text
- Blocked → `amber-500/20` background, `amber-400` text

### Typography System

**Font:** Inter (primary) or Geist — both consistent with the Linear/developer-tool
aesthetic. Inter preferred for broader OS rendering compatibility.

| Level                      | Class                           | Usage                                   |
| -------------------------- | ------------------------------- | --------------------------------------- |
| Page title / Employee name | `text-2xl font-semibold`        | Primary heading per view                |
| Section heading            | `text-base font-semibold`       | Card headers, panel titles              |
| Task label / Body          | `text-sm font-medium`           | Task names, table cell content          |
| Metadata / Label           | `text-xs text-muted-foreground` | Timestamps, role badges, secondary info |
| Monospace                  | `font-mono text-xs`             | Asset serial numbers, system IDs        |

**Readability rules:**

- Minimum body text size: 14px (`text-sm`) — never smaller for actionable content
- Line height: `leading-relaxed` for multi-line content, `leading-none` for compact labels
- No fully uppercase labels — use sentence case throughout

### Spacing & Layout Foundation

**Base unit:** 8px (Tailwind spacing scale — `gap-2` = 8px, `gap-4` = 16px, `gap-6` = 24px)

**Density target:** High information density appropriate for IT power users on desktop,
with clear visual hierarchy to prevent cognitive overload. Not as compressed as a
spreadsheet; not as airy as a marketing interface.

**Component spacing:**

- Table row padding: `py-2 px-4` — compact but readable
- Card internal padding: `p-4` or `p-6` depending on content weight
- Section gaps: `gap-6` (24px) between major content blocks
- Inline metadata gap: `gap-2` (8px) between icon + label pairs

**Layout structure:**

- Persistent left sidebar: `w-64` (256px), `bg-slate-900`, role-scoped navigation
- Main content area: `bg-slate-950`, `max-w-5xl` centered for detail views,
  full-width for list/dashboard views
- Top bar: `h-14`, app name + user role indicator + logout — minimal, always visible

### Accessibility Considerations

- **Contrast:** All text/background combinations targeting WCAG 2.1 AA minimum
  (4.5:1 for body text, 3:1 for large text and UI components)
- **Status colors:** Never rely on color alone — always pair with a label or icon
  (e.g., status badge = color + text label)
- **Focus states:** Tailwind `ring-2 ring-blue-500` focus ring on all interactive
  elements — visible keyboard navigation path
- **Font sizes:** Minimum 14px (`text-sm`) for all actionable/readable content
- **Touch targets:** Minimum 44×44px for all interactive elements (ensures mobile
  usability for manager questionnaire flow)

## Design Direction Decision

### Design Directions Explored

Four directions were evaluated via an interactive HTML prototype
(`docs/planning-artifacts/ux-design-directions.html`):

- **D1 · Compact Command** — Dense table layout, full labeled sidebar, outil RMM-inspired
  information density
- **D2 · Linear Clean** — Card-based request list, generous whitespace, Linear aesthetic,
  larger typography
- **D3 · Split Workspace** — Master/detail panels side-by-side, no navigation between
  list and detail view
- **D4 · Dashboard First** — Metrics home page (stats widgets), drill-down to request
  lists, management-oriented entry point

### Chosen Direction

**D3+D4 Hybrid — Split Workspace with Dashboard Home**

Two distinct pages accessible via an icon-only sidebar (expands to show labels on hover):

1. **Dashboard page** — metrics overview (open requests, overdue, assets available,
   completions this month) + my active requests + recent activity feed
2. **Requests page** — split workspace: fixed 330px list panel + flex detail panel,
   both visible simultaneously without navigation

### Design Rationale

- **Split workspace** keeps list context visible while the tech works on a request —
  no context loss, no back-and-forth navigation
- **Dashboard home** serves the management and overview need (managers, admins) and
  gives IT techs quick situational awareness at login
- **Icon-only sidebar with hover-expand** maximises horizontal space for content;
  labels appear on hover for discoverability without permanent chrome cost
- **Overdue always first** in the list + strong red accent (`border: 2px solid #dc2626`,
  `background: #1a0505`, solid red badge) ensures critical items are never missed
- **Filter panel** (department, technician, date, status) triggered by a single button
  click — keeps the list header compact while enabling full filtering power

### Implementation Approach

- Sidebar: `#c-sidebar` CSS with `width: 48px` → `width: 162px` on `:hover` + `transition: width .2s ease`; icon items use `.c-navitem` with `.c-navlabel` that fades in on hover
- List panel: `width: 330px` fixed, contains search input + filter button (toggle panel)
  - sorted request list (overdue → in-progress → questionnaire → complete/dimmed)
- Detail panel: `flex: 1`, contains task list + compact context sidebar (`width: 185px`)
- Filter dropdown: absolute-positioned panel, closed on outside click, contains
  4 select fields (Département, Technicien, Date, Statut) + Appliquer button
- Sort logic: overdue items always at top with distinct red styling; complete items
  dimmed (`opacity: 0.55`) at bottom

## User Journey Flows

### Journey 1 — IT Tech : Exécuter une demande d'onboarding

Alex reçoit une demande assignée, travaille dessus tâche par tâche depuis la vue split, puis clôture la demande.

```mermaid
flowchart TD
    A([Connexion]) --> B[Dashboard — indicateur overdue visible]
    B --> C{Overdue ?}
    C -->|Oui| D[Click sur demande overdue dans la liste]
    C -->|Non| E[Click sur demande active]
    D --> F[Vue split : détail de la demande s'ouvre à droite]
    E --> F
    F --> G[Consulte liste de tâches + panneau contexte]
    G --> H[Coche une tâche comme complète]
    H --> I{Toutes les tâches faites ?}
    I -->|Non| H
    I -->|Oui| J[Bouton Clôturer demande s'active]
    J --> K[Click Clôturer demande]
    K --> L[Confirmation légère inline — Clôturer cette demande ?]
    L -->|Confirmer| M[Statut → Complète · Notifications envoyées]
    L -->|Annuler| K
    M --> N[Demande retirée de la liste active]
    N --> B
```

### Journey 2 — RH : Créer une nouvelle demande

Julie initie une demande d'onboarding pour un nouvel employé, déclenche le questionnaire manager.

```mermaid
flowchart TD
    A([RH se connecte]) --> B[Dashboard]
    B --> C[Click + Nouvelle demande]
    C --> D[Formulaire : nom, département, site, date d'arrivée]
    D --> E[Sélection : Onboarding / Offboarding]
    E --> F[Assigner un technicien — optionnel]
    F --> G[Soumettre la demande]
    G --> H{Questionnaire manager requis ?}
    H -->|Oui| I[Email envoyé au manager]
    H -->|Non| J[Demande créée — en attente tech]
    I --> J
    J --> K[RH retourne au dashboard]
    K --> L[Nouvelle demande visible — statut Questionnaire pending]
```

### Journey 3 — Manager : Répondre au questionnaire IT

François reçoit un email de notification et remplit les besoins logiciels, accès et matériel de son futur employé.

```mermaid
flowchart TD
    A([Manager reçoit email de notification]) --> B[Clique le lien dans l'email]
    B --> C[Formulaire questionnaire IT s'ouvre]
    C --> D[Sélectionne les logiciels requis]
    D --> E[Sélectionne le niveau d'accès / groupes]
    E --> F[Indique le bureau et le site]
    F --> G[Liste les périphériques nécessaires]
    G --> H[Révise et soumet]
    H --> I[Confirmation : Questionnaire soumis]
    I --> J[Tech notifié — tâches débloquées]
    J --> K[Statut de la demande : In Progress]
```

### Journey 4 — IT Tech : Exécuter un offboarding

Révocation des accès et récupération des actifs avec confirmations légères sur les actions critiques.

```mermaid
flowchart TD
    A([Tech ouvre la demande d'offboarding]) --> B[Consulte la liste de tâches]
    B --> C[Révoquer le compte AD]
    C --> D[Confirmation : Révoquer l'accès de l'employé ?]
    D -->|Confirmer| E[Tâche complète]
    D -->|Annuler| C
    E --> F[Désactiver email Microsoft 365]
    F --> G[Tâche complète]
    G --> H[Récupérer le poste de travail]
    H --> I[Confirmation : Désassigner PC-00142 ?]
    I -->|Confirmer| J[Actif → Disponible · Tâche complète]
    I -->|Annuler| H
    J --> K[Retirer licences logicielles]
    K --> L[Révoquer accès VPN]
    L --> M{Toutes les tâches faites ?}
    M -->|Non| N[Continuer les tâches restantes]
    N --> M
    M -->|Oui| O[Bouton Clôturer s'active]
    O --> P[Confirmation · Clôturer]
    P --> Q[Demande Complète · Actifs libérés pour réaffectation]
```

### Journey Patterns

- **Entrée unique** : toujours depuis le Dashboard ou un lien de notification email
- **Confirmation légère** (inline, non-bloquante) uniquement pour les actions destructives :
  révoquer un accès, désassigner un actif, clôturer une demande
- **Progression visible** : barre de progression + compteur `X/Y tâches` mis à jour en
  temps réel à chaque action
- **Déblocage conditionnel** : le bouton Clôturer n'est activé qu'une fois toutes les
  tâches cochées — prévient les clôtures accidentelles de demandes incomplètes

### Flow Optimization Principles

- **Minimiser les navigations** : la vue split permet de travailler sur une demande sans
  quitter la liste — zéro changement de page pour le flux principal
- **Charge cognitive réduite** : une seule action possible à chaque étape (cocher / confirmer
  / clore) — pas de décisions ambiguës
- **Feedback immédiat** : chaque coche met à jour barre de progression + compteur
  instantanément
- **Récupération d'erreur** : toutes les confirmations critiques ont un bouton Annuler
  clair — aucune action irréversible sans étape de validation
- **Notifications automatisées** : à la clôture d'une demande, toutes les parties
  concernées (RH, manager, tech) reçoivent une confirmation sans action manuelle

## Component Strategy

### Design System Components (shadcn/ui)

Composants shadcn/ui utilisables sans modification :
`Button` `Badge` `Input` `Select` `Checkbox` `Progress` `Card` `Table` `Popover`
`Tooltip` `Toast` `Avatar` `Separator` `Tabs` `Dialog` `DropdownMenu` `Command` `Sheet`

### Gap Analysis

| Besoin (journeys)                             | Couverture shadcn/ui |
| --------------------------------------------- | -------------------- |
| Navigation sidebar expansible au hover        | ❌ Custom            |
| Item de demande dans la liste (card compacte) | ❌ Custom            |
| Ligne de tâche avec checkbox + meta + action  | ❌ Custom            |
| Badge de statut avec 5 variantes sémantiques  | ⚠️ Étendre Badge     |
| Confirmation légère inline (non-modale)       | ⚠️ Étendre Popover   |
| Header demande : progress bar + compteur      | ❌ Custom            |
| Carte stat dashboard (métrique + tendance)    | ⚠️ Étendre Card      |
| Feed d'activité horodaté                      | ❌ Custom            |
| Panel filtre multi-champs                     | ⚠️ Étendre Popover   |
| Tag d'actif monospace (PC-00142)              | ❌ Custom inline     |

### Custom Components

#### `SidebarNav`

- **Usage :** Navigation principale, icon-only → expand au hover
- **Anatomy :** logo mark · nav items (icon + label) · settings en bas
- **États :** active (bg `#1e3a5f`, label `blue-400`) · inactive (icône `slate-500`) · hover sidebar (expand `162px`, `transition: width .2s ease`)
- **Accessibilité :** `role="navigation"`, `aria-label` sur chaque item, focus ring visible

#### `RequestCard`

- **Usage :** Item dans le panneau liste gauche (330px)
- **Anatomy :** nom employé · type · département · date · barre de progression · `StatusBadge`
- **États :** default · selected (`bg-[#1e3a5f]`, `border-l-2 border-blue-500`) · overdue (`bg-[#1a0505]`, `border-l-3 border-red-600`, badge solid rouge) · complete (opacité 0.55)

#### `TaskRow`

- **Usage :** Chaque tâche dans la vue détail d'une demande
- **Anatomy :** checkbox · label · sous-label metadata · indicateur d'action
- **États :** pending (checkbox vide, texte `slate-50`) · complete (checkbox `emerald-500`, texte barré `slate-500`) · hover (bg `slate-950/25`)
- **Interaction :** click → complete immédiat, progress update ; dernière tâche → active le CTA Clôturer

#### `StatusBadge`

- **Usage :** Statut de demande ou tâche — toujours couleur + texte
- **Variants :** `pending` (slate) · `in-progress` (blue) · `complete` (emerald) · `overdue` (red solide) · `blocked` (amber)
- **Règle d'accessibilité :** jamais couleur seule — libellé texte obligatoire

#### `InlineConfirm`

- **Usage :** Confirmation légère pour actions critiques — non-bloquante, pas de modal
- **Anatomy :** popover adjacent au bouton : message court + `[Confirmer]` + `[Annuler]`
- **Triggers :** désassigner un actif · révoquer un accès · clôturer une demande
- **Base :** shadcn `Popover`

#### `StatCard`

- **Usage :** Cartes métriques du dashboard
- **Anatomy :** label · valeur principale · sous-texte tendance
- **Variant overdue :** `border-2 border-red-600 bg-[#1a0505]` — visuellement distinct de toutes les autres cartes

#### `ActivityFeed`

- **Usage :** Fil d'activité récente sur le dashboard
- **Anatomy :** timestamp (`slate-500`, largeur fixe) · texte d'action · entités (`blue-400`, cliquables)
- **Pattern :** liste de lignes `py-2 px-4 border-b border-slate-900`

#### `AssetTag`

- **Usage :** Identifiants d'actifs (PC-00142, PRN-07-B, SN-XXXXX)
- **Style :** `font-mono text-xs text-blue-400 bg-slate-800 px-1.5 py-0.5 rounded`
- **Interaction future :** click to copy

### Component Implementation Strategy

- Tous les composants custom sont construits avec les tokens Tailwind du thème défini
  en étape 8 — aucune dépendance externe au-delà de shadcn/ui + Tailwind
- Les extensions de composants shadcn (Badge, Card, Popover) utilisent le système de
  `variants` de shadcn pour rester cohérentes avec les primitives Radix UI
- Chaque composant custom expose les mêmes patterns d'accessibilité que shadcn :
  focus ring `ring-2 ring-blue-500`, ARIA labels, navigation clavier

### Implementation Roadmap

**Phase 1 — Flux principal (MVP critique)**
`SidebarNav` · `RequestCard` · `TaskRow` · `StatusBadge` · `InlineConfirm` · `ProgressHeader`

**Phase 2 — Dashboard et filtres**
`StatCard` · `ActivityFeed` · `FilterPanel` (Popover étendu) · `AssetTag`

**Phase 3 — Enrichissements**
`QuestionnaireForm` (manager flow) · intégration `Command` (recherche rapide) ·
animations micro-interaction (complétion de tâche, feedback de clôture)

## UX Consistency Patterns

### Button Hierarchy

| Niveau          | Style Tailwind                                        | Usage                                               | Règle                            |
| --------------- | ----------------------------------------------------- | --------------------------------------------------- | -------------------------------- |
| **Primary**     | `bg-blue-500 text-white hover:bg-blue-400`            | "+ Nouvelle demande", "Confirmer", "Appliquer"      | Max 1 par panneau visible        |
| **Secondary**   | `bg-slate-800 border border-slate-700 text-slate-200` | "Annuler", actions secondaires                      | Adjacent au primary              |
| **Destructive** | `bg-red-600 text-white`                               | Confirmation finale dans `InlineConfirm` uniquement | Jamais standalone                |
| **Ghost**       | `text-slate-400 hover:text-slate-200`                 | Boutons icônes, actions de faible priorité          | En header ou toolbar             |
| **Disabled**    | `opacity-40 cursor-not-allowed`                       | "Clôturer" avant toutes les tâches                  | Toujours avec `title` explicatif |

### Feedback Patterns

- **Toast** (shadcn `Toast`, bottom-right, 3s) — confirmations d'actions réussies : tâche
  cochée, demande clôturée, questionnaire soumis
- **Erreur inline** — sous le champ concerné : `text-red-400 text-xs mt-1` — jamais
  de toast pour les erreurs de formulaire
- **Feedback overdue** — pas de toast — traitement visuel persistant (`RequestCard`
  rouge, `StatCard` overdue) — l'urgence est toujours visible, pas ponctuelle
- **Progression en temps réel** — barre + compteur `X/Y` mis à jour au clic sans
  délai perceptible
- **Disparition animée** — après clôture, la `RequestCard` quitte la liste avec
  `opacity 0 + slide` (200ms)

### Form Patterns

- **Validation** — à la soumission uniquement, pas en temps réel
- **Champs requis** — `*` rouge placé après le label (`Nom *`), jamais avant
- **État loading submit** — bouton Submit remplacé par spinner + "Envoi en cours..."
- **État success** — le formulaire laisse place à un écran de confirmation dans le même
  conteneur — pas de modal supplémentaire
- **Placeholder** — descriptif et court, jamais utilisé comme substitut de label

### Navigation Patterns

- **Sidebar toujours visible** — aucune navigation in-page ne peut la masquer
- **Item actif** — `bg-[#1e3a5f]` + label `text-blue-400` + icône `stroke-blue-400`
- **Pas de breadcrumbs** — la vue split rend la position toujours explicite
- **Pas de bouton "Retour"** — la liste est toujours visible dans le panneau gauche
- **Liens entités** — toute entité cliquable est en `text-blue-400 hover:underline`

### Modal et Overlay Patterns

| Pattern             | Quand utiliser                                                  | Composant base                 |
| ------------------- | --------------------------------------------------------------- | ------------------------------ |
| **`Dialog`**        | Formulaires complexes, alertes système critiques                | shadcn Dialog                  |
| **`InlineConfirm`** | Actions destructives standard : désassigner, révoquer, clôturer | shadcn Popover                 |
| **`Sheet`**         | Édition rapide d'actif ou profil sans quitter la vue            | shadcn Sheet                   |
| **`Tooltip`**       | Aide contextuelle sur icônes et labels tronqués                 | shadcn Tooltip, `delay: 400ms` |

**Règle fondamentale :** jamais plus d'une couche d'overlay active simultanément.

### Empty States

- **Aucune demande** — icône `slate-600` + "Aucune demande en cours" + CTA primary
- **Aucun résultat de filtre** — "Aucun résultat pour ces filtres" + lien "Réinitialiser
  les filtres"
- **Aucun actif disponible** — `AssetTag` grisé + lien vers l'inventaire
- **Règle :** tout empty state doit proposer une action de sortie claire — jamais
  une impasse

### Loading States

- **Liste de demandes** — 3 `RequestCard` skeleton (`bg-slate-800 animate-pulse`)
- **Panneau détail** — skeleton du header + 5 `TaskRow` skeleton
- **Actions inline** — spinner 12px remplaçant l'icône du bouton — pas de spinner
  global de page
- **Pas de flash de contenu** — skeleton affiché dès la navigation

### Search et Filtering

- **Recherche** — filtre en temps réel, debounce 300ms, sur nom employé et département
- **Filtres actifs** — badges `slate-700` sous la barre de recherche avec `×` pour
  retirer chaque filtre individuellement
- **Réinitialiser** — lien `text-blue-400 text-xs` apparaissant dès qu'un filtre est
  actif
- **Compteur de résultats** — `"4 demandes"` en `text-xs text-slate-500` sous les
  filtres

## Responsive Design & Accessibilité

### Responsive Strategy

**Priorité : Desktop-first** — les utilisateurs principaux travaillent sur postes fixes.

| Device                  | Usage attendu                                         | Fonctionnalités                                        |
| ----------------------- | ----------------------------------------------------- | ------------------------------------------------------ |
| **Desktop** (1024px+)   | Exécution principale — 90% du temps                   | Tout : vue split, sidebar expansible, filtres, édition |
| **Tablet** (768–1023px) | Consultation, approbations, questionnaire manager     | Dashboard, liste, détail — sidebar icon-only fixe      |
| **Mobile** (< 768px)    | Notifications, status check, questionnaire uniquement | Dashboard simplifié, lecture, formulaire questionnaire |

**Hors scope mobile :** l'exécution de tâches IT reste desktop uniquement — trop dense
pour être utilisable sur petit écran sans dégradation UX majeure.

### Breakpoint Strategy

Tailwind CSS breakpoints natifs, approche desktop-first :

| Breakpoint | Valeur     | Adaptation layout                                     |
| ---------- | ---------- | ----------------------------------------------------- |
| `lg`       | ≥1024px    | Layout complet : sidebar + liste 330px + détail flex  |
| `md`       | 768–1023px | Sidebar icon-only fixe · liste 280px · détail visible |
| `sm`       | <768px     | Bottom tab bar · colonne unique · liste OU détail     |

- Vue split (`flex-row`) active uniquement à `lg:` et plus
- Hover-expand sidebar désactivé sous `lg:` — icons fixes
- Mobile : sidebar remplacée par bottom nav (Dashboard / Requêtes / Inventaire)
- `FilterPanel` : Popover absolu sur desktop → Sheet plein écran sur mobile

### Accessibility Strategy

**Cible : WCAG 2.1 AA** — standard industrie pour environnements professionnels IT.

**Contraste :**

- Body text `slate-50` / `slate-950` : ratio ~19:1 ✅
- Muted text `slate-400` / `slate-950` : ratio ~5.9:1 ✅
- `blue-400` / `slate-950` : ratio ~4.7:1 ✅
- Badges statut : toujours couleur + libellé texte (jamais couleur seule)

**Focus management :**

- Focus ring : `ring-2 ring-blue-500 ring-offset-2 ring-offset-slate-950`
- Skip link : "Aller au contenu principal" — invisible par défaut, visible au focus
- `Escape` ferme tous les overlays et retourne le focus au déclencheur
- Trap focus dans les modals `Dialog`

**Navigation clavier :**

- `Tab` / `Shift+Tab` — parcours logique gauche → droite
- `Enter` / `Space` — active boutons et checkboxes
- `Arrow keys` — navigation dans les listes et menus
- `Escape` — ferme overlay actif

**Screen readers :**

- Icônes SVG : `aria-hidden="true"` + label sur le bouton parent
- `StatusBadge` : `role="status"` avec texte lisible
- Compteur progression : `aria-live="polite"` — annoncé à chaque mise à jour
- `FilterPanel` : `aria-expanded` sur le bouton déclencheur
- `SidebarNav` : `<nav aria-label="Navigation principale">`, `aria-current="page"`

**Daltonisme :**

- Statuts : couleur + libellé + icône (ex: overdue = rouge + "Overdue" + ⚠)
- Aucune information transmise uniquement par la couleur

**Mouvement réduit :**

- `@media (prefers-reduced-motion: reduce)` — désactive toutes les transitions CSS
- Concerne : sidebar expand, RequestCard disparition, progress bar fill

### Testing Strategy

**Responsive :**

- Chrome DevTools — validation sur breakpoints `lg`, `md`, `sm`
- Chrome, Firefox, Safari, Edge
- Touch targets ≥44×44px vérifiés sur tablet/mobile

**Accessibilité automatisée :**

- `axe-core` / `@axe-core/react` intégré en dev — zéro violation critique au merge
- Lighthouse accessibility score cible : ≥95

**Accessibilité manuelle :**

- Navigation clavier complète de chaque journey
- VoiceOver macOS pour les live regions et statuts
- Simulation daltonisme (Protanopia, Deuteranopia) via Chrome DevTools

### Implementation Guidelines

**HTML sémantique :**

- `<nav>` pour `SidebarNav` et bottom tab bar
- `<main>` pour le contenu principal
- `<ul>` / `<li>` pour les listes de demandes et tâches
- `<button>` pour toutes les actions (jamais `<div onclick>`)
- `<label>` explicitement associé à chaque `<input>` par `htmlFor`

**Tailwind responsive :**

```
sidebar:     hidden sm:hidden lg:flex
split-view:  flex-col lg:flex-row
list-panel:  w-full lg:w-[330px]
detail:      hidden lg:flex
```

**ARIA patterns critiques :**

```tsx
// SidebarNav
<nav aria-label="Navigation principale">
  <a aria-current={isActive ? "page" : undefined}>

// FilterPanel
<button aria-expanded={isOpen} aria-controls="filter-panel">

// Progress counter
<span aria-live="polite" aria-atomic="true">3 / 7 tâches</span>

// InlineConfirm
<div role="dialog" aria-modal="true" aria-label="Confirmer l'action">
```

**`prefers-reduced-motion` :**

```css
@media (prefers-reduced-motion: reduce) {
  #c-sidebar,
  .pfill,
  .RequestCard {
    transition: none;
    animation: none;
  }
}
```
