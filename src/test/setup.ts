import "@testing-library/jest-dom";
import { vi } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("next-auth", () => ({
  default: vi.fn(),
  auth: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("~/env", () => ({
  env: {
    DATABASE_URL: "postgresql://test:test@localhost:5432/test",
    AUTH_SECRET: "test-secret",
    AUTH_URL: "http://localhost:3000",
    NODE_ENV: "test",
    EMAIL_PROVIDER: "resend",
    RESEND_API_KEY: "test-resend-key",
    EMAIL_FROM: "noreply@test.com",
    SMTP_HOST: undefined,
    SMTP_PORT: undefined,
    SMTP_USER: undefined,
    SMTP_PASS: undefined,
    QUESTIONNAIRE_SECRET: "test-questionnaire-secret-32-chars-min",
    CRON_SECRET: "test-cron-secret-min-16-chars",
  },
}));

vi.mock("~/lib/auth", () => ({
  auth: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  handlers: { GET: vi.fn(), POST: vi.fn() },
}));

vi.mock("~/trpc/react", () => ({
  api: {
    useUtils: () => ({
      task: {
        getByRequest: {
          cancel: vi.fn(),
          getData: vi.fn(() => []),
          setData: vi.fn(),
          invalidate: vi.fn(),
        },
      },
      request: {
        listForTechnician: { invalidate: vi.fn() },
        list: { invalidate: vi.fn() },
      },
    }),
    task: {
      markComplete: {
        useMutation: vi.fn(() => ({
          mutate: vi.fn(),
          isPending: false,
        })),
      },
    },
    request: {
      close: {
        useMutation: vi.fn(() => ({
          mutate: vi.fn(),
          isPending: false,
        })),
      },
      getById: {
        useQuery: vi.fn(() => ({ data: null, isLoading: false })),
      },
    },
    questionnaire: {
      submit: {
        useMutation: vi.fn(() => ({
          mutate: vi.fn(),
          isPending: false,
        })),
      },
    },
  },
}));
