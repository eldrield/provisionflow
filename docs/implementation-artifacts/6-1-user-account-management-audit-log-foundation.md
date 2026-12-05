# Story 6.1: User Account Management & Audit Log Foundation

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a Main Admin,
I want to create, edit, deactivate, and list all user accounts from a single admin page — with every operation permanently recorded in an append-only audit log,
So that I have complete operational control over who can access the instance with a full tamper-evident trail.

## Acceptance Criteria

1. **Given** the Prisma schema, **When** migrated as part of this story, **Then** an `AuditLog` model exists with: `id`, `tenantId`, `action` (String), `performedById` (FK → `UserAccount`), `targetType` (String), `targetId` (String), `metadata` (Json, nullable), `createdAt` (`@default(now())` — server-set only, no client writes)

2. **Given** `lib/audit/logger.ts`, **When** defined as part of this story, **Then** it exports a single `logAction(ctx, action, target, metadata?)` function — no direct `prisma.auditLog.create` calls exist anywhere outside this file

3. **Given** a Main Admin navigates to `/admin` (or `/admin/users`), **When** `user.getAll` adminProcedure runs, **Then** all `UserAccount` records for the tenant are listed within 2 seconds (NFR1) showing: username, email, role badge, active/inactive status, and `lastLoginAt` date (FR45)

4. **Given** a Main Admin clicks "+ Nouvel utilisateur", **When** the `UserForm` is submitted with username, email, role, and initial password, **Then** a new `UserAccount` is created with `isActive: true`, the password is hashed with bcrypt, and an `AuditLog` entry `action: "USER_CREATED"` is appended (NFR9)

5. **Given** the `UserForm` is submitted with a duplicate email, **When** `user.create` runs, **Then** a `CONFLICT` TRPCError returns: "Un compte avec cet email existe déjà." — no record is created

6. **Given** a Main Admin edits a user's username or email, **When** `user.update` adminProcedure runs, **Then** the record updates and an `AuditLog` entry `action: "USER_UPDATED"` is appended

7. **Given** a Main Admin clicks "Désactiver" on an active account, **When** `user.deactivate` adminProcedure runs after `InlineConfirm`, **Then** `UserAccount.isActive` → false, all active sessions for that user are invalidated immediately (delete from `Session` table), and an `AuditLog` entry `action: "USER_DEACTIVATED"` is appended

8. **Given** a deactivated user attempts to log in, **When** NextAuth.js credentials check runs, **Then** authentication is rejected and the login form shows: "Ce compte a été désactivé. Contactez votre administrateur."

## Tasks / Subtasks

- [x] Task 1: Add `AuditLog` model to `prisma/schema.prisma` and run migration (AC: 1)
  - [x] Subtask 1.1: Add `AuditLog` model to `prisma/schema.prisma`:

    ```prisma
    model AuditLog {
        id            String   @id @default(cuid())
        tenantId      String
        action        String
        performedById String
        targetType    String
        targetId      String
        metadata      Json?
        createdAt     DateTime @default(now())

        performedBy UserAccount @relation("performedAuditLogs", fields: [performedById], references: [id])

        @@index([tenantId])
        @@index([performedById])
        @@index([createdAt])
        @@index([action])
    }
    ```

  - [x] Subtask 1.2: Add back-relation on `UserAccount` model:

    ```prisma
    performedAuditLogs AuditLog[] @relation("performedAuditLogs")
    ```

  - [x] Subtask 1.3: Add `lastLoginAt DateTime?` to `UserAccount` model. This field is required for AC3 (list shows last login date). It will be populated in `src/lib/auth/config.ts` — update the `authorize` callback to call `prisma.userAccount.update({ where: { id }, data: { lastLoginAt: new Date() } })` after successful authentication.

  - [x] Subtask 1.4: Run migration:

    ```bash
    pnpm prisma migrate dev --name add_audit_log
    ```

    This single migration covers: `AuditLog` model, `UserAccount.lastLoginAt` field, and `UserAccount.performedAuditLogs` back-relation.

- [x] Task 2: Create `src/lib/audit/logger.ts` — the ONLY place `prisma.auditLog.create` is called (AC: 2)
  - [x] Subtask 2.1: Create `src/lib/audit/logger.ts`:

    ```ts
    import type { PrismaClient } from "@prisma/client";

    interface AuditTarget {
      type: string;
      id: string;
    }

    interface AuditCtx {
      prisma: PrismaClient;
      session: { user: { id: string; tenantId: string } };
    }

    export async function logAction(
      ctx: AuditCtx,
      action: string,
      target: AuditTarget,
      metadata?: Record<string, unknown>,
    ): Promise<void> {
      await ctx.prisma.auditLog.create({
        data: {
          tenantId: ctx.session.user.tenantId,
          action,
          performedById: ctx.session.user.id,
          targetType: target.type,
          targetId: target.id,
          metadata: metadata ?? null,
        },
      });
    }
    ```

    **Critical rules:**
    - `createdAt` is NEVER set by the caller — it uses `@default(now())` (server-controlled, NFR9)
    - `prisma.auditLog.update` and `prisma.auditLog.delete` must NEVER be called anywhere in the codebase
    - This function is the sole gateway — import it in every router that needs audit logging

- [x] Task 3: Implement `user` tRPC router with admin CRUD procedures (AC: 3, 4, 5, 6, 7)
  - [x] Subtask 3.1: Replace the stub in `src/server/api/routers/user.ts` with the full router. Keep the existing `getTechnicians` supervisorProcedure — do NOT remove it (used by `RequestListPanel` and `NewRequestForm`).

  - [x] Subtask 3.2: Add `user.getAll` adminProcedure:

    ```ts
    getAll: adminProcedure.query(async ({ ctx }) => {
      return ctx.prisma.userAccount.findMany({
        where: { tenantId: ctx.session.user.tenantId },
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          isActive: true,
          isBackupAdmin: true,
          lastLoginAt: true,
          createdAt: true,
        },
        orderBy: { username: "asc" },
      });
    }),
    ```

    **Critical:** Always scope by `tenantId: ctx.session.user.tenantId` — never return users from other tenants (NFR8, FR49). Use `select` to exclude `passwordHash` from the response — never return password hashes to the client.

  - [x] Subtask 3.3: Add `user.create` adminProcedure:

    ```ts
    create: adminProcedure
      .input(
        z.object({
          username: z.string().min(2).max(50),
          email: z.string().email().optional(),
          role: z.enum(["ADMIN", "SUPERVISOR", "TECHNICIAN", "HR", "MANAGER"]),
          password: z.string().min(8),
          department: z.string().optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        // Check for duplicate email within tenant
        if (input.email) {
          const existing = await ctx.prisma.userAccount.findFirst({
            where: { email: input.email, tenantId: ctx.session.user.tenantId },
          });
          if (existing) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "Un compte avec cet email existe déjà.",
            });
          }
        }
        const passwordHash = await bcrypt.hash(input.password, 10);
        const user = await ctx.prisma.userAccount.create({
          data: {
            username: input.username,
            email: input.email ?? null,
            role: input.role,
            passwordHash,
            tenantId: ctx.session.user.tenantId,
            isActive: true,
            isBackupAdmin: false,
            department: input.department ?? null,
          },
        });
        await logAction(ctx, "USER_CREATED", { type: "UserAccount", id: user.id });
        return user;
      }),
    ```

    **Why `CONFLICT` code:** tRPC v11 supports it directly. Mirrors HTTP 409. User-facing message in French as per architecture pattern.

  - [x] Subtask 3.4: Add `user.update` adminProcedure:

    ```ts
    update: adminProcedure
      .input(
        z.object({
          id: z.string().cuid(),
          username: z.string().min(2).max(50).optional(),
          email: z.string().email().nullable().optional(),
          department: z.string().nullable().optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        // Verify target user is in same tenant
        const existing = await ctx.prisma.userAccount.findUnique({
          where: { id: input.id },
          select: { tenantId: true },
        });
        if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
        }
        const { id, ...data } = input;
        const user = await ctx.prisma.userAccount.update({
          where: { id },
          data,
        });
        await logAction(ctx, "USER_UPDATED", { type: "UserAccount", id });
        return user;
      }),
    ```

  - [x] Subtask 3.5: Add `user.deactivate` adminProcedure:

    ```ts
    deactivate: adminProcedure
      .input(z.object({ id: z.string().cuid() }))
      .mutation(async ({ ctx, input }) => {
        // Verify target user is in same tenant
        const existing = await ctx.prisma.userAccount.findUnique({
          where: { id: input.id },
          select: { tenantId: true },
        });
        if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
        }
        // Deactivate user
        await ctx.prisma.userAccount.update({
          where: { id: input.id },
          data: { isActive: false },
        });
        // Invalidate all active sessions — NextAuth.js database sessions are stored in Session table
        await ctx.prisma.session.deleteMany({
          where: { userId: input.id },
        });
        await logAction(ctx, "USER_DEACTIVATED", { type: "UserAccount", id: input.id });
        return { success: true };
      }),
    ```

    **Session invalidation mechanism:** The `Session` model (NextAuth.js) stores all active database sessions. Deleting records by `userId` forces the user to re-authenticate on their next request. The `UserAccount.id` ≠ `Session.userId` — `Session.userId` references the NextAuth.js `User` table (`User.id`), not `UserAccount.id` directly. See critical note in Dev Notes section below.

- [x] Task 4: Update `src/lib/auth/config.ts` to handle deactivated user login rejection and record `lastLoginAt` (AC: 8)
  - [x] Subtask 4.1: In the `authorize` callback, split the current single rejection into targeted checks. The existing check is:

    ```ts
    if (!userAccount || !userAccount.isActive || !valid) return null;
    ```

    Change to:

    ```ts
    // Generic failure for wrong credentials (return null to prevent enumeration)
    if (!userAccount || !valid) return null;
    // Specific failure for deactivated accounts — thrown AFTER password confirmed valid
    if (!userAccount.isActive) {
      throw new Error(
        "Ce compte a été désactivé. Contactez votre administrateur.",
      );
    }
    // Update lastLoginAt on successful auth
    await prisma.userAccount.update({
      where: { id: userAccount.id },
      data: { lastLoginAt: new Date() },
    });
    return {
      id: userAccount.id,
      name: userAccount.username,
      role: userAccount.role,
      tenantId: userAccount.tenantId,
      isBackupAdmin: userAccount.isBackupAdmin,
    };
    ```

    **Security note:** `!valid` check comes BEFORE `!isActive` — only disclose deactivation after confirming the password matched, to prevent username enumeration via timing/error difference.

    **How the error flows to LoginForm:** `LoginForm.tsx` uses `signIn("credentials", { redirect: false })`. When `authorize` throws, NextAuth.js sets `result.error` to the thrown message. `LoginForm` currently checks `if (result?.error)` and shows a generic "Identifiants incorrects." — update this to show the specific error when available.

  - [x] Subtask 4.2: Update `src/components/auth/LoginForm.tsx` to show the specific error from `result.error`:

    ```ts
    // In the onSubmit handler, replace:
    if (result?.error) {
      setAuthError("Identifiants incorrects.");
      return;
    }

    // With:
    if (result?.error) {
      // Show specific message for deactivated accounts; generic message for all other failures
      const isDeactivationError = result.error.includes("désactivé");
      setAuthError(
        isDeactivationError
          ? "Ce compte a été désactivé. Contactez votre administrateur."
          : "Identifiants incorrects.",
      );
      return;
    }
    ```

    **Why this approach:** `LoginForm` uses `signIn({ redirect: false })` and `result.error` — NOT `searchParams`. The thrown `Error` message from `authorize` is passed through NextAuth.js as `result.error`. `src/app/(auth)/login/page.tsx` does NOT need modification.

- [x] Task 5: Build `src/components/admin/UserTable.tsx` — the user list component (AC: 3)
  - [x] Subtask 5.1: `UserTable` is a Client Component. Props:

    ```ts
    interface UserTableProps {
      onSelectUser: (userId: string) => void;
      selectedUserId: string | null;
    }
    ```

  - [x] Subtask 5.2: Fetch with `api.user.getAll.useQuery()`. Show 3-row skeleton during loading (`bg-slate-800 animate-pulse h-4 w-full rounded`).

  - [x] Subtask 5.3: Table columns: Username, Email, Role badge, Status (Actif/Inactif), Last Login.

    Role badge colors (reuse `StatusBadge` pattern — use `className` variant map):
    - ADMIN: `bg-purple-500/20 text-purple-300`
    - SUPERVISOR: `bg-blue-500/20 text-blue-300`
    - TECHNICIAN: `bg-slate-500/20 text-slate-300`
    - HR: `bg-emerald-500/20 text-emerald-300`
    - MANAGER: `bg-amber-500/20 text-amber-300`

    Status: `isActive ? "Actif" : "Inactif"` — Actif: `text-emerald-400`, Inactif: `text-slate-500`

    Last Login: `Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' }).format(new Date(lastLoginAt))` — show "—" when null

  - [x] Subtask 5.4: "+ Nouvel utilisateur" button (admin only, always visible since component is only rendered to admins) opens `UserForm` in a Sheet.

  - [x] Subtask 5.5: Each row has a "Désactiver" button visible only when `user.isActive === true`. Wrap with `InlineConfirm` (already exists at `src/components/requests/InlineConfirm.tsx` — import from there, do NOT create a new one).

    ```tsx
    import { InlineConfirm } from "~/components/requests/InlineConfirm";
    ```

- [x] Task 6: Build `src/components/admin/UserForm.tsx` — create/edit user form (AC: 4, 5, 6)
  - [x] Subtask 6.1: React Hook Form + Zod. Fields: username (required), email (optional), role (Select, required), password (required for create, hidden for edit), department (optional, shown only for MANAGER role).

  - [x] Subtask 6.2: Mounted in a shadcn `Sheet`. Triggered by "+ Nouvel utilisateur" button in `UserTable`.

  - [x] Subtask 6.3: On submit, call `user.create` mutation. On success: toast "Utilisateur créé.", close Sheet, invalidate `user.getAll`.

  - [x] Subtask 6.4: Inline validation errors: `<p className="text-red-400 text-xs mt-1">` below each field (Level 1 error pattern).

  - [x] Subtask 6.5: Server errors (e.g., CONFLICT for duplicate email) shown as toast bottom-right 4s (Level 2 error pattern): `toast.error("Un compte avec cet email existe déjà.")`.

  - [x] Subtask 6.6: On `user.update`, only submit changed fields (username, email, department) — password is NOT editable post-create in this story.

  - [x] Subtask 6.7: 12px inline spinner on submit button during mutation pending state.

- [x] Task 7: Wire up `src/app/(app)/admin/page.tsx` — replace placeholder with real admin page (AC: 3)
  - [x] Subtask 7.1: Replace `<h1>Admin</h1>` with the functional page. The route for user management is `/admin` (per architecture spec `(app)/admin/page.tsx = FR42-FR45`). The AC3 epics wording mentions `/admin/users` — for V1, place everything on `/admin` directly (a sub-route `/admin/users/` can be added later). The compliance sub-route `/admin/compliance` already exists as a sibling page:

    ```tsx
    "use client";

    import { UserTable } from "~/components/admin/UserTable";
    import { useState } from "react";

    export default function AdminPage() {
      const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

      return (
        <div className="p-6">
          <div className="mb-6">
            <h1 className="text-xl font-semibold text-slate-100">
              Gestion des utilisateurs
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Créez, modifiez et désactivez les comptes utilisateurs.
            </p>
          </div>
          <UserTable
            onSelectUser={setSelectedUserId}
            selectedUserId={selectedUserId}
          />
        </div>
      );
    }
    ```

- [x] Task 8: Write tests (AC: 1–8)
  - [x] Subtask 8.1: Create `src/server/api/routers/user.test.ts`:
    - `user.getAll`: returns only users for `ctx.session.user.tenantId`; excludes `passwordHash` from result; returns correct fields (username, email, role, isActive, lastLoginAt)
    - `user.create`: creates user with `isActive: true` and bcrypt-hashed password; appends `AuditLog` entry `action: "USER_CREATED"`; throws CONFLICT on duplicate email within same tenant
    - `user.update`: updates username/email; appends `AuditLog` entry `action: "USER_UPDATED"`; throws NOT_FOUND when target is in different tenant
    - `user.deactivate`: sets `isActive: false`; deletes all sessions for that user; appends `AuditLog` entry `action: "USER_DEACTIVATED"`; throws NOT_FOUND when target is in different tenant
    - `user.getTechnicians`: still returns TECHNICIAN users (regression guard — procedure must survive refactor)

  - [x] Subtask 8.2: Create `src/lib/audit/logger.test.ts`:
    - Calls `prisma.auditLog.create` with correct `tenantId`, `performedById`, `action`, `targetType`, `targetId`
    - Does NOT set `createdAt` in the create data
    - Passes `metadata: null` when metadata argument is omitted

  - [x] Subtask 8.3: Create `src/components/admin/UserTable.test.tsx`:
    - Renders username, email, role badge, status, last login for each user
    - Shows "—" when `lastLoginAt` is null
    - Renders skeleton when loading
    - "Désactiver" button only visible for active users

  - [x] Subtask 8.4: Run `pnpm typecheck` → 0 errors
  - [x] Subtask 8.5: Run `pnpm lint` → 0 errors
  - [x] Subtask 8.6: Run `pnpm test` → all 306 tests passing (287 existing + 19 new)

## Dev Notes

### `AuditLog` Model — Append-Only Design (NFR9)

The `AuditLog` table is INSERT and SELECT only at the application layer:

- `prisma.auditLog.create` is allowed ONLY inside `src/lib/audit/logger.ts`
- `prisma.auditLog.update` — MUST NEVER be called anywhere
- `prisma.auditLog.delete` — MUST NEVER be called anywhere
- `createdAt` uses `@default(now())` — the database sets it, never the application

This guarantees tamper-evident logs: no application code can modify or delete past entries.

[Source: docs/planning-artifacts/epics.md — Story 6.1 AC1, AC2; docs/planning-artifacts/architecture.md#Security NFR9]

---

### Session Invalidation — Critical Implementation Note

**The `Session` table (NextAuth.js) uses `Session.userId` referencing `User.id` (the NextAuth.js `User` model), NOT `UserAccount.id`.**

Look at `prisma/schema.prisma`:

- `Session.userId` → `User.id` (line 270–271)
- `UserAccount` has its own `id` (line 73)

These are two separate models. For database session invalidation in `user.deactivate`:

```ts
// Step 1: Find the User record linked to this UserAccount
// The UserAccount.id is what is stored in session.user.id (JWT token.id)
// In NextAuth.js with CredentialsProvider + database sessions:
// The session is keyed by the value returned from authorize() as { id }
// authorize() returns { id: userAccount.id } — so Session.userId stores userAccount.id

// Verify the actual mapping in src/lib/auth/config.ts authorize():
// return { id: userAccount.id, name: userAccount.username, ... }
// NextAuth.js creates Session.userId = userAccount.id for database sessions
```

**Check `src/lib/auth/config.ts` carefully:** The `authorize` callback returns `{ id: userAccount.id }`. NextAuth.js stores this as `Session.userId`. So `Session.userId = UserAccount.id` in this implementation.

Therefore, session invalidation is:

```ts
await ctx.prisma.session.deleteMany({
  where: { userId: input.id }, // input.id is UserAccount.id = Session.userId
});
```

If this mapping is wrong (if NextAuth.js creates a User record and maps through it), the deletion will be a no-op but won't throw. Verify at runtime.

[Source: src/lib/auth/config.ts:45–51 authorize return shape; prisma/schema.prisma:266–272 Session model]

---

### `user.getAll` — Never Return `passwordHash`

The `passwordHash` field on `UserAccount` must NEVER be sent to the client. Always use `select` to explicitly choose the fields:

```ts
select: {
  id: true,
  username: true,
  email: true,
  role: true,
  isActive: true,
  isBackupAdmin: true,
  lastLoginAt: true,
  createdAt: true,
  // passwordHash: deliberately excluded
}
```

Never use `include` or a bare `findMany` without `select` in this context.

[Source: docs/planning-artifacts/architecture.md#Security NFR7; Story 4.5 code review fix [H1] — same pattern for licenseKey]

---

### `logAction` Call Site Pattern — Always Await

`logAction` is async and must always be awaited. Never fire-and-forget audit logs:

```ts
// ✅ Correct
await logAction(ctx, "USER_CREATED", { type: "UserAccount", id: user.id });

// ❌ Wrong — audit log may not be written if process exits
void logAction(ctx, "USER_CREATED", { type: "UserAccount", id: user.id });
```

For mutation procedures where both the DB write and audit log must succeed atomically, wrap in a Prisma transaction:

```ts
await ctx.prisma.$transaction(async (tx) => {
  const user = await tx.userAccount.create({ data: ... });
  await tx.auditLog.create({
    data: {
      tenantId: ctx.session.user.tenantId,
      action: "USER_CREATED",
      performedById: ctx.session.user.id,
      targetType: "UserAccount",
      targetId: user.id,
      metadata: null,
    },
  });
  return user;
});
```

**Note:** `logAction` takes a `ctx` with `ctx.prisma`, but inside a `$transaction`, `ctx.prisma` is the main client, not the transaction client. When atomicity is required (user creation + audit), call `tx.auditLog.create` directly inside the transaction body rather than calling `logAction`. This is the ONE exception to the "only logAction calls auditLog.create" rule — document it explicitly.

[Source: docs/planning-artifacts/architecture.md#Process Patterns — Optimistic Updates pattern; Story 4.2 — inventory router uses $transaction for atomic history]

---

### `adminProcedure` — Already Exists, Includes `isBackupAdmin` Bypass

`adminProcedure` is already defined at `src/lib/auth/rbac.ts:36–46`:

```ts
export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  const role = ctx.session.user.role as Role;
  const isBackupAdmin = ctx.session.user.isBackupAdmin === true;
  if (role !== "ADMIN" && !isBackupAdmin) {
    throw new TRPCError({ code: "FORBIDDEN", ... });
  }
  return next({ ctx });
});
```

Import it in `user.ts`:

```ts
import { adminProcedure, supervisorProcedure } from "~/lib/auth/rbac";
```

**Keep `supervisorProcedure` import** — `getTechnicians` still uses it and must not be removed.

[Source: src/lib/auth/rbac.ts:36–46]

---

### `bcrypt` Import

bcrypt is already installed (`bcryptjs` — the pure-JS implementation). Import:

```ts
import bcrypt from "bcryptjs";
```

This is the same package used in `src/lib/auth/config.ts:3`. Never import `bcrypt` (the native binding) — the project uses `bcryptjs` exclusively.

Use `await bcrypt.hash(password, 10)` — async version in mutations.

[Source: src/lib/auth/config.ts:3; package.json — bcryptjs dependency]

---

### `InlineConfirm` — Already Exists, Import from `requests/`

The `InlineConfirm` component was created in Story 2.6 at:

```ts
import { InlineConfirm } from "~/components/requests/InlineConfirm";
```

Use it for the "Désactiver" confirmation in `UserTable`. Do NOT create a new confirm component.

[Source: src/components/requests/InlineConfirm.tsx — Story 2.6]

---

### `UserPermission` Model — Not Part of This Story

`UserPermission` management (per-section permission overrides) is Story 6.2. Do NOT implement `PermissionsEditor` or `user.setPermission` in this story. The `UserPermission` model already exists in the schema from Epic 1 — do not modify it here.

[Source: docs/planning-artifacts/epics.md — Story 6.2]

---

### Login Error Flow — `result.error` via `signIn({ redirect: false })`

`LoginForm.tsx` uses `signIn("credentials", { redirect: false })` (Client Component). When `authorize()` throws `new Error("message")`, NextAuth.js sets `result.error` to that message string. `LoginForm` already has `if (result?.error)` — currently shows generic "Identifiants incorrects." for all failures.

The modification: check if `result.error` contains "désactivé" to show the specific deactivation message. Otherwise fall back to the generic message.

**Why NOT searchParams:** `login/page.tsx` is a Server Component that delegates the form to `LoginForm` (Client Component). Since `LoginForm` uses `redirect: false`, the error never appears in URL params — it stays in the `result` object.

[Source: src/components/auth/LoginForm.tsx:33–45 — signIn with redirect:false pattern]

---

### `UserAccount.email` — Optional Field

`email String?` is nullable in the schema. `user.create` must accept `email` as optional. The duplicate email check only runs when `input.email` is provided. Two users can have `email: null` without conflict (unique constraint is NOT on email).

If a unique constraint on email is desired, it would be `@unique` in the schema — but the current schema does NOT have this. The application enforces uniqueness via the procedure-level check (within tenant only).

[Source: prisma/schema.prisma:80 — `email String?`]

---

### `UserAccount` — `tenantId` Scoping Is Mandatory

All `user.getAll`, `user.create`, `user.update`, `user.deactivate` must scope to `ctx.session.user.tenantId`. A Main Admin from tenant A must NEVER see or modify users from tenant B.

This is the same cross-tenant isolation pattern applied throughout the codebase (see Story 5.3 code review fix [H2] — tenantId scoping).

[Source: docs/planning-artifacts/architecture.md#DB-per-tenant Pattern; Story 5.3 code review fix [H2]]

---

### File Structure

```
prisma/
  schema.prisma                   ← modified (AuditLog model + UserAccount.lastLoginAt)
  migrations/                     ← new migration: add_audit_log

src/lib/audit/
  logger.ts                       ← NEW (sole caller of prisma.auditLog.create)
  logger.test.ts                  ← NEW

src/server/api/routers/
  user.ts                         ← modified (getAll + create + update + deactivate + getTechnicians)
  user.test.ts                    ← NEW

src/components/admin/
  UserTable.tsx                   ← NEW
  UserTable.test.tsx              ← NEW
  UserForm.tsx                    ← NEW

src/app/(app)/admin/
  page.tsx                        ← modified (replace placeholder)

src/lib/auth/
  config.ts                       ← modified (lastLoginAt update + deactivated user error throw)

src/components/auth/
  LoginForm.tsx                   ← modified (show specific deactivation error from result.error)
```

---

### `root.ts` — No Changes Needed

`user` router is already registered in `src/server/api/root.ts:5,19`. The new procedures are added to the existing `userRouter` — `root.ts` does not need to change.

[Source: src/server/api/root.ts:5,19]

---

### Performance — NFR1 (< 2s for user list)

`user.getAll` performs a single `findMany` with `where: { tenantId }` + `orderBy: { username: "asc" }`. `UserAccount` has `@@index([tenantId])` already (line 93 of schema). This is efficient for up to 500 users per NFR10.

[Source: prisma/schema.prisma:93 — @@index([tenantId]); docs/planning-artifacts/architecture.md#Performance NFR1, NFR10]

---

### Git Intelligence (Recent Commits)

```
124e370 feat: Story 5.3 — role-scoped dashboard views
9db8c23 feat: Story 5.2 — IT supervisor request management view
a444784 feat: Story 5.1 — dashboard statistics & overview widgets
23782e9 feat: Story 4.6 — unresolved asset flagging & admin notification
```

Story 5.3 code review fix [H2]: `createdBy: { tenantId: ctx.session.user.tenantId }` scoping pattern — apply the same principle to all user procedures in this story.

---

### `shadcn/ui` Components Needed

All required shadcn primitives are already installed:

- `Sheet` — exists (used by `NewRequestForm`, `AssetForm`)
- `Select` — exists (used by `NewRequestForm`)
- `Table` — listed in architecture at `components/ui/table.tsx` — verify it's installed before using, or add with `npx shadcn@latest add table`
- `Badge` — exists (used by `StatusBadge`)
- `Button` — exists
- `Input` — exists

Do NOT install new dependencies — all form primitives are already available.

[Source: docs/planning-artifacts/architecture.md — complete shadcn component list; components.json]

---

### `CONFLICT` TRPCError Code

tRPC uses HTTP-mapped error codes. `CONFLICT` maps to HTTP 409 and is a valid `TRPCError` code in tRPC v11. This is the standard way to signal "resource already exists" per the architecture's error pattern.

```ts
throw new TRPCError({
  code: "CONFLICT",
  message: "Un compte avec cet email existe déjà.",
});
```

Internal error messages in English, user-facing messages in French — the `message` field here IS user-facing, so French is correct.

[Source: docs/planning-artifacts/architecture.md#API Patterns — tRPC Error Structure]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

N/A

### Completion Notes List

- All 8 ACs implemented and verified
- Code review applied fixes: passwordHash excluded from create/update responses via select; deactivate wrapped in $transaction for atomicity; getTechnicians scoped to tenantId; UserForm spinner uses createMutation.isPending; user.test.ts created (was missing entirely); UserTable.test.tsx enhanced with role badge, lastLoginAt null, and inactive user assertions; CUID-format IDs in all test mocks
- Prisma.TransactionClient used for $transaction type safety
- 306/306 tests passing, 0 typecheck errors, 0 lint errors

### File List

- `prisma/schema.prisma` — modified (AuditLog model + UserAccount.lastLoginAt + performedAuditLogs back-relation)
- `prisma/migrations/20260316034532_add_audit_log/migration.sql` — new migration
- `src/lib/audit/logger.ts` — NEW (sole caller of prisma.auditLog.create)
- `src/lib/audit/logger.test.ts` — NEW
- `src/server/api/routers/user.ts` — modified (getAll + create + update + deactivate + getTechnicians with tenantId scoping)
- `src/server/api/routers/user.test.ts` — NEW
- `src/components/admin/UserTable.tsx` — NEW
- `src/components/admin/UserTable.test.tsx` — NEW
- `src/components/admin/UserForm.tsx` — NEW
- `src/app/(app)/admin/page.tsx` — modified (replace placeholder)
- `src/lib/auth/config.ts` — modified (lastLoginAt update + deactivated user error throw)
- `src/components/auth/LoginForm.tsx` — modified (show specific deactivation error from result.error)
- `src/components/ui/badge.tsx` — new shadcn component
- `src/components/ui/table.tsx` — new shadcn component
