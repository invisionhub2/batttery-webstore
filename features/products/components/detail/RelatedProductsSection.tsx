import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ProductCard } from '@/components/product';
import { Product } from '@/database/types';

type RelatedProductsSectionProps = {
  products: Product[];
};

export function RelatedProductsSection({ products }: RelatedProductsSectionProps) {
  if (products.length === 0) {
    return null;
  }

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#B91C1C]">Similar Hardware</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
            Related catalogue items
          </h2>
        </div>
        <Link
          href="/products"
          className="group inline-flex items-center gap-1 text-xs font-semibold text-[#1E293B] transition-colors hover:text-[#B91C1C] whitespace-nowrap"
        >
          <span>View all</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
