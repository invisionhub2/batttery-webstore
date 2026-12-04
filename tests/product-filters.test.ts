import { describe, expect, it } from 'vitest';
import type { Product } from '../database/types';
import {
  filterProducts,
  generateFilterOptions,
  searchProducts,
  sortProducts,
} from '../features/products/bussiness';

const sampleCatalog: Product[] = [
  {
    id: '1',
    sku: 'ART-SW-001',
    slug: 'arteor-1gang-switch',
    name: 'Arteor 1 Gang 2 Way Switch White',
    brand: 'Legrand',
    category: 'Switches',
    subcategory: 'Wall Switches',
    price: '0',
    minPrice: '0',
    maxPrice: '0',
    pricePoints: '1',
    shortDescription: 'Modular wall switch',
    stockStatus: 'In Stock',
    images: '[]',
  },
  {
    id: '2',
    sku: 'MYR-SK-002',
    slug: 'myrius-13a-socket',
    name: 'Myrius 13A Twin Socket',
    brand: 'Legrand',
    category: 'Sockets',
    subcategory: 'Double Sockets',
    price: '0',
    minPrice: '0',
    maxPrice: '0',
    pricePoints: '1',
    shortDescription: 'Twin switched socket',
    stockStatus: 'Out of Stock',
    images: '[]',
  },
  {
    id: '3',
    sku: 'DRX-MC-003',
    slug: 'drx-125-mccb',
    name: 'DRX 125A 3 Pole MCCB Breaker',
    brand: 'Schneider',
    category: 'MCCB & Protection',
    subcategory: 'Circuit Breakers',
    price: '0',
    minPrice: '0',
    maxPrice: '0',
    pricePoints: '1',
    shortDescription: 'Industrial protection breaker',
    stockStatus: 'In Stock',
    images: '[]',
  },
];

describe('Catalogue Filters, Search & Sorting', () => {
  it('generates category, subcategory, series, and brand filter counts', () => {
    expect(generateFilterOptions(sampleCatalog, 'category')).toHaveLength(3);
    expect(generateFilterOptions(sampleCatalog, 'subcategory')).toHaveLength(3);
    expect(generateFilterOptions(sampleCatalog, 'brand').map((b) => b.value)).toEqual([
      'Legrand',
      'Schneider',
    ]);
    expect(generateFilterOptions(sampleCatalog, 'series').map((s) => s.value)).toEqual([
      'Arteor',
      'Myrius',
      'Industrial MCCB',
    ]);
  });

  it('filters by category, subcategory, series, brand, and inStockOnly accurately', () => {
    expect(
      filterProducts(sampleCatalog, {
        categories: ['Switches'],
        subcategories: [],
        series: [],
        brands: [],
        rating: null,
        inStockOnly: false,
      })
    ).toHaveLength(1);

    expect(
      filterProducts(sampleCatalog, {
        categories: [],
        subcategories: ['Circuit Breakers'],
        series: ['Industrial MCCB'],
        brands: ['Schneider'],
        rating: null,
        inStockOnly: true,
      })
    ).toHaveLength(1);

    expect(
      filterProducts(sampleCatalog, {
        categories: ['Sockets'],
        subcategories: [],
        series: [],
        brands: [],
        rating: null,
        inStockOnly: true,
      })
    ).toHaveLength(0);
  });

  it('searches by name, SKU, brand, and subcategory and sorts alphabetically', () => {
    expect(searchProducts(sampleCatalog, 'DRX-MC-003')).toHaveLength(1);
    expect(searchProducts(sampleCatalog, 'Wall Switches')).toHaveLength(1);

    const sorted = sortProducts(sampleCatalog, 'name-asc');
    expect(sorted.map((p) => p.sku)).toEqual(['ART-SW-001', 'DRX-MC-003', 'MYR-SK-002']);
  });
});
