import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TemplatesTab } from "~/components/admin/TemplatesTab";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "~/trpc/react";
import { useRouter } from "next/navigation";

const mockDuplicateMutate = vi.fn();
const mockDeleteMutate = vi.fn();
const mockCreateMutate = vi.fn();

vi.mock("~/trpc/react", () => ({
  api: {
    formTemplate: {
      getAll: {
        useQuery: vi.fn(),
      },
      create: {
        useMutation: vi.fn(() => ({
          mutate: mockCreateMutate,
          isPending: false,
        })),
      },
      duplicate: {
        useMutation: vi.fn(() => ({
          mutate: mockDuplicateMutate,
          isPending: false,
        })),
      },
      delete: {
        useMutation: vi.fn(() => ({
          mutate: mockDeleteMutate,
          isPending: false,
        })),
      },
    },
    useUtils: vi.fn(() => ({
      formTemplate: {
        getAll: {
          invalidate: vi.fn(),
        },
      },
    })),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({
    push: vi.fn(),
  })),
}));

vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({ children, onConfirm }: { children: React.ReactNode; onConfirm: () => void }) => (
    <div>
      {children}
      <button onClick={onConfirm} data-testid="inline-confirm-btn">Confirmer</button>
    </div>
  ),
}));

const TEMPLATE_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa1";
const TEMPLATE_ID_2 = "claaaaaaaaaaaaaaaaaaaaaaaaa2";

const mockTemplates = [
  {
    id: TEMPLATE_ID_1,
    name: "Onboarding IT",
    description: "Template standard",
    isActive: true,
    _count: { blocks: 5 },
    createdAt: new Date(),
    updatedAt: new Date(),
    tenantId: "clbbbbbbbbbbbbbbbbbbbbbbbbbb",
    createdById: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
  },
  {
    id: TEMPLATE_ID_2,
    name: "Départ",
    description: null,
    isActive: false,
    _count: { blocks: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
    tenantId: "clbbbbbbbbbbbbbbbbbbbbbbbbbb",
    createdById: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
  },
];

function createTestQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = createTestQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("TemplatesTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows skeleton when isLoading: true", () => {
    vi.mocked(api.formTemplate.getAll.useQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.formTemplate.getAll.useQuery>);

    renderWithQueryClient(<TemplatesTab />);

    const skeletons = screen.getAllByRole("generic");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("renders table with template name, description, block count, active badge", () => {
    vi.mocked(api.formTemplate.getAll.useQuery).mockReturnValue({
      data: mockTemplates,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.formTemplate.getAll.useQuery>);

    renderWithQueryClient(<TemplatesTab />);

    expect(screen.getByText("Onboarding IT")).toBeInTheDocument();
    expect(screen.getByText("Template standard")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("Actif")).toBeInTheDocument();
    expect(screen.getByText("Départ")).toBeInTheDocument();
    expect(screen.getByText("Brouillon")).toBeInTheDocument();
  });

  it("shows '—' for null description", () => {
    vi.mocked(api.formTemplate.getAll.useQuery).mockReturnValue({
      data: mockTemplates,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.formTemplate.getAll.useQuery>);

    renderWithQueryClient(<TemplatesTab />);

    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("shows '+ Nouveau template' button", () => {
    vi.mocked(api.formTemplate.getAll.useQuery).mockReturnValue({
      data: mockTemplates,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.formTemplate.getAll.useQuery>);

    renderWithQueryClient(<TemplatesTab />);

    const buttons = screen.getAllByRole("button", { name: /nouveau template/i });
    expect(buttons.length).toBeGreaterThan(0);
  });

  it("'Dupliquer' button calls formTemplate.duplicate.mutate with correct id", () => {
    vi.mocked(api.formTemplate.getAll.useQuery).mockReturnValue({
      data: mockTemplates,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.formTemplate.getAll.useQuery>);

    renderWithQueryClient(<TemplatesTab />);

    const duplicateButtons = screen.getAllByRole("button", { name: /dupliquer/i });
    expect(duplicateButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(duplicateButtons[0]!);

    expect(mockDuplicateMutate).toHaveBeenCalledWith({ id: TEMPLATE_ID_1 });
  });

  it("Edit button calls router.push with /admin/formulaires/templates/:id", () => {
    const mockPush = vi.fn();
    vi.mocked(useRouter).mockReturnValue({ push: mockPush } as unknown as ReturnType<typeof useRouter>);

    vi.mocked(api.formTemplate.getAll.useQuery).mockReturnValue({
      data: mockTemplates,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.formTemplate.getAll.useQuery>);

    renderWithQueryClient(<TemplatesTab />);

    const allButtons = screen.getAllByRole("button");
    const editButton = allButtons.find(
      (btn: HTMLElement) => !btn.textContent?.trim() && btn.querySelector("svg"),
    );
    expect(editButton).toBeDefined();
    fireEvent.click(editButton!);

    expect(mockPush).toHaveBeenCalledWith(`/admin/formulaires/templates/${TEMPLATE_ID_1}`);
  });

  it("delete InlineConfirm calls formTemplate.delete.mutate with correct id", () => {
    vi.mocked(api.formTemplate.getAll.useQuery).mockReturnValue({
      data: mockTemplates,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof api.formTemplate.getAll.useQuery>);

    renderWithQueryClient(<TemplatesTab />);

    const confirmButtons = screen.getAllByTestId("inline-confirm-btn");
    expect(confirmButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(confirmButtons[0]!);

    expect(mockDeleteMutate).toHaveBeenCalledWith({ id: TEMPLATE_ID_1 });
  });
});
