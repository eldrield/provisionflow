/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ManagerRequestDetail } from "./ManagerRequestDetail";

// Mock the API calls
vi.mock("~/trpc/react", () => ({
  api: {
    request: {
      getByIdReadOnly: {
        useQuery: vi.fn(),
      },
    },
  },
}));

// Mock ProgressHeader and StatusBadge to isolate the component
vi.mock("~/components/requests/ProgressHeader", () => ({
  ProgressHeader: ({ completed, total }: { completed: number; total: number }) => (
    <div data-testid="progress-header">
      {completed}/{total} tasks
    </div>
  ),
}));

vi.mock("~/components/requests/StatusBadge", () => ({
  StatusBadge: ({ status }: { status: string }) => <span data-testid="status-badge">{status}</span>,
}));

import { api } from "~/trpc/react";

describe("ManagerRequestDetail", () => {
  const mockRequest = {
    id: "clm1234567890def",
    employeeName: "John Doe",
    employeeDepartment: "Informatique",
    type: "ONBOARDING" as const,
    status: "PENDING" as const,
    createdAt: new Date("2026-03-10"),
    expectedDeliveryDate: new Date("2026-03-20"),
    dueDate: new Date("2026-03-25"),
    assignedTechnician: { id: "clm1234567890ghi", username: "tech1" },
    createdBy: { id: "clm1234567890jkl", username: "hr1" },
    tasks: [
      { id: "clm1234567890mno", title: "Task 1", status: "COMPLETE" as const, completedAt: new Date("2026-03-15") },
      { id: "clm1234567890pqr", title: "Task 2", status: "PENDING" as const, completedAt: null },
    ],
    _count: { tasks: 2 },
    questionnaireTokens: [
      { usedAt: new Date("2026-03-15") },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders skeleton loading state when isLoading is true", () => {
    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
      refetch: vi.fn(),
    } as any);

    render(<ManagerRequestDetail requestId="clm1234567890def" />);

    // Check for skeleton elements by looking for the animate-pulse class
    expect(document.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it("renders ProgressHeader with correct completed/total counts", () => {
    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: mockRequest,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);

    render(<ManagerRequestDetail requestId="clm1234567890def" />);

    const progressHeader = screen.getByTestId("progress-header");
    expect(progressHeader).toHaveTextContent("1/2 tasks");
  });

  it("renders questionnaire status 'Rempli' when usedAt is set on latest token", () => {
    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: mockRequest,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);

    render(<ManagerRequestDetail requestId="clm1234567890def" />);

    expect(screen.getByText("Rempli")).toBeInTheDocument();
    expect(screen.getByText("Rempli")).toHaveClass("text-emerald-400");
  });

  it("renders questionnaire status 'En attente' when token exists but usedAt is null", () => {
    const requestWithPendingToken = {
      ...mockRequest,
      questionnaireTokens: [
        { usedAt: null },
      ],
    };

    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: requestWithPendingToken,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);

    render(<ManagerRequestDetail requestId="clm1234567890def" />);

    expect(screen.getByText("En attente")).toBeInTheDocument();
    expect(screen.getByText("En attente")).toHaveClass("text-amber-400");
  });

  it("renders questionnaire status 'Non envoyé' when no tokens", () => {
    const requestWithNoTokens = {
      ...mockRequest,
      questionnaireTokens: [],
    };

    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: requestWithNoTokens,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);

    render(<ManagerRequestDetail requestId="clm1234567890def" />);

    expect(screen.getByText("Non envoyé")).toBeInTheDocument();
    expect(screen.getByText("Non envoyé")).toHaveClass("text-slate-500");
  });

  it("does NOT render any checkbox or button elements", () => {
    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: mockRequest,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);

    render(<ManagerRequestDetail requestId="clm1234567890def" />);

    // Check that no interactive elements exist
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("input")).not.toBeInTheDocument();
  });

  it("renders assigned technician name", () => {
    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: mockRequest,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);

    render(<ManagerRequestDetail requestId="clm1234567890def" />);

    expect(screen.getByText("tech1")).toBeInTheDocument();
  });

  it("renders 'Non assigné' italic when no assigned technician", () => {
    const requestWithoutTechnician = {
      ...mockRequest,
      assignedTechnician: null,
    };

    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: requestWithoutTechnician,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);

    render(<ManagerRequestDetail requestId="clm1234567890def" />);

    const nonAssigné = screen.getByText("Non assigné");
    expect(nonAssigné).toBeInTheDocument();
    expect(nonAssigné).toHaveClass("italic");
  });

  it("returns null when request is null", () => {
    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: null,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);

    const { container } = render(<ManagerRequestDetail requestId="clm1234567890def" />);
    expect(container.firstChild).toBeNull();
  });

  it("renders all key dates in fr-CA format", () => {
    vi.mocked(api.request.getByIdReadOnly.useQuery).mockReturnValue({
      data: mockRequest,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any);

    render(<ManagerRequestDetail requestId="clm1234567890def" />);

    // Check that dates are rendered (formatted dates should contain the year)
    expect(screen.getAllByText(/2026/)).toHaveLength(3); // 3 dates: creation, delivery, due
    expect(screen.getByText("Date de création")).toBeInTheDocument();
    expect(screen.getByText("Livraison prévue")).toBeInTheDocument();
    expect(screen.getByText("Échéance")).toBeInTheDocument();
  });
});
