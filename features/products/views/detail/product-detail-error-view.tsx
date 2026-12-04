import Link from 'next/link';
import { AlertCircle } from 'lucide-react';

type ProductDetailErrorViewProps = {
  message: string;
};

export function ProductDetailErrorView({ message }: ProductDetailErrorViewProps) {
  return (
    <div className="min-h-screen bg-[#FAF8F8] py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-lg flex-col items-center rounded-2xl border border-red-200 bg-white px-6 py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <AlertCircle className="h-6 w-6" strokeWidth={1.7} />
          </div>
          <h2 className="text-xl font-bold text-[#111827]">Failed to load product</h2>
          <p className="mt-2 max-w-sm text-sm text-[#6B7280]">{message}</p>
          <Link
            href="/products"
            className="mt-6 inline-flex h-11 items-center justify-center rounded-lg border border-[#E7DCDC] bg-[#FAF8F8] px-6 text-sm font-semibold text-[#111827] transition-colors hover:border-[#B91C1C]"
          >
            Browse Products
          </Link>
        </div>
      </div>
    </div>
  );
}
