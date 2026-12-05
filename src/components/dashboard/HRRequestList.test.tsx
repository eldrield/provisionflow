import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { HRRequestList } from "./HRRequestList";
import type { RouterOutputs } from "~/trpc/react";

// Mock the RequestCardSkeleton component
vi.mock("~/components/requests/RequestCard", () => ({
  RequestCardSkeleton: () => <div data-testid="request-card-skeleton" />,
}));

// Mock HRRequestCard to isolate list behavior
vi.mock("./HRRequestCard", () => ({
  HRRequestCard: ({ request }: { request: { id: string } }) => (
    <div data-testid={`request-card-${request.id}`} />
  ),
}));

const mockRequests: RouterOutputs["request"]["list"] = [
  {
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
  },
  {
    id: "clrequest0000001000002",
    employeeName: "Jane Smith",
    type: "DEPARTURE" as const,
    status: "COMPLETE" as const,
    priority: "URGENT" as const,
    createdAt: new Date("2026-03-10"),
    updatedAt: new Date("2026-03-14"),
    _count: { tasks: 4 },
    tasks: [
      { status: "COMPLETE" },
      { status: "COMPLETE" },
      { status: "COMPLETE" },
      { status: "COMPLETE" },
    ],
  },
];

describe("HRRequestList", () => {
  it("should render 3 RequestCardSkeleton elements when isLoading: true", () => {
    render(<HRRequestList requests={undefined} isLoading={true} />);
    
    const skeletons = screen.getAllByTestId("request-card-skeleton");
    expect(skeletons).toHaveLength(3);
  });

  it("should render empty state message when requests is empty array", () => {
    render(<HRRequestList requests={[]} isLoading={false} />);
    
    const emptyMessage = screen.getByText("Aucune demande initiée pour le moment.");
    expect(emptyMessage).toBeInTheDocument();
  });

  it("should render active requests before completed requests in DOM order", () => {
    render(<HRRequestList requests={mockRequests} isLoading={false} />);
    
    const requestCards = screen.getAllByTestId(/request-card-/);
    
    // First card should be the active (PENDING) request
    expect(requestCards[0]).toHaveAttribute("data-testid", "request-card-clrequest0000001000001");
    // Second card should be the completed request
    expect(requestCards[1]).toHaveAttribute("data-testid", "request-card-clrequest0000001000002");
  });

  it("should apply opacity-[0.55] class to completed request wrapper", () => {
    render(<HRRequestList requests={mockRequests} isLoading={false} />);
    
    // Find the wrapper div for the completed request
    const completedRequestWrapper = screen.getByTestId("request-wrapper-clrequest0000001000002");
    expect(completedRequestWrapper).toHaveClass("opacity-[0.55]");
  });

  it("should not apply opacity-[0.55] class to active request wrapper", () => {
    render(<HRRequestList requests={mockRequests} isLoading={false} />);
    
    // Find the wrapper div for the active request
    const activeRequestWrapper = screen.getByTestId("request-wrapper-clrequest0000001000001");
    expect(activeRequestWrapper).not.toHaveClass("opacity-[0.55]");
  });
});
