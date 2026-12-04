'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Product } from '@/database/types';
import { EASE_OUT_EXPO } from '@/components/motion/MotionPrimitives';

interface SpecificationsTableProps {
  product: Product;
  className?: string;
}

function buildProductSpecs(product: Product): { label: string; value: string; mono?: boolean }[] {
  return [
    { label: 'Product Name', value: product.name || 'N/A' },
    { label: 'SKU / Reference', value: product.sku || 'N/A', mono: true },
    { label: 'Brand', value: product.brand?.trim() || 'Not specified' },
    {
      label: 'Category',
      value: product.category?.trim() ? product.category.replace(/-/g, ' ') : 'Uncategorized',
    },
    ...(product.subcategory?.trim()
      ? [{ label: 'Subcategory', value: product.subcategory.trim() }]
      : []),
    { label: 'Availability', value: product.stockStatus ?? 'In Stock' },
  ];
}

const SpecificationsTable: React.FC<SpecificationsTableProps> = ({ product, className = '' }) => {
  const [activeTab, setActiveTab] = useState<'specs' | 'description'>('specs');
  const specs = buildProductSpecs(product);

  const tabs = [
    { id: 'specs' as const, label: 'Technical Specifications' },
    { id: 'description' as const, label: 'Overview' },
  ];

  return (
    <div className={className}>
      {/* Animated Underline Tabs */}
      <div role="tablist" className="mb-6 flex gap-6 border-b border-[#D8EAD8]">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`relative pb-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'text-[#111827]' : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {tab.label}
              {active && (
                <motion.span
                  layoutId="pdp-spec-underline"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[#25A85D]"
                />
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {activeTab === 'specs' ? (
          <motion.div
            key="specs"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="overflow-hidden rounded-xl border border-[#D8EAD8]"
          >
            {specs.map((spec, i) => (
              <div
                key={spec.label}
                className={`grid grid-cols-1 gap-1 px-5 py-3.5 text-sm sm:grid-cols-[220px_1fr] ${
                  i % 2 === 0 ? 'bg-white' : 'bg-[#F7FBF7]'
                } ${i < specs.length - 1 ? 'border-b border-[#E7F0E7]' : ''}`}
              >
                <span className="font-semibold text-[#1E293B]">{spec.label}</span>
                <span
                  className={`text-[#475569] ${spec.mono ? 'font-mono tabular-nums' : ''}`}
                >
                  {spec.value}
                </span>
              </div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="description"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="max-w-3xl space-y-3"
          >
            <h3 className="text-base font-bold text-[#111827]">Product Overview</h3>
            <p className="text-sm leading-relaxed text-[#475569]">
              {product.shortDescription?.trim() ||
                `${product.name}${product.sku ? ` (SKU: ${product.sku})` : ''}. Contact our sales desk using any of the enquiry options above for manufacturer datasheets, bulk availability, and quotation details.`}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SpecificationsTable;
