# Story 1.1: Initialize Project Foundation

Status: done

## Story

As a developer,
I want the project scaffolded with T3 Stack and shadcn/ui configured,
so that all subsequent development has a type-safe foundation with correct tooling from day one.

## Acceptance Criteria

1. **Given** a clean environment, **When** `npm create t3-app@latest provisionflow` runs with TypeScript, Tailwind CSS, Prisma, NextAuth.js, tRPC, App Router selected, **Then** the project scaffolds with all dependencies installed and `pnpm dev` starts without errors.

2. **Given** the T3 scaffold exists, **When** `npx shadcn@latest init` runs with New York style, slate base color, CSS variables enabled, **Then** shadcn is configured and dark theme tokens (`slate-950` background, `blue-500` accent) are available in `tailwind.config.ts`.

3. **Given** the project is scaffolded, **When** `pnpm typecheck` and `pnpm lint` run, **Then** zero TypeScript errors and zero ESLint errors are reported.

4. **Given** the project is scaffolded, **When** the app starts and the default page loads, **Then** a 200 response is returned with no console errors.

## Tasks / Subtasks

- [x] Task 1: Run T3 Stack scaffold (AC: 1)
  - [x] From the PARENT directory, run `npm create t3-app@latest provisionflow` with correct interactive selections (see Dev Notes)
  - [x] After scaffold completes, run `pnpm install` from project root to switch to pnpm lockfile
- [x] Task 2: Initialize shadcn/ui (AC: 2)
  - [x] From project root, run `npx shadcn@latest init` with New York / Slate / CSS variables (see Dev Notes)
  - [x] Verify `components.json` is created at project root
- [x] Task 3: Configure dark theme tokens (AC: 2)
  - [x] In `src/app/globals.css`, verify `.dark` block sets `--background` to slate-950 and `--primary` to blue-500 (HSL values in Dev Notes)
  - [x] In `tailwind.config.ts`, verify `darkMode: ["class"]` and CSS variable color references are present
  - [x] If not set automatically by shadcn init, apply the manual overrides specified in Dev Notes
- [x] Task 4: Set up environment files (AC: 1, 4)
  - [x] Update `.env.example` to document `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`
  - [x] Create `.env.local` with real dev values (gitignored)
- [x] Task 5: Verify clean build (AC: 3, 4)
  - [x] `pnpm typecheck` → 0 TypeScript errors
  - [x] `pnpm lint` → 0 ESLint errors
  - [x] `pnpm dev` → starts on :3000 without errors
  - [x] Load `http://localhost:3000` → 200 response, no browser console errors

## Dev Notes

### Critical Scope Guardrails — Do NOT Implement in This Story

This story is scaffold-only. The following belong to later stories:

| Out-of-scope item                                               | Assigned story |
| --------------------------------------------------------------- | -------------- |
| `src/server/db/index.ts` tenant-aware PrismaClient factory      | Story 1.2      |
| `src/lib/auth/config.ts` NextAuth.js CredentialsProvider config | Story 1.3      |
| `src/lib/auth/rbac.ts` tRPC role procedure wrappers             | Story 1.4      |
| `UserPermission` model, session callbacks, backup admin         | Story 1.5      |
| `SidebarNav` component, app shell layout                        | Story 1.6      |
| Vitest + Playwright test setup                                  | later story    |
| Docker Compose + GitHub Actions CI/CD                           | later story    |
| Any feature routes, tRPC routers, or business components        | Epic 2+        |

**Do NOT delete or rewrite** `src/server/db/index.ts` or `src/server/api/trpc.ts` T3 defaults — Story 1.2 will replace the DB factory, Story 1.4 will replace the tRPC procedure wrappers. Leave them as-is after scaffold.

---

### T3 Scaffold Command

The `provisionflow/` workspace directory already exists (it contains `docs/` and `_bmad/`). Run the scaffold from the **PARENT directory**:

```bash
# From: /Users/louisbrunon/Documents/Projets Web/
npm create t3-app@latest provisionflow
```

> ⚠️ If T3 warns "directory already exists with files", confirm to proceed — the `docs/` and `_bmad/` planning artifact folders are safe to coexist with the scaffold output and will not be touched.

**Exact interactive CLI selections:**

| T3 CLI Prompt                          | Required Selection                            |
| -------------------------------------- | --------------------------------------------- |
| Will you be using TypeScript?          | **Yes**                                       |
| Will you be using Tailwind CSS?        | **Yes**                                       |
| Will you be using tRPC?                | **Yes**                                       |
| What authentication provider?          | **NextAuth.js**                               |
| What database ORM?                     | **Prisma**                                    |
| Should we initialize a Git repository? | **No** (planning dirs already exist at root)  |
| Should we run `npm install`?           | **Yes**                                       |
| Use `--turbo` in `next dev`?           | **Yes** (Turbopack for dev, per architecture) |

After scaffold completes with npm, switch to pnpm:

```bash
pnpm install
```

---

### shadcn/ui Initialization

From the project root (`provisionflow/`):

```bash
npx shadcn@latest init
```

**Exact interactive CLI selections:**

| shadcn CLI Prompt                                    | Required Selection |
| ---------------------------------------------------- | ------------------ |
| Which style would you like to use?                   | **New York**       |
| Which color would you like to use as the base color? | **Slate**          |
| Would you like to use CSS variables for theming?     | **Yes**            |

This command:

- Creates `components.json` at project root
- Modifies `tailwind.config.ts` (adds `darkMode: ["class"]`, CSS variable color references)
- Modifies `src/app/globals.css` (adds `:root` and `.dark` CSS custom property blocks)

> ❌ Do NOT add any shadcn components (`npx shadcn@latest add ...`) in this story. Components are added one-at-a-time in the story that first requires them.

---

### Dark Theme Token Configuration

The architecture requires dark theme tokens with `slate-950` background and `blue-500` accent available in `tailwind.config.ts`.

**Required HSL values** (used as CSS custom properties):

| Token              | CSS variable           | HSL value           | Tailwind equivalent |
| ------------------ | ---------------------- | ------------------- | ------------------- |
| Background         | `--background`         | `222.2 84% 4.9%`    | `slate-950`         |
| Foreground         | `--foreground`         | `210 40% 98%`       | `slate-50`          |
| Primary            | `--primary`            | `217.2 91.2% 59.8%` | `blue-500`          |
| Primary foreground | `--primary-foreground` | `222.2 47.4% 11.2%` | `slate-900`         |

**After shadcn init, verify `src/app/globals.css` contains:**

```css
.dark {
  --background: 222.2 84% 4.9%; /* slate-950 */
  --foreground: 210 40% 98%;
  --primary: 217.2 91.2% 59.8%; /* blue-500 */
  --primary-foreground: 222.2 47.4% 11.2%;
  /* ... other shadcn tokens populated by init */
}
```

**After shadcn init, verify `tailwind.config.ts` contains:**

```ts
darkMode: ["class"],
theme: {
  extend: {
    colors: {
      background: "hsl(var(--background))",
      foreground: "hsl(var(--foreground))",
      primary: {
        DEFAULT: "hsl(var(--primary))",
        foreground: "hsl(var(--primary-foreground))",
      },
      // ... other shadcn color mappings
    },
  },
},
```

If shadcn init applied different slate values, manually override only `--background` and `--primary` in the `.dark` block to the values above.

---

### NextAuth.js Version

Architecture explicitly requires `next-auth@5` (beta). After scaffold, verify:

```bash
pnpm list next-auth
```

If v4 was installed by T3, upgrade:

```bash
pnpm add next-auth@5
```

The T3 scaffold places NextAuth config at `src/server/auth/` by default. Leave this as-is — Story 1.3 will relocate it to `src/lib/auth/config.ts` per the architecture spec.

---

### Environment Files

**`.env.example`** — must be committed to source control (no secrets):

```env
# Database — tenant PostgreSQL URL
# Format: postgresql://user:password@host:port/database
DATABASE_URL="postgresql://user:password@localhost:5432/provisionflow_dev"

# NextAuth.js
# Generate: openssl rand -base64 32
NEXTAUTH_SECRET=""
NEXTAUTH_URL="http://localhost:3000"
```

**`.env.local`** — gitignored, local dev values only. Copy from `.env.example` and fill in real credentials.

> `src/env.js` (T3's `@t3-oss/env-nextjs` validation) will throw at startup if `DATABASE_URL` or `NEXTAUTH_SECRET` are missing. This is intentional — the app must not start with undefined required config.

> ⚠️ Any additional env variables added in future stories MUST be registered in `src/env.js` under the `server` or `client` schema. Never access `process.env` directly — always use the validated `env` object exported from `src/env.js`.

---

### Expected Post-Scaffold File Structure

Key files that must exist after this story completes:

```
provisionflow/
├── .env.example                     ← created/updated in this story
├── .env.local                       ← gitignored, dev values
├── .eslintrc.cjs
├── .gitignore
├── components.json                  ← created by shadcn init
├── next.config.js
├── package.json
├── pnpm-lock.yaml                   ← created by pnpm install
├── postcss.config.cjs
├── tailwind.config.ts               ← modified by shadcn init
├── tsconfig.json                    ← strict: true (do not disable)
├── prisma/
│   └── schema.prisma                ← T3 default, NOT modified in this story
├── docs/                            ← pre-existing planning artifacts, untouched
└── src/
    ├── env.js                       ← T3 env validation
    ├── middleware.ts                 ← T3 default, NOT modified in this story
    ├── app/
    │   ├── globals.css              ← modified by shadcn init (dark theme tokens)
    │   ├── layout.tsx
    │   └── page.tsx
    ├── components/
    │   └── ui/                      ← empty dir created by shadcn init
    ├── server/
    │   ├── api/
    │   │   ├── root.ts
    │   │   ├── trpc.ts              ← will be superseded in Story 1.4
    │   │   └── routers/
    │   │       └── post.ts          ← T3 example router, can be deleted
    │   ├── auth/                    ← T3 default, will be restructured in Story 1.3
    │   └── db/
    │       └── index.ts             ← T3 default Prisma client, will be REPLACED in Story 1.2
    └── types/                       ← may not exist yet, created in Story 1.3+
```

> The T3 example `post.ts` router and its associated example code can be deleted as cleanup — it is placeholder boilerplate.

---

### Project Structure Notes

**Package manager:** `pnpm` is the exclusive package manager for all subsequent stories. Never use `npm install` or `yarn add` after scaffold.

**TypeScript strict mode:** `tsconfig.json` has `"strict": true` — do not disable. TypeScript errors must be fixed, never suppressed with `@ts-ignore` unless absolutely necessary.

**T3 env validation (`src/env.js`):** All environment variables must be declared here. Access as `import { env } from "~/env"` — never `process.env.VARIABLE` directly anywhere in the codebase.

**shadcn/ui component path:** `~/components/ui/` — CLI-generated, never edited manually. Custom components go in `~/components/{feature}/`.

**`~/` path alias:** T3 configures `~/` as the `src/` directory alias in `tsconfig.json`. Use this alias in all imports — never use relative `../../` paths.

**App Router only:** T3 + shadcn init target Next.js App Router. Pages Router is not used at any point in this project.

**Prisma schema location:** `prisma/schema.prisma` — single schema, applied per-tenant at deployment time via `pnpm db:migrate:all`. The schema is not modified in Story 1.1.

### References

- T3 scaffold command and selections: [Source: docs/planning-artifacts/architecture.md#Selected Starter: T3 Stack]
- shadcn/ui init: [Source: docs/planning-artifacts/architecture.md#Selected Starter: T3 Stack]
- Dark theme tokens: [Source: docs/planning-artifacts/epics.md#Additional Requirements from Architecture]
- NextAuth.js v5 (beta): [Source: docs/planning-artifacts/architecture.md#Session Strategy — Database Sessions]
- pnpm as package manager: [Source: docs/planning-artifacts/architecture.md#Development Workflow Integration]
- `src/env.js` T3 env validation: [Source: docs/planning-artifacts/architecture.md#Complete Project Directory Structure]
- shadcn/ui "New York" + slate: [Source: docs/planning-artifacts/architecture.md#Styling Solution]
- Scope sequencing (what comes after 1.1): [Source: docs/planning-artifacts/epics.md#Epic 1 Stories 1.2–1.6]
- Implementation sequence rationale: [Source: docs/planning-artifacts/architecture.md#Decision Impact Analysis]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Cascade / Windsurf)

### Debug Log References

- `pnpm` not pre-installed → installed via `curl -fsSL https://get.pnpm.io/install.sh | sh -`
- `package.json` `packageManager` field updated from `npm@10.2.3` → `pnpm@10.32.0` to allow pnpm install
- `next lint` deprecated in Next.js 16 → replaced with `eslint ./src` using ESLint v9 + typescript-eslint flat config
- ESLint v10 + `eslint-config-next` circular JSON error → downgraded to ESLint v9 with `typescript-eslint` flat config + `globals` package

### Completion Notes List

**Adaptations due to T3 v7.40.0 (newer than story was written for):**

1. **Tailwind v4** installed (not v3) — no `tailwind.config.ts` generated. Dark theme tokens configured via OKLCH color format in `.dark` block of `src/styles/globals.css` (equivalent: slate-950 → `oklch(0.129 0.042 264.695)`, blue-500 → `oklch(0.623 0.214 259.815)`).
2. **`globals.css` location**: at `src/styles/globals.css` (not `src/app/globals.css` as story expected).
3. **shadcn v4 CLI**: uses `base-nova` preset instead of the v2 "New York / Slate" style system. CSS variables enabled (`cssVariables: true`). Dark mode via `@custom-variant dark (&:is(.dark *))`.
4. **next-auth v5** uses `AUTH_SECRET` / `AUTH_URL` (not `NEXTAUTH_SECRET` / `NEXTAUTH_URL`). `.env.example` and `src/env.js` updated accordingly.
5. **`src/env.js`** — removed required `AUTH_DISCORD_ID` / `AUTH_DISCORD_SECRET` vars (not needed; Story 1.3 replaces CredentialsProvider). Added optional `AUTH_URL`.
6. **ESLint** not included in T3 v7.40.0 scaffold → added manually: `eslint@9`, `typescript-eslint`, `globals`, flat config at `eslint.config.mjs`.
7. **`pnpm` not pre-installed** on system → installed via official install script. `packageManager` field in `package.json` updated to `pnpm@10.32.0`.

**All ACs verified:**

- AC1: T3 scaffold complete, `pnpm dev` starts ✅
- AC2: `components.json` created, `.dark` block with slate-950 + blue-500 tokens ✅
- AC3: `pnpm typecheck` → 0 errors, `pnpm lint` → 0 errors ✅
- AC4: `http://localhost:3000` → 200 response ✅

### File List

Files created or modified by this story (paths relative to repo root):

- `package.json` — updated `packageManager` to pnpm, added `lint` script; added `eslint-plugin-react-hooks` devDependency (code review fix)
- `pnpm-lock.yaml` — created by `pnpm install` (replaces `package-lock.json`)
- `eslint.config.mjs` — created (ESLint v9 flat config with typescript-eslint + react-hooks plugin added in code review)
- `components.json` — created by shadcn init
- `src/styles/globals.css` — modified by shadcn init + dark theme token overrides
- `src/lib/utils.ts` — created by shadcn init
- `src/components/ui/button.tsx` — created by shadcn init
- `src/env.js` — modified (removed Discord vars, added AUTH_URL)
- `.env.example` — modified (DATABASE_URL postgres format, AUTH_SECRET, AUTH_URL)
- `.env.local` — created (gitignored, local dev values)
- `.env` — T3 scaffold default (gitignored)
- `.gitignore` — created by T3 scaffold; added `/generated` entry (code review fix)
- `src/app/layout.tsx` — created by T3 scaffold; updated metadata to ProvisionFlow (code review fix)
- `src/app/page.tsx` — replaced T3 default with ProvisionFlow placeholder (code review fix; removes deleted post component)
- `src/server/auth/config.ts` — created by T3 scaffold; removed orphaned DiscordProvider import (code review fix)
- `src/server/auth/index.ts` — created by T3 scaffold
- `src/server/db.ts` — created by T3 scaffold
- `src/server/api/root.ts` — T3 scaffold; removed postRouter, added healthz placeholder (code review fix)
- `src/trpc/query-client.ts` — created by T3 scaffold
- `src/trpc/react.tsx` — created by T3 scaffold; removed direct `process.env.VERCEL_URL`/`PORT` access (code review fix)
- `src/trpc/server.ts` — created by T3 scaffold
- `next.config.js` — created by T3 scaffold
- `postcss.config.js` — created by T3 scaffold
- `tsconfig.json` — created by T3 scaffold
- `prisma/schema.prisma` — created by T3 scaffold; provider changed `sqlite` → `postgresql` (code review fix)
- `next-env.d.ts` — created by T3 scaffold
- `README.md` — created by T3 scaffold
- ~~`src/server/api/routers/post.ts`~~ — deleted (T3 example boilerplate, code review fix)
- ~~`src/app/_components/post.tsx`~~ — deleted (T3 example boilerplate, code review fix)

### Code Review Record

**Reviewer:** Claude Sonnet 4.5 (Cascade) — adversarial code review
**Date:** 2026-03-09
**Issues found:** 2 High, 5 Medium, 4 Low
**Issues fixed:** 2 High, 5 Medium, 3 Low (all HIGH and MEDIUM resolved)

**Fixes applied:**

- **[HIGH]** `package-lock.json` deleted — pnpm migration was incomplete; npm lockfile coexisted with `pnpm-lock.yaml`
- **[HIGH]** `prisma/schema.prisma` datasource changed `sqlite` → `postgresql` — SQLite provider was incompatible with the PostgreSQL `DATABASE_URL` documented in `.env.example` (FR49, NFR8)
- **[MEDIUM]** `/generated` added to `.gitignore` — auto-generated Prisma client was being tracked in git
- **[MEDIUM]** T3 boilerplate deleted: `src/server/api/routers/post.ts`, `src/app/_components/post.tsx`; `root.ts` updated to remove `postRouter`; `page.tsx` replaced with ProvisionFlow placeholder
- **[MEDIUM]** `src/trpc/react.tsx` `getBaseUrl()`: removed `process.env.VERCEL_URL` and `process.env.PORT` direct env access (arch rule violation); simplified to self-hosted localhost baseline
- **[MEDIUM]** `eslint.config.mjs`: added `eslint-plugin-react-hooks` (rules-of-hooks, exhaustive-deps) — critical rules lost when `eslint-config-next` was dropped; also fixed `@eslint/js` version mismatch (10.0.1 → 9.x to match `eslint@9`)
- **[MEDIUM]** `src/app/_components/post.tsx` documented in File List (was present on disk but missing from story record)
- **[LOW]** `src/app/layout.tsx` metadata updated: "Create T3 App" → "ProvisionFlow"
- **[LOW]** `src/server/auth/config.ts`: removed `DiscordProvider` import and usage — no credentials in `env.js`, Story 1.3 replaces this file entirely
- **[LOW]** `src/server/api/root.ts`: added `healthz` placeholder query — tRPC v11 `createHydrationHelpers` type inference fails with a fully empty router record

**Remaining LOW (deferred):**

- `postcss.config.cjs` vs `postcss.config.js` story notation mismatch — cosmetic, no impact

## Change Log

| Date       | Change                                                                                                                                                                                                                                                 | Author                      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| 2026-03-09 | T3 Stack scaffolded (v7.40.0), pnpm installed, shadcn v4 initialized, dark theme tokens (slate-950 / blue-500 OKLCH), ESLint v9 configured, env files set up, all ACs verified                                                                         | Claude Sonnet 4.5 (Cascade) |
| 2026-03-09 | Code review fixes: sqlite→postgresql schema, package-lock.json removed, generated/ gitignored, T3 boilerplate deleted, process.env violations fixed, react-hooks ESLint added, @eslint/js version corrected, metadata updated, DiscordProvider removed | Claude Sonnet 4.5 (Cascade) |
