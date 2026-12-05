import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { FilterPanel } from "./FilterPanel";

const mockSetFilter = vi.fn();
const mockResetFilters = vi.fn();
const mockActiveFilterCount = vi.fn();

// Mutable state object captured by the mock closure — mutate .value to change per-test
const filterState = {
  department: null as string | null,
  status: null as string | null,
};

vi.mock("~/store/filters", () => ({
  useFilterStore: () => ({
    department: filterState.department,
    technicianId: null,
    status: filterState.status,
    dateFrom: null,
    setFilter: mockSetFilter,
    resetFilters: mockResetFilters,
    activeFilterCount: mockActiveFilterCount,
  }),
}));

describe("FilterPanel", () => {
  const mockOnToggle = vi.fn();
  const technicians = [
    { id: "cltttttttttttttttttttttttttt", username: "tech1" },
    { id: "cluuuuuuuuuuuuuuuuuuuuuuuuuu", username: "tech2" },
  ];
  const mockDepts = [
    { id: "cldddddddddddddddddddddddddd", name: "IT" },
    { id: "cleeeeeeeeeeeeeeeeeeeeeeeeee", name: "RH" },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    filterState.department = null;
    filterState.status = null;
    mockActiveFilterCount.mockReturnValue(0);
  });

  it("renders filter controls when open", () => {
    render(
      <FilterPanel
        technicians={technicians}
        departments={mockDepts}
        isOpen={true}
        onToggle={mockOnToggle}
        count={5}
      />
    );

    expect(screen.getByText("Filtres")).toBeInTheDocument();
    expect(screen.getByText("Tous les départements")).toBeInTheDocument();
    expect(screen.getByText("Tous les techniciens")).toBeInTheDocument();
    expect(screen.getByText("Tous les statuts")).toBeInTheDocument();
  });

  it("renders 'Réinitialiser les filtres' link and filter badges when filters are active", () => {
    filterState.department = "HR";
    filterState.status = "PENDING";
    mockActiveFilterCount.mockReturnValue(2);

    render(
      <FilterPanel
        technicians={technicians}
        departments={mockDepts}
        isOpen={true}
        onToggle={mockOnToggle}
        count={5}
      />
    );

    expect(screen.getByText("Réinitialiser les filtres")).toBeInTheDocument();
    expect(screen.getByText("Dept: HR")).toBeInTheDocument();
    expect(screen.getByText("Statut: En attente")).toBeInTheDocument();
  });

  it("clicking '×' on a badge calls setFilter(key, null)", () => {
    filterState.department = "IT";
    mockActiveFilterCount.mockReturnValue(1);

    render(
      <FilterPanel
        technicians={technicians}
        departments={mockDepts}
        isOpen={true}
        onToggle={mockOnToggle}
        count={5}
      />
    );

    const removeButton = screen.getByRole("button", { name: /retirer le filtre department/i });
    fireEvent.click(removeButton);
    expect(mockSetFilter).toHaveBeenCalledWith("department", null);
  });

  it("clicking 'Réinitialiser les filtres' calls resetFilters", () => {
    filterState.status = "PENDING";
    mockActiveFilterCount.mockReturnValue(1);

    render(
      <FilterPanel
        technicians={technicians}
        departments={mockDepts}
        isOpen={true}
        onToggle={mockOnToggle}
        count={5}
      />
    );

    fireEvent.click(screen.getByText("Réinitialiser les filtres"));
    expect(mockResetFilters).toHaveBeenCalledTimes(1);
  });

  it("displays result count correctly", () => {
    render(
      <FilterPanel
        technicians={technicians}
        departments={mockDepts}
        isOpen={true}
        onToggle={mockOnToggle}
        count={3}
      />
    );

    expect(screen.getByText("3 résultat(s)")).toBeInTheDocument();
  });

  it("calls onToggle when Filtres button is clicked", () => {
    render(
      <FilterPanel
        technicians={technicians}
        departments={mockDepts}
        isOpen={false}
        onToggle={mockOnToggle}
        count={5}
      />
    );

    fireEvent.click(screen.getByText("Filtres"));
    expect(mockOnToggle).toHaveBeenCalledTimes(1);
  });

  it("renders department options from departments prop", () => {
    render(
      <FilterPanel
        technicians={[]}
        departments={mockDepts}
        isOpen={true}
        onToggle={mockOnToggle}
        count={0}
      />
    );
    
    // Open the department dropdown to see the options
    const departmentSelect = screen.getByText("Tous les départements");
    fireEvent.click(departmentSelect);
    
    expect(screen.getByText("IT")).toBeInTheDocument();
    expect(screen.getByText("RH")).toBeInTheDocument();
  });
});
