'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Product } from '@/database/types';
import { ProductCard } from '@/components/product';
import {
  DURATION_SECTION,
  EASE_OUT_EXPO,
  SectionReveal,
  staggerDelay,
} from '@/components/motion/MotionPrimitives';

interface FeaturedProductsProps {
  products: Product[];
  totalProducts?: number;
  error?: string | null;
}

type FeaturedTab = 'all' | 'switches' | 'batteries' | 'accessories';

const BATTERY_POWER_PATTERN = /\b(battery|batteries|inverter|ups|solar|backup|charger|power\s*supply)\b/i;

const FeaturedProducts: React.FC<FeaturedProductsProps> = ({
  products = [],
  totalProducts,
  error = null,
}) => {
  const [activeTab, setActiveTab] = useState<FeaturedTab>('all');
  const displayTotal = totalProducts ?? products.length;

  const tabs: Array<{ id: FeaturedTab; label: string }> = [
    { id: 'all', label: `Featured (${displayTotal.toLocaleString()})` },
    { id: 'switches', label: 'Switches' },
    { id: 'batteries', label: 'Batteries & Power' },
    { id: 'accessories', label: 'Accessories' },
  ];

  const displayList = useMemo(() => {
    if (activeTab === 'all') {
      // Server already curated the first 8 items: Switches, Batteries/Power, and a few Accessories
      return products.slice(0, 8);
    }
    const filtered = products.filter((p) => {
      const cat = (p.category || '').toLowerCase();
      const name = p.name || '';
      if (activeTab === 'switches') return cat.includes('switch');
      if (activeTab === 'batteries') {
        return (
          BATTERY_POWER_PATTERN.test(cat) ||
          BATTERY_POWER_PATTERN.test(name) ||
          cat.includes('mccb') ||
          cat.includes('protection') ||
          cat.includes('board') ||
          cat.includes('isolator')
        );
      }
      if (activeTab === 'accessories') return cat === 'accessories';
      return true;
    });
    return filtered.slice(0, 8);
  }, [products, activeTab]);

  return (
    <section
      id="compare"
      aria-labelledby="featured-products-heading"
      className="bg-[#F7FBF7] py-20 sm:py-28 scroll-mt-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionReveal className="mb-12 flex flex-col justify-between gap-6 lg:flex-row lg:items-end lg:mb-14">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#25A85D]">
              Featured Products
            </p>
            <h2
              id="featured-products-heading"
              className="mt-2.5 text-balance text-3xl font-bold tracking-[-0.025em] text-[#111827] sm:text-4xl"
            >
              Selected from our live inventory.
            </h2>
          </div>

          {/* Minimal unboxed underline tabs */}
          <div
            role="tablist"
            aria-label="Filter featured products"
            className="flex items-center gap-6 overflow-x-auto pb-1 no-scrollbar self-start lg:self-auto max-w-full"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative pb-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selected
                      ? 'text-[#111827] font-semibold'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  <span className="tabular-nums">{tab.label}</span>
                  {selected && (
                    <motion.span
                      layoutId="featured-tab-underline"
                      transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                      className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#2ECC71]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </SectionReveal>

        {error ? (
          <div className="rounded-xl bg-white p-10 text-center shadow-xs">
            <h3 className="text-base font-semibold text-[#111827]">
              Unable to load live catalogue records
            </h3>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[#6B7280]">{error}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-4">
              <Link
                href="/contact"
                className="inline-flex h-11 items-center rounded-lg bg-[#2ECC71] px-6 text-sm font-semibold text-[#0F172A] hover:bg-[#25A85D] hover:text-white transition-colors"
              >
                Talk to Our Team
              </Link>
              <Link
                href="/admin"
                className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-semibold text-[#1E293B] hover:text-[#25A85D] transition-colors"
              >
                Check Admin Status
              </Link>
            </div>
          </div>
        ) : displayList.length > 0 ? (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
            >
              {displayList.map((product, idx) => (
                <motion.div
                  key={product.id}
                  initial={{ y: 12 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={{
                    duration: DURATION_SECTION,
                    delay: staggerDelay(idx, 0.08, 0.36),
                    ease: EASE_OUT_EXPO,
                  }}
                >
                  <ProductCard product={product} view="grid" />
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="rounded-xl bg-white p-12 text-center">
            <p className="text-sm text-[#6B7280]">
              {products.length === 0
                ? 'No products found in the database yet.'
                : 'No products found in this category.'}
            </p>
            {products.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className="mt-3 text-sm font-semibold text-[#25A85D] hover:underline cursor-pointer"
              >
                Show all featured products
              </button>
            )}
          </div>
        )}

        <div className="mt-14 flex justify-center">
          <Link
            href="/products"
            className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-lg bg-[#1E293B] px-8 text-sm font-semibold text-white transition-all duration-150 ease-out hover:bg-[#0F172A] active:scale-[0.975]"
          >
            <span>View Full Catalogue</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default FeaturedProducts;
