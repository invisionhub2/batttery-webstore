'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import {
  DEFAULT_FILTERS,
  DEFAULT_PAGE,
  DEFAULT_SORT,
  DEFAULT_VIEW,
} from '../constants/product.constants';
import {
  generateFilterOptions,
  filterProducts,
  paginateProducts,
  searchProducts,
  sortProducts,
} from '../bussiness';
import { ProductHeader } from '../components/header/ProductHeader';
import { Catalog } from '../components/filter/Catalog';
import { ProductLayout } from '../components/layout/ProductLayout';
import { FilterSidebar } from '@/components/product';
import { FilterState } from '@/components/product/FilterSidebar';
import { ProductGrid } from '../components/product/ProductGrid';
import { ProductNotFound } from '../components/product/ProductToolBar';
import { Product } from '@/database/types';
import { SortOption } from '../types';
import { TRANSITION_DRAWER } from '@/components/motion/MotionPrimitives';

type ProductsViewProps = {
  initialProducts: Product[] | undefined;
  initialError: string | undefined;
  allProducts?: Product[];
  initialSearch?: string;
  initialCategory?: string;
  initialBrand?: string;
  initialCategories?: string[];
  initialSubcategories?: string[];
  initialSeries?: string[];
  initialBrands?: string[];
  initialInStockOnly?: boolean;
  initialSort?: SortOption;
};

function parseCsvParam(value: string | null): string[] {
  if (!value || !value.trim()) return [];
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseQueryToState(params: URLSearchParams | null) {
  const qSearch = params?.get('search') ?? '';
  const qCategories = parseCsvParam(params?.get('categories') ?? null);
  const qCategory = params?.get('category')?.trim();
  const categories = qCategories.length > 0 ? qCategories : qCategory ? [qCategory] : [];

  const subcategories = parseCsvParam(
    params?.get('subcategories') ?? params?.get('subcategory') ?? null
  );
  const series = parseCsvParam(params?.get('series') ?? null);

  const qBrands = parseCsvParam(params?.get('brands') ?? null);
  const qBrand = params?.get('brand')?.trim();
  const brands = qBrands.length > 0 ? qBrands : qBrand ? [qBrand] : [];

  const inStockOnly = params?.get('inStock') === 'true';
  const rawSort = params?.get('sort');
  const sort: SortOption =
    rawSort === 'newest' || rawSort === 'name-asc' || rawSort === 'rating' ? rawSort : 'popular';

  return {
    search: qSearch,
    filters: {
      ...DEFAULT_FILTERS,
      categories,
      subcategories,
      series,
      brands,
      inStockOnly,
    } satisfies FilterState,
    sort,
  };
}

function buildQueryString(searchValue: string, newFilters: FilterState, newSort: string): string {
  const params = new URLSearchParams();
  if (searchValue.trim()) {
    params.set('search', searchValue.trim());
  }

  if (newFilters.categories.length === 1) {
    params.set('category', newFilters.categories[0]);
  } else if (newFilters.categories.length > 1) {
    params.set('categories', newFilters.categories.join(','));
  }

  if (newFilters.subcategories && newFilters.subcategories.length > 0) {
    params.set('subcategories', newFilters.subcategories.join(','));
  }

  if (newFilters.series && newFilters.series.length > 0) {
    params.set('series', newFilters.series.join(','));
  }

  if (newFilters.brands.length === 1) {
    params.set('brand', newFilters.brands[0]);
  } else if (newFilters.brands.length > 1) {
    params.set('brands', newFilters.brands.join(','));
  }

  if (newFilters.inStockOnly) {
    params.set('inStock', 'true');
  }

  if (newSort && newSort !== 'popular') {
    params.set('sort', newSort);
  }

  return params.toString();
}

export function ProductsView({
  initialProducts,
  initialError,
  allProducts,
  initialSearch = '',
  initialCategory,
  initialBrand,
  initialCategories,
  initialSubcategories = [],
  initialSeries = [],
  initialBrands,
  initialInStockOnly = false,
  initialSort = DEFAULT_SORT,
}: ProductsViewProps) {
  const searchParams = useSearchParams();
  const lastExternalQueryRef = useRef<string>(searchParams?.toString() ?? '');

  const [search, setSearch] = useState(initialSearch);
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...DEFAULT_FILTERS,
    categories:
      initialCategories && initialCategories.length > 0
        ? initialCategories
        : initialCategory
          ? [initialCategory]
          : [],
    subcategories: initialSubcategories,
    series: initialSeries,
    brands:
      initialBrands && initialBrands.length > 0
        ? initialBrands
        : initialBrand
          ? [initialBrand]
          : [],
    inStockOnly: initialInStockOnly,
  }));
  const [sort, setSort] = useState<SortOption>(initialSort);
  const [page, setPage] = useState(DEFAULT_PAGE);
  const [view, setView] = useState<'grid' | 'list'>(DEFAULT_VIEW);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Sync only when Next.js navigation (header links, back/forward) updates searchParams
  useEffect(() => {
    const incomingQuery = searchParams?.toString() ?? '';
    if (incomingQuery === lastExternalQueryRef.current) {
      return;
    }
    lastExternalQueryRef.current = incomingQuery;
    const parsed = parseQueryToState(searchParams);
    const timer = setTimeout(() => {
      setSearch(parsed.search);
      setFilters(parsed.filters);
      setSort(parsed.sort);
      setPage(1);
    }, 0);
    return () => clearTimeout(timer);
  }, [searchParams]);

  // Body scroll lock for mobile filter drawer
  useEffect(() => {
    if (!isMobileFiltersOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileFiltersOpen(false);
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleKey);
    };
  }, [isMobileFiltersOpen]);

  const syncUrlBar = (nextSearch: string, nextFilters: FilterState, nextSort: SortOption) => {
    const queryString = buildQueryString(nextSearch, nextFilters, nextSort);
    lastExternalQueryRef.current = queryString;
    if (typeof window !== 'undefined') {
      const nextUrl = queryString ? `/products?${queryString}` : '/products';
      window.history.replaceState(null, '', nextUrl);
    }
  };

  const basePool = useMemo(
    () => (allProducts && allProducts.length > 0 ? allProducts : (initialProducts ?? [])),
    [allProducts, initialProducts]
  );

  const categoryOptions = useMemo(() => generateFilterOptions(basePool, 'category'), [basePool]);
  const subcategoryOptions = useMemo(
    () => generateFilterOptions(basePool, 'subcategory'),
    [basePool]
  );
  const seriesOptions = useMemo(() => generateFilterOptions(basePool, 'series'), [basePool]);
  const brandOptions = useMemo(() => generateFilterOptions(basePool, 'brand'), [basePool]);

  const searchedProducts = useMemo(() => searchProducts(basePool, search), [basePool, search]);
  const filteredProducts = useMemo(
    () => filterProducts(searchedProducts, filters),
    [searchedProducts, filters]
  );
  const sortedProducts = useMemo(
    () => sortProducts(filteredProducts, sort),
    [filteredProducts, sort]
  );
  const { totalPages, items } = useMemo(
    () => paginateProducts(sortedProducts, page),
    [sortedProducts, page]
  );

  if (!initialProducts || initialError) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <ProductNotFound error={initialError} />
      </div>
    );
  }

  const handleSearchSubmit = (overrideSearch?: string) => {
    const targetSearch = overrideSearch !== undefined ? overrideSearch : search;
    setPage(1);
    syncUrlBar(targetSearch, filters, sort);
  };

  const handleFiltersChange = (newFilters: FilterState) => {
    setFilters(newFilters);
    setPage(1);
    syncUrlBar(search, newFilters, sort);
  };

  const handleCategorySelect = (categoryValue: string | null) => {
    const updatedCategories = categoryValue
      ? filters.categories.includes(categoryValue)
        ? []
        : [categoryValue]
      : [];
    const newFilters = { ...filters, categories: updatedCategories };
    setFilters(newFilters);
    setPage(1);
    syncUrlBar(search, newFilters, sort);
  };

  const handleSortChange = (newSort: SortOption) => {
    setSort(newSort);
    setPage(1);
    syncUrlBar(search, filters, newSort);
  };

  const handleReset = () => {
    const resetFilters: FilterState = {
      categories: [],
      subcategories: [],
      series: [],
      brands: [],
      rating: null,
      inStockOnly: false,
    };
    setSearch('');
    setFilters(resetFilters);
    setSort('popular');
    setPage(1);
    syncUrlBar('', resetFilters, 'popular');
  };

  const activeFilterCount =
    filters.categories.length +
    filters.subcategories.length +
    filters.series.length +
    filters.brands.length +
    (filters.inStockOnly ? 1 : 0);

  type ActiveChip =
    | { key: string; label: string; kind: 'search' }
    | { key: string; label: string; kind: 'category' | 'subcategory' | 'series' | 'brand'; value: string }
    | { key: string; label: string; kind: 'inStock' };

  const activeFilterChips: ActiveChip[] = [
    ...(search.trim()
      ? [{ key: `search:${search.trim()}`, label: `Search: "${search.trim()}"`, kind: 'search' as const }]
      : []),
    ...filters.categories.map((cat) => ({
      key: `cat:${cat}`,
      label: cat,
      kind: 'category' as const,
      value: cat,
    })),
    ...filters.subcategories.map((sub) => ({
      key: `sub:${sub}`,
      label: sub,
      kind: 'subcategory' as const,
      value: sub,
    })),
    ...filters.series.map((ser) => ({
      key: `ser:${ser}`,
      label: `Series: ${ser}`,
      kind: 'series' as const,
      value: ser,
    })),
    ...filters.brands.map((brand) => ({
      key: `brand:${brand}`,
      label: `Brand: ${brand}`,
      kind: 'brand' as const,
      value: brand,
    })),
    ...(filters.inStockOnly
      ? [{ key: 'inStock', label: 'In Stock Only', kind: 'inStock' as const }]
      : []),
  ];

  const handleRemoveChip = (chip: ActiveChip) => {
    if (chip.kind === 'search') {
      setSearch('');
      setPage(1);
      syncUrlBar('', filters, sort);
      return;
    }
    if (chip.kind === 'inStock') {
      handleFiltersChange({ ...filters, inStockOnly: false });
      return;
    }
    if (chip.kind === 'category') {
      handleFiltersChange({
        ...filters,
        categories: filters.categories.filter((c) => c !== chip.value),
      });
      return;
    }
    if (chip.kind === 'subcategory') {
      handleFiltersChange({
        ...filters,
        subcategories: filters.subcategories.filter((s) => s !== chip.value),
      });
      return;
    }
    if (chip.kind === 'series') {
      handleFiltersChange({
        ...filters,
        series: filters.series.filter((s) => s !== chip.value),
      });
      return;
    }
    handleFiltersChange({
      ...filters,
      brands: filters.brands.filter((b) => b !== chip.value),
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F8] pb-20">
      <ProductHeader
        resultCount={filteredProducts.length}
        search={search}
        setSearch={(val) => {
          setSearch(val);
          setPage(1);
        }}
        onSearchSubmit={handleSearchSubmit}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Catalog
          categoryOptions={categoryOptions}
          selected={filters.categories}
          onSelectCategory={handleCategorySelect}
        />

        <ProductLayout
          SiderBar={
            <FilterSidebar
              filters={filters}
              categories={categoryOptions}
              subcategories={subcategoryOptions}
              series={seriesOptions}
              brands={brandOptions}
              onChange={handleFiltersChange}
            />
          }
        >
          <AnimatePresence initial={false}>
            {activeFilterChips.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="mb-4 flex flex-wrap items-center gap-2"
                aria-label="Active filters"
              >
                <span className="text-xs font-medium text-[#6B7280] mr-1">Active:</span>
                <AnimatePresence mode="popLayout" initial={false}>
                  {activeFilterChips.map((chip) => (
                    <motion.button
                      key={chip.key}
                      layout
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.15 }}
                      type="button"
                      onClick={() => handleRemoveChip(chip)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E7DCDC] bg-white px-2.5 py-1 text-xs font-medium text-[#1E293B] transition-colors hover:border-[#B91C1C] hover:bg-[#F6F2F2] hover:text-[#111827] cursor-pointer"
                    >
                      <span>{chip.label}</span>
                      <X className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
                    </motion.button>
                  ))}
                </AnimatePresence>
                <button
                  type="button"
                  onClick={handleReset}
                  className="ml-1 text-xs font-semibold text-[#B91C1C] transition-colors hover:text-[#991B1B] hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <ProductGrid
            page={page}
            paginatedProducts={items}
            productLength={filteredProducts.length}
            setPage={setPage}
            setView={setView}
            totalPages={totalPages}
            view={view}
            sort={sort}
            setSort={handleSortChange}
            onOpenMobileFilters={() => setIsMobileFiltersOpen(true)}
            onResetFilters={handleReset}
            activeFilterCount={activeFilterCount}
          />
        </ProductLayout>
      </div>

      {/* Animated Mobile Filters Drawer */}
      <AnimatePresence>
        {isMobileFiltersOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Filter product catalogue"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-[#0F172A]/60 backdrop-blur-xs"
              onClick={() => setIsMobileFiltersOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={TRANSITION_DRAWER}
              className="relative z-10 ml-auto flex h-full w-full max-w-xs flex-col bg-[#FAF8F8] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#E7DCDC] bg-white px-5 py-4">
                <span className="text-base font-bold text-[#111827]">Filter Catalogue</span>
                <button
                  type="button"
                  onClick={() => setIsMobileFiltersOpen(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F6F2F2] hover:text-[#111827] cursor-pointer"
                  aria-label="Close filters"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                <FilterSidebar
                  filters={filters}
                  categories={categoryOptions}
                  subcategories={subcategoryOptions}
                  series={seriesOptions}
                  brands={brandOptions}
                  onChange={handleFiltersChange}
                />
              </div>

              <div className="border-t border-[#E7DCDC] bg-white p-4">
                <button
                  type="button"
                  onClick={() => setIsMobileFiltersOpen(false)}
                  className="h-11 w-full rounded-lg bg-[#B91C1C] text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] cursor-pointer"
                >
                  Show {filteredProducts.length.toLocaleString()}{' '}
                  {filteredProducts.length === 1 ? 'Result' : 'Results'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
