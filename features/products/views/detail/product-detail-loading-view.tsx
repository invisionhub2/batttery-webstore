export function ProductDetailLoadingView() {
  return (
    <div className="min-h-screen bg-[#FAF8F8] pb-16">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="mb-5 h-3.5 w-64 rounded skeleton-shimmer" />

        <div className="mb-8 rounded-2xl border border-[#E7DCDC] bg-white p-5 sm:p-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-3.5 lg:col-span-6">
              <div className="aspect-square w-full rounded-xl skeleton-shimmer" />
              <div className="flex gap-2.5">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-[72px] w-[72px] shrink-0 rounded-lg skeleton-shimmer" />
                ))}
              </div>
            </div>

            <div className="space-y-5 lg:col-span-6">
              <div className="h-3.5 w-48 rounded skeleton-shimmer" />
              <div className="space-y-2">
                <div className="h-8 w-11/12 rounded-lg skeleton-shimmer" />
                <div className="h-8 w-2/3 rounded-lg skeleton-shimmer" />
              </div>
              <div className="h-24 w-full rounded-xl skeleton-shimmer" />
              <div className="h-16 w-full rounded-lg skeleton-shimmer" />
              <div className="h-56 w-full rounded-xl skeleton-shimmer" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7DCDC] bg-white p-5 sm:p-8 space-y-4">
          <div className="flex gap-6 border-b border-[#F1E8E8] pb-3">
            <div className="h-4 w-40 rounded skeleton-shimmer" />
            <div className="h-4 w-24 rounded skeleton-shimmer" />
          </div>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-6">
              <div className="h-4 w-36 rounded skeleton-shimmer" />
              <div className="h-4 flex-1 rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
