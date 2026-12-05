import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { EmployeeDetailSheet } from "./EmployeeDetailSheet";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn().mockReturnValue({ data: { user: { role: "SUPERVISOR" } } }),
}));

vi.mock("~/trpc/react", () => ({
  api: {
    request: {
      getByEmployeeContext: {
        useQuery: vi.fn().mockReturnValue({ data: [], isLoading: false }),
      },
    },
    employee: {
      addAsset: {
        useMutation: vi.fn().mockReturnValue({ mutate: vi.fn(), isPending: false }),
      },
      removeAsset: {
        useMutation: vi.fn().mockReturnValue({ mutate: vi.fn(), isPending: false }),
      },
      deactivate: {
        useMutation: vi.fn().mockReturnValue({ mutate: vi.fn(), isPending: false }),
      },
      getAll: {
        invalidate: vi.fn(),
      },
      getById: {
        invalidate: vi.fn(),
      },
    },
    inventory: {
      search: {
        useQuery: vi.fn().mockReturnValue({ data: [] }),
      },
    },
    useContext: vi.fn().mockReturnValue({
      employee: {
        getAll: { invalidate: vi.fn() },
        getById: { invalidate: vi.fn() },
      },
    }),
  },
}));

vi.mock("~/server/db", () => ({
  EmployeeAssetType: {
    LAPTOP: "LAPTOP",
    PHONE: "PHONE",
    TABLET: "TABLET",
    OTHER: "OTHER",
  },
}));

vi.mock("~/components/inventory/AssetTag", () => ({
  AssetTag: ({ tag }: { tag: string }) => <span data-testid="asset-tag">{tag}</span>,
}));

vi.mock("~/components/requests/InlineConfirm", () => ({
  InlineConfirm: ({ children, onConfirm }: { children: React.ReactNode; onConfirm: () => void }) => (
    <div data-testid="inline-confirm" onClick={onConfirm}>{children}</div>
  ),
}));

vi.mock("~/components/requests/StatusBadge", () => ({
  StatusBadge: ({ status }: { status: string }) => <span data-testid="status-badge">{status}</span>,
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const EMP_ID_1 = "cleeeeeeeeeeeeeeeeeeeeeeeee1";
const DEPT_ID = "cldddddddddddddddddddddddddd";

const mockEmployee = {
  id: EMP_ID_1,
  firstName: "Alice",
  lastName: "Dupont",
  title: "Développeuse",
  email: "alice@example.com",
  site: "Paris",
  departmentId: DEPT_ID,
  startDate: new Date("2024-01-15"),
  notes: null,
  isActive: true,
  tenantId: TENANT_A,
  createdAt: new Date(),
  updatedAt: new Date(),
  department: { id: DEPT_ID, name: "IT" },
  employeeAssets: [],
};

describe("EmployeeDetailSheet", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it("renders employee fields in sheet when open", () => {
    render(
      <EmployeeDetailSheet
        employee={mockEmployee}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("Alice Dupont")).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
    expect(screen.getByText("Paris")).toBeInTheDocument();
    expect(screen.getByText("IT")).toBeInTheDocument();
  });

  it("shows Aucune demande associée when no request history", () => {
    render(
      <EmployeeDetailSheet
        employee={mockEmployee}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("Aucune demande associée.")).toBeInTheDocument();
  });

  it("renders nothing when employee is null", () => {
    const { container } = render(
      <EmployeeDetailSheet
        employee={null}
        isOpen={true}
        onClose={vi.fn()}
      />
    );

    expect(container.firstChild).toBeNull();
  });
});
