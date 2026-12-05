import { describe, it, expect, vi, beforeEach } from "vitest";
import { sendEmail, renderEmailTemplate, type EmailPayload } from "./send";
import * as resendModule from "./resend";
import * as nodemailerModule from "./nodemailer";

const mockEnv = vi.hoisted(() => ({
  EMAIL_PROVIDER: "resend" as "resend" | "smtp",
  EMAIL_FROM: "noreply@test.com",
  RESEND_API_KEY: "test-key",
  SMTP_HOST: undefined as string | undefined,
  SMTP_PORT: undefined as number | undefined,
  SMTP_USER: undefined as string | undefined,
  SMTP_PASS: undefined as string | undefined,
}));

vi.mock("./resend", () => ({ sendViaResend: vi.fn().mockResolvedValue(undefined) }));
vi.mock("./nodemailer", () => ({ sendViaSMTP: vi.fn().mockResolvedValue(undefined) }));
vi.mock("~/env.js", () => ({ env: mockEnv }));

const mockPayload: EmailPayload = {
  to: "user@example.com",
  subject: "Test Subject",
  html: "<p>hello</p>",
  text: "hello",
};

describe("sendEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnv.EMAIL_PROVIDER = "resend";
  });

  it("routes to sendViaResend when EMAIL_PROVIDER=resend", async () => {
    mockEnv.EMAIL_PROVIDER = "resend";
    await sendEmail(mockPayload);
    expect(resendModule.sendViaResend).toHaveBeenCalledWith(mockPayload);
    expect(nodemailerModule.sendViaSMTP).not.toHaveBeenCalled();
  });

  it("routes to sendViaSMTP when EMAIL_PROVIDER=smtp", async () => {
    mockEnv.EMAIL_PROVIDER = "smtp";
    await sendEmail(mockPayload);
    expect(nodemailerModule.sendViaSMTP).toHaveBeenCalledWith(mockPayload);
    expect(resendModule.sendViaResend).not.toHaveBeenCalled();
  });

  it("throws for invalid EMAIL_PROVIDER", async () => {
    // @ts-expect-error testing invalid value
    mockEnv.EMAIL_PROVIDER = "invalid";
    await expect(sendEmail(mockPayload)).rejects.toThrow("Invalid EMAIL_PROVIDER");
  });
});

describe("renderEmailTemplate", () => {
  it("returns html and text strings from a React component", async () => {
    const FakeTemplate = () => null;
    const result = await renderEmailTemplate(
      FakeTemplate as unknown as React.ComponentType<Record<string, unknown>>,
      {},
    );
    expect(typeof result.html).toBe("string");
    expect(typeof result.text).toBe("string");
  });
});
