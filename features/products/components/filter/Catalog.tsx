'use client';

import React from 'react';
import { motion } from 'motion/react';

interface CatalogProps {
  categoryOptions: {
    id: string;
    name: string;
    value: string;
    count: number;
  }[];
  selected: string[];
  onSelectCategory?: (categoryValue: string | null) => void;
}

export function Catalog({ categoryOptions, selected, onSelectCategory }: CatalogProps) {
  const isAll = selected.length === 0;

  return (
    <div
      role="tablist"
      aria-label="Filter by product category"
      className="mb-6 flex items-center gap-1.5 overflow-x-auto pb-2 no-scrollbar scroll-smooth"
    >
      <button
        type="button"
        role="tab"
        aria-selected={isAll}
        onClick={() => onSelectCategory?.(null)}
        className={`relative shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
          isAll
            ? 'text-white'
            : 'border border-[#E7DCDC] bg-white text-[#475569] hover:border-[#DC2626] hover:text-[#111827]'
        }`}
      >
        {isAll && (
          <motion.span
            layoutId="catalog-active-category"
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="absolute inset-0 rounded-lg bg-[#1E293B]"
          />
        )}
        <span className="relative z-10">All Products</span>
      </button>

      {categoryOptions.map((cat) => {
        const isSelected = selected.length === 1 && selected[0] === cat.value;
        const isMultiSelected = selected.length > 1 && selected.includes(cat.value);
        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={isSelected || isMultiSelected}
            onClick={() => onSelectCategory?.(cat.value)}
            className={`relative flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              isSelected || isMultiSelected
                ? 'text-white'
                : 'border border-[#E7DCDC] bg-white text-[#475569] hover:border-[#DC2626] hover:text-[#111827]'
            }`}
          >
            {isSelected && (
              <motion.span
                layoutId="catalog-active-category"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-lg bg-[#1E293B]"
              />
            )}
            {isMultiSelected && (
              <span className="absolute inset-0 rounded-lg bg-[#B91C1C]" />
            )}
            <span className="relative z-10">{cat.name}</span>
            {cat.count > 0 && (
              <span
                className={`relative z-10 font-mono text-[11px] tabular-nums ${
                  isSelected || isMultiSelected ? 'text-[#FCA5A5]' : 'text-[#6B7280]'
                }`}
              >
                {cat.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}