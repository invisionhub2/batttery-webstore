import { SlidersHorizontal } from 'lucide-react';

interface FilterSideBarViewProps {
  setMobileFiltersOpen: (value: boolean) => void;
  activeFilterCount: number;
}

export function FilterSidebarView({
  activeFilterCount,
  setMobileFiltersOpen,
}: FilterSideBarViewProps) {
  return (
    <div>
      <button
        type="button"
        onClick={() => setMobileFiltersOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E7DCDC] bg-white px-3 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#B91C1C] lg:hidden cursor-pointer"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#B91C1C]" />
        <span>Filters</span>
        {activeFilterCount > 0 && (
          <span className="font-mono text-[11px] font-bold text-[#B91C1C] tabular-nums">
            ({activeFilterCount})
          </span>
        )}
      </button>
    </div>
  );
}