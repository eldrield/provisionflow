import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { RequestDetailSkeleton } from "./RequestDetailSkeleton";

// Simple test that doesn't require tRPC hooks
describe("RequestDetailSkeleton", () => {
  it("renders skeleton elements", () => {
    const { container } = render(<RequestDetailSkeleton />);
    const skeletons = container.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThanOrEqual(5);
  });

  it("has correct structure", () => {
    const { container } = render(<RequestDetailSkeleton />);
    expect(container.querySelector(".p-6")).toBeInTheDocument();
  });
});
