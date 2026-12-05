# Story 4.1: Asset & License Data Models

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a developer,
I want the Asset, AssetHistory, SoftwareLicense, and UnresolvedAsset entities defined in the Prisma schema,
so that all inventory features in Epic 4 have a type-safe, migration-backed data foundation.

## Acceptance Criteria

1. **Given** the Prisma schema, **When** migrated, **Then** an `Asset` model exists with: `id`, `tag` (String, unique), `type` (String), `make`, `model`, `serialNumber` (nullable), `status` (`AssetStatus`: `AVAILABLE | ASSIGNED | IN_REPAIR | RETIRED | UNRESOLVED`), `assignedToId` (nullable FK → UserAccount), `site`, `notes` (nullable), `createdAt`, `updatedAt`

2. **Given** the Prisma schema, **When** migrated, **Then** an `AssetHistory` model exists with: `id`, `assetId` (FK → Asset, onDelete: Cascade), `action` (String), `performedById` (FK → UserAccount), `note` (nullable), `createdAt`

3. **Given** the Prisma schema, **When** migrated, **Then** a `SoftwareLicense` model exists with: `id`, `name`, `licenseKey` (nullable), `assignedToId` (nullable FK → UserAccount), `assignedAssetId` (nullable FK → Asset), `expiresAt` (nullable DateTime), `createdAt`, `updatedAt`

4. **Given** the Prisma schema, **When** migrated, **Then** an `UnresolvedAsset` model exists with: `id`, `tag` (String), `reportedById` (FK → UserAccount), `reportedAt` (`@default(now())`), `status` (`UnresolvedAssetStatus`: `OPEN | RESOLVED | DISMISSED`)

5. **Given** the schema is defined, **When** `pnpm prisma migrate dev` runs, **Then** migrations apply without errors and all 4 new tables appear in Prisma Studio

6. **Given** the new enums are defined, **When** imported from `~/server/db`, **Then** `AssetStatus` and `UnresolvedAssetStatus` are available as runtime values (not type-only) — consistent with how `RequestStatus`, `Priority`, etc. are exported

## Tasks / Subtasks

- [ ] Task 1: Add `AssetStatus` and `UnresolvedAssetStatus` enums to `prisma/schema.prisma` (AC: 1, 4)
  - [ ] Subtask 1.1: Add `AssetStatus` enum after the existing `TaskStatus` enum:
    ```prisma
    enum AssetStatus {
        AVAILABLE
        ASSIGNED
        IN_REPAIR
        RETIRED
        UNRESOLVED
    }
    ```
  - [ ] Subtask 1.2: Add `UnresolvedAssetStatus` enum immediately after `AssetStatus`:
    ```prisma
    enum UnresolvedAssetStatus {
        OPEN
        RESOLVED
        DISMISSED
    }
    ```

- [ ] Task 2: Add `Asset` model to `prisma/schema.prisma` (AC: 1)
  - [ ] Subtask 2.1: Add the `Asset` model. FK to `UserAccount` for `assignedToId` uses `SetNull` on delete (employee may be anonymized). Include back-relations to `AssetHistory` and `SoftwareLicense`:

    ```prisma
    model Asset {
        id           String      @id @default(cuid())
        tag          String      @unique
        type         String
        make         String
        model        String
        serialNumber String?
        status       AssetStatus @default(AVAILABLE)
        assignedToId String?
        site         String
        notes        String?
        createdAt    DateTime    @default(now())
        updatedAt    DateTime    @updatedAt

        assignedTo       UserAccount?     @relation("assignedAssets", fields: [assignedToId], references: [id], onDelete: SetNull)
        history          AssetHistory[]
        softwareLicenses SoftwareLicense[]

        @@index([status])
        @@index([assignedToId])
        @@index([site])
        @@index([tag])
    }
    ```

  - [ ] Subtask 2.2: Add back-relation to `UserAccount` model — add `assignedAssets Asset[] @relation("assignedAssets")` to the `UserAccount` model fields.

- [ ] Task 3: Add `AssetHistory` model to `prisma/schema.prisma` (AC: 2)
  - [ ] Subtask 3.1: Add the `AssetHistory` model. `onDelete: Cascade` on `assetId` (history is meaningless without its asset). `onDelete: SetNull` on `performedById` is NOT correct — use `performedById String` with a regular FK so history is preserved if user is anonymized but the user record itself is never deleted (soft-deactivate only per architecture):

    ```prisma
    model AssetHistory {
        id            String      @id @default(cuid())
        assetId       String
        action        String
        performedById String
        note          String?
        createdAt     DateTime    @default(now())

        asset       Asset       @relation(fields: [assetId], references: [id], onDelete: Cascade)
        performedBy UserAccount @relation("performedAssetActions", fields: [performedById], references: [id])

        @@index([assetId])
        @@index([createdAt])
    }
    ```

  - [ ] Subtask 3.2: Add back-relation to `UserAccount` model — add `performedAssetActions AssetHistory[] @relation("performedAssetActions")` to the `UserAccount` model fields.

- [ ] Task 4: Add `SoftwareLicense` model to `prisma/schema.prisma` (AC: 3)
  - [ ] Subtask 4.1: Add the `SoftwareLicense` model. Both FKs are nullable (unassigned licenses). Use `SetNull` on delete for both:

    ```prisma
    model SoftwareLicense {
        id              String    @id @default(cuid())
        name            String
        licenseKey      String?
        assignedToId    String?
        assignedAssetId String?
        expiresAt       DateTime?
        createdAt       DateTime  @default(now())
        updatedAt       DateTime  @updatedAt

        assignedTo    UserAccount? @relation("assignedLicenses", fields: [assignedToId], references: [id], onDelete: SetNull)
        assignedAsset Asset?       @relation(fields: [assignedAssetId], references: [id], onDelete: SetNull)

        @@index([assignedToId])
        @@index([assignedAssetId])
        @@index([expiresAt])
    }
    ```

  - [ ] Subtask 4.2: Add back-relation to `UserAccount` model — add `assignedLicenses SoftwareLicense[] @relation("assignedLicenses")` to the `UserAccount` model fields.

- [ ] Task 5: Add `UnresolvedAsset` model to `prisma/schema.prisma` (AC: 4)
  - [ ] Subtask 5.1: Add the `UnresolvedAsset` model. `reportedById` uses a regular FK (no cascade delete — admin must resolve flagged assets explicitly):

    ```prisma
    model UnresolvedAsset {
        id           String               @id @default(cuid())
        tag          String
        reportedById String
        reportedAt   DateTime             @default(now())
        status       UnresolvedAssetStatus @default(OPEN)

        reportedBy UserAccount @relation("reportedUnresolvedAssets", fields: [reportedById], references: [id])

        @@index([status])
        @@index([reportedAt])
    }
    ```

  - [ ] Subtask 5.2: Add back-relation to `UserAccount` model — add `reportedUnresolvedAssets UnresolvedAsset[] @relation("reportedUnresolvedAssets")` to the `UserAccount` model fields.

- [ ] Task 6: Export new enum runtime values from `src/server/db/index.ts` (AC: 6)
  - [ ] Subtask 6.1: Add `AssetStatus` and `UnresolvedAssetStatus` to the existing re-export block in `src/server/db/index.ts`:
    ```ts
    export {
      RequestType,
      RequestStatus,
      Priority,
      TaskStatus,
      Role,
      AssetStatus, // ← add
      UnresolvedAssetStatus, // ← add
    } from "../../../generated/prisma";
    ```
    **Critical:** Use `export` (value export), NOT `export type` — same pattern as existing enums. This makes enum values available at runtime for Zod schemas and tRPC query filters in Stories 4.2–4.6.

- [ ] Task 7: Run migration (AC: 5)
  - [ ] Subtask 7.1: Run `pnpm prisma migrate dev --name add_asset_inventory_models`
  - [ ] Subtask 7.2: Verify migration file created in `prisma/migrations/`
  - [ ] Subtask 7.3: Verify `pnpm prisma studio` shows `Asset`, `AssetHistory`, `SoftwareLicense`, `UnresolvedAsset` tables

- [ ] Task 8: Write runtime enum export tests (AC: 6)
  - [ ] Subtask 8.1: Add tests to `src/server/db/enums.test.ts` — extend the existing 4 tests with 2 new ones:

    ```ts
    it("exports AssetStatus enum values at runtime", () => {
      expect(AssetStatus.AVAILABLE).toBe("AVAILABLE");
      expect(AssetStatus.ASSIGNED).toBe("ASSIGNED");
      expect(AssetStatus.IN_REPAIR).toBe("IN_REPAIR");
      expect(AssetStatus.RETIRED).toBe("RETIRED");
      expect(AssetStatus.UNRESOLVED).toBe("UNRESOLVED");
    });

    it("exports UnresolvedAssetStatus enum values at runtime", () => {
      expect(UnresolvedAssetStatus.OPEN).toBe("OPEN");
      expect(UnresolvedAssetStatus.RESOLVED).toBe("RESOLVED");
      expect(UnresolvedAssetStatus.DISMISSED).toBe("DISMISSED");
    });
    ```

  - [ ] Subtask 8.2: Run `pnpm typecheck` → 0 errors
  - [ ] Subtask 8.3: Run `pnpm lint` → 0 errors
  - [ ] Subtask 8.4: Run `pnpm test` → all existing 183 tests pass + 2 new enum tests = 185 total

### File List (Implementation)

- prisma/schema.prisma
- prisma/migrations/<timestamp>\_add_asset_inventory_models/
- src/server/db/index.ts
- src/server/db/enums.test.ts

## Dev Notes

### Critical: UserAccount Back-Relations — All 4 Must Be Added

The `UserAccount` model in `prisma/schema.prisma` currently has these back-relations:

```prisma
permissions          UserPermission[]
createdRequests      Request[]        @relation("createdRequests")
assignedRequests     Request[]        @relation("assignedRequests")
completedTasks       TaskItem[]       @relation("completedTasks")
```

This story adds **4 new back-relations** — all must be added or Prisma validation will fail:

1. `assignedAssets           Asset[]           @relation("assignedAssets")`
2. `performedAssetActions    AssetHistory[]    @relation("performedAssetActions")`
3. `assignedLicenses         SoftwareLicense[] @relation("assignedLicenses")`
4. `reportedUnresolvedAssets UnresolvedAsset[] @relation("reportedUnresolvedAssets")`

**Running `pnpm prisma generate` before migrate will catch any missing relation errors.**

---

### Schema Placement — Exact Insert Points

Add new models/enums **after** the existing `TaskStatus` enum and `TaskItem` model, **before** the `QuestionnaireToken` model. This keeps Epic 2 models together and Epic 4 models together.

Enum order after this story:

```
Role → Section → RequestType → RequestStatus → Priority → TaskStatus → AssetStatus → UnresolvedAssetStatus
```

Model order after this story:

```
UserAccount → UserPermission → Request → TaskItem → Asset → AssetHistory → SoftwareLicense → UnresolvedAsset → QuestionnaireToken → Account → Session → User → VerificationToken → Settings → ReminderLog
```

---

### `AssetHistory.action` — String Values Used in Stories 4.2–4.4

`action` is a plain `String` (not an enum) to allow flexibility. The values used throughout Epic 4:

- `"CREATED"` — asset.create in Story 4.2
- `"UPDATED"` — asset.update in Story 4.2
- `"ASSIGNED"` — asset.assign in Story 4.3
- `"UNASSIGNED"` — asset.unassign in Story 4.4

Do NOT make these an enum now — the architecture specifies `action: String`. Stories 4.2–4.4 will write these string values directly.

---

### Enum Export Pattern — Mandatory Value Export

`src/server/db/index.ts` re-exports enum values from `"../../../generated/prisma"` using `export` (not `export type`). This is a **critical architecture decision** established in Story 2.1:

> "changed `export type` to `export` (value export) so enum values available at runtime for Zod/queries"

Without value export, the enum is erased at runtime and Zod schemas like `z.nativeEnum(AssetStatus)` will throw. Always use value export for enums in this codebase.

[Source: src/server/db/index.ts:5-11 — existing export pattern]

---

### No tRPC Router in This Story

This is a pure data-model story. **Do NOT create** `src/server/api/routers/inventory.ts` — that is Story 4.2's responsibility. The only application code change beyond schema is the enum export in `src/server/db/index.ts`.

---

### No New shadcn Components in This Story

No UI components. No new pages. No tRPC procedures. Scope is strictly:

1. `prisma/schema.prisma` — 2 enums + 4 models + 4 `UserAccount` back-relations
2. One migration file (auto-generated)
3. `src/server/db/index.ts` — 2 new enum exports
4. `src/server/db/enums.test.ts` — 2 new enum tests

---

### FK Delete Behaviors — Rationale

| Relation                                     | onDelete           | Rationale                                                                |
| -------------------------------------------- | ------------------ | ------------------------------------------------------------------------ |
| `Asset.assignedToId → UserAccount`           | `SetNull`          | Employee may be anonymized (Story 7.2); asset must persist               |
| `AssetHistory.assetId → Asset`               | `Cascade`          | History is meaningless without its parent asset                          |
| `AssetHistory.performedById → UserAccount`   | (default Restrict) | Users are never hard-deleted — only soft-deactivated (`isActive: false`) |
| `SoftwareLicense.assignedToId → UserAccount` | `SetNull`          | License must survive employee anonymization                              |
| `SoftwareLicense.assignedAssetId → Asset`    | `SetNull`          | License must survive asset retirement                                    |
| `UnresolvedAsset.reportedById → UserAccount` | (default Restrict) | Admin must resolve flagged assets; reporter must remain traceable        |

**Note on `AssetHistory.performedById`:** Prisma default for required FK is `Restrict` (no explicit `onDelete`). Since `UserAccount` records are only soft-deactivated (never hard-deleted), this is safe. Do NOT add `onDelete: SetNull` here — the `performedBy` relation is non-nullable.

---

### `enums.test.ts` — Existing File to Extend

`src/server/db/enums.test.ts` was created in Story 2.1 with 4 tests covering `RequestType`, `RequestStatus`, `Priority`, `TaskStatus`, and `Role`. Import the new enums and append — do NOT rewrite the file:

```ts
import {
  RequestType,
  RequestStatus,
  Priority,
  TaskStatus,
  Role,
  AssetStatus,
  UnresolvedAssetStatus, // ← add
} from "./index";
```

Current test count: 4 tests in the file. After this story: 6 tests.

[Source: src/server/db/enums.test.ts — import from `"./index"`]

---

### Prisma Studio Verification

After migration, open Prisma Studio with `pnpm prisma studio` and verify:

1. `Asset` table — columns: id, tag, type, make, model, serialNumber, status, assignedToId, site, notes, createdAt, updatedAt
2. `AssetHistory` table — columns: id, assetId, action, performedById, note, createdAt
3. `SoftwareLicense` table — columns: id, name, licenseKey, assignedToId, assignedAssetId, expiresAt, createdAt, updatedAt
4. `UnresolvedAsset` table — columns: id, tag, reportedById, reportedAt, status

---

### `asset.unresolved` Notification — Already Stubbed

Story 3.4 already added `asset.unresolved` to the `NotificationEvent` type in `src/lib/notifications.ts` and a stub handler that logs a warning. When Story 4.6 wires this notification, it only needs to implement the stub — **do NOT re-add the event type or recreate notifications.ts**.

[Source: docs/implementation-artifacts/3-4-event-driven-notification-dispatcher.md — Task 5]

---

### Performance Indexes — Rationale

Indexes added to support Epic 4 query patterns:

- `Asset @@index([status])` — `asset.getAll` filters by status (FR31)
- `Asset @@index([assignedToId])` — lookups by employee (asset unassignment in Story 4.4)
- `Asset @@index([site])` — inventory filter by site (FR31)
- `Asset @@index([tag])` — asset scan lookup in Story 4.6 (`asset.scan`)
- `AssetHistory @@index([assetId])` — history per asset (FR24)
- `AssetHistory @@index([createdAt])` — history ordered by time (FR24, DESC sort)
- `SoftwareLicense @@index([expiresAt])` — licenses expiring soon (FR28 — `expiresAt ≤ 30 days`)

---

### Project Structure Notes

Files modified in this story:

```
prisma/schema.prisma           — 2 new enums + 4 new models + 4 new UserAccount back-relations
src/server/db/index.ts         — add AssetStatus + UnresolvedAssetStatus to re-export block
src/server/db/enums.test.ts    — extend with 2 new enum tests
```

Files auto-generated (do NOT edit):

```
prisma/migrations/<timestamp>_add_asset_inventory_models/migration.sql
generated/prisma/              — regenerated by prisma migrate dev
```

Files NOT to touch:

```
src/server/api/routers/        — no new router in this story
src/components/                — no new components in this story
src/app/                       — no new routes in this story
src/lib/notifications.ts       — already has asset.unresolved stub; do not modify
```

Alignment with `docs/planning-artifacts/architecture.md#Complete Project Directory Structure`:

- `Asset`, `AssetHistory`, `SoftwareLicense` referenced at architecture.md line 284 (data models)
- `inventory.ts` router (Story 4.2+) maps to `FR23-FR31` per architecture.md requirements-to-structure table

[Source: docs/planning-artifacts/architecture.md#Complete Project Directory Structure]

---

### Previous Story Intelligence (Epic 3 completion)

**From Story 3.4 (last completed story):**

- Baseline: **183 tests passing** — new tests must maintain or exceed this
- `generated/prisma/` is **git-ignored** (fixed in Story 2.1 code review) — do not commit generated files
- `export` vs `export type` pattern is critical — Story 2.1 code review established this
- `pnpm prisma migrate dev` (not `prisma migrate deploy`) for dev environment

**From Story 2.1 (same pattern — data models only):**

- Single migration run after all schema changes: `pnpm prisma migrate dev --name add_asset_inventory_models`
- Prisma re-generates `generated/prisma/` automatically after migration — no manual codegen step needed
- Test pattern for enums: import from `"./index"` (relative), test `.toBe("VALUE")` for each value

---

### References

- Story 4.1 ACs (4 criteria): [Source: docs/planning-artifacts/epics.md#Story 4.1]
- FR23 (IT team views inventory), FR24 (PC record + history), FR25–FR28 (assign/unassign/license): [Source: docs/planning-artifacts/epics.md#FR23-FR28]
- `Asset` model spec: [Source: docs/planning-artifacts/epics.md#Story 4.1 AC1]
- `AssetHistory` model spec: [Source: docs/planning-artifacts/epics.md#Story 4.1 AC2]
- `SoftwareLicense` model spec: [Source: docs/planning-artifacts/epics.md#Story 4.1 AC3]
- `UnresolvedAsset` model spec: [Source: docs/planning-artifacts/epics.md#Story 4.6 AC1] (referenced ahead for completeness)
- Enum export runtime pattern: [Source: src/server/db/index.ts:5-11]
- Existing UserAccount back-relations: [Source: prisma/schema.prisma:69-72]
- FK delete behavior conventions: [Source: docs/planning-artifacts/architecture.md#Data Architecture]
- Inventory router file location: [Source: docs/planning-artifacts/architecture.md#Requirements to Structure Mapping]
- `asset.unresolved` notification stub already present: [Source: docs/implementation-artifacts/3-4-event-driven-notification-dispatcher.md#Task 5]
- Performance index strategy: [Source: docs/planning-artifacts/architecture.md#Data Architecture + NFR3]
- Prisma naming conventions (PascalCase models, camelCase fields): [Source: docs/planning-artifacts/architecture.md#Naming Patterns]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
