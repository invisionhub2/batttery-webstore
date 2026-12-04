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
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#D8EAD8] bg-white px-3 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#25A85D] lg:hidden cursor-pointer"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#25A85D]" />
        <span>Filters</span>
        {activeFilterCount > 0 && (
          <span className="font-mono text-[11px] font-bold text-[#25A85D] tabular-nums">
            ({activeFilterCount})
          </span>
        )}
      </button>
    </div>
  );
}