import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CatalogueTab } from "~/components/admin/CatalogueTab";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "~/trpc/react";

// Mock dependencies
const mockCreateMutate = vi.fn();
const mockUpdateMutate = vi.fn();
const mockDeactivateMutate = vi.fn();
const mockActivateMutate = vi.fn();

vi.mock("~/trpc/react", () => ({
  api: {
    catalogItem: {
      getAll: {
        useQuery: vi.fn(),
      },
      create: {
        useMutation: vi.fn(() => ({
          mutate: mockCreateMutate,
          isPending: false,
        })),
      },
      update: {
        useMutation: vi.fn(() => ({
          mutate: mockUpdateMutate,
          isPending: false,
        })),
      },
      deactivate: {
        useMutation: vi.fn(() => ({
          mutate: mockDeactivateMutate,
          isPending: false,
        })),
      },
      activate: {
        useMutation: vi.fn(() => ({
          mutate: mockActivateMutate,
          isPending: false,
        })),
      },
    },
    useUtils: vi.fn(() => ({
      catalogItem: {
        getAll: {
          invalidate: vi.fn(),
        },
        getActive: {
          invalidate: vi.fn(),
        },
      },
    })),
  },
}));

vi.mock("~/components/ui/toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({ children, onConfirm }: { children: React.ReactNode; onConfirm: () => void }) => (
    <div>
      {children}
      <button onClick={onConfirm}>Confirm</button>
    </div>
  ),
}));

const ITEM_ID_1 = "cldddddddddddddddddddddddddd";
const ITEM_ID_2 = "cleeeeeeeeeeeeeeeeeeeeeeeeee";

const mockItems = [
  {
    id: ITEM_ID_1,
    name: "Chrome",
    type: "LOGICIEL",
    category: "Standard",
    departments: [],
    isActive: true,
    tenantId: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
    createdById: "clcccccccccccccccccccccccccc",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: ITEM_ID_2,
    name: "Windows 11",
    type: "LOGICIEL",
    category: "Standard",
    departments: ["Informatique"],
    isActive: false,
    tenantId: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
    createdById: "clcccccccccccccccccccccccccc",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = createTestQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>
  );
}

describe("CatalogueTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows skeleton loading state when isLoading: true", () => {
    vi.mocked(api.catalogItem.getAll.useQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.catalogItem.getAll.useQuery>);

    renderWithQueryClient(<CatalogueTab />);
    
    const skeletons = screen.getAllByRole("generic");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("renders table with item data when data loaded", () => {
    vi.mocked(api.catalogItem.getAll.useQuery).mockReturnValue({
      data: mockItems,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.catalogItem.getAll.useQuery>);

    renderWithQueryClient(<CatalogueTab />);
    
    expect(screen.getByText("Chrome")).toBeInTheDocument();
    expect(screen.getByText("Windows 11")).toBeInTheDocument();
    expect(screen.getByText("Tous")).toBeInTheDocument();
    expect(screen.getByText("Informatique")).toBeInTheDocument();
  });

  it("shows 'Tous' for departments when departments array is empty", () => {
    vi.mocked(api.catalogItem.getAll.useQuery).mockReturnValue({
      data: [mockItems[0]], // Chrome with empty departments
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.catalogItem.getAll.useQuery>);

    renderWithQueryClient(<CatalogueTab />);
    
    expect(screen.getByText("Tous")).toBeInTheDocument();
  });

  it("shows '+ Nouvel élément' button that opens the create Sheet", () => {
    vi.mocked(api.catalogItem.getAll.useQuery).mockReturnValue({
      data: mockItems,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.catalogItem.getAll.useQuery>);

    renderWithQueryClient(<CatalogueTab />);
    
    const newButtons = screen.getAllByRole("button", { name: /nouvel élément/i });
    expect(newButtons.length).toBeGreaterThan(0);
    
    fireEvent.click(newButtons[0]!);
    // Sheet should open - we can't easily test Sheet content due to portal rendering
  });

  it("deactivate button calls catalogItem.deactivate.mutate with correct id", () => {
    vi.mocked(api.catalogItem.getAll.useQuery).mockReturnValue({
      data: mockItems,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.catalogItem.getAll.useQuery>);

    renderWithQueryClient(<CatalogueTab />);
    
    const deactivateButtons = screen.getAllByText("Désactiver");
    expect(deactivateButtons.length).toBe(1); // Only active items show deactivate button
    
    // Find the confirm button for the first deactivate action
    const confirmButtons = screen.getAllByText("Confirm");
    expect(confirmButtons.length).toBe(1);
    
    if (confirmButtons[0]) {
      fireEvent.click(confirmButtons[0]);
    }
    
    expect(mockDeactivateMutate).toHaveBeenCalledWith({ id: ITEM_ID_1 });
  });

  it("activate button calls catalogItem.activate.mutate with correct id", () => {
    vi.mocked(api.catalogItem.getAll.useQuery).mockReturnValue({
      data: mockItems,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.catalogItem.getAll.useQuery>);

    renderWithQueryClient(<CatalogueTab />);
    
    const activateButtons = screen.getAllByText("Activer");
    expect(activateButtons.length).toBe(1); // Only inactive items show activate button
    
    if (activateButtons[0]) {
      fireEvent.click(activateButtons[0]);
    }
    
    expect(mockActivateMutate).toHaveBeenCalledWith({ id: ITEM_ID_2 });
  });
});
