import fs from 'fs';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  generateOfficialExcelTemplate,
  OFFICIAL_EXCEL_HEADERS,
} from '@/features/products/import/template';
import {
  evaluateParsedRows,
  MAX_EXCEL_FILE_BYTES,
  validateExcelFileMeta,
} from '@/lib/admin/import-batch.service';
import { isSafeExternalHttpUrl, normalizeSlug } from '@/lib/admin/url-safety';
import {
  computeNextRetryAt,
  extractCloudinaryPublicIdFromUrl,
  isOwnedCloudinaryAsset,
} from '@/lib/admin/cloudinary-cleanup.service';
import {
  claimFirstRunPasscode,
  createAdminSessionToken,
  updateAdminPasscode,
  verifyAdminPasscode,
  verifyAdminSessionToken,
} from '@/lib/auth/admin-auth';

describe('Official Excel Import Template', () => {
  it('generates a 3-sheet .xlsx workbook with exact official headers and valid categories', () => {
    const buffer = generateOfficialExcelTemplate(['Batteries', 'Inverters', 'Switches & Sockets']);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(500);

    const wb = XLSX.read(buffer, { type: 'buffer' });
    expect(wb.SheetNames).toEqual(['Products', 'Field Guide', 'Valid Categories']);

    const productsRows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets['Products'], {
      header: 1,
    });
    expect(productsRows[0]).toEqual([...OFFICIAL_EXCEL_HEADERS]);
    expect(productsRows.length).toBeGreaterThanOrEqual(2); // header + example rows

    const catRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets['Valid Categories']
    );
    expect(catRows.length).toBeGreaterThanOrEqual(3);
  });
});

describe('Excel File Meta & Row Validation', () => {
  it('rejects non-.xlsx, empty, and oversized files', () => {
    expect(validateExcelFileMeta('catalog.csv', 1024)).toMatch(/\.xlsx/i);
    expect(validateExcelFileMeta('catalog.xls', 1024)).toMatch(/\.xlsx/i);
    expect(validateExcelFileMeta('catalog.xlsx', 0)).toMatch(/empty/i);
    expect(validateExcelFileMeta('catalog.xlsx', MAX_EXCEL_FILE_BYTES + 1)).toMatch(/size limit/i);
    expect(validateExcelFileMeta('catalog.xlsx', 4096)).toBeNull();
  });

  it('validates clean rows, flags invalid rows, detects intra-file duplicates and live DB conflicts', () => {
    const existingLookup = {
      bySku: new Map([
        ['exist-001', { id: '11111111-1111-1111-1111-111111111111', name: 'Existing Battery' }],
      ]),
      bySlug: new Map([
        ['existing-slug-item', { id: '22222222-2222-2222-2222-222222222222', name: 'Slug Match' }],
      ]),
    };

    const rawRows: Record<string, unknown>[] = [
      {
        SKU: 'NEW-001',
        'Product Name': 'Felicity 12V 200Ah Gel Battery',
        Brand: 'Felicity',
        Category: 'Batteries',
        'Avg Price (₦)': 245000,
        'Min Price (₦)': 240000,
        'Max Price (₦)': 250000,
        'Stock Status': 'In Stock',
        'Image URLs': 'https://example.com/felicity-200ah.jpg',
      },
      {
        // Missing mandatory name & category
        SKU: 'BAD-001',
        'Product Name': '',
        Brand: 'Felicity',
        Category: '',
        'Avg Price (₦)': 10000,
      },
      {
        // Inverted min/max price + unsafe URL
        SKU: 'BAD-002',
        'Product Name': 'Bad Price Switch',
        Brand: 'Legrand',
        Category: 'Switches',
        'Avg Price (₦)': 5000,
        'Min Price (₦)': 9000,
        'Max Price (₦)': 4000,
        'Image URLs': 'http://127.0.0.1/internal.png',
      },
      {
        // Intra-file duplicate SKU #1
        SKU: 'DUP-001',
        'Product Name': 'Dup Item One',
        Brand: 'Schneider',
        Category: 'Batteries',
        'Avg Price (₦)': 15000,
      },
      {
        // Intra-file duplicate SKU #2
        SKU: 'dup-001',
        'Product Name': 'Dup Item Two',
        Brand: 'Schneider',
        Category: 'Batteries',
        'Avg Price (₦)': 16000,
      },
      {
        // Live DB SKU conflict
        SKU: 'EXIST-001',
        'Product Name': 'Existing Battery Updated',
        Brand: 'Luminous',
        Category: 'Batteries',
        'Avg Price (₦)': 280000,
      },
      {
        // Live DB slug conflict + unknown category warning
        SKU: 'NEW-SLUG-CONFLICT',
        'Slug (URL)': 'existing-slug-item',
        'Product Name': 'Slug Conflict Item',
        Brand: 'BrandX',
        Category: 'BrandNewCategory',
        'Avg Price (₦)': 12000,
      },
    ];

    const evaluated = evaluateParsedRows(rawRows, existingLookup, ['Batteries', 'Switches']);

    expect(evaluated[0].validationStatus).toBe('VALID');
    expect(evaluated[0].validationErrors).toEqual([]);

    expect(evaluated[1].validationStatus).toBe('INVALID');
    expect(evaluated[1].validationErrors.length).toBeGreaterThan(0);

    expect(evaluated[2].validationStatus).toBe('INVALID');
    expect(evaluated[2].validationErrors.some((e) => /min price/i.test(e))).toBe(true);
    expect(evaluated[2].validationErrors.some((e) => /unsafe|url/i.test(e))).toBe(true);

    expect(evaluated[3].validationStatus).toBe('INVALID');
    expect(evaluated[4].validationStatus).toBe('INVALID');
    expect(evaluated[3].validationErrors.some((e) => /duplicate sku/i.test(e))).toBe(true);

    expect(evaluated[5].validationStatus).toBe('CONFLICT');
    expect(evaluated[5].conflictType).toBe('EXISTING_SKU');
    expect(evaluated[5].existingProductId).toBe('11111111-1111-1111-1111-111111111111');

    expect(evaluated[6].validationStatus).toBe('CONFLICT');
    expect(evaluated[6].conflictType).toBe('EXISTING_SLUG');
    expect(evaluated[6].warnings.length).toBeGreaterThan(0);
  });
});

describe('URL Safety & Slug Normalization', () => {
  it('permits public http/https URLs and blocks loopback, private, metadata, and non-http schemes', () => {
    expect(isSafeExternalHttpUrl('https://res.cloudinary.com/demo/image/upload/sample.jpg')).toBe(true);
    expect(isSafeExternalHttpUrl('http://example.com/photo.png')).toBe(true);

    expect(isSafeExternalHttpUrl('http://localhost:3000/secret')).toBe(false);
    expect(isSafeExternalHttpUrl('http://127.0.0.1/admin')).toBe(false);
    expect(isSafeExternalHttpUrl('http://169.254.169.254/latest/meta-data/')).toBe(false);
    expect(isSafeExternalHttpUrl('http://10.0.0.1/internal')).toBe(false);
    expect(isSafeExternalHttpUrl('http://192.168.1.10/router')).toBe(false);
    expect(isSafeExternalHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalHttpUrl('data:image/png;base64,AAA')).toBe(false);
    expect(isSafeExternalHttpUrl('not-a-url')).toBe(false);
  });

  it('normalizes slugs cleanly', () => {
    expect(normalizeSlug('  Felicity 12V / 200Ah Gel! ')).toBe('felicity-12v-200ah-gel');
  });
});

describe('Cloudinary Asset Ownership & Retry Backoff', () => {
  it('accepts managed BatteryStore assets and rejects placeholders, external URLs, and foreign clouds', () => {
    expect(
      isOwnedCloudinaryAsset(
        'products/BAT-001/primary-123',
        'https://res.cloudinary.com/mycloud/image/upload/v1/products/BAT-001/primary-123.jpg',
        'mycloud'
      ).owned
    ).toBe(true);

    expect(isOwnedCloudinaryAsset('staging/BAT-20261204/item-1', undefined, 'mycloud').owned).toBe(
      true
    );

    expect(isOwnedCloudinaryAsset('img-placeholder-123').owned).toBe(false);
    expect(isOwnedCloudinaryAsset('model-abc').owned).toBe(false);
    expect(isOwnedCloudinaryAsset('fallback-battery').owned).toBe(false);
    expect(
      isOwnedCloudinaryAsset(
        'products/BAT-001/primary',
        'https://external-vendor.com/battery.jpg',
        'mycloud'
      ).owned
    ).toBe(false);
    expect(
      isOwnedCloudinaryAsset(
        'products/BAT-001/primary',
        'https://res.cloudinary.com/othercloud/image/upload/v1/products/BAT-001/primary.jpg',
        'mycloud'
      ).owned
    ).toBe(false);
    expect(isOwnedCloudinaryAsset('other-app/photo-1').owned).toBe(false);
  });

  it('extracts public_id from res.cloudinary.com URLs', () => {
    expect(
      extractCloudinaryPublicIdFromUrl(
        'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1700000000/products/SKU-1/primary.webp'
      )
    ).toBe('products/SKU-1/primary');
    expect(extractCloudinaryPublicIdFromUrl('https://example.com/a/b.jpg')).toBeNull();
  });

  it('computes capped exponential backoff for cleanup retries', () => {
    const base = new Date('2026-12-04T00:00:00.000Z');
    const r1 = computeNextRetryAt(1, base);
    const r3 = computeNextRetryAt(3, base);
    const r20 = computeNextRetryAt(20, base);

    expect(r1.getTime() - base.getTime()).toBe(2 * 60_000);
    expect(r3.getTime() - base.getTime()).toBe(8 * 60_000);
    expect(r20.getTime() - base.getTime()).toBe(24 * 60 * 60_000);
  });
});

describe('Admin Passcode Lifecycle', () => {
  const passcodeFile = path.join(process.cwd(), '.admin-passcode.json');
  let originalEnvPasscode: string | undefined;
  let originalFileContent: string | null = null;

  beforeAll(() => {
    originalEnvPasscode = process.env.ADMIN_PASSCODE;
    delete process.env.ADMIN_PASSCODE;
    if (fs.existsSync(passcodeFile)) {
      originalFileContent = fs.readFileSync(passcodeFile, 'utf8');
      fs.unlinkSync(passcodeFile);
    }
  });

  afterAll(() => {
    if (originalFileContent !== null) {
      fs.writeFileSync(passcodeFile, originalFileContent, 'utf8');
    } else if (fs.existsSync(passcodeFile)) {
      fs.unlinkSync(passcodeFile);
    }
    if (originalEnvPasscode !== undefined) {
      process.env.ADMIN_PASSCODE = originalEnvPasscode;
    }
  });

  it('claims initial passcode, verifies, issues session token, and rotates passcode', () => {
    const shortClaim = claimFirstRunPasscode('123');
    expect(shortClaim.ok).toBe(false);

    const claim = claimFirstRunPasscode('initial-secret-99');
    expect(claim.ok).toBe(true);
    expect(verifyAdminPasscode('initial-secret-99')).toBe(true);
    expect(verifyAdminPasscode('wrong-pass')).toBe(false);

    const token = createAdminSessionToken();
    expect(verifyAdminSessionToken(token)).toBe(true);
    expect(verifyAdminSessionToken('invalid.token')).toBe(false);

    const badRotate = updateAdminPasscode('wrong-current', 'new-secret-88');
    expect(badRotate.ok).toBe(false);

    const goodRotate = updateAdminPasscode('initial-secret-99', 'new-secret-88');
    expect(goodRotate.ok).toBe(true);
    expect(verifyAdminPasscode('initial-secret-99')).toBe(false);
    expect(verifyAdminPasscode('new-secret-88')).toBe(true);
  });
});
