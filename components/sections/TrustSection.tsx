'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import {
  DURATION_SECTION,
  EASE_OUT_EXPO,
  SectionReveal,
  staggerDelay,
} from '@/components/motion/MotionPrimitives';

interface CategoryRef {
  name: string;
  count: number;
}

interface TrustSectionProps {
  totalProducts?: number;
  totalCategories?: number;
  totalBrands?: number;
  categories?: CategoryRef[];
}

export const TrustSection: React.FC<TrustSectionProps> = ({
  totalProducts = 0,
  totalCategories = 0,
  totalBrands = 0,
  categories = [],
}) => {
  const topCategories = categories.slice(0, 4);

  const guidanceSteps = [
    {
      index: '01',
      title: 'Select an Application',
      description:
        'Start by identifying whether you are fitting out a home, backup power installation, or commercial electrical distribution project.',
      actionLabel: 'Browse full catalogue',
      href: '/products',
    },
    {
      index: '02',
      title: 'Explore Product Types',
      description:
        'Narrow directly by real database category, series, subcategory, or availability status—no inflated demo listings or guesswork.',
      actionLabel: 'Jump to categories',
      href: '#explore',
    },
    {
      index: '03',
      title: 'Inspect Specs & Enquire',
      description:
        'Review official SKU codes and stock status on each product page, then send a pre-filled enquiry via WhatsApp, Phone, Email, or Telegram.',
      actionLabel: 'Speak with our team',
      href: '#enquire',
    },
  ];

  return (
    <section
      id="choose"
      aria-labelledby="why-choose-us-heading"
      className="bg-white py-20 sm:py-28 lg:py-32 scroll-mt-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionReveal className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end mb-14 lg:mb-16">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#25A85D]">
              How to Choose · Why Choose Us
            </p>
            <h2
              id="why-choose-us-heading"
              className="mt-2.5 text-balance text-3xl font-bold tracking-[-0.025em] text-[#111827] sm:text-4xl"
            >
              Straightforward sourcing, backed by real people.
            </h2>
          </div>

          <Link
            href="/about"
            className="group inline-flex items-center gap-2 text-sm font-semibold text-[#1E293B] transition-colors duration-150 hover:text-[#25A85D] whitespace-nowrap self-start sm:self-auto active:opacity-80"
          >
            <span>Learn more about us</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
          </Link>
        </SectionReveal>

        {/* Unboxed 3-step visual progression */}
        <div className="grid grid-cols-1 gap-12 md:grid-cols-3 lg:gap-16">
          {guidanceSteps.map((step, idx) => (
            <motion.div
              key={step.index}
              initial={{ y: 14 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{
                duration: DURATION_SECTION,
                delay: staggerDelay(idx, 0.1, 0.3),
                ease: EASE_OUT_EXPO,
              }}
              className="flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-[#25A85D] tabular-nums">
                    {step.index}
                  </span>
                  <span aria-hidden="true" className="h-px w-8 bg-[#E7F0E7]" />
                </div>
                <h3 className="mt-3.5 text-xl font-semibold tracking-tight text-[#111827]">
                  {step.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#6B7280] sm:text-[15px]">
                  {step.description}
                </p>

                {idx === 1 && topCategories.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs">
                    {topCategories.map((cat) => (
                      <Link
                        key={cat.name}
                        href={`/products?category=${encodeURIComponent(cat.name)}`}
                        className="font-medium text-[#1E293B] underline decoration-[#E7F0E7] underline-offset-4 transition-colors duration-150 hover:text-[#25A85D] hover:decoration-[#25A85D]"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5">
                <Link
                  href={step.href}
                  className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#25A85D] transition-colors duration-150 hover:text-[#1B8247] active:opacity-80"
                >
                  <span>{step.actionLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Real database inventory figures (subtle editorial baseline, no boxed cards) */}
        {totalProducts > 0 && (
          <SectionReveal
            delay={0.1}
            className="mt-16 grid grid-cols-2 gap-8 border-t border-[#E5EFE5] pt-12 sm:grid-cols-3 lg:mt-20"
          >
            <div>
              <p className="font-mono text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl tabular-nums">
                {totalProducts.toLocaleString()}
              </p>
              <p className="mt-1.5 text-sm text-[#6B7280]">Catalogue items listed</p>
            </div>
            <div>
              <p className="font-mono text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl tabular-nums">
                {totalCategories}
              </p>
              <p className="mt-1.5 text-sm text-[#6B7280]">Product categories</p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="font-mono text-3xl font-bold tracking-tight text-[#111827] sm:text-4xl tabular-nums">
                {totalBrands}
              </p>
              <p className="mt-1.5 text-sm text-[#6B7280]">
                {totalBrands === 1 ? 'Represented brand' : 'Represented brands'}
              </p>
            </div>
          </SectionReveal>
        )}
      </div>
    </section>
  );
};

export default TrustSection;
