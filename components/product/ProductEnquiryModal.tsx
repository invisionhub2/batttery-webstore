'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { Product } from '@/database/types';
import { ProductEnquiryActions } from './ProductEnquiryActions';
import { EASE_OUT_EXPO } from '@/components/motion/MotionPrimitives';

interface ProductEnquiryModalProps {
  product: Product | null;
  onClose: () => void;
}

export const ProductEnquiryModal: React.FC<ProductEnquiryModalProps> = ({ product, onClose }) => {
  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [product, onClose]);

  return (
    <AnimatePresence>
      {product && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Enquire about ${product.name ?? 'product'}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-[#0F172A]/60 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#D8EAD8] bg-[#F7FBF7] p-4 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.3)] sm:p-5"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-medium text-[#6B7280]">Quick Product Enquiry</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close enquiry modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-[#EAF8EF] hover:text-[#111827] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ProductEnquiryActions
              compact
              product={{
                id: product.id,
                name: product.name ?? 'Product',
                sku: product.sku,
                slug: product.slug,
                stockStatus: product.stockStatus,
              }}
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
