import Link from 'next/link';
import { SearchX } from 'lucide-react';

export function ProductDetailNotFoundView() {
  return (
    <div className="min-h-screen bg-[#F7FBF7] py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-dashed border-[#BDD8BD] bg-white px-6 py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#D8EAD8] bg-[#F4FAF3] text-[#25A85D]">
            <SearchX className="h-6 w-6" strokeWidth={1.7} />
          </div>
          <h1 className="text-xl font-bold text-[#111827]">Product Not Found</h1>
          <p className="mt-2 max-w-sm text-sm text-[#6B7280]">
            We couldn&apos;t find the product you requested in our current catalogue.
          </p>
          <Link
            href="/products"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-[#25A85D] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#1B8247]"
          >
            Browse All Products
          </Link>
        </div>
      </div>
    </div>
  );
}
