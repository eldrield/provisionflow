import { describe, it, expect } from "vitest";
import { renderTemplate } from "./AssetUnresolved";

describe("AssetUnresolved template", () => {
  it("should render template with assetTag", async () => {
    const result = await renderTemplate({ assetTag: "PC-001" });
    
    expect(result).toHaveProperty("html");
    expect(result).toHaveProperty("text");
    expect(typeof result.html).toBe("string");
    expect(typeof result.text).toBe("string");
    expect(result.html.length).toBeGreaterThan(0);
    expect(result.text.length).toBeGreaterThan(0);
  });

  it("should contain assetTag in rendered content", async () => {
    const result = await renderTemplate({ assetTag: "PC-001" });
    
    expect(result.html).toContain("PC-001");
    expect(result.text).toContain("PC-001");
  });
});
