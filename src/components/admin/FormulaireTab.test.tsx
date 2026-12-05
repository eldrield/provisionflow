import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FormulaireTab } from "./FormulaireTab";

const {
  mockGetAllQuery,
  mockCreateMutate,
  mockDuplicateMutate,
  mockDeleteMutate,
  mockActivateMutate,
  mockPush,
  mockInvalidate,
} = vi.hoisted(() => ({
  mockGetAllQuery: vi.fn(),
  mockCreateMutate: vi.fn(),
  mockDuplicateMutate: vi.fn(),
  mockDeleteMutate: vi.fn(),
  mockActivateMutate: vi.fn(),
  mockPush: vi.fn(),
  mockInvalidate: vi.fn(),
}));

vi.mock("~/trpc/react", () => ({
  api: {
    form: {
      getAll: { useQuery: mockGetAllQuery },
      create: { useMutation: vi.fn(() => ({ mutate: mockCreateMutate, isPending: false })) },
      duplicate: { useMutation: vi.fn(() => ({ mutate: mockDuplicateMutate, isPending: false })) },
      delete: { useMutation: vi.fn(() => ({ mutate: mockDeleteMutate, isPending: false })) },
      activate: { useMutation: vi.fn(() => ({ mutate: mockActivateMutate, isPending: false })) },
    },
    useUtils: vi.fn(() => ({
      form: { getAll: { invalidate: mockInvalidate } },
    })),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ push: mockPush })),
}));

vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({ children, onConfirm }: { children: React.ReactNode; onConfirm: () => void }) => (
    <div>{children}<button onClick={onConfirm} data-testid="inline-confirm-btn">Confirmer</button></div>
  ),
}));

const FORM_ID_1 = "claaaaaaaaaaaaaaaaaaaaaaaaa1";
const FORM_ID_2 = "claaaaaaaaaaaaaaaaaaaaaaaaa2";

const mockForms = [
  {
    id: FORM_ID_1,
    name: "Formulaire Onboarding",
    description: "Pour les intégrations",
    isActive: true,
    _count: { templateOrders: 3 },
    tenantId: "clbbbbbbbbbbbbbbbbbbbbbbbbbb",
    createdById: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: FORM_ID_2,
    name: "Formulaire Depart",
    description: null,
    isActive: false,
    _count: { templateOrders: 1 },
    tenantId: "clbbbbbbbbbbbbbbbbbbbbbbbbbb",
    createdById: "claaaaaaaaaaaaaaaaaaaaaaaaaa",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

describe("FormulaireTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should render skeleton when loading", () => {
    mockGetAllQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
    });

    const { container } = render(<FormulaireTab />);

    const skeletons = container.querySelectorAll(".animate-pulse");
    expect(skeletons).toHaveLength(3);
  });

  it("should render table rows with name/description/template count/badge", () => {
    mockGetAllQuery.mockReturnValue({
      data: mockForms,
      isLoading: false,
    });

    render(<FormulaireTab />);

    // Check first form
    expect(screen.getByText("Formulaire Onboarding")).toBeInTheDocument();
    expect(screen.getByText("Pour les intégrations")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("Actif")).toBeInTheDocument();

    // Check second form
    expect(screen.getByText("Formulaire Depart")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument(); // null description
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("Brouillon")).toBeInTheDocument();
  });

  it('should render "—" for null description', () => {
    mockGetAllQuery.mockReturnValue({
      data: [mockForms[1]], // Form with null description
      isLoading: false,
    });

    render(<FormulaireTab />);

    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it('should render "+ Nouveau formulaire" button', () => {
    mockGetAllQuery.mockReturnValue({
      data: mockForms,
      isLoading: false,
    });

    render(<FormulaireTab />);

    expect(screen.getByText("Nouveau formulaire")).toBeInTheDocument();
  });

  it('should call router.push with /admin/formulaires/:id when "Éditer" is clicked', () => {
    mockGetAllQuery.mockReturnValue({
      data: mockForms,
      isLoading: false,
    });

    render(<FormulaireTab />);

    const editButtons = screen.getAllByText("Éditer");
    expect(editButtons).toHaveLength(2);
    
    fireEvent.click(editButtons[0]!);
    expect(mockPush).toHaveBeenCalledWith(`/admin/formulaires/${FORM_ID_1}`);
  });

  it('should call form.duplicate.mutate when "Dupliquer" is clicked', () => {
    mockGetAllQuery.mockReturnValue({
      data: mockForms,
      isLoading: false,
    });

    render(<FormulaireTab />);

    const duplicateButtons = screen.getAllByText("Dupliquer");
    expect(duplicateButtons).toHaveLength(2);
    
    fireEvent.click(duplicateButtons[0]!);
    expect(mockDuplicateMutate).toHaveBeenCalledWith({ id: FORM_ID_1 });
  });

  it('should show "Activer" button for inactive forms and hide for active forms', () => {
    mockGetAllQuery.mockReturnValue({
      data: mockForms,
      isLoading: false,
    });

    render(<FormulaireTab />);

    // Should have "Activer" button for inactive form only
    const activateButtons = screen.getAllByText("Activer");
    expect(activateButtons).toHaveLength(1);
    
    // Should not have "Désactiver" button (not in scope per story)
    expect(screen.queryByText("Désactiver")).not.toBeInTheDocument();
  });

  it('should render InlineConfirm wrapper for "Supprimer" button', () => {
    mockGetAllQuery.mockReturnValue({
      data: mockForms,
      isLoading: false,
    });

    render(<FormulaireTab />);

    const deleteButtons = screen.getAllByText("Supprimer");
    expect(deleteButtons).toHaveLength(2);
    
    // Check that InlineConfirm wrapper is present
    expect(screen.getAllByTestId("inline-confirm-btn")).toHaveLength(2);
  });
});
