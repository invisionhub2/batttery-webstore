import { fetchProducts } from '@/features/products/actions/get-products';
import { ProductsView } from '@/features/products/views/product-views';
import type { SortOption } from '@/features/products/types';

export const dynamic = 'force-dynamic';

interface ProductsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

function parseListParam(
  single?: string | string[],
  plural?: string | string[]
): string[] {
  if (typeof plural === 'string' && plural.trim()) {
    return plural
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof single === 'string' && single.trim()) {
    return [single.trim()];
  }
  return [];
}

export default async function ProductPage({ searchParams }: ProductsPageProps) {
  const resolved = await searchParams;
  const search = typeof resolved.search === 'string' ? resolved.search : '';
  const initialCategories = parseListParam(resolved.category, resolved.categories);
  const initialSubcategories = parseListParam(resolved.subcategory, resolved.subcategories);
  const initialSeries = parseListParam(undefined, resolved.series);
  const initialBrands = parseListParam(resolved.brand, resolved.brands);
  const initialInStockOnly = resolved.inStock === 'true';
  const rawSort = typeof resolved.sort === 'string' ? resolved.sort : undefined;
  const initialSort: SortOption =
    rawSort === 'newest' || rawSort === 'name-asc' || rawSort === 'rating'
      ? rawSort
      : 'popular';

  const allResult = await fetchProducts();

  return (
    <ProductsView
      initialError={allResult.error ?? undefined}
      initialProducts={allResult.product}
      allProducts={allResult.product}
      initialSearch={search}
      initialCategories={initialCategories}
      initialSubcategories={initialSubcategories}
      initialSeries={initialSeries}
      initialBrands={initialBrands}
      initialInStockOnly={initialInStockOnly}
      initialSort={initialSort}
    />
  );
}
