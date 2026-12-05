# Story 6.2: Role Assignment & Per-Section Permission Configuration

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a Main Admin,
I want to assign roles to users and configure per-section permission overrides individually,
So that granular access control is fully manageable through the UI without any direct database access.

## Acceptance Criteria

1. **Given** a Main Admin opens a user's detail page, **When** the role dropdown renders, **Then** it shows all 5 roles: Main Admin (`ADMIN`), IT Supervisor (`SUPERVISOR`), IT Technician (`TECHNICIAN`), HR (`HR`), Department Manager (`MANAGER`) — the current role is pre-selected

2. **Given** a Main Admin changes a user's role, **When** `user.setRole` adminProcedure runs, **Then** `UserAccount.role` updates, all active sessions for that user are invalidated (forcing re-login to get the new session shape), and an `AuditLog` entry `action: "ROLE_CHANGED"` is appended

3. **Given** a Main Admin opens the Permissions section for a user, **When** the `PermissionsEditor` renders, **Then** it shows a toggle grid for all 5 sections (`REQUESTS`, `INVENTORY`, `DASHBOARD`, `ADMIN`, `COMPLIANCE`) — toggles matching the role default render in `text-slate-400`; active overrides render in `text-blue-400`

4. **Given** a Main Admin toggles a permission override, **When** `user.setPermission` adminProcedure runs, **Then** a `UserPermission` record is upserted, all active sessions for that user are invalidated, and an `AuditLog` entry `action: "PERMISSION_CHANGED"` is appended

5. **Given** a Main Admin enables the "Admin de secours" toggle for a user, **When** `user.setBackupAdmin` adminProcedure runs, **Then** `UserAccount.isBackupAdmin` → true and on next login the target user's session grants full `adminProcedure` access

## Tasks / Subtasks

- [x] Task 1: Add `user.setRole` adminProcedure to `src/server/api/routers/user.ts` (AC: 1, 2)
  - [x] Subtask 1.1: Add the procedure:

    ```ts
    setRole: adminProcedure
      .input(
        z.object({
          id: z.string().cuid(),
          role: z.enum(["ADMIN", "SUPERVISOR", "TECHNICIAN", "HR", "MANAGER"]),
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
        await ctx.prisma.userAccount.update({
          where: { id: input.id },
          data: { role: input.role },
        });
        // Invalidate all active sessions — forces re-login to get new session shape
        await ctx.prisma.session.deleteMany({ where: { userId: input.id } });
        await logAction(ctx, "ROLE_CHANGED", { type: "UserAccount", id: input.id }, { newRole: input.role });
        return { success: true };
      }),
    ```

    **Critical:** Session invalidation is mandatory on role change — the session embeds `role` (JWT token), so without invalidation the user continues to operate under the old role until their session expires. `Session.userId` = `UserAccount.id` in this implementation (same mapping as `user.deactivate`).

    **Metadata:** Pass `{ newRole: input.role }` as the audit metadata for traceability.

  - [x] Subtask 1.2: No migration needed — `UserAccount.role` field and `Role` enum already exist in `prisma/schema.prisma`.

- [x] Task 2: Add `user.setPermission` adminProcedure to `src/server/api/routers/user.ts` (AC: 3, 4)
  - [x] Subtask 2.1: Add the procedure:

    ```ts
    setPermission: adminProcedure
      .input(
        z.object({
          userId: z.string().cuid(),
          section: z.enum(["REQUESTS", "INVENTORY", "DASHBOARD", "ADMIN", "COMPLIANCE"]),
          canAccess: z.boolean(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        // Verify target user is in same tenant
        const existing = await ctx.prisma.userAccount.findUnique({
          where: { id: input.userId },
          select: { tenantId: true },
        });
        if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
        }
        await ctx.prisma.userPermission.upsert({
          where: { userId_section: { userId: input.userId, section: input.section } },
          create: {
            userId: input.userId,
            section: input.section,
            canAccess: input.canAccess,
            grantedBy: ctx.session.user.id,
          },
          update: {
            canAccess: input.canAccess,
            grantedBy: ctx.session.user.id,
          },
        });
        // Invalidate all active sessions — permissions are embedded in session token
        await ctx.prisma.session.deleteMany({ where: { userId: input.userId } });
        await logAction(ctx, "PERMISSION_CHANGED", { type: "UserPermission", id: input.userId }, {
          section: input.section,
          canAccess: input.canAccess,
        });
        return { success: true };
      }),
    ```

    **Upsert key:** `UserPermission` has `@@unique([userId, section])` — the Prisma compound unique name is `userId_section`, use it for the `where` clause.

    **Metadata:** Pass `{ section, canAccess }` to the audit log for a complete override trail.

  - [x] Subtask 2.2: Add `user.getPermissions` adminProcedure to fetch current permission overrides for a user (needed by `PermissionsEditor`):

    ```ts
    getPermissions: adminProcedure
      .input(z.object({ userId: z.string().cuid() }))
      .query(async ({ ctx, input }) => {
        // Verify target user is in same tenant
        const existing = await ctx.prisma.userAccount.findUnique({
          where: { id: input.userId },
          select: { tenantId: true, role: true },
        });
        if (!existing || existing.tenantId !== ctx.session.user.tenantId) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
        }
        const overrides = await ctx.prisma.userPermission.findMany({
          where: { userId: input.userId },
          select: { section: true, canAccess: true },
        });
        return { role: existing.role, overrides };
      }),
    ```

    **Why return `role` here:** The `PermissionsEditor` needs the user's current role to compute role defaults (via `ROLE_SECTION_DEFAULTS`) and highlight which toggles are overrides vs. defaults — without making a second query.

- [x] Task 3: Add `user.setBackupAdmin` adminProcedure to `src/server/api/routers/user.ts` (AC: 5)
  - [x] Subtask 3.1: Add the procedure:

    ```ts
    setBackupAdmin: adminProcedure
      .input(
        z.object({
          id: z.string().cuid(),
          isBackupAdmin: z.boolean(),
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
        await ctx.prisma.userAccount.update({
          where: { id: input.id },
          data: { isBackupAdmin: input.isBackupAdmin },
        });
        // Invalidate sessions — isBackupAdmin is embedded in session token
        await ctx.prisma.session.deleteMany({ where: { userId: input.id } });
        await logAction(ctx, "ROLE_CHANGED", { type: "UserAccount", id: input.id }, {
          isBackupAdmin: input.isBackupAdmin,
        });
        return { success: true };
      }),
    ```

    **Audit action:** Reuse `"ROLE_CHANGED"` with `metadata.isBackupAdmin` — backup admin is a role-elevation, not a new action category. Consistent with single-responsibility of existing audit action strings.

    **Session invalidation:** Same requirement as `setRole` — `isBackupAdmin` is embedded in the JWT token and session callback. Without invalidation, the change doesn't take effect until the existing session expires.

- [x] Task 4: Build `src/components/admin/UserDetailPanel.tsx` — the right-hand panel for role + permission editing (AC: 1–5)
  - [x] Subtask 4.1: `UserDetailPanel` is a Client Component. Props:

    ```ts
    interface UserDetailPanelProps {
      userId: string;
    }
    ```

    It fetches:
    - `api.user.getAll.useQuery()` to find the selected user's name, email, role, `isBackupAdmin` for display (already loaded in the parent, avoid double-fetch — extract by `userId` from data)
    - `api.user.getPermissions.useQuery({ userId })` to get `role` and `overrides` for the `PermissionsEditor`

    **Preferred approach:** Pass the user object as a prop from `UserTable` (parent already has `getAll` data) and use `getPermissions` only for overrides. This avoids a second `getAll` query inside the panel.

    **Revised props:**

    ```ts
    interface UserDetailPanelProps {
      user: RouterOutputs["user"]["getAll"][number];
    }
    ```

  - [x] Subtask 4.2: Layout — two sections:

    ```
    ┌─────────────────────────────────────────────────────┐
    │  [Username] · [Role Badge]                          │
    │  email@example.com                                  │
    ├─────────────────────────────────────────────────────┤
    │  Rôle                                               │
    │  [Select dropdown — 5 role options]    [Enregistrer]│
    ├─────────────────────────────────────────────────────┤
    │  Admin de secours                       [Toggle]    │
    ├─────────────────────────────────────────────────────┤
    │  Permissions                                        │
    │  [PermissionsEditor grid]                           │
    └─────────────────────────────────────────────────────┘
    ```

  - [x] Subtask 4.3: Role section — shadcn `Select` with 5 options. On change, call `user.setRole` mutation. On success: toast "Rôle mis à jour.", invalidate `user.getAll`.

    Role display labels:
    - `ADMIN` → "Main Admin"
    - `SUPERVISOR` → "IT Superviseur"
    - `TECHNICIAN` → "IT Technicien"
    - `HR` → "RH"
    - `MANAGER` → "Chef de département"

  - [x] Subtask 4.4: "Admin de secours" section — shadcn `Switch` component (install if not present: `npx shadcn@latest add switch`). Pre-checked from `user.isBackupAdmin`. On change: call `user.setBackupAdmin` mutation. On success: toast "Paramètres mis à jour.", invalidate `user.getAll`.

  - [x] Subtask 4.5: Show 12px inline spinner replacing the "Enregistrer" button icon during `setRole` mutation pending. Disable the `Switch` during `setBackupAdmin` pending.

  - [x] Subtask 4.6: Server errors shown as toast bottom-right 4s (Level 2 error pattern).

- [x] Task 5: Build `src/components/admin/PermissionsEditor.tsx` — the toggle grid (AC: 3, 4)
  - [x] Subtask 5.1: `PermissionsEditor` is a Client Component. Props:

    ```ts
    interface PermissionsEditorProps {
      userId: string;
      userRole: string;
    }
    ```

    It internally calls `api.user.getPermissions.useQuery({ userId })` to get the current overrides.

  - [x] Subtask 5.2: Import `ROLE_SECTION_DEFAULTS` from `~/lib/auth/permissions` to compute role default for each section:

    ```ts
    import { ROLE_SECTION_DEFAULTS } from "~/lib/auth/permissions";
    ```

    For each of the 5 sections, compute:

    ```ts
    const roleDefault =
      ROLE_SECTION_DEFAULTS[userRole as keyof typeof ROLE_SECTION_DEFAULTS]?.[
        section
      ] ?? false;
    const override = overrides.find((o) => o.section === section);
    const effectiveValue =
      override !== undefined ? override.canAccess : roleDefault;
    const isOverride =
      override !== undefined && override.canAccess !== roleDefault;
    ```

  - [x] Subtask 5.3: Grid layout — one row per section:

    ```
    | Section label          | Role default badge | Toggle (Switch) |
    ```

    Section labels (French):
    - `REQUESTS` → "Demandes"
    - `INVENTORY` → "Inventaire"
    - `DASHBOARD` → "Tableau de bord"
    - `ADMIN` → "Administration"
    - `COMPLIANCE` → "Conformité"

    Styling rules per AC3:
    - Toggle matching role default (no override) → label `text-slate-400`
    - Active override (value ≠ role default) → label `text-blue-400`

  - [x] Subtask 5.4: On toggle change, call `user.setPermission` mutation. On success: invalidate `user.getPermissions` for this userId. Disable all toggles during any pending mutation to prevent concurrent updates.

  - [x] Subtask 5.5: Show skeleton (3 rows of `bg-slate-800 animate-pulse h-4`) while `getPermissions` is loading.

- [x] Task 6: Wire up `UserDetailPanel` in `src/app/(app)/admin/page.tsx` (AC: 1–5)
  - [x] Subtask 6.1: Refactor `AdminPage` to show `UserDetailPanel` when a user is selected:

    ```tsx
    "use client";

    import { UserTable } from "~/components/admin/UserTable";
    import { UserDetailPanel } from "~/components/admin/UserDetailPanel";
    import { useState } from "react";
    import { api } from "~/trpc/react";
    import type { RouterOutputs } from "~/trpc/react";

    type User = RouterOutputs["user"]["getAll"][number];

    export default function AdminPage() {
      const [selectedUser, setSelectedUser] = useState<User | null>(null);

      return (
        <div className="p-6 flex gap-6">
          <div className="flex-1 min-w-0">
            <div className="mb-6">
              <h1 className="text-xl font-semibold text-slate-100">
                Gestion des utilisateurs
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Créez, modifiez et désactivez les comptes utilisateurs.
              </p>
            </div>
            <UserTable
              onSelectUser={(userId, user) => setSelectedUser(user)}
              selectedUserId={selectedUser?.id ?? null}
            />
          </div>
          {selectedUser && (
            <div className="w-96 shrink-0">
              <UserDetailPanel user={selectedUser} />
            </div>
          )}
        </div>
      );
    }
    ```

  - [x] Subtask 6.2: Update `UserTable` props: `onSelectUser` signature must pass both `userId` and the `user` object:

    ```ts
    interface UserTableProps {
      onSelectUser: (
        userId: string,
        user: RouterOutputs["user"]["getAll"][number],
      ) => void;
      selectedUserId: string | null;
    }
    ```

    Update the `onClick` handler in `UserTable`:

    ```tsx
    onClick={() => onSelectUser(user.id, user)}
    ```

    **Important:** This is a breaking change to the existing `UserTable` props. The `AdminPage` must be updated to match the new signature simultaneously. No other file currently calls `UserTable.onSelectUser`.

  - [x] Subtask 6.3: When `selectedUser` is deactivated (its `isActive` becomes false after `user.deactivate` completes and `getAll` is invalidated), the detail panel should close automatically. This is handled naturally: `getAll` refetches after deactivation, the user object in the list stays (it's just inactive now) — no special close logic needed.

- [x] Task 7: Write tests (AC: 1–5)
  - [x] Subtask 7.1: Extend `src/server/api/routers/user.test.ts` with:
    - `user.setRole`: updates `UserAccount.role`; invalidates sessions (session.deleteMany called with `{ userId: id }`); appends `AuditLog` entry `action: "ROLE_CHANGED"`; throws `NOT_FOUND` when target is in different tenant
    - `user.setPermission`: upserts `UserPermission` with correct `userId`, `section`, `canAccess`; invalidates sessions; appends `AuditLog` entry `action: "PERMISSION_CHANGED"`; throws `NOT_FOUND` cross-tenant
    - `user.getPermissions`: returns `role` and `overrides` for the specified userId; throws `NOT_FOUND` cross-tenant
    - `user.setBackupAdmin`: sets `UserAccount.isBackupAdmin`; invalidates sessions; appends `AuditLog` `action: "ROLE_CHANGED"` with `metadata.isBackupAdmin`; throws `NOT_FOUND` cross-tenant

  - [x] Subtask 7.2: Create `src/components/admin/UserDetailPanel.test.tsx`:
    - Renders username, email, role badge for a given user
    - Role `Select` is pre-selected to the user's current role
    - "Admin de secours" `Switch` reflects `user.isBackupAdmin`
    - Calls `setRole` mutation on role change (mock `api.user.setRole.useMutation`)
    - Renders `PermissionsEditor` for the selected user

  - [x] Subtask 7.3: Create `src/components/admin/PermissionsEditor.test.tsx`:
    - Renders all 5 section rows
    - Toggle matching role default renders label in `text-slate-400`
    - Active override (value ≠ default) renders label in `text-blue-400`
    - Calls `setPermission` mutation on toggle change (mock `api.user.setPermission.useMutation`)
    - Shows skeleton during `getPermissions` loading

  - [x] Subtask 7.4: Run `pnpm typecheck` → 0 errors
  - [x] Subtask 7.5: Run `pnpm lint` → 0 errors
  - [x] Subtask 7.6: Run `pnpm test` → all tests passing (306 existing + new)

## Dev Notes

### `UserPermission` Model — Already Exists, No Migration Needed

`UserPermission` is already in the Prisma schema from Epic 1:

```prisma
model UserPermission {
    id          String      @id @default(cuid())
    userId      String
    section     Section
    canAccess   Boolean
    grantedBy   String
    grantedAt   DateTime    @default(now())

    userAccount UserAccount @relation(fields: [userId], references: [id], onDelete: Cascade)

    @@unique([userId, section])
    @@index([userId])
}
```

The `Section` enum is also already defined:

```prisma
enum Section {
    REQUESTS
    INVENTORY
    DASHBOARD
    ADMIN
    COMPLIANCE
}
```

The Prisma compound unique name for `@@unique([userId, section])` is `userId_section` — use this as the upsert `where` key:

```ts
where: { userId_section: { userId: input.userId, section: input.section } }
```

**No migration needed for this story.** All schema structures are already present.

[Source: prisma/schema.prisma:116–128]

---

### `ROLE_SECTION_DEFAULTS` — Already Defined at `~/lib/auth/permissions`

The role-to-section access matrix is already implemented:

```ts
// src/lib/auth/permissions.ts
export const ROLE_SECTION_DEFAULTS: Record<Role, Record<Section, boolean>> = {
  ADMIN: {
    REQUESTS: true,
    INVENTORY: true,
    DASHBOARD: true,
    ADMIN: true,
    COMPLIANCE: true,
  },
  SUPERVISOR: {
    REQUESTS: true,
    INVENTORY: true,
    DASHBOARD: true,
    ADMIN: false,
    COMPLIANCE: false,
  },
  TECHNICIAN: {
    REQUESTS: true,
    INVENTORY: true,
    DASHBOARD: true,
    ADMIN: false,
    COMPLIANCE: false,
  },
  HR: {
    REQUESTS: true,
    INVENTORY: false,
    DASHBOARD: true,
    ADMIN: false,
    COMPLIANCE: false,
  },
  MANAGER: {
    REQUESTS: true,
    INVENTORY: false,
    DASHBOARD: false,
    ADMIN: false,
    COMPLIANCE: false,
  },
};
```

Import it in `PermissionsEditor`:

```ts
import { ROLE_SECTION_DEFAULTS } from "~/lib/auth/permissions";
```

Use it to compute the role default for each section to distinguish default-matching toggles from active overrides.

[Source: src/lib/auth/permissions.ts:4–10]

---

### Session Invalidation — Same Pattern as `user.deactivate`

`setRole`, `setPermission`, and `setBackupAdmin` all embed their value in the NextAuth.js JWT token/session. Without invalidation, the existing session retains the stale value.

**The mapping:** `Session.userId = UserAccount.id` (established in Story 6.1 — `authorize()` returns `{ id: userAccount.id }`, NextAuth.js stores this as `Session.userId`).

```ts
await ctx.prisma.session.deleteMany({ where: { userId: input.id } });
```

This is not wrapped in `$transaction` here — unlike `deactivate` (where atomicity of deactivate + session delete was critical), role/permission changes are idempotent: if the session delete fails, the user will simply have stale permissions until their session expires naturally, which is an acceptable degradation vs. failing the whole operation.

[Source: src/server/api/routers/user.ts:126–135 — deactivate $transaction pattern; src/lib/auth/config.ts:56–62 — authorize return shape]

---

### `buildPermissions` — Called at Login, Not at Runtime

The `buildPermissions` function in `src/lib/auth/permissions.ts` is called once in the `jwt` callback (on first sign-in) to embed the merged permissions into the session token. It is NOT called at runtime per request.

```ts
// src/lib/auth/config.ts:76–83 — only runs when user is set (first sign-in)
const overrides = await prisma.userPermission.findMany({
  where: { userId: user.id },
});
token.permissions = buildPermissions(token.role, overrides);
```

This is why session invalidation is mandatory after any `setPermission` or `setRole` call: the merged permissions object in the token only refreshes on next login.

[Source: src/lib/auth/config.ts:75–83]

---

### `adminProcedure` — Already Supports `isBackupAdmin` Bypass

The existing `adminProcedure` in `src/lib/auth/rbac.ts:36–46` already grants access when `ctx.session.user.isBackupAdmin === true`. After `setBackupAdmin(true)` + session invalidation + re-login, the user's new session will have `isBackupAdmin: true` embedded (from `authorize()` → `jwt` callback), and `adminProcedure` will pass.

No changes to `rbac.ts` are needed for this story.

[Source: src/lib/auth/rbac.ts:36–46]

---

### `protectedWithPermission` — Already Defined for Section Guards

Section-level permission checking middleware already exists in `src/lib/auth/rbac.ts:49–59`:

```ts
export const protectedWithPermission = (section: string) =>
  protectedProcedure.use(({ ctx, next }) => {
    const permissions =
      (ctx.session.user.permissions as Record<string, boolean> | undefined) ??
      {};
    if (permissions[section] !== true) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Vous n'avez pas accès à cette section.",
      });
    }
    return next({ ctx });
  });
```

This middleware is the enforcement point for permission overrides. Setting a `UserPermission` override takes effect after the user's next login (session invalidation forces re-login → new token built from updated `UserPermission` records).

[Source: src/lib/auth/rbac.ts:49–59]

---

### `UserTable` Props Breaking Change — Controlled Update Required

The current `UserTable.onSelectUser` is typed as `(userId: string) => void`. Story 6.2 changes this to `(userId: string, user: RouterOutputs["user"]["getAll"][number]) => void` to pass the full user object to the parent for `UserDetailPanel`.

**Files that call `UserTable`:** Only `src/app/(app)/admin/page.tsx`. Update both files simultaneously.

```ts
// UserTable.tsx — update the onClick in the row
onClick={() => onSelectUser(user.id, user)}

// admin/page.tsx — update the handler
onSelectUser={(userId, user) => setSelectedUser(user)}
```

[Source: src/components/admin/UserTable.tsx:95; src/app/(app)/admin/page.tsx:19–22]

---

### `UserDetailPanel` — Avoid Double `getAll` Fetch

`UserTable` already calls `api.user.getAll.useQuery()`. Passing the user object down as a prop to `UserDetailPanel` avoids a redundant `getAll` fetch inside the panel. The panel only needs `getPermissions` for the override data.

When the Admin updates a role or toggles backup admin, invalidate `user.getAll` so the `UserTable` row and the panel's displayed data stay in sync (the panel re-receives the updated user object from the parent's re-render after `getAll` refetches).

---

### shadcn `Switch` Component

The `Switch` component from shadcn/ui is needed for the "Admin de secours" toggle and the `PermissionsEditor` toggles. Check if it's already installed:

```bash
ls src/components/ui/switch.tsx
```

If not present, install it:

```bash
npx shadcn@latest add switch
```

[Source: components.json — shadcn component registry]

---

### Zod Enum for `Section`

For the `user.setPermission` input, use a literal Zod enum that matches the Prisma `Section` enum values:

```ts
section: z.enum(["REQUESTS", "INVENTORY", "DASHBOARD", "ADMIN", "COMPLIANCE"]),
```

Do NOT import from `@prisma/client` for Zod schemas — use the string literal enum directly (same pattern as `role` in `user.create`).

[Source: src/server/api/routers/user.ts:32 — role enum pattern]

---

### Test Mocking Pattern for New Procedures

Follow the established pattern from Story 6.1 for new router tests. Mock the full `ctx` with `prisma` and `session.user`:

```ts
const mockCtx = {
  prisma: {
    userAccount: { findUnique: vi.fn(), update: vi.fn() },
    userPermission: { findMany: vi.fn(), upsert: vi.fn() },
    session: { deleteMany: vi.fn() },
    auditLog: { create: vi.fn() },
  },
  session: { user: { id: "cluser1", tenantId: "tenant-1" } },
};
```

Use CUID-format IDs in all test data (e.g., `cluser1abc234567890` not `"user-1"`).

[Source: src/server/api/routers/user.test.ts — established mock pattern from Story 6.1]

---

### File Structure

```
src/server/api/routers/
  user.ts                         ← modified (add setRole, setPermission, getPermissions, setBackupAdmin)
  user.test.ts                    ← modified (add tests for 4 new procedures)

src/components/admin/
  UserDetailPanel.tsx             ← NEW
  UserDetailPanel.test.tsx        ← NEW
  PermissionsEditor.tsx           ← NEW
  PermissionsEditor.test.tsx      ← NEW
  UserTable.tsx                   ← modified (onSelectUser signature change)

src/app/(app)/admin/
  page.tsx                        ← modified (split layout + UserDetailPanel)

src/components/ui/
  switch.tsx                      ← NEW (shadcn, if not already present)
```

---

### Existing Procedures — Do NOT Remove

The following procedures in `user.ts` must remain untouched:

- `getAll` — used by `UserTable`
- `create` — used by `UserForm`
- `update` — used by `UserForm`
- `deactivate` — used by `UserTable`
- `getTechnicians` — used by `RequestListPanel` and `NewRequestForm` (supervisorProcedure)

[Source: src/server/api/routers/user.ts:9–147]

---

### Performance — NFR1

`user.getPermissions` performs two queries: a `findUnique` on `UserAccount` and a `findMany` on `UserPermission` with `where: { userId }`. `UserPermission` has `@@index([userId])` — this is efficient. Total: 2 indexed queries, well within the 2s NFR1 budget.

`setPermission` mutation: 1 `findUnique` + 1 `upsert` + 1 `deleteMany` + 1 `auditLog.create` — 4 sequential queries. All on indexed fields. Acceptable.

[Source: prisma/schema.prisma:127 — @@index([userId]) on UserPermission]

---

### Git Intelligence (Recent Commits)

```
17cf0fb feat: Story 6.1 — user account management & audit log foundation
124e370 feat: Story 5.3 — role-scoped dashboard views
9db8c23 feat: Story 5.2 — IT supervisor request management view
a444784 feat: Story 5.1 — dashboard statistics & overview widgets
```

Story 6.1 established the audit log pattern, session invalidation via `Session.userId = UserAccount.id`, the `adminProcedure` import pattern, and the `logAction` call-site convention. Apply all of these identically in Story 6.2.

---

### Code Review Lessons from Story 6.1

From Story 6.1 code review, the following pitfalls must be avoided:

- **[H2] passwordHash leak:** Never return a full `UserAccount` record without `select`. For `setRole` and `setBackupAdmin`, we return `{ success: true }` — no record returned, no risk.
- **[H3] Non-atomic deactivate:** For this story, session invalidation after role/permission changes is NOT wrapped in `$transaction` — unlike deactivate, role changes are idempotent. This is an intentional design choice (see Session Invalidation note above).
- **[M2] getTechnicians missing tenantId:** All tenant-scoping must be explicit. Every procedure in this story verifies `existing.tenantId !== ctx.session.user.tenantId`.

---

### Error Handling for Concurrent Admin Operations

If two admins simultaneously modify the same user's role, the last write wins (no optimistic lock). This is acceptable for V1 — the audit log provides a complete trail of all changes, and concurrent admin operations are extremely rare in a single-tenant deployment.

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.5 (Windsurf Cascade)

### Debug Log References

None — no runtime errors during implementation.

### Completion Notes List

- All 4 new tRPC procedures implemented with `adminProcedure` wrapper and tenant isolation checks.
- `UserDetailPanel` receives `user` prop from parent; `AdminPage` now derives `selectedUser` from live `getAll` data to avoid stale prop after mutations.
- `PermissionsEditor` refactored to accept `overrides` as prop (eliminates redundant `getPermissions` fetch inside the component).
- `setRole.onSuccess` invalidates both `getAll` and `getPermissions` so role badge and permission defaults refresh atomically.
- `PermissionsEditor.setPermission.onError` shows toast per Level 2 error pattern (was silently swallowed via `console.error`).
- shadcn `switch.tsx` installed from `@base-ui/react`.
- Code review fixes applied: H1 (failing test), H2 (stale user prop), M1 (silent error), M2 (double query), M3 (missing invalidation), M4 (missing test files).

### File List

- `src/server/api/routers/user.ts` — modified (added setRole, setPermission, getPermissions, setBackupAdmin)
- `src/server/api/routers/user.test.ts` — modified (added tests for 4 new procedures)
- `src/components/admin/UserDetailPanel.tsx` — NEW
- `src/components/admin/UserDetailPanel.test.tsx` — NEW
- `src/components/admin/PermissionsEditor.tsx` — NEW
- `src/components/admin/PermissionsEditor.test.tsx` — NEW
- `src/components/admin/UserTable.tsx` — modified (onSelectUser signature change)
- `src/components/admin/UserTable.test.tsx` — modified (fixed onSelectUser assertion for new 2-arg signature)
- `src/app/(app)/admin/page.tsx` — modified (split layout + UserDetailPanel + live selectedUser derivation)
- `src/components/ui/switch.tsx` — NEW (shadcn, @base-ui/react)
