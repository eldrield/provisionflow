import { create } from "zustand";

interface FilterStore {
  department: string | null;
  technicianId: string | null;
  status: string | null;
  dateFrom: string | null;
  setFilter: (
    key: keyof Omit<
      FilterStore,
      "setFilter" | "resetFilters" | "activeFilterCount"
    >,
    value: string | null,
  ) => void;
  resetFilters: () => void;
  activeFilterCount: () => number;
}

export const useFilterStore = create<FilterStore>()((set, get) => ({
  department: null,
  technicianId: null,
  status: null,
  dateFrom: null,
  setFilter: (key, value) => set({ [key]: value }),
  resetFilters: () =>
    set({ department: null, technicianId: null, status: null, dateFrom: null }),
  activeFilterCount: () => {
    const { department, technicianId, status, dateFrom } = get();
    return [department, technicianId, status, dateFrom].filter(Boolean).length;
  },
}));
