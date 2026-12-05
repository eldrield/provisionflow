import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EmployeeTable } from "./EmployeeTable";

vi.mock("~/components/inventory/AssetTag", () => ({
  AssetTag: ({ tag }: { tag: string }) => <span data-testid="asset-tag">{tag}</span>,
}));

vi.mock("next-auth/react", () => ({
  useSession: vi.fn().mockReturnValue({ data: { user: { role: "SUPERVISOR" } } }),
}));

const TENANT_A = "claaaaaaaaaaaaaaaaaaaaaaaaaa";
const EMP_ID_1 = "clfffffffffffffffffffffffff1";
const DEPT_ID = "cldddddddddddddddddddddddddd";
const ASSET_ID = "clhhhhhhhhhhhhhhhhhhhhhhhhh1";

const makeEmployee = (overrides = {}) => ({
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
  ...overrides,
});

describe("EmployeeTable", () => {
  it("renders skeleton rows when loading", () => {
    const { container } = render(
      <EmployeeTable
        employees={[]}
        isLoading={true}
        onSelectEmployee={vi.fn()}
      />
    );
    const skeletons = container.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("renders employee rows with lastName, firstName, department, laptop AssetTag", () => {
    const laptop = {
      employeeId: EMP_ID_1,
      assetId: ASSET_ID,
      assetType: "LAPTOP" as const,
      asset: { id: ASSET_ID, tag: "PC-001", make: "Dell", model: "XPS", status: "AVAILABLE" },
    };
    const employee = makeEmployee({ employeeAssets: [laptop] });

    render(
      <EmployeeTable
        employees={[employee]}
        isLoading={false}
        onSelectEmployee={vi.fn()}
      />
    );

    // lastName and firstName are rendered as "{lastName}, {firstName}" in a single div
    expect(screen.getByText(/Dupont.*Alice|Alice.*Dupont/)).toBeInTheDocument();
    expect(screen.getByText("IT")).toBeInTheDocument();
    expect(screen.getByTestId("asset-tag")).toHaveTextContent("PC-001");
  });

  it("shows '—' for missing title, department, laptop, startDate", () => {
    const employee = makeEmployee({
      title: null,
      departmentId: null,
      department: null,
      startDate: null,
      employeeAssets: [],
    });

    render(
      <EmployeeTable
        employees={[employee]}
        isLoading={false}
        onSelectEmployee={vi.fn()}
      />
    );

    const dashes = screen.getAllByText("—");
    expect(dashes.length).toBeGreaterThanOrEqual(3);
  });

  it("row click calls onSelectEmployee", () => {
    const onSelect = vi.fn();
    const employee = makeEmployee();

    render(
      <EmployeeTable
        employees={[employee]}
        isLoading={false}
        onSelectEmployee={onSelect}
      />
    );

    fireEvent.click(screen.getByRole("row", { name: /Dupont/ }));
    expect(onSelect).toHaveBeenCalledWith(employee);
  });
});
