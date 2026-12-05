import { vi, describe, it, expect, beforeEach } from "vitest";
import { POST } from "./route";
import { db } from "~/server/db";

vi.mock("~/server/db", () => ({
  db: {
    questionnaireToken: { findMany: vi.fn(), create: vi.fn() },
    settings: { findFirst: vi.fn() },
    reminderLog: { findMany: vi.fn(), create: vi.fn() },
    userAccount: { findMany: vi.fn() },
  },
}));

const mockDb = vi.mocked(db);

vi.mock("~/lib/email", () => ({
  sendEmail: vi.fn(),
}));

vi.mock("~/lib/email/templates/QuestionnaireReminder", async (importOriginal) => {
  const original = await importOriginal<typeof import("~/lib/email/templates/QuestionnaireReminder")>();
  return {
    ...original,
    renderTemplate: vi.fn().mockResolvedValue({ html: "<p>test</p>", text: "test" }),
  };
});

vi.mock("~/lib/auth/token", () => ({
  generateQuestionnaireToken: vi.fn().mockReturnValue("mock-token-hex-64-chars"),
  QUESTIONNAIRE_TTL_MS: 604800000,
}));

describe("POST /api/cron/daily-reminders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when x-cron-secret header is missing", async () => {
    const req = new Request("http://localhost/api/cron/daily-reminders", { method: "POST" });
    const res = await POST(req);
    
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toEqual({ error: "Unauthorized" });
  });

  it("returns 401 when x-cron-secret header is wrong value", async () => {
    const req = new Request("http://localhost/api/cron/daily-reminders", {
      method: "POST",
      headers: { "x-cron-secret": "wrong-secret" },
    });
    const res = await POST(req);
    
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toEqual({ error: "Unauthorized" });
  });

  it("returns { sent: 0, skipped: 0 } when no pending tokens exist", async () => {
    mockDb.questionnaireToken.findMany.mockResolvedValue([]);
    mockDb.settings.findFirst.mockResolvedValue({ reminderFrequencyDays: 1 });
    mockDb.reminderLog.findMany.mockResolvedValue([]);
    mockDb.userAccount.findMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/cron/daily-reminders", {
      method: "POST",
      headers: { "x-cron-secret": "test-cron-secret-min-16-chars" },
    });
    const res = await POST(req);
    
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ sent: 0, skipped: 0 });
  });

  it("returns { sent: 0, skipped: 1 } when pending token exists but ReminderLog is recent", async () => {
    const pendingToken = {
      requestId: "req1",
      managerId: "mgr1",
      request: { id: "req1", employeeName: "Jean Dupont", dueDate: new Date() },
    };
    
    mockDb.questionnaireToken.findMany.mockResolvedValue([pendingToken]);
    mockDb.settings.findFirst.mockResolvedValue({ reminderFrequencyDays: 1 });
    // Batched: reminderLog.findMany returns a log for req1 → it will be skipped
    mockDb.reminderLog.findMany.mockResolvedValue([{ requestId: "req1" }]);
    mockDb.userAccount.findMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/cron/daily-reminders", {
      method: "POST",
      headers: { "x-cron-secret": "test-cron-secret-min-16-chars" },
    });
    const res = await POST(req);
    
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ sent: 0, skipped: 1 });
  });

  it("returns { sent: 1, skipped: 0 } when pending token exists, no recent log, manager has email", async () => {
    const pendingToken = {
      requestId: "req1",
      managerId: "mgr1",
      request: { id: "req1", employeeName: "Jean Dupont", dueDate: new Date() },
    };
    
    mockDb.questionnaireToken.findMany.mockResolvedValue([pendingToken]);
    mockDb.settings.findFirst.mockResolvedValue({ reminderFrequencyDays: 1 });
    // Batched: no recent logs → empty array
    mockDb.reminderLog.findMany.mockResolvedValue([]);
    // Batched: manager account returned in array
    mockDb.userAccount.findMany.mockResolvedValue([{
      id: "mgr1",
      username: "manager",
      email: "manager@company.com",
    }]);
    mockDb.questionnaireToken.create.mockResolvedValue({});
    mockDb.reminderLog.create.mockResolvedValue({});

    const { sendEmail } = await import("~/lib/email");
    const mockSendEmail = vi.mocked(sendEmail);

    const req = new Request("http://localhost/api/cron/daily-reminders", {
      method: "POST",
      headers: { "x-cron-secret": "test-cron-secret-min-16-chars" },
    });
    const res = await POST(req);
    
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ sent: 1, skipped: 0 });
    
    expect(mockSendEmail).toHaveBeenCalledWith({
      to: "manager@company.com",
      subject: expect.stringContaining("Jean Dupont"),
      html: expect.any(String),
      text: expect.any(String),
    });
  });

  it("returns { sent: 0, skipped: 1 } when pending token exists but manager has no email", async () => {
    const pendingToken = {
      requestId: "req1",
      managerId: "mgr1",
      request: { id: "req1", employeeName: "Jean Dupont", dueDate: new Date() },
    };
    
    mockDb.questionnaireToken.findMany.mockResolvedValue([pendingToken]);
    mockDb.settings.findFirst.mockResolvedValue({ reminderFrequencyDays: 1 });
    mockDb.reminderLog.findMany.mockResolvedValue([]); // No recent logs
    // Batched: manager returned but with no email
    mockDb.userAccount.findMany.mockResolvedValue([{
      id: "mgr1",
      username: "manager",
      email: null,
    }]);

    const req = new Request("http://localhost/api/cron/daily-reminders", {
      method: "POST",
      headers: { "x-cron-secret": "test-cron-secret-min-16-chars" },
    });
    const res = await POST(req);
    
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ sent: 0, skipped: 1 });
  });
});
