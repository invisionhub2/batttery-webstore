import { Product } from '@/database/types';

export function searchProducts(products: Product[], search: string) {
  if (!search.trim()) return products;

  const query = search.trim().toLowerCase();

  return products.filter(
    (product) =>
      product.name?.toLowerCase().includes(query) ||
      product.sku?.toLowerCase().includes(query) ||
      product.category?.toLowerCase().includes(query) ||
      product.subcategory?.toLowerCase().includes(query) ||
      product.brand?.toLowerCase().includes(query) ||
      product.shortDescription?.toLowerCase().includes(query)
  );
}
