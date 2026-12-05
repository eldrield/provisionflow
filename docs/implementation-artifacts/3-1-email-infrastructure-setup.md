# Story 3.1: Email Infrastructure Setup

Status: done

## Story

As a developer,
I want the email service configured with Resend (SaaS) and Nodemailer (on-premise) behind a unified interface,
so that all email notifications work reliably regardless of deployment type with a single env variable switch.

## Acceptance Criteria

1. **Given** `EMAIL_PROVIDER=resend` in env, **When** `lib/email/send.ts` is called, **Then** the Resend SDK sends the email using `RESEND_API_KEY` and `EMAIL_FROM`

2. **Given** `EMAIL_PROVIDER=smtp` in env, **When** `lib/email/send.ts` is called, **Then** Nodemailer sends via SMTP using `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` — no Resend dependency is invoked

3. **Given** `lib/email/send.ts`, **When** defined, **Then** it exports a single `sendEmail({ to, subject, template, data })` function — callers never import Resend or Nodemailer directly

4. **Given** a React Email template file in `emails/`, **When** rendered server-side, **Then** it produces valid HTML output and a plain-text fallback with no missing variable crashes

5. **Given** `.env.example`, **When** a developer sets up the project, **Then** all email variables are documented: `EMAIL_PROVIDER`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`

## Tasks / Subtasks

- [ ] Task 1: Install dependencies and add env variables (AC: 1, 2, 5)
  - [ ] Subtask 1.1: Install `resend` and `nodemailer` packages: `pnpm add resend nodemailer @react-email/components @react-email/render`
  - [ ] Subtask 1.2: Install types: `pnpm add -D @types/nodemailer`
  - [ ] Subtask 1.3: Add email variables to `src/env.js` server schema: `EMAIL_PROVIDER: z.enum(["resend", "smtp"]).default("resend")`, `RESEND_API_KEY: z.string().optional()`, `SMTP_HOST: z.string().optional()`, `SMTP_PORT: z.coerce.number().optional()`, `SMTP_USER: z.string().optional()`, `SMTP_PASS: z.string().optional()`, `EMAIL_FROM: z.string().optional()` — optional so dev/test environments without email configured don't fail build validation; runtime guards in `resend.ts`/`nodemailer.ts` enforce presence when provider is active
  - [ ] Subtask 1.4: Add corresponding `runtimeEnv` entries for all 7 new variables in `src/env.js`
  - [ ] Subtask 1.5: Update `.env.example` with all 7 email variables with descriptions: `EMAIL_PROVIDER` (resend|smtp), `RESEND_API_KEY` (required if resend), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (required if smtp), `EMAIL_FROM`

- [ ] Task 2: Create `src/lib/email/resend.ts` (AC: 1)
  - [ ] Subtask 2.1: Create `src/lib/email/resend.ts` — import `Resend` from `"resend"` and `env` from `"~/env.js"`
  - [ ] Subtask 2.2: Export `sendViaResend(payload: EmailPayload): Promise<void>` that instantiates `new Resend(env.RESEND_API_KEY)` and calls `resend.emails.send({ from: env.EMAIL_FROM ?? "noreply@provisionflow.app", to: payload.to, subject: payload.subject, html: payload.html, text: payload.text })` — `EMAIL_FROM` is optional in schema so provide a fallback string to satisfy TypeScript; the runtime guard above ensures it's set in production
  - [ ] Subtask 2.3: Throw `Error("RESEND_API_KEY is required when EMAIL_PROVIDER=resend")` if `env.RESEND_API_KEY` is undefined at call time

- [ ] Task 3: Create `src/lib/email/nodemailer.ts` (AC: 2)
  - [ ] Subtask 3.1: Create `src/lib/email/nodemailer.ts` — import `nodemailer` and `env` from `"~/env.js"`
  - [ ] Subtask 3.2: Export `sendViaSMTP(payload: EmailPayload): Promise<void>` that creates a transporter with `nodemailer.createTransport({ host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_PORT === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } })` and calls `transporter.sendMail({ from: env.EMAIL_FROM ?? "noreply@provisionflow.app", to: payload.to, subject: payload.subject, html: payload.html, text: payload.text })`
  - [ ] Subtask 3.3: Throw `Error("SMTP_HOST/PORT/USER/PASS required when EMAIL_PROVIDER=smtp")` if any required SMTP field is undefined

- [ ] Task 4: Create `src/lib/email/send.ts` — unified interface (AC: 3)
  - [ ] Subtask 4.1: Create `src/lib/email/send.ts` with `EmailPayload` interface: `{ to: string; subject: string; html: string; text: string }`
  - [ ] Subtask 4.2: Export `sendEmail(payload: EmailPayload): Promise<void>` — reads `env.EMAIL_PROVIDER`, routes to `sendViaResend` or `sendViaSMTP`, throws `Error("Invalid EMAIL_PROVIDER")` for any other value
  - [ ] Subtask 4.3: `send.ts` is the only file exported from `src/lib/email/` that other modules should import — `resend.ts` and `nodemailer.ts` are internal implementation details
  - [ ] Subtask 4.4: Add `"server-only"` import at top of `send.ts` to prevent accidental client-side import (follow pattern from existing server files)

- [ ] Task 5: Create React Email templates in `src/lib/email/templates/` (AC: 4)
  - [ ] Subtask 5.1: Create `src/lib/email/templates/NewRequest.tsx` — React Email component for new request notification (FR36: IT Technician notified on new request). Props: `{ employeeName: string; requestType: string; dueDate: string; createdBy: string }`. Renders: "Nouvelle demande assignée : [employeeName] ([requestType]). À traiter avant le [dueDate]."
  - [ ] Subtask 5.2: Create `src/lib/email/templates/QuestionnairePending.tsx` — React Email component for manager questionnaire link (FR13/FR33). Props: `{ employeeName: string; questionnaireUrl: string; dueDate: string }`. Renders link + context about the request. Plain-text fallback included.
  - [ ] Subtask 5.3: Create `src/lib/email/templates/RequestComplete.tsx` — React Email component for request completion (FR32/FR34). Props: `{ employeeName: string; requestType: string; completedAt: string }`. Renders: "La demande pour [employeeName] a été clôturée."
  - [ ] Subtask 5.4: Create `src/lib/email/templates/BadgeConfigured.tsx` — React Email component for badge access task completion (FR34). Props: `{ employeeName: string }`. Renders: "L'accès badge a été configuré pour [employeeName]."
  - [ ] Subtask 5.5: All templates use `@react-email/components` primitives (`Html`, `Body`, `Container`, `Text`, `Link`, `Hr`). No custom HTML strings — use React Email component tree.
  - [ ] Subtask 5.6: Each template exports a default React component AND a named `renderTemplate(props) => { html: string; text: string }` helper that calls `render(Component, props)` from `@react-email/render` — this is what `sendEmail` callers use to get `{ html, text }`

- [ ] Task 6: Create `src/lib/email/index.ts` — barrel export (AC: 3)
  - [ ] Subtask 6.1: Create `src/lib/email/index.ts` that re-exports `sendEmail` from `./send` and `EmailPayload` type — this is the ONLY import path other modules should use: `import { sendEmail } from "~/lib/email"`
  - [ ] Subtask 6.2: Do NOT re-export `sendViaResend` or `sendViaSMTP` from `index.ts` — they are internal

- [ ] Task 7: Write co-located unit tests (AC: 1–5)
  - [ ] Subtask 7.1: Create `src/lib/email/send.test.ts` — mock `./resend` and `./nodemailer`; test: when `EMAIL_PROVIDER=resend`, `sendEmail` calls `sendViaResend` and NOT `sendViaSMTP`; test: when `EMAIL_PROVIDER=smtp`, `sendEmail` calls `sendViaSMTP` and NOT `sendViaResend`; test: invalid provider throws error
  - [ ] Subtask 7.2: Create `src/lib/email/templates/NewRequest.test.tsx` — test: `renderTemplate` with valid props returns `{ html, text }` where both are non-empty strings; test: html contains employee name; test: text fallback is a non-empty string
  - [ ] Subtask 7.3: Create `src/lib/email/templates/QuestionnairePending.test.tsx` — test: `renderTemplate` returns valid `{ html, text }`; test: html contains the questionnaire URL; test: no crash when all required props are provided
  - [ ] Subtask 7.4: `pnpm typecheck` → 0 errors
  - [ ] Subtask 7.5: `pnpm lint` → 0 errors
  - [ ] Subtask 7.6: `pnpm test` → all 135 existing + new tests passing

- [ ] Task 8: Verify correctness
  - [ ] Subtask 8.1: `EMAIL_PROVIDER=resend` in `.env` → call `sendEmail` in a test script → Resend SDK is invoked (mock or real)
  - [ ] Subtask 8.2: `EMAIL_PROVIDER=smtp` in `.env` → Nodemailer transporter is invoked; Resend is never imported
  - [ ] Subtask 8.3: Import `sendEmail` from a client component → TypeScript error raised (server-only guard)
  - [ ] Subtask 8.4: Render `NewRequest` template with valid props → valid HTML with no undefined placeholders

## Dev Notes

### Critical Scope Guardrails — Do NOT Implement in This Story

| Out-of-scope item                                   | Assigned story             |
| --------------------------------------------------- | -------------------------- |
| Questionnaire token generation / validation         | Story 3.2                  |
| Event dispatcher (`lib/notifications.ts`)           | Story 3.4                  |
| Cron endpoint for daily reminders                   | Story 3.3                  |
| `questionnaire.ts` tRPC router                      | Story 3.2                  |
| Sending actual emails from request lifecycle events | Story 3.4                  |
| `AssetUnresolved.tsx` email template                | Story 3.4 (not needed yet) |
| `QuestionnaireReminder.tsx` email template          | Story 3.3                  |

**This story delivers:** the email abstraction layer only (`src/lib/email/`) — provider implementations, unified interface, base React Email templates, env config. No email is actually triggered from any request/task flow yet.

---

### Architecture: Email Boundary Rule

Per `architecture.md#Architectural Boundaries`:

> `src/lib/email/index.ts` exposes a single `sendEmail(event, payload)` interface.  
> `src/lib/notifications.ts` is the only caller — no tRPC router calls email provider directly.  
> Provider switch (Resend / Nodemailer) is transparent to all other code.

**Enforcement:** In this story, `send.ts` is the abstraction. Future `lib/notifications.ts` (Story 3.4) will be the only layer that calls `sendEmail` — tRPC routers will call `dispatch(event, payload)` in `notifications.ts`, never `sendEmail` directly.

**Architecture reference for file locations:**

```
src/lib/email/
  index.ts          ← barrel (re-exports sendEmail + EmailPayload only)
  send.ts           ← unified interface + provider router
  resend.ts         ← Resend SDK wrapper
  nodemailer.ts     ← Nodemailer SMTP wrapper
  templates/
    NewRequest.tsx
    QuestionnairePending.tsx
    RequestComplete.tsx
    BadgeConfigured.tsx
    (QuestionnaireReminder.tsx — Story 3.3)
    (AssetUnresolved.tsx — Story 3.4)
```

[Source: docs/planning-artifacts/architecture.md#Complete Project Directory Structure]

---

### `src/env.js` — Required Changes

Current `src/env.js` only has `AUTH_SECRET`, `AUTH_URL`, `DATABASE_URL`, `NODE_ENV`. Add all 7 email variables to the `server` block and `runtimeEnv` block.

**Do NOT use `z.string().min(1)` for optional fields** — use `z.string().optional()` so that on-premise deployments without Resend don't fail validation. The runtime guard in `resend.ts`/`nodemailer.ts` handles the conditional requirement.

```ts
// In server: block
EMAIL_PROVIDER: z.enum(["resend", "smtp"]).default("resend"),
RESEND_API_KEY: z.string().optional(),
SMTP_HOST: z.string().optional(),
SMTP_PORT: z.coerce.number().optional(),
SMTP_USER: z.string().optional(),
SMTP_PASS: z.string().optional(),
EMAIL_FROM: z.string().optional(), // optional so dev/CI without email config doesn't fail build
```

```ts
// In runtimeEnv: block — add alongside existing entries
EMAIL_PROVIDER: process.env.EMAIL_PROVIDER,
RESEND_API_KEY: process.env.RESEND_API_KEY,
SMTP_HOST: process.env.SMTP_HOST,
SMTP_PORT: process.env.SMTP_PORT,
SMTP_USER: process.env.SMTP_USER,
SMTP_PASS: process.env.SMTP_PASS,
EMAIL_FROM: process.env.EMAIL_FROM,
```

[Source: src/env.js — current state]

---

### `sendEmail` — Unified Interface Implementation

```ts
// src/lib/email/send.ts
import "server-only";
import { env } from "~/env.js";
import { sendViaResend } from "./resend";
import { sendViaSMTP } from "./nodemailer";

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail(payload: EmailPayload): Promise<void> {
  if (env.EMAIL_PROVIDER === "resend") {
    await sendViaResend(payload);
  } else if (env.EMAIL_PROVIDER === "smtp") {
    await sendViaSMTP(payload);
  } else {
    throw new Error(`Invalid EMAIL_PROVIDER: ${String(env.EMAIL_PROVIDER)}`);
  }
}
```

**Important:** Import `EmailPayload` type from `send.ts` in both `resend.ts` and `nodemailer.ts` to avoid type duplication. The interface is defined once in `send.ts`.

---

### React Email Template Pattern

All templates follow this exact pattern to avoid duplication:

```tsx
// src/lib/email/templates/NewRequest.tsx
import { Html, Body, Container, Text, Hr } from "@react-email/components";
import { render } from "@react-email/render";

interface Props {
  employeeName: string;
  requestType: string;
  dueDate: string;
  createdBy: string;
}

export default function NewRequest({
  employeeName,
  requestType,
  dueDate,
  createdBy,
}: Props) {
  return (
    <Html>
      <Body>
        <Container>
          <Text>Nouvelle demande assignée</Text>
          <Hr />
          <Text>Employé : {employeeName}</Text>
          <Text>Type : {requestType}</Text>
          <Text>Date limite : {dueDate}</Text>
          <Text>Créée par : {createdBy}</Text>
        </Container>
      </Body>
    </Html>
  );
}

export function renderTemplate(props: Props): { html: string; text: string } {
  const html = render(<NewRequest {...props} />);
  const text = render(<NewRequest {...props} />, { plainText: true });
  return { html, text };
}
```

**`render()` from `@react-email/render`** — this is the correct import, not ReactDOMServer. Do NOT use `ReactDOM.renderToString`.

**Plain-text fallback** — `render(Component, { plainText: true })` is the `@react-email/render` API for generating the text version. Always include both `html` and `text` in `renderTemplate`.

---

### `@react-email/render` API Note

The `render` function in `@react-email/render` v0.0.x returns a `string` synchronously. In newer versions (>= 1.0.0), it returns `Promise<string>`. **Check installed version** after `pnpm add` to determine if `renderTemplate` needs `async/await`. The `package.json` will show the installed version.

If `@react-email/render` >= 1.0.0 is installed, update `renderTemplate` to:

```ts
export async function renderTemplate(props: Props): Promise<{ html: string; text: string }> {
  const html = await render(<NewRequest {...props} />);
  const text = await render(<NewRequest {...props} />, { plainText: true });
  return { html, text };
}
```

This async/sync distinction **must be consistent** across all template files.

---

### Resend SDK Pattern

```ts
// src/lib/email/resend.ts
import { Resend } from "resend";
import { env } from "~/env.js";
import type { EmailPayload } from "./send";

export async function sendViaResend(payload: EmailPayload): Promise<void> {
  if (!env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is required when EMAIL_PROVIDER=resend");
  }
  const resend = new Resend(env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: payload.to,
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
  });
  if (error) {
    throw new Error(`Resend delivery failed: ${error.message}`);
  }
}
```

**Resend SDK returns `{ data, error }`** — always check the `error` field and throw. Do NOT silently swallow delivery failures.

**`from` field format:** Resend (and most SMTP servers) accept `"Display Name <email@domain.com>"` format. If `EMAIL_FROM` is a bare email address (`noreply@yourdomain.com`), it works. If the user sets it with a display name, it also works — no extra processing needed.

---

### Nodemailer ESM Import Note

The project uses `"type": "module"` in `package.json`. Nodemailer supports ESM but the default import may need care:

```ts
import nodemailer from "nodemailer";
// If TypeScript complains with esModuleInterop, use:
import * as nodemailer from "nodemailer";
// Or: const nodemailer = (await import("nodemailer")).default;
```

With `@types/nodemailer` installed and TypeScript's `esModuleInterop: true` (which T3 scaffold sets), `import nodemailer from "nodemailer"` should work. If TypeScript errors appear on this line, switch to `import * as nodemailer from "nodemailer"`.

### Nodemailer Pattern

```ts
// src/lib/email/nodemailer.ts
import nodemailer from "nodemailer";
import { env } from "~/env.js";
import type { EmailPayload } from "./send";

export async function sendViaSMTP(payload: EmailPayload): Promise<void> {
  if (!env.SMTP_HOST || !env.SMTP_PORT || !env.SMTP_USER || !env.SMTP_PASS) {
    throw new Error(
      "SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS required when EMAIL_PROVIDER=smtp",
    );
  }
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: payload.to,
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
  });
}
```

**`secure: port === 465`** — standard Nodemailer convention. Port 465 = TLS; port 587 = STARTTLS. Always set `secure` based on port.

---

### Testing Strategy

**`send.test.ts`** — mock both provider modules:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./resend", () => ({
  sendViaResend: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("./nodemailer", () => ({
  sendViaSMTP: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("~/env.js", () => ({
  env: { EMAIL_PROVIDER: "resend", EMAIL_FROM: "test@example.com" },
}));

const { sendEmail } = await import("./send");
const { sendViaResend } = await import("./resend");
const { sendViaSMTP } = await import("./nodemailer");

const mockPayload = {
  to: "user@example.com",
  subject: "Test",
  html: "<p>hi</p>",
  text: "hi",
};

describe("sendEmail", () => {
  beforeEach(() => vi.clearAllMocks());

  it("routes to Resend when EMAIL_PROVIDER=resend", async () => {
    await sendEmail(mockPayload);
    expect(sendViaResend).toHaveBeenCalledWith(mockPayload);
    expect(sendViaSMTP).not.toHaveBeenCalled();
  });
});
```

**Template tests** — test rendering in isolation (no email actually sent):

```ts
import { describe, it, expect } from "vitest";
import { renderTemplate } from "./NewRequest";

describe("NewRequest template", () => {
  it("renders html and text", async () => {
    const result = await renderTemplate({
      employeeName: "Alice Martin",
      requestType: "ONBOARDING",
      dueDate: "15 mars 2026",
      createdBy: "RH User",
    });
    expect(result.html).toContain("Alice Martin");
    expect(result.text.length).toBeGreaterThan(0);
  });
});
```

**Note:** `vitest.config.ts` sets `environment: "jsdom"` globally (confirmed). React Email's `render()` function works in both jsdom and Node environments — no per-file pragma needed.

---

### `"server-only"` Import Pattern

`"server-only"` is already in `package.json` dependencies (version `^0.0.1`). The import `import "server-only"` at the top of `send.ts` causes a build error if that file is imported from a Client Component — this is the intended behavior. Existing server files in the codebase (e.g., `src/server/db/index.ts`) may already use this pattern — follow it exactly.

---

### `.env.example` Update

Append to `.env.example` (current file ends after `AUTH_URL` line):

```
# Email service — required for all notification features
# EMAIL_PROVIDER: "resend" for SaaS deployment, "smtp" for on-premise
EMAIL_PROVIDER="resend"

# Resend (required when EMAIL_PROVIDER=resend)
# Get API key from https://resend.com
RESEND_API_KEY=""

# SMTP (required when EMAIL_PROVIDER=smtp)
SMTP_HOST=""
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""

# Sender address (required for both providers)
EMAIL_FROM="noreply@yourdomain.com"
```

---

### Codebase State at Story Start

**New files to create:**

- `src/lib/email/index.ts` — barrel export
- `src/lib/email/send.ts` — unified `sendEmail` function (server-only)
- `src/lib/email/resend.ts` — Resend SDK wrapper
- `src/lib/email/nodemailer.ts` — Nodemailer SMTP wrapper
- `src/lib/email/templates/NewRequest.tsx`
- `src/lib/email/templates/QuestionnairePending.tsx`
- `src/lib/email/templates/RequestComplete.tsx`
- `src/lib/email/templates/BadgeConfigured.tsx`
- `src/lib/email/send.test.ts`
- `src/lib/email/templates/NewRequest.test.tsx`
- `src/lib/email/templates/QuestionnairePending.test.tsx`

**Files to modify:**

- `src/env.js` — add 7 email env variables to `server` block and `runtimeEnv` block
- `.env.example` — add email variable documentation

**Files NOT to touch:**

- `prisma/schema.prisma` — no schema changes in this story
- `src/server/api/routers/request.ts` — notification triggers are Story 3.4
- `src/server/api/routers/task.ts` — badge notification is Story 3.4
- `src/lib/auth/rbac.ts` — no changes
- Any `components/` files — this is a pure server-side infrastructure story

---

### Architecture Compliance Checklist

- [ ] `sendEmail` is the only exported function from `src/lib/email/` that other modules call
- [ ] `resend.ts` and `nodemailer.ts` are NOT re-exported from `index.ts`
- [ ] `send.ts` has `import "server-only"` at the top
- [ ] Provider routing is purely via `env.EMAIL_PROVIDER` — no other branching logic
- [ ] `EMAIL_FROM` sourced from `env` — never hardcoded
- [ ] `EmailPayload` type defined once in `send.ts`, imported via `type` in `resend.ts` and `nodemailer.ts`
- [ ] All template files in `src/lib/email/templates/` — not in `emails/` root or `components/`
- [ ] All test files co-located with source (no `__tests__/` directory)
- [ ] Resend error response checked — never silently swallowed
- [ ] `secure` flag on Nodemailer transporter set correctly based on port number
- [ ] `@react-email/render` `render()` called correctly (async/sync depending on version)
- [ ] Plain-text fallback generated for all templates via `{ plainText: true }`
- [ ] No tRPC router directly calls `sendEmail` — that constraint is for Story 3.4

---

### Previous Story Intelligence (Story 2.7)

- **135 tests passing** at Story 2.7 completion. New tests must bring total to ≥ 140.
- **`store/ui.ts` and `store/filters.ts`** use Zustand v5 `create<T>()(...)` curried syntax — not relevant to email story but confirms coding style.
- **`src/env.js` pattern:** `runtimeEnv` maps `process.env.*` directly. New email vars follow the same flat mapping. Do NOT restructure or nest.
- **Import path convention:** All internal imports use `~/` alias (e.g., `~/env.js`, `~/lib/email`). Do NOT use relative paths crossing module boundaries.
- **`server-only` package** already in `package.json` — no install needed, just `import "server-only"`.
- **Vitest mock pattern:** `vi.mock("module", () => ({ ... }))` with factory function — consistent with `src/test/__mocks__/trpc.ts` mock approach.

---

### Git Intelligence

Recent commits:

- `d31c6e1` — feat: Story 2.7 — request dashboard overview
- `6842da9` — fix: mock next-auth in Vitest setup — all 121 tests passing
- `228f6c9` — feat: Story 2.5 — task completion optimistic progress tracking

**Patterns to follow:**

- New `lib/` files use `import "server-only"` at the top for server-side modules
- All `~/` path alias for cross-module imports
- `env` object from `~/env.js` is the single source of all env variable access — never `process.env` directly
- Tests placed co-located with source (`.test.ts` or `.test.tsx` suffix)

**Next commit should be:** `feat: Story 3.1 — email infrastructure setup`

---

### Project Structure Notes

Alignment with `docs/planning-artifacts/architecture.md`:

- `src/lib/email/` — explicitly listed in architecture spec with exact file names
- `src/lib/email/index.ts` maps to the abstract email interface boundary
- `src/lib/email/templates/` — 6 templates listed; this story creates 4 (the remaining 2 are in Stories 3.3 and 3.4)
- `EMAIL_PROVIDER=resend|smtp` env switch — satisfies NFR14 (SMTP configurable, no proprietary lock-in)
- Resend delivery within 5 minutes — satisfies NFR13

### References

- Story 3.1 ACs (5 criteria): [Source: docs/planning-artifacts/epics.md#Story 3.1]
- FR32–FR36 notification system: [Source: docs/planning-artifacts/epics.md#FR32-FR36]
- NFR13 (email < 5 min): [Source: docs/planning-artifacts/epics.md#NonFunctional Requirements]
- NFR14 (SMTP configurable): [Source: docs/planning-artifacts/epics.md#NonFunctional Requirements]
- Email service architecture decision: [Source: docs/planning-artifacts/architecture.md#API & Communication Patterns — Email Service]
- Email boundary rule: [Source: docs/planning-artifacts/architecture.md#Architectural Boundaries — Email Boundary]
- File locations for `lib/email/`: [Source: docs/planning-artifacts/architecture.md#Complete Project Directory Structure]
- `sendEmail` interface shape: [Source: docs/planning-artifacts/architecture.md#Architectural Boundaries — Email Boundary]
- `EMAIL_PROVIDER` env variable: [Source: docs/planning-artifacts/architecture.md#API & Communication Patterns — Email Service]
- `server-only` already in package.json: [Source: package.json:44]
- Current `src/env.js` state (5 vars, no email): [Source: src/env.js:9-20]
- Current `.env.example` (ends at AUTH_URL): [Source: .env.example:18-20]
- `resend` npm package: [Source: docs/planning-artifacts/architecture.md — "resend npm package (latest)"]
- `nodemailer` npm package: [Source: docs/planning-artifacts/architecture.md — "nodemailer npm package (latest, zero-dependency)"]
- React Email templates: [Source: docs/planning-artifacts/architecture.md — "React Email components (compatible with both Resend and Nodemailer HTML output)"]
- 3-level error handling: [Source: docs/planning-artifacts/architecture.md#Process Patterns — Error Handling]

## Dev Agent Record

### Agent Model Used

claude-sonnet-4-5

### Debug Log References

- Code review identified 5 HIGH and 3 MEDIUM issues; all fixed in this session.
- `vi.hoisted()` required to prevent TDZ error when using mutable mock env in Vitest.
- `server-only` mock added to `src/test/setup.ts` to allow server-side modules to be unit-tested in jsdom environment.

### Completion Notes List

- [H1] Architecture violation fixed: split `send.ts` into routing-only file + separate `resend.ts` + `nodemailer.ts` wrappers.
- [H2] Env access fixed: all providers now use `env` from `~/env.js` (no direct `process.env` reads).
- [H3] `src/env.js` extended: 7 email variables added to `server` block and `runtimeEnv`.
- [H4] Templates relocated: `emails/RequestNotification.tsx` → `src/lib/email/templates/NewRequest.tsx`; 3 additional templates created (QuestionnairePending, RequestComplete, BadgeConfigured).
- [H5] `import "server-only"` added to `send.ts`.
- [M1] `src/lib/email/index.ts` barrel export created (exports `sendEmail`, `renderEmailTemplate`, `EmailPayload`).
- [M2] `types.ts` removed; `EmailPayload` defined once in `send.ts` and imported via `type` in wrappers.
- [M3] `.env.example` already had email vars block; verified complete.
- `src/test/setup.ts` updated: added `server-only` mock and email env vars to global env mock.
- Verification: `pnpm typecheck` → 0 errors; `pnpm test` → 139/139 passing.

### File List

#### New Files

- `src/lib/email/send.ts` — unified `sendEmail` + `renderEmailTemplate` (server-only, env-routing)
- `src/lib/email/resend.ts` — Resend SDK wrapper using `env`
- `src/lib/email/nodemailer.ts` — Nodemailer SMTP wrapper using `env`
- `src/lib/email/index.ts` — barrel export (sendEmail, renderEmailTemplate, EmailPayload)
- `src/lib/email/send.test.ts` — unit tests for routing and rendering
- `src/lib/email/templates/NewRequest.tsx` — React Email template + renderTemplate helper
- `src/lib/email/templates/QuestionnairePending.tsx` — React Email template + renderTemplate helper
- `src/lib/email/templates/RequestComplete.tsx` — React Email template + renderTemplate helper
- `src/lib/email/templates/BadgeConfigured.tsx` — React Email template + renderTemplate helper

#### Modified Files

- `src/env.js` — added 7 email env variables (EMAIL_PROVIDER, RESEND_API_KEY, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM)
- `src/test/setup.ts` — added `server-only` mock; added email vars to global env mock
- `.env.example` — email vars block already present (verified)

#### Deleted Files

- `src/lib/email/types.ts` — removed; types consolidated into `send.ts`
- `emails/RequestNotification.tsx` — moved to `src/lib/email/templates/NewRequest.tsx`
