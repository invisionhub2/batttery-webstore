import Link from 'next/link';
import { Product } from '@/database/types';

type ProductBreadcrumbsProps = {
  product: Product;
};

export function ProductBreadcrumbs({ product }: ProductBreadcrumbsProps) {
  const category = product.category ?? 'products';
  const productName = product.name ?? 'Product';

  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-5 flex flex-wrap items-center gap-2 text-xs text-[#6B7280]"
    >
      <Link href="/" className="transition-colors hover:text-[#B91C1C]">
        Home
      </Link>
      <span aria-hidden="true">/</span>
      <Link href="/products" className="transition-colors hover:text-[#B91C1C]">
        Catalogue
      </Link>
      <span aria-hidden="true">/</span>
      <Link
        href={`/products?category=${encodeURIComponent(category)}`}
        className="capitalize transition-colors hover:text-[#B91C1C]"
      >
        {category.replace(/-/g, ' ')}
      </Link>
      <span aria-hidden="true">/</span>
      <span className="truncate font-semibold text-[#111827] max-w-[240px] sm:max-w-md">
        {productName}
      </span>
    </nav>
  );
}
