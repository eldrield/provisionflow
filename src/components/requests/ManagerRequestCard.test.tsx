import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ManagerRequestCard } from "./ManagerRequestCard";
import type { RouterOutputs } from "~/trpc/react";

// Mock StatusBadge to isolate the card component
vi.mock("~/components/requests/StatusBadge", () => ({
  StatusBadge: ({ status }: { status: string }) => <span data-testid="status-badge">{status}</span>,
}));

describe("ManagerRequestCard", () => {
  const mockRequest: RouterOutputs["request"]["getByDepartment"][number] = {
    id: "clm1234567890def",
    employeeName: "John Doe",
    employeeDepartment: "Informatique",
    type: "ONBOARDING",
    status: "PENDING",
    createdAt: new Date(),
    expectedDeliveryDate: new Date("2026-03-20"),
    dueDate: new Date("2026-03-25"),
    _count: { tasks: 5 },
    tasks: [{ status: "PENDING" }],
    assignedTechnician: { id: "clm1234567890ghi", username: "tech1" },
  };

  const mockOnClick = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders employee name and StatusBadge", () => {
    render(
      <ManagerRequestCard
        request={mockRequest}
        isActive={false}
        onClick={mockOnClick}
      />
    );

    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.getByTestId("status-badge")).toHaveTextContent("PENDING");
  });

  it("renders expected delivery date in fr-CA medium format when expectedDeliveryDate is set", () => {
    render(
      <ManagerRequestCard
        request={mockRequest}
        isActive={false}
        onClick={mockOnClick}
      />
    );

    expect(screen.getByText(/Livraison prévue :/)).toBeInTheDocument();
    // The date should be formatted in fr-CA medium format
    expect(screen.getByText(/2026/)).toBeInTheDocument();
  });

  it("does NOT render delivery date when expectedDeliveryDate is null", () => {
    const requestWithoutDeliveryDate = {
      ...mockRequest,
      expectedDeliveryDate: null,
    };

    render(
      <ManagerRequestCard
        request={requestWithoutDeliveryDate}
        isActive={false}
        onClick={mockOnClick}
      />
    );

    expect(screen.queryByText(/Livraison prévue :/)).not.toBeInTheDocument();
  });

  it("renders assigned technician username", () => {
    render(
      <ManagerRequestCard
        request={mockRequest}
        isActive={false}
        onClick={mockOnClick}
      />
    );

    expect(screen.getByText("Technicien : tech1")).toBeInTheDocument();
  });

  it("renders 'Non assigné' italic when assignedTechnician is null", () => {
    const requestWithoutTechnician = {
      ...mockRequest,
      assignedTechnician: null,
    };

    render(
      <ManagerRequestCard
        request={requestWithoutTechnician}
        isActive={false}
        onClick={mockOnClick}
      />
    );

    const nonAssigné = screen.getByText("Non assigné");
    expect(nonAssigné).toBeInTheDocument();
    expect(nonAssigné).toHaveClass("italic");
  });

  it("applies border-blue-500 active style when isActive is true", () => {
    const { container } = render(
      <ManagerRequestCard
        request={mockRequest}
        isActive={true}
        onClick={mockOnClick}
      />
    );

    expect(container.firstChild).toHaveClass("border-blue-500");
  });

  it("calls onClick when card is clicked", () => {
    render(
      <ManagerRequestCard
        request={mockRequest}
        isActive={false}
        onClick={mockOnClick}
      />
    );

    const card = screen.getByText("John Doe").closest("div.cursor-pointer");
    fireEvent.click(card!);
    
    expect(mockOnClick).toHaveBeenCalledTimes(1);
  });

  it("renders 'Onboarding' for ONBOARDING type", () => {
    render(
      <ManagerRequestCard
        request={mockRequest}
        isActive={false}
        onClick={mockOnClick}
      />
    );

    expect(screen.getByText("Onboarding")).toBeInTheDocument();
  });

  it("renders 'Départ' for DEPARTURE type", () => {
    const departureRequest = {
      ...mockRequest,
      type: "DEPARTURE" as const,
    };

    render(
      <ManagerRequestCard
        request={departureRequest}
        isActive={false}
        onClick={mockOnClick}
      />
    );

    expect(screen.getByText("Départ")).toBeInTheDocument();
  });
});
