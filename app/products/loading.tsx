import { ProductCardSkeleton } from '@/components/ui/skeleton';

export default function ProductsLoading() {
  return (
    <div className="min-h-screen bg-[#F7FBF7] pb-20">
      <div className="mb-6 border-b border-[#D8EAD8] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-3 h-3 w-36 rounded skeleton-shimmer" />
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="space-y-2">
              <div className="h-8 w-80 max-w-full rounded-lg skeleton-shimmer" />
              <div className="h-4 w-56 rounded skeleton-shimmer" />
            </div>
            <div className="h-11 w-full rounded-lg skeleton-shimmer md:w-96" />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex gap-2 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-9 w-28 shrink-0 rounded-lg skeleton-shimmer" />
          ))}
        </div>
        <div className="flex gap-6">
          <div className="hidden w-64 shrink-0 lg:block">
            <div className="h-[460px] rounded-xl border border-[#D8EAD8] bg-white p-5 space-y-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-4 w-full rounded skeleton-shimmer" />
              ))}
            </div>
          </div>
          <div className="grid flex-1 grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
