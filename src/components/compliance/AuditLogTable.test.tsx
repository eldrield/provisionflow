import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuditLogTable } from "./AuditLogTable";

// Mock date-fns to control date formatting
vi.mock("date-fns", () => ({
  format: vi.fn((date: Date, formatStr: string, _options: { locale: unknown }) => {
    // Return predictable format for testing
    if (formatStr === "dd/MM/yyyy HH:mm:ss") {
      return "15/03/2026 10:00:00";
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
      initiatedBy: "cluser1111111111111111111",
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

describe("AuditLogTable", () => {
  it("renders table headers correctly", () => {
    render(<AuditLogTable data={mockData} />);
    
    expect(screen.getByText("Date")).toBeInTheDocument();
    expect(screen.getByText("Action")).toBeInTheDocument();
    expect(screen.getByText("Utilisateur")).toBeInTheDocument();
    expect(screen.getByText("Cible")).toBeInTheDocument();
    expect(screen.getByText("Détails")).toBeInTheDocument();
  });

  it("renders audit log entries correctly", () => {
    render(<AuditLogTable data={mockData} />);
    
    // Check action badges
    expect(screen.getByText("DATA_ANONYMIZED")).toBeInTheDocument();
    expect(screen.getByText("ASSET_ASSIGNED")).toBeInTheDocument();
    expect(screen.getByText("USER_CREATED")).toBeInTheDocument();
    
    // Check users - use getAllByText since there are multiple "admin" entries
    expect(screen.getAllByText("admin")).toHaveLength(2);
    expect(screen.getAllByText("ADMIN")).toHaveLength(2);
    expect(screen.getByText("technician")).toBeInTheDocument();
    expect(screen.getByText("TECHNICIAN")).toBeInTheDocument();
    
    // Check targets (last 8 chars of ID)
    expect(screen.getByText("Request #11111111")).toBeInTheDocument();
    expect(screen.getByText("Asset #11111111")).toBeInTheDocument();
    expect(screen.getByText("UserAccount #11111111")).toBeInTheDocument();
  });

  it("displays metadata details correctly", () => {
    render(<AuditLogTable data={mockData} />);
    
    // L'anonymisation ne révèle jamais le nom de la personne dans le journal
    expect(screen.getByText("Données personnelles anonymisées")).toBeInTheDocument();
    expect(screen.queryByText("John Doe")).not.toBeInTheDocument();
    
    // ASSET_* action should show asset tag
    expect(screen.getByText("LAPTOP-001")).toBeInTheDocument();
    
    // Action without metadata should show "—"
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("formats timestamps correctly", () => {
    render(<AuditLogTable data={mockData} />);
    
    // Check that formatted dates are displayed (mocked format returns predictable string)
    const dates = screen.getAllByText("15/03/2026 10:00:00");
    expect(dates.length).toBeGreaterThan(0);
  });

  it("shows empty state when no data", () => {
    render(<AuditLogTable data={[]} />);
    
    expect(screen.getByText("Aucune entrée de journal trouvée")).toBeInTheDocument();
  });

  it("applies correct styling classes", () => {
    const { container } = render(<AuditLogTable data={mockData} />);
    
    // Check table container styling
    const tableContainer = container.querySelector(".rounded-md.border.border-slate-700");
    expect(tableContainer).toBeInTheDocument();
    
    // Check action badge styling
    const actionBadges = container.querySelectorAll(".font-mono.text-xs.bg-slate-700.px-2.py-1.rounded");
    expect(actionBadges.length).toBe(mockData.length);
    
    // Check user role styling
    const roleElements = container.querySelectorAll(".text-xs.text-slate-400");
    expect(roleElements.length).toBe(mockData.length);
  });

  it("handles edge cases in metadata display", () => {
    const edgeCaseData = [
      {
        id: "claudit111111111111111111111",
        action: "DATA_UPDATED",
        createdAt: new Date("2026-03-15T10:00:00Z"),
        performedBy: {
          username: "admin",
          role: "ADMIN",
        },
        targetType: "Request",
        targetId: "clrequest111111111111111111",
        metadata: {}, // Empty metadata
      },
      {
        id: "claudit222222222222222222222",
        action: "UNKNOWN_ACTION",
        createdAt: new Date("2026-03-14T15:30:00Z"),
        performedBy: {
          username: "technician",
          role: "TECHNICIAN",
        },
        targetType: "Asset",
        targetId: "classet111111111111111111",
        metadata: null, // Null metadata
      },
    ];
    
    render(<AuditLogTable data={edgeCaseData} />);
    
    // Both should show "—" for unknown actions or empty metadata
    const dashes = screen.getAllByText("—");
    expect(dashes.length).toBeGreaterThanOrEqual(2);
  });

  it("displays target IDs with last 8 characters", () => {
    render(<AuditLogTable data={mockData} />);
    
    // All targets should show last 8 characters
    expect(screen.getByText("Request #11111111")).toBeInTheDocument();
    expect(screen.getByText("Asset #11111111")).toBeInTheDocument();
    expect(screen.getByText("UserAccount #11111111")).toBeInTheDocument();
    
    // Should not show full IDs
    expect(screen.queryByText("clrequest111111111111111111")).not.toBeInTheDocument();
    expect(screen.queryByText("classet111111111111111111")).not.toBeInTheDocument();
    expect(screen.queryByText("cluser111111111111111111111")).not.toBeInTheDocument();
  });
});
