'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import {
  DURATION_SECTION,
  EASE_OUT_EXPO,
  SectionReveal,
  staggerDelay,
} from '@/components/motion/MotionPrimitives';

export interface CategorySummaryItem {
  name: string;
  count: number;
}

interface CategoryGridProps {
  categorySummary?: CategorySummaryItem[];
}

interface CategoryMeta {
  subtitle: string;
  image: string;
}

const CATEGORY_PRIORITY = [
  'Switches',
  'Batteries',
  'Solar Batteries',
  'Lithium Batteries',
  'Distribution Boards',
  'MCCB & Protection',
  'Sockets',
  'Data Accessories',
  'Accessories',
  'Floor Sockets',
  'Isolators',
];

const CATEGORY_METADATA: Record<string, CategoryMeta> = {
  Switches: {
    subtitle: 'Modular wall switches & architectural frames',
    image: '/images/generated/category_switches_hd.jpg',
  },
  Batteries: {
    subtitle: 'Lithium, inverter, solar & backup power storage',
    image: '/images/generated/category_lithium_batteries_1790629180953.jpg',
  },
  'Distribution Boards': {
    subtitle: 'Battery backup & power distribution enclosures',
    image: '/images/generated/category_lithium_batteries_1790629180953.jpg',
  },
  'MCCB & Protection': {
    subtitle: 'Circuit breakers, battery & load protection',
    image: '/images/generated/category_protection_mccb_1790629206361.jpg',
  },
  Sockets: {
    subtitle: 'Switched, twin & industrial power outlets',
    image: '/images/generated/category_sockets_hd.jpg',
  },
  'Data Accessories': {
    subtitle: 'USB chargers, RJ45 data & communication ports',
    image: '/images/generated/category_data_hd.jpg',
  },
  Accessories: {
    subtitle: 'Power hardware, plates & mounting essentials',
    image: '/images/generated/category_inverter_power_1790629195645.jpg',
  },
  'Floor Sockets': {
    subtitle: 'Recessed commercial floor power stations',
    image: '/images/generated/category_sockets_hd.jpg',
  },
  Isolators: {
    subtitle: 'Heavy-duty panel disconnect isolators',
    image: '/images/generated/category_protection_mccb_1790629206361.jpg',
  },
};

function sortByCategoryPriority(list: CategorySummaryItem[]): CategorySummaryItem[] {
  return [...list].sort((a, b) => {
    const ia = CATEGORY_PRIORITY.findIndex(
      (name) => name.toLowerCase() === a.name.toLowerCase()
    );
    const ib = CATEGORY_PRIORITY.findIndex(
      (name) => name.toLowerCase() === b.name.toLowerCase()
    );
    const rankA = ia === -1 ? 999 : ia;
    const rankB = ib === -1 ? 999 : ib;
    if (rankA !== rankB) return rankA - rankB;
    return b.count - a.count;
  });
}

const CategoryTile: React.FC<{
  item: CategorySummaryItem;
  meta: CategoryMeta;
  index: number;
}> = ({ item, meta, index }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <motion.div
      initial={{ y: 14 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: DURATION_SECTION,
        delay: staggerDelay(index),
        ease: EASE_OUT_EXPO,
      }}
    >
      <Link
        href={`/products?category=${encodeURIComponent(item.name)}`}
        className="group block rounded-lg transition-transform duration-150 ease-out active:scale-[0.985] focus-visible:outline-none"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#F6F2F2]">
          {!imgError ? (
            <Image
              src={meta.image}
              alt={item.name}
              fill
              loading="lazy"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#F6F2F2] text-sm font-medium text-[#6B7280]">
              {item.name}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold tracking-tight text-[#111827] transition-colors duration-150 group-hover:text-[#B91C1C] group-active:text-[#B91C1C]">
            {item.name}
          </h3>
          <div className="flex items-center gap-2 shrink-0 text-[#6B7280]">
            {item.count > 0 && (
              <span className="font-mono text-xs tabular-nums">
                {item.count.toLocaleString()}
              </span>
            )}
            <ArrowRight
              aria-hidden="true"
              className="h-4 w-4 text-[#B91C1C] transition-transform duration-200 ease-out group-hover:translate-x-1"
            />
          </div>
        </div>
        <p className="mt-1 text-sm text-[#6B7280]">{meta.subtitle}</p>
      </Link>
    </motion.div>
  );
};

const CategoryGrid: React.FC<CategoryGridProps> = ({ categorySummary = [] }) => {
  const items = sortByCategoryPriority(categorySummary).slice(0, 6);
  if (items.length === 0) return null;

  return (
    <section
      id="explore"
      aria-labelledby="shop-by-category-heading"
      className="bg-white py-20 sm:py-28 scroll-mt-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionReveal className="mb-12 flex flex-col justify-between gap-5 sm:flex-row sm:items-end lg:mb-14">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B91C1C]">
              Shop by Category
            </p>
            <h2
              id="shop-by-category-heading"
              className="mt-2.5 text-balance text-3xl font-bold tracking-[-0.025em] text-[#111827] sm:text-4xl"
            >
              Built around your installation.
            </h2>
          </div>

          <Link
            href="/products"
            className="group inline-flex items-center gap-2 text-sm font-semibold text-[#1E293B] transition-colors duration-150 hover:text-[#B91C1C] whitespace-nowrap self-start sm:self-auto active:opacity-80"
          >
            <span>Explore all categories</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>
        </SectionReveal>

        <div className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, idx) => {
            const meta = CATEGORY_METADATA[item.name] ?? {
              subtitle: `Explore ${item.name.toLowerCase()} in our live catalogue`,
              image: '/images/generated/editorial_power_solutions.jpg',
            };
            return <CategoryTile key={item.name} item={item} meta={meta} index={idx} />;
          })}
        </div>
      </div>
    </section>
  );
};

export default CategoryGrid;
