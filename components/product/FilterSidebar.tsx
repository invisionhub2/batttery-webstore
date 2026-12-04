'use client';

import React, { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { SmoothAccordion } from '@/components/motion/MotionPrimitives';

export interface FilterState {
  categories: string[];
  subcategories: string[];
  series: string[];
  brands: string[];
  rating: number | null;
  inStockOnly: boolean;
}

export interface FilterOption {
  id: string;
  name: string;
  value: string;
  count: number;
}

export interface FilterSidebarProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  categories?: FilterOption[];
  subcategories?: FilterOption[];
  series?: FilterOption[];
  brands?: FilterOption[];
  className?: string;
}

const FilterSection: React.FC<{
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  activeCount?: number;
}> = ({ title, children, defaultOpen = true, activeCount }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-[#E8F1E8] pb-4 mb-4 last:border-b-0 last:mb-0 last:pb-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-1 text-left text-xs font-semibold text-[#111827] transition-colors hover:text-[#25A85D] cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <span>{title}</span>
          {activeCount !== undefined && activeCount > 0 && (
            <span className="font-mono text-[11px] font-semibold text-[#25A85D] tabular-nums">
              ({activeCount})
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-[#6B7280] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#25A85D]' : ''
          }`}
        />
      </button>
      <SmoothAccordion isOpen={open}>
        <div className="mt-2.5">{children}</div>
      </SmoothAccordion>
    </div>
  );
};

const CheckItem: React.FC<{
  label: string;
  checked: boolean;
  count?: number;
  onChange: () => void;
}> = ({ label, checked, count, onChange }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    onClick={onChange}
    className="group flex w-full items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-[#F0F6F0] cursor-pointer select-none"
  >
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors duration-150 ${
        checked
          ? 'border-[#25A85D] bg-[#25A85D] text-white'
          : 'border-[#D8EAD8] bg-white group-hover:border-[#25A85D]'
      }`}
    >
      {checked && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
    </span>
    <span
      className={`flex-1 truncate text-xs transition-colors ${
        checked ? 'font-semibold text-[#111827]' : 'text-[#475569] group-hover:text-[#111827]'
      }`}
    >
      {label}
    </span>
    {count !== undefined && (
      <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">{count}</span>
    )}
  </button>
);

export const FilterSidebar: React.FC<FilterSidebarProps> = ({
  filters,
  onChange,
  categories = [],
  subcategories = [],
  series = [],
  brands = [],
  className = '',
}) => {
  const toggleCategory = (val: string) => {
    const list = filters.categories || [];
    const updated = list.includes(val) ? list.filter((c) => c !== val) : [...list, val];
    onChange({ ...filters, categories: updated });
  };

  const toggleSubcategory = (val: string) => {
    const list = filters.subcategories || [];
    const updated = list.includes(val) ? list.filter((s) => s !== val) : [...list, val];
    onChange({ ...filters, subcategories: updated });
  };

  const toggleSeries = (val: string) => {
    const list = filters.series || [];
    const updated = list.includes(val) ? list.filter((s) => s !== val) : [...list, val];
    onChange({ ...filters, series: updated });
  };

  const toggleBrand = (val: string) => {
    const list = filters.brands || [];
    const updated = list.includes(val) ? list.filter((b) => b !== val) : [...list, val];
    onChange({ ...filters, brands: updated });
  };

  const activeFiltersCount =
    (filters.categories?.length || 0) +
    (filters.subcategories?.length || 0) +
    (filters.series?.length || 0) +
    (filters.brands?.length || 0) +
    (filters.inStockOnly ? 1 : 0);

  const resetAll = () => {
    onChange({
      categories: [],
      subcategories: [],
      series: [],
      brands: [],
      rating: null,
      inStockOnly: false,
    });
  };

  return (
    <aside
      className={`rounded-xl border border-[#E7F0E7] bg-white p-5 ${className}`}
    >
      <div className="mb-4 flex items-center justify-between border-b border-[#E8F1E8] pb-3.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold tracking-tight text-[#111827]">Filters</span>
          {activeFiltersCount > 0 && (
            <span className="font-mono text-xs font-semibold text-[#25A85D] tabular-nums">
              · {activeFiltersCount} active
            </span>
          )}
        </div>
        {activeFiltersCount > 0 && (
          <button
            type="button"
            onClick={resetAll}
            className="text-xs font-semibold text-[#25A85D] transition-colors hover:text-[#1B8247] hover:underline cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {categories.length > 0 && (
        <FilterSection
          title="Category"
          defaultOpen={true}
          activeCount={filters.categories?.length}
        >
          <div className="max-h-60 space-y-0.5 overflow-y-auto pr-1">
            {categories.map((cat) => (
              <CheckItem
                key={cat.id}
                label={cat.name}
                checked={(filters.categories || []).includes(cat.value)}
                count={cat.count}
                onChange={() => toggleCategory(cat.value)}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {series.length > 0 && (
        <FilterSection
          title="Series & Range"
          defaultOpen={true}
          activeCount={filters.series?.length}
        >
          <div className="max-h-52 space-y-0.5 overflow-y-auto pr-1">
            {series.map((s) => (
              <CheckItem
                key={s.id}
                label={s.name}
                checked={(filters.series || []).includes(s.value)}
                count={s.count}
                onChange={() => toggleSeries(s.value)}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {subcategories.length > 0 && (
        <FilterSection
          title="Subcategory"
          defaultOpen={false}
          activeCount={filters.subcategories?.length}
        >
          <div className="max-h-60 space-y-0.5 overflow-y-auto pr-1">
            {subcategories.map((sub) => (
              <CheckItem
                key={sub.id}
                label={sub.name}
                checked={(filters.subcategories || []).includes(sub.value)}
                count={sub.count}
                onChange={() => toggleSubcategory(sub.value)}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {brands.length > 0 && (
        <FilterSection title="Brand" defaultOpen={false} activeCount={filters.brands?.length}>
          <div className="max-h-52 space-y-0.5 overflow-y-auto pr-1">
            {brands.map((brand) => (
              <CheckItem
                key={brand.id}
                label={brand.name}
                checked={(filters.brands || []).includes(brand.value)}
                count={brand.count}
                onChange={() => toggleBrand(brand.value)}
              />
            ))}
          </div>
        </FilterSection>
      )}

      <FilterSection
        title="Availability"
        defaultOpen={true}
        activeCount={filters.inStockOnly ? 1 : 0}
      >
        <CheckItem
          label="In Stock Only"
          checked={Boolean(filters.inStockOnly)}
          onChange={() => onChange({ ...filters, inStockOnly: !filters.inStockOnly })}
        />
      </FilterSection>
    </aside>
  );
};

export default FilterSidebar;
