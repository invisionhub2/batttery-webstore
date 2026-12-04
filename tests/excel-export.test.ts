import { describe, expect, it } from 'vitest';
import type { Product } from '../database/types';
import { exportProductsToBuffer, mapProductsToExcelRows } from '../features/products/export/exporter';
import { importProductsFromBuffer } from '../features/products/import/importer';

describe('Excel Catalogue Exportation', () => {
  const sampleProducts: Product[] = [
    {
      id: '00000000-0000-4000-8000-000000000101',
      sku: 'FEL-INV-5K',
      slug: 'felicity-5kva-hybrid-inverter',
      name: 'Felicity 5kVA Hybrid Inverter',
      brand: 'Felicity Solar',
      category: 'Inverters',
      subcategory: 'Hybrid Inverters',
      price: '750000',
      minPrice: '720000',
      maxPrice: '780000',
      pricePoints: '3',
      shortDescription: '48V 5kVA MPPT hybrid inverter for residential solar.',
      stockStatus: 'In Stock',
      images: JSON.stringify([
        'https://res.cloudinary.com/demo/image/upload/v1/felicity-5kva.jpg',
      ]),
    },
    {
      id: '00000000-0000-4000-8000-000000000102',
      sku: 'LUM-BAT-220',
      slug: 'luminous-220ah-tubular-battery',
      name: 'Luminous 220Ah Tubular Battery',
      brand: 'Luminous',
      category: 'Batteries',
      subcategory: 'Tubular Batteries',
      price: '315000',
      minPrice: '310000',
      maxPrice: '325000',
      pricePoints: '1',
      shortDescription: 'Deep cycle 12V 220Ah tubular inverter battery.',
      stockStatus: 'Out of Stock',
      images: '[]',
    },
  ];

  it('maps database product records to ExcelProduct spreadsheet columns', () => {
    const rows = mapProductsToExcelRows(sampleProducts);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      SKU: 'FEL-INV-5K',
      'Slug (URL)': 'felicity-5kva-hybrid-inverter',
      'Product Name': 'Felicity 5kVA Hybrid Inverter',
      Brand: 'Felicity Solar',
      Category: 'Inverters',
      'Avg Price (₦)': 750000,
      'Stock Status': 'In Stock',
      'Image URLs': 'https://res.cloudinary.com/demo/image/upload/v1/felicity-5kva.jpg',
    });
    expect(rows[1]['Stock Status']).toBe('Out of Stock');
    expect(rows[1]['Image URLs']).toBe('');
  });

  it('produces a valid .xlsx buffer that round-trips cleanly through the Excel importer', () => {
    const buffer = exportProductsToBuffer(sampleProducts);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.byteLength).toBeGreaterThan(100);

    const parsedBack = importProductsFromBuffer(buffer);
    expect(parsedBack.summary.validRows).toBe(2);
    expect(parsedBack.summary.invalidRows).toBe(0);
    expect(parsedBack.validProducts[0].sku).toBe('FEL-INV-5K');
    expect(parsedBack.validProducts[0].price).toBe(750000);
    expect(parsedBack.validProducts[0].images).toEqual([
      'https://res.cloudinary.com/demo/image/upload/v1/felicity-5kva.jpg',
    ]);
    expect(parsedBack.validProducts[1].stockStatus).toBe('Out of Stock');
  });
});
