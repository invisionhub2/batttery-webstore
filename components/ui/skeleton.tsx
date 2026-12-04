import React from 'react';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  rounded?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  className?: string;
}

const roundedClassMap = {
  none: 'rounded-none',
  sm: 'rounded',
  md: 'rounded-lg',
  lg: 'rounded-xl',
  full: 'rounded-full',
};

const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = '16px',
  rounded = 'md',
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`skeleton-shimmer shrink-0 ${roundedClassMap[rounded]} ${className}`}
    style={{ width, height }}
  />
);

export const ProductCardSkeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`flex flex-col overflow-hidden rounded-xl border border-[#D8EAD8] bg-white ${className}`}
  >
    <div className="aspect-[4/3] w-full skeleton-shimmer" />
    <div className="flex flex-col gap-3 p-5">
      <div className="h-3 w-1/2 rounded skeleton-shimmer" />
      <div className="space-y-1.5">
        <div className="h-4 w-full rounded skeleton-shimmer" />
        <div className="h-4 w-3/4 rounded skeleton-shimmer" />
      </div>
      <div className="mt-2 border-t border-[#E7F0E7] pt-3 space-y-2.5">
        <div className="flex justify-between">
          <div className="h-3 w-16 rounded skeleton-shimmer" />
          <div className="h-3 w-20 rounded skeleton-shimmer" />
        </div>
        <div className="h-11 w-full rounded-lg skeleton-shimmer" />
      </div>
    </div>
  </div>
);

export const TextSkeleton: React.FC<{ lines?: number; className?: string }> = ({
  lines = 3,
  className = '',
}) => (
  <div className={`flex flex-col gap-2 ${className}`}>
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton key={i} height="14px" width={i === lines - 1 ? '65%' : '100%'} rounded="sm" />
    ))}
  </div>
);

export const CategoryCardSkeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`flex flex-col overflow-hidden rounded-xl border border-[#D8EAD8] bg-white ${className}`}
  >
    <div className="aspect-[16/10] w-full skeleton-shimmer" />
    <div className="space-y-2 p-5">
      <div className="h-4 w-2/3 rounded skeleton-shimmer" />
      <div className="h-3 w-full rounded skeleton-shimmer" />
    </div>
  </div>
);

export const PageSkeleton: React.FC = () => (
  <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
    <div className="space-y-2">
      <div className="h-8 w-72 rounded-lg skeleton-shimmer" />
      <div className="h-4 w-48 rounded skeleton-shimmer" />
    </div>
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <CategoryCardSkeleton key={i} />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  </div>
);

export default Skeleton;
