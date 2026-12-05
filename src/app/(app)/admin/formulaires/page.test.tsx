import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import FormulaireAdminPage from "./page";

vi.mock("~/components/admin/FormulaireTab", () => ({
  FormulaireTab: () => <div>formulaire-tab-mock</div>,
}));

vi.mock("~/components/admin/TemplatesTab", () => ({
  TemplatesTab: () => <div>templates-tab-mock</div>,
}));

vi.mock("~/components/admin/CatalogueTab", () => ({
  CatalogueTab: () => <div>catalogue-tab-mock</div>,
}));

describe("FormulaireAdminPage", () => {
  it("renders all 3 tab triggers", () => {
    render(<FormulaireAdminPage />);
    expect(screen.getByRole("tab", { name: "Formulaires" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Templates" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Catalogue" })).toBeInTheDocument();
  });

  it("shows Formulaires tab content by default", () => {
    render(<FormulaireAdminPage />);
    expect(screen.getByText("formulaire-tab-mock")).toBeInTheDocument();
  });

  it("renders page title", () => {
    render(<FormulaireAdminPage />);
    const title = screen.getByText("Formulaires", { selector: "h1" });
    expect(title).toBeInTheDocument();
  });
});
