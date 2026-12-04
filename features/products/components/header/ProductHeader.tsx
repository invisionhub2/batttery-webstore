import Link from 'next/link';
import { Search, X } from 'lucide-react';

interface IProductHeaderProps {
  search: string;
  setSearch: (param: string) => void;
  resultCount: number;
  onSearchSubmit?: (overrideSearch?: string) => void;
}

export function ProductHeader({
  resultCount,
  search,
  setSearch,
  onSearchSubmit,
}: IProductHeaderProps) {
  return (
    <div className="border-b border-[#D8EAD8] bg-white mb-6">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-xs text-[#6B7280]">
          <Link href="/" className="transition-colors hover:text-[#25A85D]">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#111827]">Product Catalogue</span>
        </nav>

        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <h1 className="text-balance text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Electrical &amp; Power Equipment Catalogue
            </h1>
            <p className="mt-1.5 text-sm text-[#6B7280]">
              Showing{' '}
              <span className="font-mono font-semibold text-[#111827] tabular-nums">
                {resultCount.toLocaleString()}
              </span>{' '}
              {resultCount === 1 ? 'verified product' : 'verified products'} · Direct trade enquiries
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit?.();
            }}
            className="flex w-full items-center overflow-hidden rounded-lg border border-[#D8EAD8] bg-[#F7FBF7] transition-all focus-within:border-[#25A85D] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2ECC71]/20 md:w-96"
          >
            <Search className="ml-3.5 h-4 w-4 shrink-0 text-[#6B7280]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product name, SKU, series..."
              aria-label="Search product catalogue"
              className="h-11 flex-1 bg-transparent px-3 text-sm text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  onSearchSubmit?.('');
                }}
                aria-label="Clear search query"
                className="p-2 text-[#6B7280] transition-colors hover:text-[#111827] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Submit search"
              className="h-11 bg-[#25A85D] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1B8247] cursor-pointer whitespace-nowrap"
            >
              Search
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
