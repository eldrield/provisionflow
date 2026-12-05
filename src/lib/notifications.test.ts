import { describe, it, expect, vi, beforeEach } from "vitest";
import { dispatch } from "./notifications";
import type { NotificationPayload } from "./notifications";
import type { PrismaClient } from "@prisma/client";
import { sendEmail } from "~/lib/email";
import { renderTemplate as renderNewRequest } from "~/lib/email/templates/NewRequest";
import { renderTemplate as renderBadgeConfigured } from "~/lib/email/templates/BadgeConfigured";
import { renderTemplate as renderRequestComplete } from "~/lib/email/templates/RequestComplete";
import { renderTemplate as renderAssetUnresolved } from "~/lib/email/templates/AssetUnresolved";

vi.mock("~/lib/email");
vi.mock("~/lib/email/templates/NewRequest");
vi.mock("~/lib/email/templates/BadgeConfigured");
vi.mock("~/lib/email/templates/RequestComplete");
vi.mock("~/lib/email/templates/AssetUnresolved");

const mockedSendEmail = vi.mocked(sendEmail);
const mockedRenderNewRequest = vi.mocked(renderNewRequest);
const mockedRenderBadgeConfigured = vi.mocked(renderBadgeConfigured);
const mockedRenderRequestComplete = vi.mocked(renderRequestComplete);
const mockedRenderAssetUnresolved = vi.mocked(renderAssetUnresolved);

// helper to build minimal prisma mock
function makePrisma(
  overrides: Partial<{
    userAccountFindMany: unknown[];
    userAccountFindUnique: unknown;
  }> = {},
): PrismaClient {
  return {
    userAccount: {
      findMany: vi.fn().mockResolvedValue(overrides.userAccountFindMany ?? []),
      findUnique: vi.fn().mockResolvedValue(overrides.userAccountFindUnique ?? null),
    },
    request: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
  } as unknown as PrismaClient;
}

describe("notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedSendEmail.mockResolvedValue(undefined);
    mockedRenderNewRequest.mockResolvedValue({ html: "<p>new</p>", text: "new" });
    mockedRenderBadgeConfigured.mockResolvedValue({ html: "<p>badge</p>", text: "badge" });
    mockedRenderRequestComplete.mockResolvedValue({ html: "<p>complete</p>", text: "complete" });
    mockedRenderAssetUnresolved.mockResolvedValue({ html: "<p>unresolved</p>", text: "unresolved" });
  });

  describe("asset.unresolved event", () => {
    it("sends email to admins when unresolved asset created", async () => {
      const prisma = makePrisma({
        userAccountFindMany: [
          { email: "admin1@example.com" },
          { email: "admin2@example.com" },
        ],
      });

      const payload: NotificationPayload = {
        assetTag: "UNKNOWN-123",
        prisma,
      } as unknown as NotificationPayload;

      await dispatch("asset.unresolved", payload);

      expect(mockedRenderAssetUnresolved).toHaveBeenCalledWith({ assetTag: "UNKNOWN-123" });
      expect(mockedSendEmail).toHaveBeenCalledTimes(2);
      expect(mockedSendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: "admin1@example.com" })
      );
    });
  });

  describe("request.created event", () => {
    it("should not send email when no technicians have email", async () => {
      const prisma = makePrisma({
        userAccountFindMany: [
          { email: null, username: "tech1" },
          { email: "", username: "tech2" },
        ],
      });

      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await dispatch("request.created", payload);

      expect(mockedSendEmail).not.toHaveBeenCalled();
    });

    it("should send email to 2 technicians when both have email", async () => {
      const prisma = makePrisma({
        userAccountFindMany: [
          { email: "tech1@example.com", username: "tech1" },
          { email: "tech2@example.com", username: "tech2" },
        ],
      });

      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await dispatch("request.created", payload);

      expect(mockedSendEmail).toHaveBeenCalledTimes(2);
      expect(mockedSendEmail).toHaveBeenNthCalledWith(1, {
        to: "tech1@example.com",
        subject: "Nouvelle demande assignée — John Doe",
        html: "<p>new</p>",
        text: "new",
      });
      expect(mockedSendEmail).toHaveBeenNthCalledWith(2, {
        to: "tech2@example.com",
        subject: "Nouvelle demande assignée — John Doe",
        html: "<p>new</p>",
        text: "new",
      });
    });

    it("should send email only to technicians with valid email", async () => {
      const prisma = makePrisma({
        userAccountFindMany: [
          { email: "tech1@example.com", username: "tech1" },
          { email: null, username: "tech2" },
          { email: "tech3@example.com", username: "tech3" },
        ],
      });

      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await dispatch("request.created", payload);

      expect(mockedSendEmail).toHaveBeenCalledTimes(2);
      expect(mockedSendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "tech1@example.com",
        })
      );
      expect(mockedSendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "tech3@example.com",
        })
      );
    });

    it("should not throw when sendEmail fails for one recipient", async () => {
      const originalSendEmail = mockedSendEmail;
      let callCount = 0;
      mockedSendEmail.mockImplementation(async () => {
        callCount++;
        if (callCount === 1) {
          throw new Error("Email failed");
        }
        return Promise.resolve();
      });

      const prisma = makePrisma({
        userAccountFindMany: [
          { email: "tech1@example.com", username: "tech1" },
          { email: "tech2@example.com", username: "tech2" },
        ],
      });

      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await expect(dispatch("request.created", payload)).resolves.not.toThrow();
      expect(mockedSendEmail).toHaveBeenCalledTimes(2);
      
      // Restore original mock
      mockedSendEmail.mockImplementation(originalSendEmail);
    });
  });

  describe("badge.configured event", () => {
    it("should not send email when HR user has no email", async () => {
      const prisma = makePrisma({
        userAccountFindUnique: { email: null },
      });

      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await dispatch("badge.configured", payload);

      expect(mockedSendEmail).not.toHaveBeenCalled();
    });

    it("should send email to HR user when they have email", async () => {
      const prisma = makePrisma({
        userAccountFindUnique: { email: "hr@example.com" },
      });

      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await dispatch("badge.configured", payload);

      expect(mockedSendEmail).toHaveBeenCalledTimes(1);
      expect(mockedSendEmail).toHaveBeenCalledWith({
        to: "hr@example.com",
        subject: "Accès badge configuré — John Doe",
        html: "<p>badge</p>",
        text: "badge",
      });
    });
  });

  describe("request.completed event", () => {
    it("should send email to HR user when they have email", async () => {
      const prisma = makePrisma({
        userAccountFindUnique: { email: "hr@example.com" },
      });

      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await dispatch("request.completed", payload);

      expect(mockedSendEmail).toHaveBeenCalledTimes(1);
      expect(mockedSendEmail).toHaveBeenCalledWith({
        to: "hr@example.com",
        subject: "Demande clôturée — John Doe",
        html: "<p>complete</p>",
        text: "complete",
      });
    });

    it("should not send email when HR user not found", async () => {
      const prisma = makePrisma({
        userAccountFindUnique: null,
      });

      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await dispatch("request.completed", payload);

      expect(mockedSendEmail).not.toHaveBeenCalled();
    });
  });

  describe("error handling", () => {
    it("should not throw for unknown event type", async () => {
      const prisma = makePrisma();
      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await expect(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        dispatch("unknown.event" as any, payload)
      ).resolves.not.toThrow();

      expect(mockedSendEmail).not.toHaveBeenCalled();
    });

    it("should not throw when handler throws internally", async () => {
      const prisma = makePrisma({
        userAccountFindMany: [{ email: "tech@example.com", username: "tech" }],
      });

      // Mock renderTemplate to throw
      mockedRenderNewRequest.mockRejectedValue(new Error("Template failed"));

      const payload: NotificationPayload = {
        request: {
          id: "req-1",
          employeeName: "John Doe",
          employeeDepartment: "IT",
          type: "ONBOARDING",
          priority: "STANDARD",
          dueDate: new Date("2024-01-15"),
          createdById: "hr-1",
        },
        prisma,
      };

      await expect(dispatch("request.created", payload)).resolves.not.toThrow();
    });

  });
});
