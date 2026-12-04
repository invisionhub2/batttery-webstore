'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Package, ZoomIn } from 'lucide-react';
import { EASE_OUT_EXPO } from '@/components/motion/MotionPrimitives';

interface ProductGalleryProps {
  productName: string;
  images?: string[];
  className?: string;
}

const FallbackPlaceholder = ({ name, large = false }: { name: string; large?: boolean }) => (
  <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#F6F2F2] p-6 text-[#6B7280]">
    <Package className={large ? 'h-12 w-12 text-[#94A3B8]' : 'h-6 w-6 text-[#94A3B8]'} strokeWidth={1.4} />
    {large && (
      <span className="max-w-xs text-center text-xs font-medium text-[#6B7280]">{name}</span>
    )}
  </div>
);

const ProductGallery: React.FC<ProductGalleryProps> = ({
  productName,
  images = [],
  className = '',
}) => {
  const validImages = images
    .flatMap((img) => {
      if (typeof img === 'string') {
        try {
          const parsed = JSON.parse(img);
          if (Array.isArray(parsed)) return parsed;
        } catch {
          // plain URL string
        }
        return [img];
      }
      return [];
    })
    .filter((img): img is string => typeof img === 'string' && img.trim().length > 0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [imageError, setImageError] = useState<Record<number, boolean>>({});

  const safeIndex = validImages.length > 0 ? Math.min(activeIndex, validImages.length - 1) : 0;
  const currentImage = validImages[safeIndex];
  const hasValidActiveImage = Boolean(currentImage && !imageError[safeIndex]);
  const hasMultiple = validImages.length > 1;

  const goPrev = () => {
    setActiveIndex((prev) => (prev === 0 ? validImages.length - 1 : prev - 1));
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev === validImages.length - 1 ? 0 : prev + 1));
  };

  return (
    <div
      className={`mx-auto flex w-full max-w-xl flex-col gap-3.5 ${className}`}
      onKeyDown={(e) => {
        if (!hasMultiple) return;
        if (e.key === 'ArrowLeft') goPrev();
        if (e.key === 'ArrowRight') goNext();
      }}
      tabIndex={hasMultiple ? 0 : undefined}
      aria-label={`${productName} image gallery`}
    >
      {/* Main image stage with crossfade */}
      <div
        onMouseEnter={() => setIsZoomed(true)}
        onMouseLeave={() => setIsZoomed(false)}
        className={`relative aspect-square w-full overflow-hidden rounded-xl border border-[#E7DCDC] bg-[#FAF8F8] ${
          hasValidActiveImage ? 'cursor-zoom-in' : 'cursor-default'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={hasValidActiveImage ? `${safeIndex}-${currentImage}` : 'placeholder'}
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: isZoomed && hasValidActiveImage ? 1.08 : 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="relative h-full w-full"
          >
            {hasValidActiveImage ? (
              <Image
                src={currentImage}
                alt={`${productName} — view ${safeIndex + 1}`}
                fill
                sizes="(max-width: 1024px) 100vw, 560px"
                priority={safeIndex === 0}
                referrerPolicy="no-referrer"
                className="object-contain p-6"
                onError={() => setImageError((prev) => ({ ...prev, [safeIndex]: true }))}
              />
            ) : (
              <FallbackPlaceholder name={productName} large />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Prev / Next arrows */}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7DCDC] bg-white/95 text-[#1E293B] shadow-xs transition-colors hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7DCDC] bg-white/95 text-[#1E293B] shadow-xs transition-colors hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {/* Zoom hint & counter */}
        {hasValidActiveImage && (
          <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-2">
            {hasMultiple && (
              <span className="rounded-md border border-[#E7DCDC] bg-white/95 px-2 py-1 font-mono text-[11px] font-medium text-[#1E293B] tabular-nums">
                {safeIndex + 1} / {validImages.length}
              </span>
            )}
            <span className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7DCDC] bg-white/95 text-[#1E293B]">
              <ZoomIn className="h-4 w-4" strokeWidth={1.8} />
            </span>
          </div>
        )}
      </div>

      {/* Thumbnails */}
      {hasMultiple && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {validImages.map((imgUrl, i) => {
            const active = safeIndex === i;
            return (
              <button
                key={`${imgUrl}-${i}`}
                type="button"
                onClick={() => setActiveIndex(i)}
                aria-label={`View image ${i + 1} of ${productName}`}
                aria-pressed={active}
                className={`relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-lg border bg-white transition-all duration-150 cursor-pointer ${
                  active
                    ? 'border-[#B91C1C] ring-2 ring-[#DC2626]/30'
                    : 'border-[#E7DCDC] opacity-75 hover:opacity-100 hover:border-[#D8C2C2]'
                }`}
              >
                {!imageError[i] ? (
                  <Image
                    src={imgUrl}
                    alt={`${productName} thumbnail ${i + 1}`}
                    fill
                    sizes="72px"
                    referrerPolicy="no-referrer"
                    className="object-contain p-1.5"
                    onError={() => setImageError((prev) => ({ ...prev, [i]: true }))}
                  />
                ) : (
                  <FallbackPlaceholder name="" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProductGallery;
