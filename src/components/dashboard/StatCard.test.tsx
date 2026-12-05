import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatCard } from "./StatCard";

describe("StatCard", () => {
  it("renders skeleton when value === undefined", () => {
    render(<StatCard label="Test Label" value={undefined} />);
    
    // Check for skeleton elements
    const skeletonElements = document.querySelectorAll(".bg-slate-800.animate-pulse");
    expect(skeletonElements).toHaveLength(2); // One for value, one for label
  });

  it("renders value correctly when loaded", () => {
    render(<StatCard label="Test Label" value={42} />);
    
    const valueElement = screen.getByText("42");
    expect(valueElement).toBeInTheDocument();
    expect(valueElement).toHaveClass("text-3xl", "font-bold", "text-slate-100");
    
    const labelElement = screen.getByText("Test Label");
    expect(labelElement).toBeInTheDocument();
    expect(labelElement).toHaveClass("text-sm", "mt-1", "text-slate-400");
  });

  it("renders text-red-400 class on count and label when isOverdue && value > 0", () => {
    render(<StatCard label="En retard" value={5} isOverdue />);
    
    const valueElement = screen.getByText("5");
    expect(valueElement).toHaveClass("text-red-400");
    
    const labelElement = screen.getByText("En retard");
    expect(labelElement).toHaveClass("text-red-400");
  });

  it("does NOT render text-red-400 when isOverdue && value === 0", () => {
    render(<StatCard label="En retard" value={0} isOverdue />);
    
    const valueElement = screen.getByText("0");
    expect(valueElement).not.toHaveClass("text-red-400");
    expect(valueElement).toHaveClass("text-slate-100");
    
    const labelElement = screen.getByText("En retard");
    expect(labelElement).not.toHaveClass("text-red-400");
    expect(labelElement).toHaveClass("text-slate-400");
  });
});
