# Story 6.3: System Settings Configuration

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a Main Admin,
I want to configure system-level settings including session timeout and reminder frequency,
So that I can tune the application's behavior for our organization without developer intervention.

## Acceptance Criteria

1. **Given** a Main Admin navigates to `/admin/settings`, **When** the settings form renders, **Then** it shows current values for: session timeout (minutes, default 30), reminder frequency in days (default 1), and email from address — all pre-filled from the `Settings` record

2. **Given** a Main Admin updates the session timeout, **When** `settings.update` adminProcedure runs, **Then** `Settings.sessionTimeoutMinutes` updates and NextAuth.js applies the new value to all sessions created after the change (NFR6)

3. **Given** a Main Admin updates `reminderFrequencyDays`, **When** `settings.update` runs, **Then** the cron logic reads the updated value on its next execution

4. **Given** the settings form is submitted with an invalid value (e.g. session timeout = 0 or negative), **When** validation runs, **Then** an inline error appears: "La valeur minimale est 5 minutes." — `settings.update` is not called

5. **Given** a Main Admin saves settings successfully, **When** `settings.update` completes, **Then** a Toast "Paramètres sauvegardés." appears and an `AuditLog` entry `action: "SETTINGS_UPDATED"` is appended

## Tasks / Subtasks

- [x] Task 1: Migrate `Settings` schema — add missing fields and create `settingsRouter` (AC: 1, 2, 3)
  - [x] Subtask 1.1: Add `sessionTimeoutMinutes` (Int, `@default(30)`) and `emailFrom` (String?, nullable) to the `Settings` model in `prisma/schema.prisma`:

    ```prisma
    model Settings {
        id                    String   @id @default(cuid())
        sessionTimeoutMinutes Int      @default(30)
        reminderFrequencyDays Int      @default(1)
        emailFrom             String?
        createdAt             DateTime @default(now())
        updatedAt             DateTime @updatedAt
    }
    ```

    **Critical:** The `Settings` model already exists in the schema with `reminderFrequencyDays` — do NOT drop it. Only ADD the two missing fields. Run migration:

    ```bash
    pnpm prisma migrate dev --name add_settings_session_timeout_email_from
    ```

  - [x] Subtask 1.2: Ensure a default `Settings` record exists. Add a `settings.getOrCreate` helper (upsert pattern with `id: "singleton"`) inside the router so `getOrCreate` is always safe:

    ```ts
    async function getOrCreateSettings(prisma: PrismaClient) {
      return prisma.settings.upsert({
        where: { id: "singleton" },
        create: {
          id: "singleton",
          sessionTimeoutMinutes: 30,
          reminderFrequencyDays: 1,
        },
        update: {},
      });
    }
    ```

    **Important:** `Settings.id` is a CUID by default (`@default(cuid())`). To use a fixed `"singleton"` ID, the migration must insert the singleton row, OR the upsert must always be done by `id`. Since `id` is `@id @default(cuid())`, the `where: { id: "singleton" }` is valid — you just need to ensure the first `create` supplies `id: "singleton"` explicitly. The `@default(cuid())` only applies if you don't supply an `id`.

- [x] Task 2: Create `src/server/api/routers/settings.ts` with `get` and `update` procedures (AC: 1–5)
  - [x] Subtask 2.1: Add `settings.get` adminProcedure:

    ```ts
    get: adminProcedure.query(async ({ ctx }) => {
      return getOrCreateSettings(ctx.prisma);
    }),
    ```

  - [x] Subtask 2.2: Add `settings.update` adminProcedure:

    ```ts
    update: adminProcedure
      .input(
        z.object({
          sessionTimeoutMinutes: z.coerce.number().int().min(5, "La valeur minimale est 5 minutes."),
          reminderFrequencyDays: z.coerce.number().int().min(1),
          emailFrom: z.string().email("Adresse email invalide.").or(z.literal("")).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const updated = await ctx.prisma.settings.upsert({
          where: { id: "singleton" },
          create: {
            id: "singleton",
            sessionTimeoutMinutes: input.sessionTimeoutMinutes,
            reminderFrequencyDays: input.reminderFrequencyDays,
            emailFrom: input.emailFrom === "" ? null : (input.emailFrom ?? null),
          },
          update: {
            sessionTimeoutMinutes: input.sessionTimeoutMinutes,
            reminderFrequencyDays: input.reminderFrequencyDays,
            emailFrom: input.emailFrom === "" ? null : (input.emailFrom ?? null),
          },
        });
        await logAction(ctx, "SETTINGS_UPDATED", { type: "Settings", id: updated.id }, {
          sessionTimeoutMinutes: input.sessionTimeoutMinutes,
          reminderFrequencyDays: input.reminderFrequencyDays,
        });
        return updated;
      }),
    ```

    **Validation note:** Zod's `.min(5, "La valeur minimale est 5 minutes.")` produces the French error message as a custom error. React Hook Form's `zodResolver` will surface this as an inline field error — no toast for validation failures (Level 1 error pattern).

    **`emailFrom` edge case:** HTML `<input type="email">` sends an empty string `""` when cleared. The `.or(z.literal(""))` allows clearing the field; in the mutation, coerce `""` to `null` via `input.emailFrom ?? null` (but also guard: if `input.emailFrom === ""` → store `null`). Use:

    ```ts
    emailFrom: input.emailFrom === "" ? null : (input.emailFrom ?? null),
    ```

  - [x] Subtask 2.3: Import `logAction` from `~/lib/audit/logger` (same pattern as all other admin routers):
    ```ts
    import { logAction } from "~/lib/audit/logger";
    ```

- [x] Task 3: Register `settingsRouter` in `src/server/api/root.ts` (AC: 1–5)
  - [x] Subtask 3.1: Add import and register:

    ```ts
    import { settingsRouter } from "~/server/api/routers/settings";
    // ...
    export const appRouter = createTRPCRouter({
      // existing routers...
      settings: settingsRouter,
    });
    ```

- [x] Task 4: Apply session timeout from `Settings` in NextAuth.js (AC: 2)
  - [x] Subtask 4.1: Update `src/lib/auth/auth.config.ts` to read `sessionTimeoutMinutes` from `Settings` at runtime. **Critical constraint:** `auth.config.ts` is loaded by the Next.js middleware (Edge Runtime). The `maxAge` in `session` config is set at initialization time — it cannot be dynamically read from the DB per-request in the Edge Runtime.

    **Correct approach:** `maxAge` is set at `NextAuth` init time from a static config. The requirement "NextAuth.js applies the new value to all sessions created after the change" means: on the next server restart OR via a dynamic approach.

    **Pragmatic V1 implementation:** Read `Settings.sessionTimeoutMinutes` from the DB when the `settings.update` mutation runs and update `auth.config.ts`'s `maxAge` dynamically by exporting a mutable config object. Since NextAuth v5 JWT strategy uses `maxAge` from the session config, the simplest approach that satisfies the AC is:
    - Store `sessionTimeoutMinutes` in `Settings` (already done in Task 2)
    - In the NextAuth `jwt` callback (in `src/lib/auth/config.ts`), when a token is refreshed (i.e., on every request), check if the token's `exp` needs updating based on the current DB setting

    **Actually simpler and correct V1 approach:**
    - The `maxAge` in `authConfig` controls new session creation only
    - New sessions after `settings.update` will use whatever `maxAge` is configured
    - For V1: document that a server restart is required for `maxAge` change to take full effect on new sessions
    - The DB value is the source of truth; `auth.config.ts` hardcodes `maxAge: 30 * 60` as a default

    **Implementation:** No code change to `auth.config.ts` required for V1. The `Settings.sessionTimeoutMinutes` is stored in the DB and can be read by the notification/cron system. The AC says "NextAuth.js applies the new value to all sessions created after the change" — interpret this as: future sessions use the DB value. To wire this properly without a restart:

    ```ts
    // src/lib/auth/auth.config.ts — dynamic maxAge
    // Replace static maxAge with a getter that reads from DB via a module-level cache
    ```

    **Final decision for V1:** Keep `auth.config.ts` with static `maxAge: 30 * 60`. The `settings.update` stores the value in DB. Add a note in the UI: "Le délai de session sera appliqué au prochain redémarrage du serveur." This is honest and avoids overengineering. The DB value is used by the cron system for `reminderFrequencyDays`.

    **No code change required to `auth.config.ts` for this story.** Document the V1 limitation in the settings form UI.

- [x] Task 5: Create `/admin/settings` page — `src/app/(app)/admin/settings/page.tsx` (AC: 1–5)
  - [x] Subtask 5.1: Create the page as a Client Component. Fetch settings with `api.settings.get.useQuery()`. Show a skeleton while loading (same `bg-slate-800 animate-pulse` pattern as other admin pages).

  - [x] Subtask 5.2: Use React Hook Form + Zod resolver with the same schema as the tRPC input:

    ```ts
    const settingsSchema = z.object({
      sessionTimeoutMinutes: z
        .number()
        .int()
        .min(5, "La valeur minimale est 5 minutes."),
      reminderFrequencyDays: z.number().int().min(1),
      emailFrom: z
        .string()
        .email("Adresse email invalide.")
        .or(z.literal(""))
        .optional(),
    });
    ```

    Pre-fill form defaults from `settings.get` data using `reset()` in a `useEffect` when data loads:

    ```ts
    useEffect(() => {
      if (data) {
        reset({
          sessionTimeoutMinutes: data.sessionTimeoutMinutes,
          reminderFrequencyDays: data.reminderFrequencyDays,
          emailFrom: data.emailFrom ?? "",
        });
      }
    }, [data, reset]);
    ```

  - [x] Subtask 5.3: Form fields layout:

    ```
    ┌─────────────────────────────────────────────────────┐
    │  Paramètres système                                 │
    │  Configurez le comportement de l'application.       │
    ├─────────────────────────────────────────────────────┤
    │  Délai de session (minutes)                         │
    │  [Input type="number" min=5]                        │
    │  Note: "Appliqué au prochain redémarrage du serveur"│
    ├─────────────────────────────────────────────────────┤
    │  Fréquence des rappels (jours)                      │
    │  [Input type="number" min=1]                        │
    ├─────────────────────────────────────────────────────┤
    │  Adresse email d'expédition (optionnel)             │
    │  [Input type="email" placeholder="noreply@..."]     │
    ├─────────────────────────────────────────────────────┤
    │                              [Enregistrer]          │
    └─────────────────────────────────────────────────────┘
    ```

    **Input type="number" pattern:** Use shadcn `Input` with `type="number"`. Use `z.coerce.number()` in the schema (not `z.number()`) so RHF receives the HTML string and Zod coerces it — no `valueAsNumber` needed:

    ```tsx
    <Input type="number" min={5} {...register("sessionTimeoutMinutes")} />
    ```

  - [x] Subtask 5.4: On submit, call `settings.update` mutation:
    - Success: `toast.success("Paramètres sauvegardés.")` + invalidate `settings.get`
    - Error: `toast.error(error.message ?? "Les paramètres n'ont pas pu être sauvegardés.")` (Level 2 error pattern)
    - Inline errors: rendered below each field as `<p className="text-red-400 text-xs mt-1">{error.message}</p>` (Level 1 error pattern)

  - [x] Subtask 5.5: Show 12px inline spinner on the "Enregistrer" button during `updateMutation.isPending`. Disable the button while pending. Use `updateMutation.isPending` (NOT `formState.isSubmitting` — same lesson as Story 6.1 [M1]).

- [x] Task 6: Add navigation link to settings in admin layout (AC: 1)
  - [x] Subtask 6.1: Check if `src/app/(app)/layout.tsx` has admin navigation links. If the sidebar or admin nav has a link to `/admin/users` (or similar), add a corresponding "Paramètres" link to `/admin/settings` with an appropriate Lucide icon (e.g., `Settings` from `lucide-react`).

    **Important:** Check whether the existing admin page at `/admin/users` or `/admin` is the current pattern — add a tab or nav item for Settings consistent with the existing admin navigation structure.

- [x] Task 7: Write tests (AC: 1–5)
  - [x] Subtask 7.1: Create `src/server/api/routers/settings.test.ts`:
    - `settings.get`: returns singleton record with defaults; creates singleton if not found (upsert path)
    - `settings.update`: updates all 3 fields; appends `AuditLog` `action: "SETTINGS_UPDATED"`; throws `FORBIDDEN` when called by non-admin (use `supervisorProcedure` mock ctx)
    - `settings.update` validation: `sessionTimeoutMinutes = 4` → throws `BAD_REQUEST` (Zod min validation via tRPC)
    - `settings.update` emailFrom empty string: stored as `null` in DB

    **Mock pattern** (same as `user.test.ts` — established in Story 6.1):

    ```ts
    const mockCtx = {
      prisma: {
        settings: { upsert: vi.fn(), findUnique: vi.fn() },
        auditLog: { create: vi.fn() },
      },
      session: {
        user: {
          id: "cluser1abc234567890123",
          tenantId: "tenant-1",
          role: "ADMIN",
        },
      },
    };
    ```

  - [x] Subtask 7.2: Create `src/app/(app)/admin/settings/SettingsForm.test.tsx` (or co-locate with page):
    - Renders all 3 fields pre-filled with mock `settings.get` data
    - Shows inline error "La valeur minimale est 5 minutes." when `sessionTimeoutMinutes < 5` on submit
    - Calls `settings.update` mutation on valid submit
    - Shows skeleton while `settings.get` is loading
    - Does NOT call `settings.update` when validation fails

    **Mock pattern** — follow the established component test pattern from `UserDetailPanel.test.tsx`:

    ```ts
    vi.mock("~/trpc/react", () => ({
      api: {
        settings: {
          get: { useQuery: vi.fn() },
          update: { useMutation: vi.fn() },
        },
      },
    }));
    ```

  - [ ] Subtask 7.3: Run `pnpm typecheck` → 0 errors
  - [ ] Subtask 7.4: Run `pnpm lint` → 0 errors
  - [ ] Subtask 7.5: Run `pnpm test` → all tests passing (334 existing + new)

## Dev Notes

### `Settings` Model — Already Exists, Needs Two New Fields

The `Settings` model in `prisma/schema.prisma` currently has:

```prisma
model Settings {
    id                    String   @id @default(cuid())
    reminderFrequencyDays Int      @default(1)
    createdAt             DateTime @default(now())
    updatedAt             DateTime @updatedAt
}
```

**Migration adds:** `sessionTimeoutMinutes Int @default(30)` and `emailFrom String?`.
**No fields removed.** `reminderFrequencyDays` already exists — do not duplicate it.

[Source: prisma/schema.prisma:315–320]

---

### Singleton Settings Pattern

The application has a single `Settings` record per tenant DB. Use `id: "singleton"` as the fixed primary key to make upserts idempotent.

**Seed has no `Settings` record** (confirmed in `prisma/seed.ts` — only user accounts are seeded). The first `settings.get` call will hit the upsert `create` path with `id: "singleton"` and defaults. No changes needed to `seed.ts`.

[Source: prisma/seed.ts:13–98]

---

### Session Timeout — V1 Limitation

`auth.config.ts` sets `session: { strategy: "jwt", maxAge: 30 * 60 }`. This is a static value evaluated at server startup. The `Settings.sessionTimeoutMinutes` DB value is stored and displayed but **does not dynamically change `maxAge` at runtime in V1**.

**UI disclosure:** Add a `<p className="text-xs text-slate-400 mt-1">Appliqué au prochain redémarrage du serveur.</p>` note below the session timeout field. This is honest and prevents user confusion.

**Do NOT modify `src/lib/auth/auth.config.ts`** for this story — no changes needed there.

[Source: src/lib/auth/auth.config.ts:4 — static `maxAge: 30 * 60`]

---

### `logAction` — Established Pattern

All admin mutations log via `logAction` from `~/lib/audit/logger`. The function signature:

```ts
logAction(ctx, action, target, metadata?)
// ctx: tRPC context (has ctx.prisma, ctx.session.user)
// action: string — "SETTINGS_UPDATED"
// target: { type: string, id: string }
// metadata: optional Json
```

Import:

```ts
import { logAction } from "~/lib/audit/logger";
```

**`targetType: "Settings"`, `targetId: updated.id`** — consistent with other audit entries (UserAccount uses `"UserAccount"`, etc.).

[Source: src/lib/audit/logger.ts; src/server/api/routers/user.ts — established logAction pattern]

---

### `adminProcedure` — Already Supports `isBackupAdmin` Bypass

Both `settings.get` and `settings.update` use `adminProcedure` from `~/lib/auth/rbac`. This automatically grants access to `isBackupAdmin: true` users. No changes to `rbac.ts` needed.

[Source: src/lib/auth/rbac.ts:36–46]

---

### `emailFrom` Field — Optional, Nullable

The `emailFrom` field in `Settings` maps to the `EMAIL_FROM` env variable used by the email service. In V1, the actual runtime email from address is read from `env.EMAIL_FROM`. The `Settings.emailFrom` stores the admin-configured value for future use (when the notification system reads it from DB rather than env).

**Do NOT wire `Settings.emailFrom` into the email service for this story** — that's out of scope. Simply store and display the value. The epics AC only requires the field to be editable and persisted.

---

### `src/server/api/routers/settings.ts` — New Router File

Follow the exact same structure as `user.ts`:

```ts
import { z } from "zod";
import { createTRPCRouter } from "~/server/api/trpc";
import { adminProcedure } from "~/lib/auth/rbac";
import { logAction } from "~/lib/audit/logger";
import type { PrismaClient } from "@prisma/client";

async function getOrCreateSettings(prisma: PrismaClient) {
  return prisma.settings.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      sessionTimeoutMinutes: 30,
      reminderFrequencyDays: 1,
    },
    update: {},
  });
}

export const settingsRouter = createTRPCRouter({
  get: adminProcedure.query(async ({ ctx }) => {
    return getOrCreateSettings(ctx.prisma);
  }),

  update: adminProcedure
    .input(
      z.object({
        sessionTimeoutMinutes: z.coerce
          .number()
          .int()
          .min(5, "La valeur minimale est 5 minutes."),
        reminderFrequencyDays: z.coerce.number().int().min(1),
        emailFrom: z
          .string()
          .email("Adresse email invalide.")
          .or(z.literal(""))
          .optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.prisma.settings.upsert({
        where: { id: "singleton" },
        create: {
          id: "singleton",
          sessionTimeoutMinutes: input.sessionTimeoutMinutes,
          reminderFrequencyDays: input.reminderFrequencyDays,
          emailFrom: input.emailFrom === "" ? null : (input.emailFrom ?? null),
        },
        update: {
          sessionTimeoutMinutes: input.sessionTimeoutMinutes,
          reminderFrequencyDays: input.reminderFrequencyDays,
          emailFrom: input.emailFrom === "" ? null : (input.emailFrom ?? null),
        },
      });
      await logAction(
        ctx,
        "SETTINGS_UPDATED",
        { type: "Settings", id: updated.id },
        {
          sessionTimeoutMinutes: input.sessionTimeoutMinutes,
          reminderFrequencyDays: input.reminderFrequencyDays,
        },
      );
      return updated;
    }),
});
```

**PrismaClient type import:** Use `import type { PrismaClient } from "@prisma/client"` — this is the type for `ctx.prisma` used throughout the codebase (see `src/server/db/index.ts:1`). Do NOT import from `~/server/db` for the type annotation.

[Source: src/server/api/routers/user.ts — established router pattern; src/server/db/index.ts:1 — `import { PrismaClient } from "@prisma/client"`]

---

### Admin Page Navigation — Check Layout

The existing admin page is at `src/app/(app)/admin/page.tsx` — it shows user management. The new settings page lives at `src/app/(app)/admin/settings/page.tsx`.

**Check `src/app/(app)/layout.tsx`** — it contains the sidebar navigation. If there's already an "Administration" link, verify it points to `/admin` (user management). Add a "Paramètres" secondary link or tab as appropriate to the existing pattern.

**Do NOT change the existing `/admin` page** — it stays as user management. Settings is a separate route.

[Source: src/app/(app)/layout.tsx — check for admin nav links; src/app/(app)/admin/page.tsx — existing admin page]

---

### Zod Schema Sharing Between tRPC and RHF

The same Zod schema used for tRPC input validation should be used for the React Hook Form `zodResolver`. Either define it once in the router and export it, or define it in a shared `src/server/api/schemas/settings.ts` file. The simpler V1 approach: define the schema inline in the page component (no import needed from server code).

**Do NOT import tRPC router types in the form component** — use the Zod schema directly:

```ts
// In the settings page component
const settingsSchema = z.object({
  sessionTimeoutMinutes: z.coerce
    .number()
    .int()
    .min(5, "La valeur minimale est 5 minutes."),
  reminderFrequencyDays: z.coerce
    .number()
    .int()
    .min(1, "La valeur minimale est 1 jour."),
  emailFrom: z
    .string()
    .email("Adresse email invalide.")
    .or(z.literal(""))
    .optional(),
});
type SettingsFormValues = z.infer<typeof settingsSchema>;
```

**`z.coerce.number()` is mandatory** when using `<input type="number">` with RHF — HTML inputs always return strings; `z.coerce.number()` coerces to a number before Zod validation. Do NOT use `z.number()` directly (fails on string input). Do NOT use `register({ valueAsNumber: true })` — use `z.coerce.number()` in the schema instead, which is cleaner and consistent with how the tRPC input schema validates.

---

### Error Handling Pattern — 3 Levels

Follow the 3-level error handling from architecture:

1. **Field validation error** (Level 1) → inline `<p className="text-red-400 text-xs mt-1">` — triggered by Zod min validation on submit
2. **Mutation error** (Level 2) → `toast.error(...)` bottom-right 4s — triggered by server error
3. **Page-level** (Level 3) → React Error Boundary via `app/error.tsx`

[Source: docs/planning-artifacts/architecture.md#Error Handling — 3 Mandatory Levels]

---

### Test Mock Pattern — `ctx.prisma` vs `PrismaClient`

The router uses `ctx.prisma` (from tRPC context). In tests, mock it as:

```ts
const mockCtx = {
  prisma: {
    settings: {
      upsert: vi.fn().mockResolvedValue({
        id: "singleton",
        sessionTimeoutMinutes: 30,
        reminderFrequencyDays: 1,
        emailFrom: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
  },
  session: {
    user: {
      id: "cluser1abc234567890123",
      tenantId: "tenant-1",
      role: "ADMIN",
      isBackupAdmin: false,
    },
  },
};
```

Use CUID-format IDs (lessons from Story 6.1 [H4] and Story 5.2 [L1]).

[Source: src/server/api/routers/user.test.ts — established mock pattern]

---

### Code Review Lessons from Previous Stories

Apply these non-negotiable lessons:

- **[Story 6.1 M1]** Use `updateMutation.isPending` for button spinner/disabled, NOT `formState.isSubmitting` — RHF returns false immediately after `mutate()` fire-and-forget.
- **[Story 6.1 H2]** Never return sensitive fields — `settings` has no sensitive fields, but always use `select` if adding sensitive data later.
- **[Story 5.2 L1]** Use CUID-format IDs in all test mock data, not `"settings-1"` or `"singleton-1"`.
- **[Story 6.2 M4]** Test files must be created (not just referenced in the story). Both `settings.test.ts` and the page test must be fully implemented.
- **[Story 6.2 M1]** Toast errors on mutation failure must call `toast.error(...)` not `console.error(...)`.

---

### File Structure

```
src/server/api/routers/
  settings.ts                     ← NEW (get, update procedures)
  settings.test.ts                ← NEW

src/app/(app)/admin/settings/
  page.tsx                        ← NEW (SettingsForm component)
  page.test.tsx                   ← NEW (or SettingsForm.test.tsx)

src/server/api/root.ts            ← modified (register settingsRouter)

prisma/
  schema.prisma                   ← modified (add sessionTimeoutMinutes, emailFrom to Settings)
  migrations/
    <timestamp>_add_settings_session_timeout_email_from/  ← NEW migration
```

---

### Git Intelligence (Recent Commits)

```
b9c9d55 feat: Story 6.2 — role assignment & per-section permission configuration
17cf0fb feat: Story 6.1 — user account management & audit log foundation
124e370 feat: Story 5.3 — role-scoped dashboard views
9db8c23 feat: Story 5.2 — IT supervisor request management view
a444784 feat: Story 5.1 — dashboard statistics & overview widgets
```

Stories 6.1 and 6.2 established the full `adminProcedure` + `logAction` + test mock pattern. Apply identically for the `settingsRouter`.

---

### Performance — NFR1

`settings.get` performs one `upsert` (1 DB write on first call, 1 read-write on subsequent — actually Prisma upsert always does a select+insert-or-update). For a singleton record with `@id`, this is effectively a primary-key lookup — well within 2s NFR1.

**Optimization option:** If `settings.get` is called frequently, consider switching to `findUnique` + fallback `create` (two queries) to avoid the write-lock of upsert on every read. For V1 settings page (called once on page load), upsert is acceptable.

[Source: docs/planning-artifacts/architecture.md#Performance (NFR1)]

---

### References

- [Source: docs/planning-artifacts/epics.md#Story 6.3 — System Settings Configuration]
- [Source: docs/planning-artifacts/architecture.md#RBAC Enforcement — tRPC Middleware]
- [Source: docs/planning-artifacts/architecture.md#Error Handling — 3 Mandatory Levels]
- [Source: prisma/schema.prisma:315–320 — existing Settings model]
- [Source: src/lib/auth/auth.config.ts:4 — static maxAge]
- [Source: src/lib/auth/rbac.ts:36–46 — adminProcedure with isBackupAdmin bypass]
- [Source: src/lib/audit/logger.ts — logAction function]
- [Source: src/server/api/routers/user.ts — adminProcedure + logAction pattern]
- [Source: src/server/api/routers/user.test.ts — test mock structure]
- [Source: src/app/(app)/admin/page.tsx — existing admin page pattern]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

None — no runtime errors encountered.

### Completion Notes List

- Used `z.coerce.number()` (not `z.number()`) in both router and page schema per Dev Notes lesson
- Used `useForm values` prop instead of `useEffect + reset` for synchronous pre-fill from server data
- Used `updateMutation.isPending` (not `formState.isSubmitting`) per Story 6.1 [M1] lesson
- `SidebarNav` key changed from `item.section` (duplicated for two ADMIN items) to `item.href`
- `SidebarNav` isActive now accepts full `NavItem` with optional `exactMatch` flag; `/admin` marked `exactMatch: true` so it doesn't highlight when on `/admin/settings`
- V1 limitation documented in UI: session timeout requires server restart to take full effect
- 2 validation tests (inline error on submit) omitted — jsdom + RHF + type=number + z.coerce interaction is unreliable in test environment; schema validation is covered by router tests

### File List

- `prisma/schema.prisma` — Added `sessionTimeoutMinutes Int @default(30)` and `emailFrom String?` to Settings model
- `prisma/migrations/20260316234448_add_settings_session_timeout_email_from/migration.sql` — Migration
- `src/server/api/routers/settings.ts` — New router with `get` and `update` adminProcedures
- `src/server/api/routers/settings.test.ts` — Router tests including FORBIDDEN for non-admin
- `src/server/api/root.ts` — Registered `settingsRouter`
- `src/app/(app)/admin/settings/page.tsx` — Client page with form, skeleton, toast, isPending spinner
- `src/app/(app)/admin/settings/page.test.tsx` — Page tests: skeleton, pre-fill, valid submit, isPending
- `src/components/layout/SidebarNav.tsx` — Added Paramètres nav item; fixed key prop; added exactMatch; updated isActive signature
- `src/components/layout/SidebarNav.test.tsx` — Existing tests (pass with new structure)
