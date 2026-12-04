'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SlidersHorizontal } from 'lucide-react';
import { ProductCard } from '@/components/product';
import { GridListArrangement, ProductNotFound } from './ProductToolBar';
import Pagination from '@/components/ui/Pagination';
import { Product } from '@/database/types';
import { SortOption } from '../../types';
import { EASE_OUT_EXPO } from '@/components/motion/MotionPrimitives';

interface IProductGrid {
  productLength: number;
  paginatedProducts: Product[];
  view: 'grid' | 'list';
  setView: (v: 'grid' | 'list') => void;
  totalPages: number;
  page: number;
  setPage: (page: number) => void;
  sort?: SortOption;
  setSort?: (sort: SortOption) => void;
  onOpenMobileFilters?: () => void;
  onResetFilters?: () => void;
  activeFilterCount?: number;
}

export const ProductGrid = ({
  paginatedProducts,
  productLength,
  setView,
  view,
  totalPages,
  page,
  setPage,
  sort = 'popular',
  setSort,
  onOpenMobileFilters,
  onResetFilters,
  activeFilterCount = 0,
}: IProductGrid) => {
  return (
    <div className="flex w-full flex-col gap-6">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7F0E7] bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          {onOpenMobileFilters && (
            <button
              type="button"
              onClick={onOpenMobileFilters}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E7F0E7] bg-[#F7FBF7] px-3 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#2ECC71] lg:hidden cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#25A85D]" />
              <span>
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
            </button>
          )}

          <span className="text-xs font-medium text-[#6B7280]">
            <span className="font-mono font-semibold text-[#111827] tabular-nums">
              {productLength.toLocaleString()}
            </span>{' '}
            {productLength === 1 ? 'item' : 'items'}
          </span>
        </div>

        <div className="ml-auto flex items-center gap-3">
          {setSort && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="product-sort"
                className="hidden text-xs font-medium text-[#6B7280] sm:inline"
              >
                Sort by
              </label>
              <select
                id="product-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOption)}
                className="h-9 rounded-lg border border-[#E7F0E7] bg-[#F7FBF7] px-3 text-xs font-semibold text-[#111827] transition-colors focus:border-[#25A85D] focus:bg-white focus:outline-none cursor-pointer"
              >
                <option value="popular">Featured</option>
                <option value="name-asc">Name: A to Z</option>
                <option value="newest">Newest</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>
          )}

          <GridListArrangement setView={setView} view={view} />
        </div>
      </div>

      {/* Animated Product Grid / List */}
      {paginatedProducts.length > 0 ? (
        <motion.div
          layout
          transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
          className={
            view === 'grid'
              ? 'grid w-full grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3'
              : 'flex w-full flex-col gap-3.5'
          }
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {paginatedProducts.map((product) => (
              <ProductCard key={product.id} product={product} view={view} />
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <ProductNotFound onReset={onResetFilters} />
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-2 flex justify-center">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onPageChange={(p) => {
              setPage(p);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      )}
    </div>
  );
};
