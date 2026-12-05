import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProgressHeader } from "./ProgressHeader";

describe("ProgressHeader", () => {
  it("renders completed / total count", () => {
    render(<ProgressHeader completed={3} total={5} />);
    expect(screen.getByText("3 / 5")).toBeInTheDocument();
  });

  it("does not crash with zero total", () => {
    render(<ProgressHeader completed={0} total={0} />);
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
  });

  it("has aria-live='polite' on counter container", () => {
    const { container } = render(<ProgressHeader completed={1} total={3} />);
    const liveRegion = container.querySelector("[aria-live='polite']");
    expect(liveRegion).not.toBeNull();
  });
});
