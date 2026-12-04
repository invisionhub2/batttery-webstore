'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Product } from '@/database/types';
import { ProductCard } from './ProductCard';
import { SectionReveal } from '@/components/motion/MotionPrimitives';

interface RelatedProductsProps {
  products?: Product[];
  className?: string;
}

const RelatedProducts: React.FC<RelatedProductsProps> = ({ products = [], className = '' }) => {
  if (products.length === 0) return null;

  return (
    <SectionReveal className={className}>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#25A85D]">Similar Hardware</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-[#111827] sm:text-2xl">
            Related catalogue items
          </h2>
        </div>
        <Link
          href="/products"
          className="group inline-flex items-center gap-1 text-xs font-semibold text-[#1E293B] transition-colors hover:text-[#25A85D] whitespace-nowrap"
        >
          <span>View all</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {products.slice(0, 4).map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </SectionReveal>
  );
};

export default RelatedProducts;
