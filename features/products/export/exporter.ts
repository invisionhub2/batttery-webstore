import * as XLSX from 'xlsx';
import type { Product } from '@/database/types';
import type { ExcelProduct } from '../types/excel-product.type';

function parseImagesColumn(images: string | null | undefined): string {
  if (!images) return '';
  const trimmed = images.trim();
  if (!trimmed || trimmed === '[]') return '';

  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => String(item ?? '').trim())
        .filter(Boolean)
        .join(', ');
    }
  } catch {
    // Preserve comma/newline separated values if already flat string
  }

  return trimmed;
}

function toSafeNumber(value: string | null | undefined, fallback = 0): number {
  if (!value) return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function mapProductsToExcelRows(products: Product[]): ExcelProduct[] {
  return products.map((product) => ({
    SKU: product.sku ?? '',
    'Slug (URL)': product.slug ?? '',
    'Product Name': product.name ?? '',
    Brand: product.brand ?? '',
    Category: product.category ?? '',
    Subcategory: product.subcategory ?? '',
    'Avg Price (₦)': toSafeNumber(product.price, 0),
    'Min Price (₦)': toSafeNumber(product.minPrice ?? product.price, 0),
    'Max Price (₦)': toSafeNumber(product.maxPrice ?? product.price, 0),
    'Price Points': toSafeNumber(product.pricePoints, 1) || 1,
    'Short Description': product.shortDescription ?? '',
    'Stock Status': product.stockStatus === 'Out of Stock' ? 'Out of Stock' : 'In Stock',
    'Image URLs': parseImagesColumn(product.images),
  }));
}

export function exportProductsToBuffer(products: Product[]): Buffer {
  const rows = mapProductsToExcelRows(products);
  const worksheet = XLSX.utils.json_to_sheet(rows, {
    header: [
      'SKU',
      'Slug (URL)',
      'Product Name',
      'Brand',
      'Category',
      'Subcategory',
      'Avg Price (₦)',
      'Min Price (₦)',
      'Max Price (₦)',
      'Price Points',
      'Short Description',
      'Stock Status',
      'Image URLs',
    ],
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
