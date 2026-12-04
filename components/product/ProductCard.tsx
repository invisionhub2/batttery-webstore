'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight, MessageSquare, Package } from 'lucide-react';
import { Product } from '@/database/types';
import { ProductEnquiryModal } from './ProductEnquiryModal';
import { WhatsAppButton } from '@/components/contact/WhatsAppButton';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import { EASE_OUT_EXPO } from '@/components/motion/MotionPrimitives';

export function enhanceProductImageUrl(url: string): string {
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://res.cloudinary.com/') &&
    trimmed.includes('/image/upload/') &&
    !trimmed.includes('/image/upload/f_auto')
  ) {
    return trimmed.replace('/image/upload/', '/image/upload/f_auto,q_auto:best,c_limit,w_1000/');
  }
  return trimmed;
}

export function getProductImages(product: Product): string[] {
  if (!product.images) return [];
  if (Array.isArray(product.images)) {
    return (product.images as unknown[])
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map(enhanceProductImageUrl);
  }
  if (typeof product.images === 'string') {
    try {
      const parsed = JSON.parse(product.images);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map(enhanceProductImageUrl);
      }
    } catch {
      const trimmed = product.images.trim();
      if (trimmed) return [enhanceProductImageUrl(trimmed)];
    }
  }
  return [];
}

export function getProductImage(product: Product): string | null {
  return getProductImages(product)[0] ?? null;
}

export const ProductImagePlaceholder = ({ name }: { name: string }) => (
  <div className="flex h-full w-full flex-col items-center justify-center bg-[#F6F2F2] p-5 text-[#6B7280]">
    <Package className="h-8 w-8 text-[#94A3B8]" strokeWidth={1.4} />
    <span className="mt-2.5 line-clamp-2 text-center text-[11px] font-medium text-[#6B7280] max-w-[180px]">
      {name}
    </span>
  </div>
);

export const StarRating = ({ rating, count }: { rating: number; count?: number }) => (
  <div className="flex items-center gap-1 text-xs text-[#6B7280]">
    <span className="font-mono font-semibold text-[#111827] tabular-nums">
      {rating.toFixed(1)}
    </span>
    {count !== undefined && <span className="font-mono tabular-nums">({count})</span>}
  </div>
);

export const ProductBadge = ({ badge }: { badge?: string }) => {
  if (!badge) return null;
  return <span className="text-[11px] font-semibold text-[#B91C1C]">{badge}</span>;
};

interface ProductCardProps {
  product: Product;
  view?: 'grid' | 'list';
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  view = 'grid',
  className = '',
}) => {
  const [imageError, setImageError] = useState(false);
  const [secondaryImageError, setSecondaryImageError] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const contact = useBusinessContact();

  const productImages = getProductImages(product);
  const imageUrl = productImages[0] ?? null;
  const secondaryImageUrl = productImages[1] ?? null;
  const hasAlternateImage = Boolean(secondaryImageUrl && !secondaryImageError);
  const productHref = `/products/${product.id}`;
  const isOutOfStock = product.stockStatus === 'Out of Stock';
  const enquiryContext = {
    id: product.id,
    name: product.name ?? 'Product',
    sku: product.sku,
    slug: product.slug,
  };

  const handleOpenEnquiry = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setEnquiryOpen(true);
  };

  // ── LIST VIEW ──
  if (view === 'list') {
    return (
      <>
        <motion.article
          layout="position"
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
          className={`group flex flex-col items-start gap-4 rounded-xl border border-[#E7DCDC] bg-white p-4 transition-all duration-200 hover:border-[#DC2626] hover:shadow-[0_10px_24px_-12px_rgba(17,24,39,0.12)] sm:flex-row sm:items-center ${className}`}
        >
          <div className="relative h-40 w-full shrink-0 overflow-hidden rounded-lg border border-[#F1E8E8] bg-white sm:h-28 sm:w-32">
            <Link href={productHref} className="relative block h-full w-full">
              {imageUrl && !imageError ? (
                <Image
                  src={imageUrl}
                  alt={product.name ?? 'Product'}
                  fill
                  sizes="(max-width: 640px) 100vw, 140px"
                  className="object-contain p-2.5 transition-transform duration-300 ease-out group-hover:scale-[1.05]"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                />
              ) : (
                <ProductImagePlaceholder name={product.name ?? 'Product'} />
              )}
            </Link>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-1.5 w-full">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B7280]">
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
                  <span className="font-medium text-[#1E293B]">{product.brand}</span>
                </>
              )}
            </div>

            <Link
              href={productHref}
              className="transition-colors hover:text-[#B91C1C]"
            >
              <h3 className="line-clamp-2 text-base font-semibold leading-snug text-[#111827]">
                {product.name}
              </h3>
            </Link>

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span
                className={`font-semibold ${
                  isOutOfStock ? 'text-slate-500' : 'text-emerald-700'
                }`}
              >
                {product.stockStatus ?? 'In Stock'}
              </span>
              {product.sku && (
                <>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span className="font-mono text-[#6B7280] tabular-nums">
                    SKU {product.sku}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-2 pt-2 sm:w-auto sm:flex-row sm:items-center sm:pt-0">
            <Link
              href={productHref}
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#E7DCDC] px-4 py-2 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#1E293B] hover:bg-[#FAF8F8] whitespace-nowrap"
            >
              View Details
            </Link>
            {contact.whatsapp ? (
              <WhatsAppButton
                product={enquiryContext}
                label="WhatsApp"
                size="sm"
                variant="primary"
              />
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={handleOpenEnquiry}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#991B1B] cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Enquire</span>
              </motion.button>
            )}
          </div>
        </motion.article>

        <ProductEnquiryModal
          product={enquiryOpen ? product : null}
          onClose={() => setEnquiryOpen(false)}
        />
      </>
    );
  }

  // ── GRID VIEW ──
  return (
    <>
      <motion.article
        layout="position"
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
        className={`group flex h-full flex-col overflow-hidden rounded-xl border border-[#E7DCDC] bg-white shadow-[0_1px_2px_rgba(17,24,39,0.03)] transition-all duration-250 hover:-translate-y-[3px] hover:border-[#DC2626] hover:shadow-[0_14px_30px_-12px_rgba(17,24,39,0.12),0_4px_10px_-4px_rgba(185, 28, 28,0.08)] ${className}`}
      >
        {/* Crisp pure-white gallery stage so manufacturer cutouts blend seamlessly */}
        <Link
          href={productHref}
          className="relative block aspect-[4/3] w-full overflow-hidden border-b border-[#F3ECEC] bg-white"
        >
          {imageUrl && !imageError ? (
            <>
              <Image
                src={imageUrl}
                alt={product.name ?? 'Product'}
                fill
                loading="lazy"
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className={`object-contain p-4 transition-all duration-300 ease-out group-hover:scale-[1.035] ${
                  hasAlternateImage ? 'group-hover:opacity-0' : ''
                }`}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
              />
              {hasAlternateImage && secondaryImageUrl && (
                <Image
                  src={secondaryImageUrl}
                  alt={`${product.name ?? 'Product'} — alternate view`}
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-contain p-4 opacity-0 transition-all duration-300 ease-out group-hover:scale-[1.035] group-hover:opacity-100"
                  referrerPolicy="no-referrer"
                  onError={() => setSecondaryImageError(true)}
                />
              )}
            </>
          ) : (
            <ProductImagePlaceholder name={product.name ?? 'Product'} />
          )}
        </Link>

        {/* Card Content */}
        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div>
            {/* Quiet unboxed metadata line */}
            <div className="flex items-center gap-1.5 text-xs text-[#6B7280] truncate">
              <span className="font-semibold text-[#B91C1C] truncate">
                {product.category?.replace(/-/g, ' ') || 'Catalogue'}
              </span>
              {product.brand && (
                <>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span className="truncate">{product.brand}</span>
                </>
              )}
            </div>

            <Link
              href={productHref}
              className="mt-1.5 block transition-colors group-hover:text-[#B91C1C]"
            >
              <h3 className="line-clamp-2 min-h-[2.75rem] text-[15px] font-semibold leading-snug text-[#111827]">
                {product.name}
              </h3>
            </Link>
          </div>

          <div className="mt-4 space-y-3 border-t border-[#F1E8E8] pt-3.5">
            {/* Unboxed SKU + Availability baseline */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <span
                className={`font-semibold ${
                  isOutOfStock ? 'text-slate-500' : 'text-emerald-700'
                }`}
              >
                {product.stockStatus ?? 'In Stock'}
              </span>
              <span className="truncate font-mono text-[11px] text-[#6B7280] tabular-nums">
                {product.sku ? `SKU ${product.sku}` : 'Quote on enquiry'}
              </span>
            </div>

            {/* Primary compact WhatsApp inquiry action */}
            {contact.whatsapp ? (
              <WhatsAppButton
                product={enquiryContext}
                label="WhatsApp Inquiry"
                size="sm"
                variant="dark"
                fullWidth
                className="min-h-[42px] group-hover:bg-[#B91C1C] group-hover:hover:bg-[#991B1B] [&_svg]:group-hover:text-white"
              />
            ) : (
              <button
                type="button"
                onClick={handleOpenEnquiry}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#1E293B] px-3 py-2.5 text-xs font-semibold text-white transition-all duration-150 ease-out hover:bg-[#B91C1C] group-hover:bg-[#B91C1C] group-hover:hover:bg-[#991B1B] active:scale-[0.975] cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                <span>Enquire About This Product</span>
              </button>
            )}

            {/* Secondary Details Link (always visible & accessible on mobile + desktop) */}
            <Link
              href={productHref}
              className="flex items-center justify-center gap-1 py-0.5 text-xs font-medium text-[#6B7280] transition-colors duration-150 hover:text-[#111827] active:text-[#B91C1C]"
            >
              <span>View specifications</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </motion.article>

      <ProductEnquiryModal
        product={enquiryOpen ? product : null}
        onClose={() => setEnquiryOpen(false)}
      />
    </>
  );
};

export default ProductCard;
