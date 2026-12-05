import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import DepartmentsPage from "./page";
import { api } from "~/trpc/react";

// Mock tRPC
vi.mock("~/trpc/react", () => ({
  api: {
    department: {
      getAll: { useQuery: vi.fn(() => ({ data: undefined, isLoading: false })) },
      create: { useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })) },
      update: { useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })) },
      deactivate: { useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })) },
      activate: { useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })) },
    },
    user: {
      getAll: { useQuery: vi.fn(() => ({ data: [], isLoading: false })) },
    },
    useUtils: vi.fn(() => ({
      department: {
        getAll: { invalidate: vi.fn().mockResolvedValue(undefined) },
        getActive: { invalidate: vi.fn().mockResolvedValue(undefined) },
      },
    })),
  },
}));

// Mock components
vi.mock("~/components/admin/DepartmentForm", () => ({
  DepartmentForm: vi.fn(({ onSuccess }) => (
    <div data-testid="department-form">
      <button onClick={onSuccess}>Submit</button>
    </div>
  )),
}));

vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({
    children,
    onConfirm,
  }: {
    children: React.ReactNode;
    onConfirm: () => void;
  }) => (
    <div>
      <div onClick={onConfirm}>{children}</div>
    </div>
  ),
}));

describe("DepartmentsPage", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    vi.clearAllMocks();
  });

  const renderWithQueryClient = (component: React.ReactElement) => {
    return render(
      <QueryClientProvider client={queryClient}>
        {component}
      </QueryClientProvider>,
    );
  };

  it("renders skeleton rows while loading", () => {
    (api.department.getAll.useQuery as ReturnType<typeof vi.fn>).mockReturnValue({
      data: undefined,
      isLoading: true,
    });

    renderWithQueryClient(<DepartmentsPage />);

    // Check for skeleton elements
    const skeletonRows = screen.getAllByRole("generic").filter(el => 
      el.className?.includes("animate-pulse") && el.className?.includes("bg-slate-800")
    );
    expect(skeletonRows.length).toBeGreaterThan(0);
  });

  it("renders departments table with name, manager, and status", async () => {
    const mockDepartments = [
      {
        id: "cldddddddddddddddddddddddddd",
        name: "IT",
        isActive: true,
        managerId: "clgggggggggggggggggggggggggg",
        manager: { id: "clgggggggggggggggggggggggggg", username: "manager1", role: "MANAGER" },
      },
      {
        id: "claaaaaaaaaaaaaaaaaaaaaaaaaaa", 
        name: "HR",
        isActive: false,
        managerId: null,
        manager: null,
      },
    ];

    const mockUsers = [
      { id: "clgggggggggggggggggggggggggg", username: "manager1", role: "MANAGER", isActive: true },
    ];

    (api.department.getAll.useQuery as ReturnType<typeof vi.fn>).mockReturnValue({
      data: mockDepartments,
      isLoading: false,
    });

    (api.user.getAll.useQuery as ReturnType<typeof vi.fn>).mockReturnValue({
      data: mockUsers,
      isLoading: false,
    });

    renderWithQueryClient(<DepartmentsPage />);

    await waitFor(() => {
      expect(screen.getByText("IT")).toBeInTheDocument();
      expect(screen.getByText("HR")).toBeInTheDocument();
      expect(screen.getByText("manager1")).toBeInTheDocument();
      expect(screen.getByText("Aucun")).toBeInTheDocument();
      expect(screen.getByText("Actif")).toBeInTheDocument();
      expect(screen.getByText("Inactif")).toBeInTheDocument();
    });
  });

  it("opens new department form when + Nouveau département button is clicked", async () => {
    (api.department.getAll.useQuery as ReturnType<typeof vi.fn>).mockReturnValue({ data: [], isLoading: false });
    (api.user.getAll.useQuery as ReturnType<typeof vi.fn>).mockReturnValue({ data: [], isLoading: false });

    renderWithQueryClient(<DepartmentsPage />);

    const newButton = screen.getByText("Nouveau département");
    expect(newButton).toBeInTheDocument();

    // Click the button to open the form
    newButton.click();
    
    await waitFor(() => {
      expect(screen.getByTestId("department-form")).toBeInTheDocument();
    });
  });

  it("shows page title and description", () => {
    (api.department.getAll.useQuery as ReturnType<typeof vi.fn>).mockReturnValue({ data: [], isLoading: false });

    renderWithQueryClient(<DepartmentsPage />);

    expect(screen.getByText("Gestion des départements")).toBeInTheDocument();
    expect(screen.getByText("Créez et gérez les départements de votre organisation.")).toBeInTheDocument();
  });
});
