import { describe, it, expect, beforeEach } from "vitest";
import { useFilterStore } from "./filters";

describe("useFilterStore", () => {
  beforeEach(() => useFilterStore.getState().resetFilters());

  it("initializes with all null filters", () => {
    const { department, technicianId, status, dateFrom } =
      useFilterStore.getState();
    expect(department).toBeNull();
    expect(technicianId).toBeNull();
    expect(status).toBeNull();
    expect(dateFrom).toBeNull();
  });

  it("setFilter updates a single key", () => {
    useFilterStore.getState().setFilter("department", "IT");
    expect(useFilterStore.getState().department).toBe("IT");
    expect(useFilterStore.getState().status).toBeNull(); // others unchanged
  });

  it("resetFilters clears all fields to null", () => {
    useFilterStore.getState().setFilter("department", "HR");
    useFilterStore.getState().setFilter("status", "PENDING");
    useFilterStore.getState().resetFilters();
    expect(useFilterStore.getState().department).toBeNull();
    expect(useFilterStore.getState().status).toBeNull();
  });

  it("activeFilterCount returns correct count", () => {
    useFilterStore.getState().setFilter("department", "HR");
    useFilterStore.getState().setFilter("status", "PENDING");
    expect(useFilterStore.getState().activeFilterCount()).toBe(2);
  });
});
