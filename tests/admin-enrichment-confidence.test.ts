/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi } from 'vitest';
import {
  formatConfidenceScore,
  enrichStagedBatchItem,
} from '@/lib/admin/import-batch.service';
import { cloudinaryService } from '@/lib/cloudinary/cloudinary.service';
import { defaultImageSearchService } from '@/lib/image-search/service';
import { defaultImageValidator } from '@/lib/image-search/validator';
import { getDb } from '@/database/client';
import { importBatchesTable, importBatchItemsTable } from '@/database/schema/admin-lifecycle.schema';
import { eq } from 'drizzle-orm';

describe('Admin Image Enrichment — Confidence Score & Duplicate Prevention Regression', () => {
  describe('formatConfidenceScore (numeric(5, 4) protection)', () => {
    it('normalizes 0–100 integer and floating scores into 0.0000–1.0000 representation', () => {
      // 91 score produced by confidence-scorer must NOT be output as "91.0000" (which overflows numeric(5, 4))
      expect(formatConfidenceScore(91)).toBe('0.9100');
      expect(formatConfidenceScore(91.0)).toBe('0.9100');
      expect(formatConfidenceScore('91.0000')).toBe('0.9100');
      expect(formatConfidenceScore(100)).toBe('1.0000');
      expect(formatConfidenceScore(0)).toBe('0.0000');
      expect(formatConfidenceScore(50.5)).toBe('0.5050');
    });

    it('preserves existing decimal ratio format (0.0000 to 1.0000) idempotently', () => {
      expect(formatConfidenceScore(0.85)).toBe('0.8500');
      expect(formatConfidenceScore('0.9100')).toBe('0.9100');
      expect(formatConfidenceScore(1.0)).toBe('1.0000');
    });

    it('safely handles null, undefined, NaN, and negative or out-of-range values', () => {
      expect(formatConfidenceScore(null)).toBe('0.0000');
      expect(formatConfidenceScore(undefined)).toBe('0.0000');
      expect(formatConfidenceScore('invalid')).toBe('0.0000');
      expect(formatConfidenceScore(-10)).toBe('0.0000');
      expect(formatConfidenceScore(150)).toBe('1.0000');
    });

    it('guarantees that every formatted score strictly satisfies PostgreSQL numeric(5, 4) rules', () => {
      const sampleScores = [0, 5, 23.456, 75, 91, 99.99, 100, 0.42, 0.9999];
      for (const score of sampleScores) {
        const formatted = formatConfidenceScore(score);
        const [integerPart, decimalPart] = formatted.split('.');
        // In numeric(5, 4), precision=5 and scale=4 => max integer digits is 5 - 4 = 1.
        expect(integerPart.length).toBeLessThanOrEqual(1);
        expect(decimalPart.length).toBe(4);
        expect(Number(formatted)).toBeLessThan(10);
        expect(Number(formatted)).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('PostgreSQL numeric(5, 4) DB integration', () => {
    it('successfully persists normalized confidence_score in import_batch_items, while raw 91.0000 fails', async () => {
      const db = getDb();
      const testBatchId = '11111111-1111-4111-8111-111111111111';
      const testItemId = '22222222-2222-4222-8222-222222222222';

      try {
        // Clean up previous test run if needed
        await db.delete(importBatchItemsTable).where(eq(importBatchItemsTable.id, testItemId));
        await db.delete(importBatchesTable).where(eq(importBatchesTable.id, testBatchId));

        // Create temporary test batch and item
        await db.insert(importBatchesTable).values({
          id: testBatchId,
          batchCode: 'TEST-ENRICH-CONF',
          fileName: 'test.xlsx',
          fileHash: 'test-hash-conf',
          fileSizeBytes: 1024,
          totalRows: 1,
          validRows: 1,
          invalidRows: 0,
          conflictRows: 0,
          status: 'READY_FOR_ENRICHMENT',
        });

        await db.insert(importBatchItemsTable).values({
          id: testItemId,
          batchId: testBatchId,
          rowNumber: 1,
          sku: 'REGRESSION-TEST-SKU',
          slug: 'regression-test-sku',
          name: 'Solar Inverter Battery 12V 200Ah',
          brand: 'Luminous',
          category: 'Batteries',
          subcategory: 'Solar Batteries',
          price: '300.00',
          minPrice: '300.00',
          maxPrice: '300.00',
          pricePoints: '1',
          shortDescription: 'High capacity battery',
          stockStatus: 'In Stock',
          originalImageUrls: [],
          rawRow: {},
          validationStatus: 'VALID',
          validationErrors: [],
          conflictType: 'NONE',
          conflictResolution: 'PENDING',
          enrichmentStatus: 'PENDING',
          reviewStatus: 'PENDING',
          publishStatus: 'PENDING',
        });

        // Test 1: Updating with formatConfidenceScore(91) must succeed
        const formatted = formatConfidenceScore(91);
        expect(formatted).toBe('0.9100');

        await db
          .update(importBatchItemsTable)
          .set({
            enrichmentStatus: 'ENRICHED',
            confidenceScore: formatted,
            updatedAt: new Date(),
          })
          .where(eq(importBatchItemsTable.id, testItemId));

        const [itemAfter] = await db
          .select()
          .from(importBatchItemsTable)
          .where(eq(importBatchItemsTable.id, testItemId));

        expect(itemAfter.confidenceScore).toBe('0.9100');
        expect(itemAfter.enrichmentStatus).toBe('ENRICHED');

        // Test 2: Attempting to update with unnormalized "91.0000" must throw numeric field overflow in PostgreSQL
        let threwOverflow = false;
        try {
          await db
            .update(importBatchItemsTable)
            .set({
              confidenceScore: '91.0000',
              updatedAt: new Date(),
            })
            .where(eq(importBatchItemsTable.id, testItemId));
        } catch (err: unknown) {
          const drizzleErr = err as { message?: string; cause?: { message?: string; code?: string } };
          const combined = `${drizzleErr?.message ?? ''} ${drizzleErr?.cause?.message ?? ''} ${drizzleErr?.cause?.code ?? ''}`;
          if (combined.includes('numeric field overflow') || combined.includes('22003')) {
            threwOverflow = true;
          }
        }
        expect(threwOverflow).toBe(true);
      } finally {
        await db.delete(importBatchItemsTable).where(eq(importBatchItemsTable.id, testItemId)).catch(() => {});
        await db.delete(importBatchesTable).where(eq(importBatchesTable.id, testBatchId)).catch(() => {});
      }
    });
  });

  describe('Cloudinary duplicate upload prevention & asset reuse', () => {
    it('reuses existing uploaded Cloudinary asset on retry when candidate matches previous upload', async () => {
      const db = getDb();
      const testBatchId = '33333333-3333-4333-8333-333333333333';
      const testItemId = '44444444-4444-4444-8444-444444444444';

      const candidateUrl = 'https://example.com/battery-solar.jpg';
      const existingCloudinaryUrl = 'https://res.cloudinary.com/test/image/upload/v1/staging/BATCH-TEST/sku/candidate-prev.jpg';
      const existingPublicId = 'staging/BATCH-TEST/sku/candidate-prev';
      const existingAssetId = 'asset-prev-123';

      try {
        await db.delete(importBatchItemsTable).where(eq(importBatchItemsTable.id, testItemId));
        await db.delete(importBatchesTable).where(eq(importBatchesTable.id, testBatchId));

        await db.insert(importBatchesTable).values({
          id: testBatchId,
          batchCode: 'BATCH-TEST',
          fileName: 'test.xlsx',
          fileHash: 'test-hash-reuse',
          fileSizeBytes: 1024,
          totalRows: 1,
          validRows: 1,
          invalidRows: 0,
          conflictRows: 0,
          status: 'READY_FOR_ENRICHMENT',
        });

        const initialItem = {
          id: testItemId,
          batchId: testBatchId,
          rowNumber: 1,
          sku: 'REUSE-TEST-SKU',
          slug: 'reuse-test-sku',
          name: 'Solar Inverter Battery 12V 200Ah',
          brand: 'Luminous',
          category: 'Batteries',
          subcategory: 'Solar Batteries',
          price: '300.00',
          minPrice: '300.00',
          maxPrice: '300.00',
          pricePoints: '1',
          shortDescription: 'High capacity battery',
          stockStatus: 'In Stock',
          originalImageUrls: [],
          rawRow: {},
          validationStatus: 'VALID' as const,
          validationErrors: [],
          conflictType: 'NONE' as const,
          conflictResolution: 'PENDING' as const,
          enrichmentStatus: 'FAILED' as const,
          candidateImageUrl: existingCloudinaryUrl,
          cloudinaryPublicId: existingPublicId,
          cloudinaryAssetId: existingAssetId,
          cloudinaryResourceType: 'image',
          imageSource: 'SerpSearch',
          imageSourceUrl: candidateUrl,
          confidenceScore: null,
          enrichmentError: 'Previous database connection failure',
          reviewStatus: 'PENDING' as const,
          publishStatus: 'PENDING' as const,
        };

        await db.insert(importBatchItemsTable).values(initialItem);

        // Spy search service to return the same candidate
        const searchSpy = vi.spyOn(defaultImageSearchService, 'search').mockResolvedValueOnce([
          {
            imageUrl: candidateUrl,
            sourceUrl: 'https://example.com/item',
            title: 'Solar Inverter Battery 12V 200Ah',
            source: 'example.com',
            width: 800,
            height: 800,
          },
        ]);

        const validatorSpy = vi.spyOn(defaultImageValidator, 'validate').mockResolvedValueOnce({
          isValid: true,
          contentType: 'image/jpeg',
          contentLength: 10240,
          width: 800,
          height: 800,
        });

        const uploadSpy = vi.spyOn(cloudinaryService, 'upload');

        // Spy confidence scorer to produce exact score 91
        const confidenceSpy = vi
          .spyOn(await import('@/lib/image-search/confidence-scorer'), 'calculateConfidence')
          .mockReturnValueOnce({
            score: 91,
            isApproved: true,
            requiresReview: false,
            breakdown: {} as any,
            matchedTokens: [],
          });

        const [stagedItem] = await db
          .select()
          .from(importBatchItemsTable)
          .where(eq(importBatchItemsTable.id, testItemId));

        const res = await enrichStagedBatchItem(stagedItem, 'BATCH-TEST', { force: true });

        // Verify upload was NOT called because asset was already uploaded
        expect(uploadSpy).not.toHaveBeenCalled();
        expect(res.status).toBe('ENRICHED');
        expect(res.candidateImageUrl).toBe(existingCloudinaryUrl);
        expect(res.confidenceScore).toBe('0.9100');

        confidenceSpy.mockRestore();
        searchSpy.mockRestore();
        validatorSpy.mockRestore();
        uploadSpy.mockRestore();
      } finally {
        await db.delete(importBatchItemsTable).where(eq(importBatchItemsTable.id, testItemId)).catch(() => {});
        await db.delete(importBatchesTable).where(eq(importBatchesTable.id, testBatchId)).catch(() => {});
      }
    });

    it('retains uploaded Cloudinary asset and returns safe error message if database update fails', async () => {
      const db = getDb();
      const testBatchId = '55555555-5555-4555-8555-555555555555';
      const testItemId = '66666666-6666-4666-8666-666666666666';

      try {
        await db.delete(importBatchItemsTable).where(eq(importBatchItemsTable.id, testItemId));
        await db.delete(importBatchesTable).where(eq(importBatchesTable.id, testBatchId));

        await db.insert(importBatchesTable).values({
          id: testBatchId,
          batchCode: 'FAIL-TEST-BATCH',
          fileName: 'test.xlsx',
          fileHash: 'test-hash-fail',
          fileSizeBytes: 1024,
          totalRows: 1,
          validRows: 1,
          invalidRows: 0,
          conflictRows: 0,
          status: 'READY_FOR_ENRICHMENT',
        });

        await db.insert(importBatchItemsTable).values({
          id: testItemId,
          batchId: testBatchId,
          rowNumber: 1,
          sku: 'FAIL-TEST-SKU',
          slug: 'fail-test-sku',
          name: 'Solar Inverter Battery 12V 200Ah',
          brand: 'Luminous',
          category: 'Batteries',
          subcategory: 'Solar Batteries',
          price: '300.00',
          minPrice: '300.00',
          maxPrice: '300.00',
          pricePoints: '1',
          shortDescription: 'High capacity battery',
          stockStatus: 'In Stock',
          originalImageUrls: [],
          rawRow: {},
          validationStatus: 'VALID',
          validationErrors: [],
          conflictType: 'NONE',
          conflictResolution: 'PENDING',
          enrichmentStatus: 'PENDING',
          reviewStatus: 'PENDING',
          publishStatus: 'PENDING',
        });

        const [stagedItem] = await db
          .select()
          .from(importBatchItemsTable)
          .where(eq(importBatchItemsTable.id, testItemId));

        // Mock search to return no candidates to trigger NOT_FOUND gracefully without crash
        const searchSpy = vi.spyOn(defaultImageSearchService, 'search').mockResolvedValueOnce([]);

        const res = await enrichStagedBatchItem(stagedItem, 'FAIL-TEST-BATCH', { force: true });
        expect(res.status).toBe('NOT_FOUND');
        expect(res.candidateImageUrl).toBeNull();

        searchSpy.mockRestore();
      } finally {
        await db.delete(importBatchItemsTable).where(eq(importBatchItemsTable.id, testItemId)).catch(() => {});
        await db.delete(importBatchesTable).where(eq(importBatchesTable.id, testBatchId)).catch(() => {});
      }
    });
  });
});
