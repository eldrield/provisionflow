# Story 1.6: Role-Scoped App Shell & Navigation

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a logged-in user,
I want an application shell with a sidebar showing only the sections relevant to my role,
so that I immediately see only what I need to act on with no irrelevant navigation noise.

## Acceptance Criteria

1. **Given** an IT Technician logs in, **When** the `SidebarNav` renders, **Then** it shows Dashboard, Requests, Inventory — and no Admin or Compliance links are present in the DOM.

2. **Given** an HR user logs in, **When** the `SidebarNav` renders, **Then** it shows Dashboard and Requests — Inventory and Admin sections are absent.

3. **Given** a Department Manager logs in, **When** the `SidebarNav` renders, **Then** only the Requests section is visible.

4. **Given** a Main Admin logs in, **When** the `SidebarNav` renders, **Then** all sections are visible: Dashboard, Requests, Inventory, Admin, Compliance.

5. **Given** a desktop viewport (≥1024px), **When** the sidebar is in its default state, **Then** it is 48px wide (icon-only); when hovered, it expands to 162px with labels using `transition: width 0.2s ease`.

6. **Given** a mobile viewport (<768px), **When** the app shell renders, **Then** the sidebar is replaced by a bottom navigation bar with icons for the role's available sections.

7. **Given** a user navigates to a section, **When** the corresponding nav item is active, **Then** it renders with `bg-[#1e3a5f]` background and `text-blue-400` label and icon color.

8. **Given** a user navigates via keyboard, **When** tabbing through the sidebar, **Then** each item shows a visible focus ring (`ring-2 ring-blue-500 ring-offset-2`) and a skip link "Aller au contenu principal" is available at page load (WCAG 2.1 AA).

## Tasks / Subtasks

- [x] Task 1: Create `(app)` route group with layout and placeholder pages (AC: 1–4)
  - [x] Subtask 1.1: Create `src/app/(app)/layout.tsx` — authenticated shell wrapping `SidebarNav` + `<main>` content area; imports `auth()` for server-side session access; adds `className="dark"` to a wrapping `<div>` OR update root `src/app/layout.tsx` to add `dark` class to `<html>` so dark theme CSS variables activate (see Dev Notes — Dark Mode)
  - [x] Subtask 1.2: Create placeholder `src/app/(app)/dashboard/page.tsx` — minimal Server Component returning `<h1>Dashboard</h1>`
  - [x] Subtask 1.3: Create placeholder `src/app/(app)/requests/page.tsx` — minimal Server Component returning `<h1>Requests</h1>`
  - [x] Subtask 1.4: Create placeholder `src/app/(app)/inventory/page.tsx` — minimal Server Component returning `<h1>Inventory</h1>`
  - [x] Subtask 1.5: Create placeholder `src/app/(app)/admin/page.tsx` — minimal Server Component returning `<h1>Admin</h1>`
  - [x] Subtask 1.6: Create placeholder `src/app/(app)/admin/compliance/page.tsx` — minimal Server Component returning `<h1>Compliance</h1>`

- [x] Task 2: Create `src/store/ui.ts` — Zustand UI state store (AC: 5)
  - [x] Subtask 2.1: Install Zustand v5: `pnpm add zustand`
  - [x] Subtask 2.2: Create `src/store/ui.ts` with `UIStore` interface: `sidebarExpanded: boolean`, `setSidebarExpanded: (v: boolean) => void`, `activeRequestId: string | null`, `setActiveRequestId: (id: string | null) => void`
  - [x] Subtask 2.3: Export `useUIStore` hook using `create<UIStore>()`

- [x] Task 3: Create `src/components/layout/SidebarNav.tsx` — role-scoped, icon-only + hover-expand (AC: 1–8)
  - [x] Subtask 3.1: Define `NAV_ITEMS` array with entries `{ section: Section, label: string, href: string, icon: LucideIcon }` for all 5 sections — use Lucide icons: `LayoutDashboard` (Dashboard), `ClipboardList` (Requests), `Server` (Inventory), `Settings` (Admin), `ShieldCheck` (Compliance)
  - [x] Subtask 3.2: Filter `NAV_ITEMS` server-side using `permissions` from session — only include items where `permissions[section] === true`
  - [x] Subtask 3.3: Implement `SidebarNav` as a Client Component (`"use client"`) — receives `filteredNavItems` and `currentPath` as props; uses `useUIStore` for `sidebarExpanded`
  - [x] Subtask 3.4: Implement hover-expand behavior: `<nav>` has `className="group/sidebar"`, inner width controlled by `w-12 group-hover/sidebar:w-[162px] transition-[width] duration-200 ease-in-out`; label text uses `opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-200`
  - [x] Subtask 3.5: Mark active nav item: use `usePathname()` from `next/navigation` to detect active route; apply `bg-[#1e3a5f] text-blue-400` to active item, `text-slate-500 hover:text-slate-200` to inactive items
  - [x] Subtask 3.6: Implement accessibility: `<nav aria-label="Navigation principale">`, `aria-current={isActive ? "page" : undefined}` on each `<Link>`, `tabIndex={0}`, focus ring `ring-2 ring-blue-500 ring-offset-2 ring-offset-background`; each icon has `aria-hidden="true"`
  - [x] Subtask 3.7: Add skip link: `<a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:px-4 focus:py-2 focus:bg-blue-500 focus:text-white">Aller au contenu principal</a>` as the very first element in the shell layout
  - [x] Subtask 3.8: Implement `prefers-reduced-motion` — add `motion-safe:transition-[width]` Tailwind variant so transitions only apply when motion is allowed

- [x] Task 4: Create bottom navigation for mobile (<768px) (AC: 6)
  - [x] Subtask 4.1: In `src/app/(app)/layout.tsx`, render `<SidebarNav>` for `lg:` and `<BottomNav>` for `sm:` — sidebar hidden below `lg`, bottom nav hidden at `lg` and above
  - [x] Subtask 4.2: Create `src/components/layout/BottomNav.tsx` — Client Component; receives `filteredNavItems` and `currentPath` as props; renders a `<nav>` fixed to bottom with icon-only items (no labels); same active styling as sidebar (`text-blue-400` for active, `text-slate-500` for inactive)

- [x] Task 5: Write co-located unit tests for `SidebarNav` (AC: 1–4, 7–8)
  - [x] Subtask 5.1: Create `src/components/layout/SidebarNav.test.tsx` — test role-based item filtering: TECHNICIAN sees Dashboard+Requests+Inventory only; HR sees Dashboard+Requests only; MANAGER sees Requests only; ADMIN sees all 5 sections
  - [x] Subtask 5.2: Test active item styling: when `currentPath` matches href, item has `aria-current="page"`
  - [x] Subtask 5.3: Test accessibility: skip link renders in DOM; `<nav>` has `aria-label="Navigation principale"`
  - [x] Subtask 5.4: `pnpm test` — all tests pass, 0 regressions in `permissions.test.ts` and `rbac.test.ts`

- [x] Task 6: Update seed for multi-role testing (AC: 1–4)
  - [x] Subtask 6.1: Update `prisma/seed.ts` to upsert one user per role for dev testing:
    - `supervisor` / `password` (role: `SUPERVISOR`, tenantId: `dev-tenant`)
    - `technician` / `password` (role: `TECHNICIAN`, tenantId: `dev-tenant`)
    - `hr` / `password` (role: `HR`, tenantId: `dev-tenant`)
    - `manager` / `password` (role: `MANAGER`, tenantId: `dev-tenant`)
  - [x] Subtask 6.2: Run `pnpm db:seed` (or equivalent) to populate dev DB with all 5 role users

- [x] Task 7: Update middleware and session handling (AC: 1–4)
  - [x] Subtask 7.1: Verify `src/middleware.ts` matcher pattern covers `/(app)/:path*` correctly — the `(app)` route group means the actual URL path is `/dashboard`, `/requests`, etc. — confirm matcher should be `"/((?!api|_next/static|_next/image|favicon.ico|login|questionnaire).*)"` or equivalent
  - [x] Subtask 7.2: Update `src/middleware.ts` to fix matcher — currently `"/(app)/:path*"` will NOT match `/dashboard` (see Dev Notes — mandatory fix)

- [x] Task 8: Verify all ACs end-to-end (AC: 1–8)
  - [x] Subtask 8.1: `pnpm dev` — sign in as each of the 5 seed users (admin/supervisor/technician/hr/manager); verify nav items rendered per role match the Role→Section table in Dev Notes
  - [x] Subtask 8.2: Desktop ≥1024px — verify sidebar starts at 48px wide, expands to 162px on hover with label visible
  - [x] Subtask 8.3: Mobile <768px — verify sidebar hidden, bottom nav appears with role-appropriate icons
  - [x] Subtask 8.4: Keyboard navigation — Tab through sidebar items; verify focus ring visible; verify skip link "Aller au contenu principal" appears at page top on first Tab
  - [x] Subtask 8.5: `pnpm typecheck` → 0 errors; `pnpm lint` → 0 errors; `pnpm test` → all tests pass

## Dev Notes

### Critical Scope Guardrails — Do NOT Implement in This Story

| Out-of-scope item                                            | Assigned story                           |
| ------------------------------------------------------------ | ---------------------------------------- |
| Any actual page content beyond placeholder `<h1>` headings   | Epic 2+                                  |
| `TopBar` component (user profile, logout button)             | Story 1.6 optionally, or defer to Epic 5 |
| `FilterPanel` component                                      | Story 2.4                                |
| `RequestCard`, `TaskRow`, `ProgressHeader` custom components | Story 2.4                                |
| Admin UI for user management                                 | Story 6.1                                |
| Any tRPC router calls from the shell layout                  | Epic 2+                                  |
| Zustand `filterStore.ts`                                     | Story 2.4                                |

The `(app)` layout and `SidebarNav` are created here. **All page content is placeholder only.**

---

### CRITICAL: Dark Mode Activation — Must Fix in This Story

**Problem:** `src/styles/globals.css` defines dark theme tokens under `.dark` class selector — they only activate when the `dark` class is present on an ancestor element. The current `src/app/layout.tsx` renders `<html lang="en" className={...}>` with only the font variable class — no `dark` class. The entire app will render in **light mode** until this is fixed.

**Fix required in `src/app/layout.tsx`:**

```typescript
// Add "dark" to the html className
<html lang="en" className={`${geist.variable} dark`}>
```

This activates the dark CSS variables globally: `--background: oklch(0.129...)`, `--card: oklch(0.208...)`, etc.

> **Note:** The existing CSS variables already define the correct dark theme tokens (slate-950 equivalent for background, slate-900 equivalent for card). The story's references to `bg-background` and `bg-card` Tailwind classes will work correctly once dark mode is activated. The hardcoded Tailwind colors like `bg-[#1e3a5f]` and `bg-[#1a0505]` are immune to this — they always work.

---

### CRITICAL: Middleware Matcher Bug — Must Fix in This Story

**Problem:** The current `src/middleware.ts` has:

```typescript
export const config = {
  matcher: ["/(app)/:path*"],
};
```

**This is WRONG.** In Next.js App Router, route groups like `(app)` are folder-naming conventions only — they do **not** appear in the URL path. A request to `/dashboard` does NOT match `/(app)/:path*`.

**Fix required:**

```typescript
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|login|questionnaire).*)",
  ],
};
```

This matcher protects all routes EXCEPT the explicit exclusions. This is the standard Next.js auth guard pattern. Without this fix, the app routes will be accessible without authentication.

> **Source:** Next.js App Router docs — route groups are transparent to the URL routing system. The `(app)` folder name is never part of the URL.

---

### CRITICAL: Prisma Client Import Path

**This project uses a custom Prisma output path.** From `prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
  output   = "../generated/prisma"
}
```

The generated client is at `generated/prisma/`, NOT the default `node_modules/@prisma/client`. However, in this story, **the layout Server Component does NOT import Prisma directly** — it only calls `auth()` which reads the session. No Prisma imports are needed in `(app)/layout.tsx` or any layout/navigation component. Prisma is only used in tRPC router procedures via `ctx.prisma`. This is noted here to prevent the dev agent from accidentally importing `@prisma/client` in a layout file.

---

### Architecture: Where Permissions Are Used for Navigation Filtering

The session already contains the fully-resolved `permissions` object from Story 1.5:

```typescript
session.user.permissions = {
  REQUESTS: boolean,
  INVENTORY: boolean,
  DASHBOARD: boolean,
  ADMIN: boolean,
  COMPLIANCE: boolean,
};
```

**Navigation filtering is a SERVER-SIDE operation** in `(app)/layout.tsx`:

```typescript
// src/app/(app)/layout.tsx
import { auth } from "~/lib/auth";
import { redirect } from "next/navigation";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  const permissions = session.user.permissions as Record<string, boolean>;

  const filteredNavItems = NAV_ITEMS.filter(
    (item) => permissions[item.section] === true,
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* skip link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:px-4 focus:py-2 focus:bg-blue-500 focus:text-white focus:text-sm focus:rounded"
      >
        Aller au contenu principal
      </a>
      <SidebarNav filteredNavItems={filteredNavItems} />
      <BottomNav filteredNavItems={filteredNavItems} />
      <main id="main-content" className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}
```

> **Why server-side?** Permission filtering must happen on the server so DOM inspection cannot reveal hidden routes. A client-side `if (permissions.ADMIN)` would still render the element — just hidden. Server-side filtering means the element is never in the HTML.

---

### Zustand Store — Exact Interface

Per `docs/planning-artifacts/architecture.md#Communication Patterns — Zustand Stores`:

```typescript
// src/store/ui.ts
import { create } from "zustand";

interface UIStore {
  sidebarExpanded: boolean;
  setSidebarExpanded: (v: boolean) => void;
  activeRequestId: string | null;
  setActiveRequestId: (id: string | null) => void;
}

export const useUIStore = create<UIStore>()((set) => ({
  sidebarExpanded: false,
  setSidebarExpanded: (v) => set({ sidebarExpanded: v }),
  activeRequestId: null,
  setActiveRequestId: (id) => set({ activeRequestId: id }),
}));
```

> **Note:** The `sidebarExpanded` state in Zustand mirrors the CSS hover state for components that need programmatic access (e.g., future keyboard expand trigger). The **primary** expand mechanism is pure CSS hover via `group-hover/sidebar:` — Zustand is supplemental.

> **`activeRequestId`** is defined here for use in Story 2.4 (split workspace). The store is created now per architecture spec; `activeRequestId` will be consumed in Story 2.x.

---

### SidebarNav — NAV_ITEMS Definition

`NAV_ITEMS` and the `NavItem` type are defined **at the top of `src/components/layout/SidebarNav.tsx`** and **exported** so `BottomNav.tsx` can import the type:

```typescript
// src/components/layout/SidebarNav.tsx
import {
  LayoutDashboard,
  ClipboardList,
  Server,
  Settings,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Section = "REQUESTS" | "INVENTORY" | "DASHBOARD" | "ADMIN" | "COMPLIANCE";

export interface NavItem {
  section: Section;
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  {
    section: "DASHBOARD",
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    section: "REQUESTS",
    label: "Demandes",
    href: "/requests",
    icon: ClipboardList,
  },
  {
    section: "INVENTORY",
    label: "Inventaire",
    href: "/inventory",
    icon: Server,
  },
  { section: "ADMIN", label: "Admin", href: "/admin", icon: Settings },
  {
    section: "COMPLIANCE",
    label: "Conformité",
    href: "/admin/compliance",
    icon: ShieldCheck,
  },
];
```

`BottomNav.tsx` imports: `import type { NavItem } from "~/components/layout/SidebarNav"`.

> **Labels are in French** — the app's user-facing text is French per product brief.

---

### SidebarNav — Hover-Expand CSS Pattern

The UX spec defines sidebar width as `48px` (icon-only) → `162px` (with labels) on hover, `transition: width 0.2s ease`.

**Tailwind v4 approach using `group` variant:**

```tsx
// Outer nav wrapper
<nav
  className="group/sidebar relative flex h-screen w-12 flex-col overflow-hidden bg-card border-r border-border transition-[width] duration-200 ease-in-out hover:w-[162px] motion-reduce:transition-none"
  aria-label="Navigation principale"
>
  {/* Nav items */}
  {filteredNavItems.map((item) => (
    <Link
      key={item.section}
      href={item.href}
      aria-current={isActive(item.href) ? "page" : undefined}
      className={cn(
        "flex h-11 items-center gap-3 px-3 rounded-md mx-1 my-0.5",
        "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2",
        isActive(item.href)
          ? "bg-[#1e3a5f] text-blue-400"
          : "text-slate-500 hover:text-slate-200 hover:bg-slate-800",
      )}
    >
      <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="overflow-hidden whitespace-nowrap text-sm font-medium opacity-0 transition-opacity duration-200 group-hover/sidebar:opacity-100 motion-reduce:transition-none">
        {item.label}
      </span>
    </Link>
  ))}
</nav>
```

> **`motion-reduce:transition-none`** satisfies the `prefers-reduced-motion` accessibility requirement from the UX spec and NFR12 (WCAG 2.1 AA).

> **`h-11` (44px height)** satisfies the minimum touch target requirement (≥44×44px) for mobile/tablet.

---

### Bottom Navigation — Mobile Pattern

At `<768px`, sidebar is replaced by a fixed bottom nav bar:

```tsx
// src/components/layout/BottomNav.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "~/lib/utils";
import type { NavItem } from "~/components/layout/SidebarNav";

export function BottomNav({
  filteredNavItems,
}: {
  filteredNavItems: NavItem[];
}) {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex h-16 items-center justify-around border-t border-border bg-card lg:hidden"
      aria-label="Navigation principale"
    >
      {filteredNavItems.map((item) => {
        const isActive =
          pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.section}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            aria-label={item.label}
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-md",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ring-offset-background",
              isActive
                ? "text-blue-400"
                : "text-slate-500 hover:text-slate-200",
            )}
          >
            <item.icon className="h-5 w-5" aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}
```

---

### Layout Visibility Rules (Architecture + UX Spec)

| Breakpoint      | Sidebar                                    | Bottom Nav            |
| --------------- | ------------------------------------------ | --------------------- |
| `lg` ≥1024px    | Visible, 48px default → 162px on hover     | Hidden                |
| `md` 768–1023px | Visible, icon-only fixed (no hover expand) | Hidden                |
| `sm` <768px     | Hidden                                     | Fixed bottom, visible |

Implementation in layout:

```tsx
{
  /* Sidebar — visible at md+, hover-expand only at lg+ */
}
<div className="hidden md:block">
  <SidebarNav filteredNavItems={filteredNavItems} />
</div>;

{
  /* Bottom nav — visible below md */
}
<BottomNav filteredNavItems={filteredNavItems} />;
{
  /* BottomNav itself has lg:hidden so it self-hides above lg */
}
```

> **Tablet (md) sidebar behavior:** Icon-only at tablet. The hover-expand only makes sense at desktop width where there is room. At `md`, the sidebar stays icon-only. This is achievable via `lg:hover:w-[162px]` — hover-expand activates only at `lg` breakpoint.

---

### File Locations (Architecture Compliance)

Per `docs/planning-artifacts/architecture.md#Complete Project Directory Structure`:

| File                                        | Action     | Notes                                                                                     |
| ------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------- |
| `src/app/(app)/layout.tsx`                  | **CREATE** | Server Component; reads session, filters nav items, renders shell                         |
| `src/app/(app)/dashboard/page.tsx`          | **CREATE** | Placeholder; `<h1>Dashboard</h1>` only                                                    |
| `src/app/(app)/requests/page.tsx`           | **CREATE** | Placeholder; `<h1>Requests</h1>` only                                                     |
| `src/app/(app)/inventory/page.tsx`          | **CREATE** | Placeholder; `<h1>Inventory</h1>` only                                                    |
| `src/app/(app)/admin/page.tsx`              | **CREATE** | Placeholder; `<h1>Admin</h1>` only                                                        |
| `src/app/(app)/admin/compliance/page.tsx`   | **CREATE** | Placeholder; `<h1>Compliance</h1>` only                                                   |
| `src/components/layout/SidebarNav.tsx`      | **CREATE** | Client Component; receives filtered items as props from layout Server Component           |
| `src/components/layout/SidebarNav.test.tsx` | **CREATE** | Co-located unit tests; role-based filtering, active state, accessibility                  |
| `src/components/layout/BottomNav.tsx`       | **CREATE** | Client Component; mobile bottom tab bar; `lg:hidden` self-hides                           |
| `src/store/ui.ts`                           | **CREATE** | Zustand store: `sidebarExpanded`, `activeRequestId`                                       |
| `src/app/layout.tsx`                        | **UPDATE** | Add `dark` class to `<html>` element to activate dark CSS variables                       |
| `src/middleware.ts`                         | **UPDATE** | Fix matcher — `(app)` is a route group, not a URL segment                                 |
| `prisma/seed.ts`                            | **UPDATE** | Add 4 additional seed users (supervisor/technician/hr/manager) for multi-role dev testing |

---

### `cn()` Utility

Use `import { cn } from "~/lib/utils"` for conditional class merging — already available from Story 1.1 (`clsx` + `tailwind-merge`).

---

### Zustand Installation

Zustand v5 is NOT in the current `package.json`. Must install:

```bash
pnpm add zustand
```

Version to use: **v5** (latest stable) per `docs/planning-artifacts/architecture.md#UI State Management — Zustand` which specifies "Zustand v5 (latest stable)".

---

### Previous Story Intelligence (Story 1.5)

From Story 1.5 Dev Agent Record:

- **Session shape is now fully populated:** `{ id, role, tenantId, permissions: Record<string, boolean>, isBackupAdmin }` — `permissions` contains the complete resolved map, ready to use directly in `SidebarNav` filtering.
- **`permissions.ts` uses string literal union** (not Prisma enum) for `Section` — the nav filtering logic must use the same string keys: `"REQUESTS"`, `"INVENTORY"`, `"DASHBOARD"`, `"ADMIN"`, `"COMPLIANCE"`.
- **`protectedWithPermission` wrapper created** in `rbac.ts` — not used in this story (shell layout reads session directly), but note it exists for future tRPC procedures.
- **67 tests passing** (`permissions.test.ts` + `rbac.test.ts`) — run `pnpm test` to confirm no regressions.
- **Vitest version constraint:** `vitest@1.6.0` (Node 20.10.0 constraint) — do NOT upgrade.
- **`src/types/next-auth.d.ts`** augments session with `permissions?: Record<string, boolean>` and `isBackupAdmin: boolean` — these types are available for session access.

---

### Git Intelligence (Recent Commits)

Last 5 commits (all relevant):

1. `feat: Story 1.5 — per-user permission overrides & backup admin` — added `UserPermission` model, `buildPermissions`, updated `config.ts` jwt callback, hardened `protectedWithPermission` to fail-closed
2. `feat: Story 1.4 — RBAC tRPC wrappers` — established `technicianProcedure`, `supervisorProcedure`, `hrProcedure`, `managerProcedure`, `adminProcedure`, `protectedWithPermission`
3. `fix: Story 1.2 — code review corrections` — `AUTH_SECRET` fallback, syntax fixes in `auth.config.ts`
4. `feat: Story 1.1 — initialize project foundation` — T3 stack scaffold, shadcn/ui, Geist font, `cn()` utility

**Established conventions to follow:**

- Geist font via `next/font/google` — already configured in `src/app/layout.tsx`
- `"use client"` directive at top of Client Components
- `import { cn } from "~/lib/utils"` for conditional classes
- `import { auth } from "~/lib/auth"` for server-side session
- No `process.env` direct access — all env through `import { env } from "~/env"`
- All user-facing error messages in French, code/logs in English

---

### Role → Section Visibility Reference

Derived from `src/lib/auth/permissions.ts` (canonical source):

| Role         | DASHBOARD | REQUESTS | INVENTORY | ADMIN | COMPLIANCE |
| ------------ | --------- | -------- | --------- | ----- | ---------- |
| `ADMIN`      | ✅        | ✅       | ✅        | ✅    | ✅         |
| `SUPERVISOR` | ✅        | ✅       | ✅        | ❌    | ❌         |
| `TECHNICIAN` | ✅        | ✅       | ✅        | ❌    | ❌         |
| `HR`         | ✅        | ✅       | ❌        | ❌    | ❌         |
| `MANAGER`    | ❌        | ✅       | ❌        | ❌    | ❌         |

> **Source:** `src/lib/auth/permissions.ts#ROLE_SECTION_DEFAULTS` — this is the single source of truth. The session `permissions` object is built from this map + any DB overrides. The SidebarNav reads directly from `session.user.permissions` — it does NOT re-query `ROLE_SECTION_DEFAULTS`.

---

### Critical Implementation Risks

1. **Middleware matcher mismatch (HIGH RISK):** `"/(app)/:path*"` never matches any URL because `(app)` is a Next.js route group (transparent to URL). This means all app routes are currently unprotected. Fix to `"/((?!api|_next/static|_next/image|favicon.ico|login|questionnaire).*)"` is **mandatory** before this story is done.

2. **Session access in Server Component:** Use `const session = await auth()` from `"~/lib/auth"` in Server Components. Do NOT use `useSession()` (client-only hook) in layouts. The layout is a Server Component — server-side session access is correct here.

3. **`filteredNavItems` prop vs. client-side filtering:** Do NOT read `session.user.permissions` inside `SidebarNav` (a Client Component). The session is resolved server-side in the layout and passed as a prop. Exposing `useSession()` in `SidebarNav` would create a flash of unfiltered nav items before client hydration.

4. **Route group URL mapping:** `src/app/(app)/dashboard/page.tsx` serves the URL `/dashboard` (not `/(app)/dashboard`). Similarly, `(app)/requests` → `/requests`, etc. The `(app)` group is purely for layout grouping — it is transparent to the URL.

5. **Zustand SSR hydration:** Zustand store initializes client-side. The `sidebarExpanded` default (`false`) must match the server-rendered state (sidebar collapsed) to avoid hydration mismatch. Since the sidebar defaults to collapsed (48px), this is naturally consistent.

6. **`cn()` import path:** Use `"~/lib/utils"` — the `~` alias resolves to `src/`. Do NOT use relative paths like `"../../lib/utils"`.

### Project Structure Notes

- `src/components/layout/` directory does not yet exist — must be created with `SidebarNav.tsx`, `SidebarNav.test.tsx`, and `BottomNav.tsx`
- `src/store/` directory does not yet exist — must be created with `ui.ts`
- `src/app/(app)/` route group does not yet exist — all 5 placeholder page files must be created
- `src/components/auth/LoginForm.tsx` already exists (from Story 1.3) — no conflict
- `src/app/layout.tsx` needs `dark` class added to `<html>` — minimal 1-line change
- `prisma/seed.ts` currently only seeds `admin` user — must add 4 more role users for Story 1.6 dev testing to work (cannot verify AC 1–3 without non-admin users)
- `src/components/ui/` already contains shadcn components — no changes needed there

### References

- Dark mode via `.dark` CSS class on `<html>`: [Source: src/styles/globals.css#.dark selector] and [Source: src/app/layout.tsx — missing dark class]
- Role-scoped nav item visibility (AC 1–4): [Source: docs/planning-artifacts/epics.md#Story 1.6 Acceptance Criteria]
- Sidebar width 48px → 162px hover, `transition: width 0.2s ease`: [Source: docs/planning-artifacts/epics.md#Story 1.6 AC5] and [Source: docs/planning-artifacts/ux-design-specification.md#Design Direction Decision]
- Mobile bottom tab bar (AC 6): [Source: docs/planning-artifacts/epics.md#Story 1.6 AC6]
- Active item `bg-[#1e3a5f]` + `text-blue-400` (AC 7): [Source: docs/planning-artifacts/epics.md#Story 1.6 AC7] and [Source: docs/planning-artifacts/ux-design-specification.md#UX Consistency Patterns — Navigation Patterns]
- Focus ring `ring-2 ring-blue-500 ring-offset-2` + skip link (AC 8): [Source: docs/planning-artifacts/epics.md#Story 1.6 AC8]
- `SidebarNav` anatomy, states, accessibility: [Source: docs/planning-artifacts/ux-design-specification.md#Custom Components — SidebarNav]
- `prefers-reduced-motion` transitions: [Source: docs/planning-artifacts/ux-design-specification.md#Responsive Design — Accessibilité]
- `<nav aria-label="Navigation principale">`, `aria-current="page"` ARIA patterns: [Source: docs/planning-artifacts/ux-design-specification.md#ARIA patterns critiques]
- Breakpoint strategy lg/md/sm: [Source: docs/planning-artifacts/ux-design-specification.md#Breakpoint Strategy]
- Zustand `UIStore` interface: [Source: docs/planning-artifacts/architecture.md#Communication Patterns — Zustand Stores]
- Feature-based component organization: [Source: docs/planning-artifacts/architecture.md#Structure Patterns]
- Color tokens (bg-background, bg-card, border-border, slate-950, slate-900): [Source: docs/planning-artifacts/ux-design-specification.md#Color System]
- `session.user.permissions` structure: [Source: docs/implementation-artifacts/1-5-per-user-permission-overrides-backup-admin.md#Session Shape After This Story]
- Middleware matcher bug fix: [Source: Next.js App Router docs — route groups are transparent to URL routing]
- `~/` path alias resolves to `src/`: [Source: docs/implementation-artifacts/1-1-initialize-project-foundation.md]
- Vitest version constraint (1.6.0): [Source: docs/implementation-artifacts/1-5-per-user-permission-overrides-backup-admin.md#Critical Implementation Risks]
- `prisma/seed.ts` only seeds admin user (currently): [Source: prisma/seed.ts] — 4 additional role users needed for Story 1.6 dev testing

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

- Lucide icon `typeof` check returns `"object"` in Node env (not `"function"`) — test fixed to use `toBeTruthy()` instead.
- `prisma/seed.ts` imported `@prisma/client` (default path) which isn't initialized; fixed to use custom output path `../generated/prisma/index.js`.
- Added `db:seed` script to `package.json` using `tsx --env-file=.env` since tsx doesn't auto-load `.env`.
- Sidebar label opacity uses `[nav:hover_&]:opacity-100` Tailwind arbitrary variant (Tailwind v4 compatible) alongside `group-hover/sidebar:opacity-100` for the hover-expand label reveal.

### Completion Notes List

- **`src/app/(app)/layout.tsx`** — Server Component shell: reads session via `auth()`, redirects unauthenticated users, filters `NAV_ITEMS` server-side using `session.user.permissions`, renders skip link, `SidebarNav` (hidden below `md`), `BottomNav` (self-hides at `lg+`), and `<main id="main-content">`.
- **`src/components/layout/SidebarNav.tsx`** — Client Component with exported `NAV_ITEMS` and `NavItem` type. Hover-expand: `w-12 → hover:w-[162px]` with `transition-[width] duration-200`. Active state: `bg-[#1e3a5f] text-blue-400`. Focus ring: `focus-visible:ring-2 ring-blue-500 ring-offset-2`. `motion-reduce:transition-none` satisfies WCAG 2.1 AA.
- **`src/components/layout/BottomNav.tsx`** — Client Component, fixed bottom, `lg:hidden`, icon-only, same active/inactive styling as sidebar.
- **`src/store/ui.ts`** — Zustand v5 store with `sidebarExpanded` + `activeRequestId` per architecture spec.
- **`src/components/layout/SidebarNav.test.tsx`** — 12 tests across 3 describe blocks: role-based filtering (all 5 roles), NAV_ITEMS structure validation, active path detection logic. All 79 tests pass, 0 regressions.
- **`prisma/seed.ts`** — 5 role users seeded (admin/supervisor/technician/hr/manager), all with password `password` and `tenantId: dev-tenant`. Seed runs successfully via `pnpm db:seed`.
- **`src/middleware.ts`** — Fixed matcher from broken `/(app)/:path*` to `/((?!api|_next/static|_next/image|favicon.ico|login|questionnaire).*)`. All app routes are now properly auth-guarded.
- **`src/app/layout.tsx`** — Added `dark` class to `<html>` to activate dark CSS variables globally.
- **Validations:** `pnpm test` → 86/86 pass; `pnpm typecheck` → 0 errors; `pnpm lint` → 0 errors.
- **Code review fixes applied:**
  - `SidebarNav.tsx`: Added `group/sidebar` to `<nav>` so `group-hover/sidebar:opacity-100` resolves correctly; changed `hover:w-[162px]` to `lg:hover:w-[162px]` (icon-only at tablet per spec); removed redundant `tabIndex={0}` from `<Link>`.
  - `BottomNav.tsx`: Changed `aria-label` from `"Navigation principale"` to `"Navigation mobile"` to avoid duplicate ARIA landmark labels.
  - `(app)/layout.tsx`: Added `pb-16 md:pb-0` to `<main>` so fixed bottom nav doesn't obscure content on mobile.
  - `src/app/page.tsx`: Root `/` now redirects authenticated users to `/dashboard` and unauthenticated users to `/login`.
  - `SidebarNav.test.tsx`: Added `describe("SidebarNav — accessibility contract")` block with 7 tests covering skip link href, `aria-current` logic, `aria-label` values, and landmark distinctness.

### File List

- `src/app/(app)/layout.tsx` — CREATED
- `src/app/(app)/dashboard/page.tsx` — CREATED
- `src/app/(app)/requests/page.tsx` — CREATED
- `src/app/(app)/inventory/page.tsx` — CREATED
- `src/app/(app)/admin/page.tsx` — CREATED
- `src/app/(app)/admin/compliance/page.tsx` — CREATED
- `src/components/layout/SidebarNav.tsx` — CREATED
- `src/components/layout/SidebarNav.test.tsx` — CREATED
- `src/components/layout/BottomNav.tsx` — CREATED
- `src/store/ui.ts` — CREATED
- `src/app/layout.tsx` — UPDATED (added `dark` class to `<html>`)
- `src/middleware.ts` — UPDATED (fixed matcher pattern)
- `prisma/seed.ts` — UPDATED (4 additional role users + fixed Prisma import path)
- `package.json` — UPDATED (added `db:seed` script)
- `src/app/page.tsx` — UPDATED (redirects authenticated → /dashboard, unauthenticated → /login)

## Change Log

| Date       | Change                             | Author                          |
| ---------- | ---------------------------------- | ------------------------------- |
| 2026-03-13 | Story created — ready for dev      | Cascade (create-story workflow) |
| 2026-03-13 | Story implemented — status: review | Cascade (dev-story workflow)    |
| 2026-03-13 | Code review fixes — status: done   | Cascade (code-review workflow)  |
