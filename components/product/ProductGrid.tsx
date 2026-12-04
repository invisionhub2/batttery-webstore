import React from 'react';
import { SearchX } from 'lucide-react';
import ProductCard from './ProductCard';
import { ProductCardSkeleton } from '../ui/skeleton';
import { Product } from '@/database/types';

interface ProductGridProps {
  products: Product[];
  isLoading?: boolean;
  view?: 'grid' | 'list';
  className?: string;
}

const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  isLoading = false,
  view = 'grid',
  className = '',
}) => {
  if (isLoading) {
    return (
      <div
        className={`grid gap-5 ${
          view === 'grid'
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
            : 'grid-cols-1'
        } ${className}`}
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (!products.length) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D8EAD8] bg-white px-6 py-16 text-center ${className}`}
      >
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#E7F0E7] bg-[#F0F6F0] text-[#25A85D]">
          <SearchX className="h-6 w-6" strokeWidth={1.7} />
        </div>
        <h3 className="text-base font-bold text-[#111827]">No products found</h3>
        <p className="mt-1 text-sm text-[#6B7280]">
          Try adjusting your active filters or search term.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`${
        view === 'grid'
          ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
          : 'flex flex-col gap-3.5'
      } ${className}`}
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} view={view} />
      ))}
    </div>
  );
};

export default ProductGrid;
