import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AuditLogFilters } from "./AuditLogFilters";

// Mock date-fns to control date formatting
vi.mock("date-fns", () => ({
  format: vi.fn((date: Date, formatStr: string, _options: { locale: unknown }) => {
    if (formatStr === "dd/MM/yyyy") {
      return "15/03/2026";
    }
    if (formatStr === "yyyy-MM-dd") {
      return "2026-03-15";
    }
    return date.toISOString();
  }),
  fr: {},
}));

const mockData = [
  {
    id: "claudit111111111111111111111",
    action: "DATA_ANONYMIZED",
    createdAt: new Date("2026-03-15T10:00:00Z"),
    performedBy: {
      username: "admin",
      role: "ADMIN",
    },
    targetType: "Request",
    targetId: "clrequest111111111111111111",
    metadata: {
      targetEmployeeName: "John Doe",
    },
  },
  {
    id: "claudit222222222222222222222",
    action: "ASSET_ASSIGNED",
    createdAt: new Date("2026-03-14T15:30:00Z"),
    performedBy: {
      username: "technician",
      role: "TECHNICIAN",
    },
    targetType: "Asset",
    targetId: "classet111111111111111111",
    metadata: {
      assetTag: "LAPTOP-001",
    },
  },
  {
    id: "claudit333333333333333333333",
    action: "USER_CREATED",
    createdAt: new Date("2026-03-13T09:15:00Z"),
    performedBy: {
      username: "admin",
      role: "ADMIN",
    },
    targetType: "UserAccount",
    targetId: "cluser111111111111111111111",
    metadata: null,
  },
];

describe("AuditLogFilters", () => {
  it("renders filter controls correctly", () => {
    const mockOnFiltersChange = vi.fn();
    
    render(
      <AuditLogFilters 
        data={mockData} 
        onFiltersChange={mockOnFiltersChange}
        totalCount={3}
        filteredCount={3}
      />
    );
    
    // Check result count
    expect(screen.getByText("Affichage de 3 entrée(s) sur 3 total")).toBeInTheDocument();
    
    // Check filter labels
    expect(screen.getByText("Type d'action")).toBeInTheDocument();
    expect(screen.getByText("Date de début")).toBeInTheDocument();
    expect(screen.getByText("Date de fin")).toBeInTheDocument();
    
    // Check action type select exists
    expect(screen.getByRole("combobox")).toBeInTheDocument();
    
    // Check date picker buttons exist
    expect(screen.getAllByText("Choisir une date")).toHaveLength(2);
  });

  it("populates action types from data", () => {
    const mockOnFiltersChange = vi.fn();
    
    render(
      <AuditLogFilters 
        data={mockData} 
        onFiltersChange={mockOnFiltersChange}
        totalCount={3}
        filteredCount={3}
      />
    );
    
    // Open the select dropdown
    const selectTrigger = screen.getByRole("combobox");
    fireEvent.click(selectTrigger);
    
    // Check that all action types are present in the dropdown
    expect(screen.getByText("DATA_ANONYMIZED")).toBeInTheDocument();
    expect(screen.getByText("ASSET_ASSIGNED")).toBeInTheDocument();
    expect(screen.getByText("USER_CREATED")).toBeInTheDocument();
  });

  it("calls onFiltersChange when filters are applied", () => {
    const mockOnFiltersChange = vi.fn();
    vi.useFakeTimers();
    
    render(
      <AuditLogFilters 
        data={mockData} 
        onFiltersChange={mockOnFiltersChange}
        totalCount={3}
        filteredCount={3}
      />
    );
    
    // Should call after initial debounce
    vi.advanceTimersByTime(300);
    expect(mockOnFiltersChange).toHaveBeenCalledTimes(1);
    expect(mockOnFiltersChange).toHaveBeenLastCalledWith({
      actionType: undefined,
      dateFrom: undefined,
      dateTo: undefined,
    });
    
    vi.useRealTimers();
  });

  it("displays correct filtered count", () => {
    const mockOnFiltersChange = vi.fn();
    
    render(
      <AuditLogFilters 
        data={mockData} 
        onFiltersChange={mockOnFiltersChange}
        totalCount={10}
        filteredCount={3}
      />
    );
    
    expect(screen.getByText("Affichage de 3 entrée(s) sur 10 total")).toBeInTheDocument();
  });

  it("handles empty data gracefully", () => {
    const mockOnFiltersChange = vi.fn();
    
    render(
      <AuditLogFilters 
        data={[]} 
        onFiltersChange={mockOnFiltersChange}
        totalCount={0}
        filteredCount={0}
      />
    );
    
    expect(screen.getByText("Affichage de 0 entrée(s) sur 0 total")).toBeInTheDocument();
    
    // Get the select trigger specifically
    const selectTrigger = screen.getByRole("combobox");
    expect(selectTrigger).toBeInTheDocument();
    expect(selectTrigger).toHaveTextContent("Tous les types");
    
    // Open select to check it has only the default option
    fireEvent.click(selectTrigger);
    
    // Should not have any action type options since data is empty
    expect(screen.queryByText("DATA_ANONYMIZED")).not.toBeInTheDocument();
    expect(screen.queryByText("ASSET_ASSIGNED")).not.toBeInTheDocument();
    expect(screen.queryByText("USER_CREATED")).not.toBeInTheDocument();
  });

  it("applies dark theme styling", () => {
    const mockOnFiltersChange = vi.fn();
    
    render(
      <AuditLogFilters 
        data={mockData} 
        onFiltersChange={mockOnFiltersChange}
        totalCount={3}
        filteredCount={3}
      />
    );
    
    // Check for dark theme classes on select
    const selectTrigger = screen.getByRole("combobox");
    expect(selectTrigger).toHaveClass("bg-slate-800", "border-slate-700", "text-slate-300");
    
    // Check date picker buttons - they have text-slate-500 when no date is selected
    const dateButtons = screen.getAllByText("Choisir une date");
    dateButtons.forEach(button => {
      expect(button).toHaveClass("bg-slate-800", "border-slate-700");
      // Date buttons have text-slate-500 when no date is selected (placeholder state)
      expect(button).toHaveClass("text-slate-500");
    });
  });
});
