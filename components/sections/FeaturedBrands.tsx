'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SectionReveal } from '@/components/motion/MotionPrimitives';

export interface BrandSummaryItem {
  name: string;
  count: number;
}

interface FeaturedBrandsProps {
  brands?: BrandSummaryItem[];
}

export default function FeaturedBrands({ brands = [] }: FeaturedBrandsProps) {
  if (brands.length === 0) return null;

  return (
    <section
      id="brands"
      aria-labelledby="brands-heading"
      className="bg-[#F0F6F0] py-20 sm:py-24 scroll-mt-20"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionReveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#25A85D]">
            Brands in Our Catalogue
          </p>
          <h2
            id="brands-heading"
            className="mt-2.5 text-balance text-2xl font-bold tracking-[-0.02em] text-[#111827] sm:text-3xl"
          >
            Manufacturers represented in live inventory.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#6B7280] sm:text-base">
            Every brand shown below is populated directly from our current product records.
          </p>
        </SectionReveal>

        <SectionReveal
          delay={0.06}
          className="mt-12 flex flex-wrap items-center justify-center gap-x-14 gap-y-8"
        >
          {brands.map((brand) => (
            <Link
              key={brand.name}
              href={`/products?brand=${encodeURIComponent(brand.name)}`}
              className="group flex flex-col items-center gap-2 py-2 transition-opacity hover:opacity-100"
            >
              <span className="text-3xl font-extrabold tracking-[-0.03em] text-[#1E293B] transition-colors duration-200 group-hover:text-[#25A85D] sm:text-4xl">
                {brand.name}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280] group-hover:text-[#111827] transition-colors">
                <span className="font-mono tabular-nums">{brand.count.toLocaleString()}</span>
                <span>{brand.count === 1 ? 'product' : 'products'}</span>
                <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </SectionReveal>
      </div>
    </section>
  );
}
