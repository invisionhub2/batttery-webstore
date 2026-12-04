'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  className = '',
}) => {
  if (totalPages <= 1) return null;

  const getPages = () => {
    const pages: (number | '...')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      for (
        let i = Math.max(2, currentPage - 1);
        i <= Math.min(totalPages - 1, currentPage + 1);
        i++
      ) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  const pages = getPages();

  return (
    <nav
      aria-label="Pagination"
      className={`mt-6 flex flex-wrap items-center justify-center gap-1.5 ${className}`}
    >
      <button
        type="button"
        onClick={() => currentPage > 1 && onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        aria-label="Previous page"
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8EAD8] bg-white text-[#1E293B] transition-colors hover:border-[#25A85D] hover:text-[#25A85D] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {pages.map((page, i) =>
        page === '...' ? (
          <span
            key={`dots-${i}`}
            className="flex h-9 w-9 items-center justify-center text-xs text-[#6B7280]"
          >
            …
          </span>
        ) : (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            aria-current={page === currentPage ? 'page' : undefined}
            className={`flex h-9 min-w-[36px] items-center justify-center rounded-lg border px-2 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
              page === currentPage
                ? 'border-[#1E293B] bg-[#1E293B] text-white'
                : 'border-[#D8EAD8] bg-white text-[#1E293B] hover:border-[#25A85D] hover:text-[#25A85D]'
            }`}
          >
            {page}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => currentPage < totalPages && onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        aria-label="Next page"
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8EAD8] bg-white text-[#1E293B] transition-colors hover:border-[#25A85D] hover:text-[#25A85D] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      <span className="ml-2 hidden text-xs text-[#6B7280] font-mono tabular-nums sm:inline whitespace-nowrap">
        Page {currentPage} / {totalPages}
      </span>
    </nav>
  );
};

export default Pagination;
