import { describe, it, expect } from "vitest";
import { renderTemplate } from "./QuestionnaireReminder";

describe("QuestionnaireReminder", () => {
  it("renders html and text", async () => {
    const result = await renderTemplate({
      employeeName: "Jean Dupont",
      questionnaireUrl: "https://example.com/questionnaire/abc",
      dueDate: "15 mars 2026",
    });
    
    expect(result.html).toBeTruthy();
    expect(result.text).toBeTruthy();
    expect(typeof result.html).toBe("string");
    expect(typeof result.text).toBe("string");
  });

  it("html contains the questionnaireUrl", async () => {
    const result = await renderTemplate({
      employeeName: "Jean Dupont",
      questionnaireUrl: "https://example.com/questionnaire/abc",
      dueDate: "15 mars 2026",
    });
    
    expect(result.html).toContain("https://example.com/questionnaire/abc");
  });

  it("html contains the employeeName", async () => {
    const result = await renderTemplate({
      employeeName: "Jean Dupont",
      questionnaireUrl: "https://example.com/questionnaire/abc",
      dueDate: "15 mars 2026",
    });
    
    expect(result.html).toContain("Jean Dupont");
  });
});
