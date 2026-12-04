import { create } from 'zustand';

export interface ActiveFilters {
  categories: string[];
  brands: string[];
  priceMin: number;
  priceMax: number;
  rating: number | null;
  inStockOnly: boolean;
}

interface UIState {
  isMobileMenuOpen: boolean;
  openMobileMenu: () => void;
  closeMobileMenu: () => void;
  toggleMobileMenu: () => void;

  isMobileFiltersOpen: boolean;
  openMobileFilters: () => void;
  closeMobileFilters: () => void;
  toggleMobileFilters: () => void;

  filters: ActiveFilters;
  setFilters: (filters: ActiveFilters) => void;
  updateFilter: <K extends keyof ActiveFilters>(key: K, value: ActiveFilters[K]) => void;
  resetFilters: () => void;

  isPageLoading: boolean;
  setPageLoading: (loading: boolean) => void;
}

const defaultFilters: ActiveFilters = {
  categories: [],
  brands: [],
  priceMin: 0,
  priceMax: 1000000,
  rating: null,
  inStockOnly: false,
};

export const useUIStore = create<UIState>()((set) => ({
  isMobileMenuOpen: false,
  openMobileMenu: () => set({ isMobileMenuOpen: true }),
  closeMobileMenu: () => set({ isMobileMenuOpen: false }),
  toggleMobileMenu: () => set((state) => ({ isMobileMenuOpen: !state.isMobileMenuOpen })),

  isMobileFiltersOpen: false,
  openMobileFilters: () => set({ isMobileFiltersOpen: true }),
  closeMobileFilters: () => set({ isMobileFiltersOpen: false }),
  toggleMobileFilters: () => set((state) => ({ isMobileFiltersOpen: !state.isMobileFiltersOpen })),

  filters: defaultFilters,
  setFilters: (filters) => set({ filters }),
  updateFilter: (key, value) =>
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    })),
  resetFilters: () => set({ filters: defaultFilters }),

  isPageLoading: false,
  setPageLoading: (loading) => set({ isPageLoading: loading }),
}));
