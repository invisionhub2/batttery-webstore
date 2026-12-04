'use client';

import React from 'react';
import { LayoutGrid, List, SearchX } from 'lucide-react';
import { ProductCardSkeleton } from '@/components/ui';

export const GridListArrangement = ({
  view,
  setView,
}: {
  view: 'grid' | 'list';
  setView: (v: 'grid' | 'list') => void;
}) => {
  return (
    <div
      role="group"
      aria-label="Layout view"
      className="inline-flex items-center overflow-hidden rounded-lg border border-[#E7DCDC] bg-[#FAF8F8] p-0.5"
    >
      <button
        type="button"
        onClick={() => setView('grid')}
        aria-label="Grid view"
        aria-pressed={view === 'grid'}
        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
          view === 'grid'
            ? 'bg-[#1E293B] text-white'
            : 'text-[#6B7280] hover:text-[#111827]'
        }`}
      >
        <LayoutGrid className="h-4 w-4" strokeWidth={1.8} />
      </button>
      <button
        type="button"
        onClick={() => setView('list')}
        aria-label="List view"
        aria-pressed={view === 'list'}
        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
          view === 'list'
            ? 'bg-[#1E293B] text-white'
            : 'text-[#6B7280] hover:text-[#111827]'
        }`}
      >
        <List className="h-4 w-4" strokeWidth={1.8} />
      </button>
    </div>
  );
};

interface IProductSkeletonProps {
  loading: boolean;
}

export const ProductSkeleton = ({ loading }: IProductSkeletonProps) => {
  if (!loading) return null;
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 9 }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
};

export const ProductNotFound = ({
  error,
  onReset,
}: {
  error?: unknown;
  onReset?: () => void;
}) => {
  return (
    <div className="my-4 flex w-full flex-col items-center rounded-xl border border-dashed border-[#D8C2C2] bg-white px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E7DCDC] bg-[#F6F2F2] text-[#B91C1C]">
        <SearchX className="h-6 w-6" strokeWidth={1.7} />
      </div>
      <h3 className="text-lg font-bold text-[#111827]">
        {typeof error === 'string' && error ? error : 'No matching products found'}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-[#6B7280]">
        Try broadening your search terms or clearing one or more active catalogue filters.
      </p>
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[#B91C1C] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#991B1B] cursor-pointer"
        >
          Clear Filters &amp; Show All
        </button>
      )}
    </div>
  );
};
