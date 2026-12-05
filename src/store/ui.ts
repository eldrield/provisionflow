import { create } from "zustand";

interface UIStore {
  sidebarExpanded: boolean;
  setSidebarExpanded: (v: boolean) => void;
  activeRequestId: string | null;
  setActiveRequestId: (id: string | null) => void;
}

export const useUIStore = create<UIStore>()((set) => ({
  sidebarExpanded: false,
  setSidebarExpanded: (v) => set({ sidebarExpanded: v }),
  activeRequestId: null,
  setActiveRequestId: (id) => set({ activeRequestId: id }),
}));
