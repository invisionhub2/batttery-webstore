'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Product } from '@/database/types';
import { ProductEnquiryActions } from './ProductEnquiryActions';
import { EASE_OUT_EXPO } from '@/components/motion/MotionPrimitives';

interface ProductDetailsProps {
  product: Product;
  className?: string;
}

export const ProductDetails: React.FC<ProductDetailsProps> = ({ product, className = '' }) => {
  const isOutOfStock = product.stockStatus === 'Out of Stock';

  return (
    <motion.div
      initial={{ y: 10 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
      className={`flex flex-col gap-6 ${className}`}
    >
      {/* Clean unboxed metadata kicker */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B7280]">
        {product.category && (
          <span className="font-semibold text-[#B91C1C]">
            {product.category.replace(/-/g, ' ')}
          </span>
        )}
        {product.subcategory && (
          <>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              ·
            </span>
            <span>{product.subcategory}</span>
          </>
        )}
        {product.brand && (
          <>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              ·
            </span>
            <span className="font-medium text-[#111827]">{product.brand}</span>
          </>
        )}
        {product.sku && (
          <>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              ·
            </span>
            <span className="font-mono tabular-nums">SKU {product.sku}</span>
          </>
        )}
      </div>

      {/* Main Title */}
      <h1 className="text-balance text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl leading-tight">
        {product.name}
      </h1>

      {/* Availability & Quotation Block */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E7DCDC] bg-[#F6F2F2] px-5 py-4">
        <div>
          <span className="block text-xs font-medium text-[#6B7280]">
            Availability &amp; Quotation
          </span>
          <span className="mt-0.5 block text-base font-bold text-[#111827]">
            Available via Direct Trade Enquiry
          </span>
          <span className="mt-0.5 block text-xs text-[#6B7280]">
            Request current pricing, bulk quantities, and delivery lead time below.
          </span>
        </div>

        <div className="text-right">
          <span className="block text-[11px] text-[#6B7280]">Status</span>
          <span
            className={`text-sm font-bold ${
              isOutOfStock ? 'text-slate-500' : 'text-emerald-700'
            }`}
          >
            {product.stockStatus ?? 'In Stock'}
          </span>
        </div>
      </div>

      {/* Short Description */}
      {product.shortDescription && (
        <p className="text-sm leading-relaxed text-[#475569]">{product.shortDescription}</p>
      )}

      {/* Prominent Enquiry System */}
      <div id="product-enquiry-panel" className="scroll-mt-24">
        <ProductEnquiryActions
          product={{
            id: product.id,
            name: product.name ?? 'Product',
            sku: product.sku,
            slug: product.slug,
            stockStatus: product.stockStatus,
          }}
        />
      </div>
    </motion.div>
  );
};

export default ProductDetails;
