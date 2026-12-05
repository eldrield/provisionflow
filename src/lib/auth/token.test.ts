import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateQuestionnaireToken, validateTokenSignature, type QuestionnaireTokenPayload } from "./token";

vi.mock("~/env", () => ({
  env: { QUESTIONNAIRE_SECRET: "test-secret-32-chars-minimum-ok" },
}));

describe("token utilities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("generateQuestionnaireToken", () => {
    it("returns a 64-char hex string", () => {
      const token = generateQuestionnaireToken("req1", "mgr1");
      expect(token).toMatch(/^[a-f0-9]{64}$/);
      expect(token.length).toBe(64);
    });

    it("produces identical tokens for same inputs and timestamp", () => {
      // Mock Date.now to return a fixed timestamp
      const mockNow = 1234567890000;
      vi.spyOn(Date, "now").mockReturnValue(mockNow);

      const token1 = generateQuestionnaireToken("req1", "mgr1");
      const token2 = generateQuestionnaireToken("req1", "mgr1");

      expect(token1).toBe(token2);
    });

    it("produces different tokens for different inputs", () => {
      const mockNow = 1234567890000;
      vi.spyOn(Date, "now").mockReturnValue(mockNow);

      const token1 = generateQuestionnaireToken("req1", "mgr1");
      const token2 = generateQuestionnaireToken("req2", "mgr1");
      const token3 = generateQuestionnaireToken("req1", "mgr2");

      expect(token1).not.toBe(token2);
      expect(token1).not.toBe(token3);
      expect(token2).not.toBe(token3);
    });
  });

  describe("validateTokenSignature", () => {
    it("returns true for correctly paired token and payload", () => {
      const mockNow = 1234567890000;
      vi.spyOn(Date, "now").mockReturnValue(mockNow);

      const requestId = "req1";
      const managerId = "mgr1";
      const expiresAt = mockNow + 7 * 24 * 60 * 60 * 1000;

      const token = generateQuestionnaireToken(requestId, managerId);
      const payload: QuestionnaireTokenPayload = { requestId, managerId, expiresAt };

      expect(validateTokenSignature(token, payload)).toBe(true);
    });

    it("returns false when token is tampered (wrong requestId in payload)", () => {
      const mockNow = 1234567890000;
      vi.spyOn(Date, "now").mockReturnValue(mockNow);

      const requestId = "req1";
      const managerId = "mgr1";
      const expiresAt = mockNow + 7 * 24 * 60 * 60 * 1000;

      const token = generateQuestionnaireToken(requestId, managerId);
      const tamperedPayload: QuestionnaireTokenPayload = { 
        requestId: "req2", // Different requestId
        managerId, 
        expiresAt 
      };

      expect(validateTokenSignature(token, tamperedPayload)).toBe(false);
    });

    it("returns false for completely invalid hex string", () => {
      const payload: QuestionnaireTokenPayload = {
        requestId: "req1",
        managerId: "mgr1",
        expiresAt: 1234567890000,
      };

      expect(validateTokenSignature("invalid-hex", payload)).toBe(false);
      expect(validateTokenSignature("", payload)).toBe(false);
      expect(validateTokenSignature("z".repeat(64), payload)).toBe(false);
    });

    it("returns false when token length doesn't match expected", () => {
      const mockNow = 1234567890000;
      vi.spyOn(Date, "now").mockReturnValue(mockNow);

      const requestId = "req1";
      const managerId = "mgr1";
      const expiresAt = mockNow + 7 * 24 * 60 * 60 * 1000;

      const token = generateQuestionnaireToken(requestId, managerId);
      const payload: QuestionnaireTokenPayload = { requestId, managerId, expiresAt };

      // Test with shorter token
      expect(validateTokenSignature(token.substring(0, 32), payload)).toBe(false);
      
      // Test with longer token
      expect(validateTokenSignature(token + "ff", payload)).toBe(false);
    });
  });
});
