import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AssetTag } from "./AssetTag";

describe("AssetTag", () => {
  it("should render with correct tag string", () => {
    render(<AssetTag tag="LAP-001" />);
    
    const tagElement = screen.getByText("LAP-001");
    expect(tagElement).toBeInTheDocument();
  });

  it("should have font-mono class and styling", () => {
    render(<AssetTag tag="LAP-001" />);
    
    const tagElement = screen.getByText("LAP-001");
    expect(tagElement).toHaveClass("font-mono", "bg-slate-700", "text-slate-200", "px-2", "py-0.5", "rounded", "text-xs");
  });

  it("should render as span element", () => {
    render(<AssetTag tag="LAP-001" />);
    
    const tagElement = screen.getByText("LAP-001");
    expect(tagElement.tagName).toBe("SPAN");
  });

  it("should handle different tag formats", () => {
    const tags = ["MON-002", "KB-003", "PHONE-004"];
    
    tags.forEach((tag) => {
      const { unmount } = render(<AssetTag tag={tag} />);
      expect(screen.getByText(tag)).toBeInTheDocument();
      unmount();
    });
  });
});
