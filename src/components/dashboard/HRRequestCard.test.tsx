import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { HRRequestCard } from "./HRRequestCard";
import type { RouterOutputs } from "~/trpc/react";

// Mock the StatusBadge component
vi.mock("~/components/requests/StatusBadge", () => ({
  StatusBadge: ({ status }: { status: string }) => (
    <div data-testid={`status-badge-${status.toLowerCase()}`}>{status}</div>
  ),
}));

const mockRequest: RouterOutputs["request"]["list"][number] = {
  id: "clrequest0000001000001",
  employeeName: "John Doe",
  type: "ONBOARDING" as const,
  status: "PENDING" as const,
  priority: "STANDARD" as const,
  createdAt: new Date("2026-03-15"),
  updatedAt: new Date("2026-03-15"),
  _count: { tasks: 5 },
  tasks: [
    { status: "PENDING" },
    { status: "PENDING" },
    { status: "COMPLETE" },
    { status: "PENDING" },
    { status: "PENDING" },
  ],
};

describe("HRRequestCard", () => {
  it("should render employee name and StatusBadge for a given status", () => {
    render(
      <HRRequestCard 
        request={mockRequest} 
        completedTaskCount={2} 
        totalTaskCount={5} 
      />
    );
    
    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.getByTestId("status-badge-pending")).toBeInTheDocument();
    expect(screen.getByText("PENDING")).toBeInTheDocument();
  });

  it("should render creation date formatted as fr-CA medium style", () => {
    render(
      <HRRequestCard 
        request={mockRequest} 
        completedTaskCount={2} 
        totalTaskCount={5} 
      />
    );
    
    // Check for the formatted date - fr-CA medium format for 2026-03-15
    expect(screen.getByText(/Créée le.*2026/)).toBeInTheDocument();
  });

  it("should render \"X / Y tâches\" with correct completion count", () => {
    render(
      <HRRequestCard 
        request={mockRequest} 
        completedTaskCount={2} 
        totalTaskCount={5} 
      />
    );
    
    expect(screen.getByText("2 / 5 tâches")).toBeInTheDocument();
  });

  it("should render singular \"tâche\" when totalTaskCount is 1", () => {
    render(
      <HRRequestCard 
        request={mockRequest} 
        completedTaskCount={1} 
        totalTaskCount={1} 
      />
    );
    
    expect(screen.getByText("1 / 1 tâche")).toBeInTheDocument();
  });

  it("should render completion date from updatedAt when status === COMPLETE", () => {
    const completedRequest: RouterOutputs["request"]["list"][number] = {
      ...mockRequest,
      id: "clrequest0000001000002",
      status: "COMPLETE" as const,
      updatedAt: new Date("2026-03-20"),
    };
    
    render(
      <HRRequestCard 
        request={completedRequest} 
        completedTaskCount={5} 
        totalTaskCount={5} 
      />
    );
    
    expect(screen.getByText(/Clôturée le.*2026/)).toBeInTheDocument();
  });

  it("should not render completion date when status is not COMPLETE", () => {
    render(
      <HRRequestCard 
        request={mockRequest} 
        completedTaskCount={2} 
        totalTaskCount={5} 
      />
    );
    
    expect(screen.queryByText(/Clôturée le/)).not.toBeInTheDocument();
  });
});
