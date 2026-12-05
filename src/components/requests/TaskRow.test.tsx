import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TaskRow } from "./TaskRow";
import { TaskStatus } from "~/server/db";

describe("TaskRow", () => {
  const baseTask = { id: "1", title: "Test task", order: 1 };
  const mockRequestId = "test-request-id";

  it("PENDING task does not have line-through", () => {
    render(<TaskRow task={{ ...baseTask, status: TaskStatus.PENDING, completedBy: null, completedAt: null }} requestId={mockRequestId} />);
    const label = screen.getByText("Test task");
    expect(label.className).not.toContain("line-through");
  });

  it("COMPLETE task has line-through style", () => {
    render(<TaskRow task={{ ...baseTask, status: TaskStatus.COMPLETE, completedBy: null, completedAt: null }} requestId={mockRequestId} />);
    const label = screen.getByText("Test task");
    expect(label.className).toContain("line-through");
  });

  it("displays task order number", () => {
    render(<TaskRow task={{ ...baseTask, status: TaskStatus.PENDING, completedBy: null, completedAt: null }} requestId={mockRequestId} />);
    const orderElement = screen.getByText("#1");
    expect(orderElement).toBeInTheDocument();
  });

  it("COMPLETE task has emerald checkbox styling", () => {
    render(<TaskRow task={{ ...baseTask, status: TaskStatus.COMPLETE, completedBy: null, completedAt: null }} requestId={mockRequestId} />);
    const checkbox = document.querySelector('[role="checkbox"]');
    expect(checkbox).toHaveAttribute("data-state", "checked");
  });

  it("PENDING task has slate checkbox styling", () => {
    render(<TaskRow task={{ ...baseTask, status: TaskStatus.PENDING, completedBy: null, completedAt: null }} requestId={mockRequestId} />);
    const checkbox = document.querySelector('[role="checkbox"]');
    expect(checkbox).toHaveAttribute("data-state", "unchecked");
  });
});
