import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  boolean,
  decimal,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { productTable } from './product.schema';

export const importBatchStatusEnum = pgEnum('import_batch_status', [
  'UPLOADING',
  'VALIDATING',
  'VALIDATION_FAILED',
  'READY_FOR_ENRICHMENT',
  'ENRICHING_IMAGES',
  'AWAITING_IMAGE_REVIEW',
  'AWAITING_PUBLICATION',
  'PUBLISHING',
  'PUBLISHED',
  'FAILED',
  'CANCELLED',
]);

export const batchItemValidationStatusEnum = pgEnum('batch_item_validation_status', [
  'VALID',
  'INVALID',
  'CONFLICT',
]);

export const batchItemConflictTypeEnum = pgEnum('batch_item_conflict_type', [
  'NONE',
  'EXISTING_SKU',
  'EXISTING_SLUG',
]);

export const batchItemConflictResolutionEnum = pgEnum('batch_item_conflict_resolution', [
  'PENDING',
  'SKIP',
  'UPDATE',
]);

export const batchItemEnrichmentStatusEnum = pgEnum('batch_item_enrichment_status', [
  'PENDING',
  'ENRICHING',
  'ENRICHED',
  'MANUAL',
  'NOT_FOUND',
  'FAILED',
  'SKIPPED',
]);

export const batchItemReviewStatusEnum = pgEnum('batch_item_review_status', [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'MANUAL_CORRECTION',
]);

export const batchItemPublishStatusEnum = pgEnum('batch_item_publish_status', [
  'PENDING',
  'PUBLISHED',
  'UPDATED',
  'SKIPPED',
  'FAILED',
]);

export const imageReviewActionEnum = pgEnum('image_review_action', [
  'APPROVE',
  'REJECT',
  'REPLACE',
  'RETRY_ENRICHMENT',
  'MANUAL_CORRECTION',
]);

export const assetCleanupStatusEnum = pgEnum('asset_cleanup_status', [
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'SKIPPED_SHARED',
  'SKIPPED_UNOWNED',
  'FAILED',
]);

export const assetCleanupReasonEnum = pgEnum('asset_cleanup_reason', [
  'PRODUCT_DELETED',
  'IMAGE_REPLACED',
  'STAGING_CANCELLED',
  'IMAGE_REJECTED',
]);

export const importBatchesTable = pgTable(
  'import_batches',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    batchCode: text('batch_code').notNull(),
    fileName: text('file_name').notNull(),
    fileHash: text('file_hash').notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    status: importBatchStatusEnum('status').notNull().default('VALIDATING'),
    totalRows: integer('total_rows').notNull().default(0),
    validRows: integer('valid_rows').notNull().default(0),
    invalidRows: integer('invalid_rows').notNull().default(0),
    conflictRows: integer('conflict_rows').notNull().default(0),
    enrichedRows: integer('enriched_rows').notNull().default(0),
    approvedRows: integer('approved_rows').notNull().default(0),
    rejectedRows: integer('rejected_rows').notNull().default(0),
    publishedRows: integer('published_rows').notNull().default(0),
    updatedRows: integer('updated_rows').notNull().default(0),
    skippedRows: integer('skipped_rows').notNull().default(0),
    failedRows: integer('failed_rows').notNull().default(0),
    errorSummary: text('error_summary'),
    notes: text('notes'),
    createdBy: text('created_by').notNull().default('admin'),
    publishedAt: timestamp('published_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    batchCodeUnique: uniqueIndex('import_batches_batch_code_uidx').on(table.batchCode),
    statusIdx: index('import_batches_status_idx').on(table.status),
    fileHashIdx: index('import_batches_file_hash_idx').on(table.fileHash),
    createdAtIdx: index('import_batches_created_at_idx').on(table.createdAt),
  })
);

export const importBatchItemsTable = pgTable(
  'import_batch_items',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => importBatchesTable.id, { onDelete: 'cascade' }),
    rowNumber: integer('row_number').notNull(),
    sku: text('sku').notNull().default(''),
    slug: text('slug').notNull().default(''),
    name: text('name').notNull().default(''),
    brand: text('brand').notNull().default(''),
    category: text('category').notNull().default(''),
    subcategory: text('subcategory').notNull().default(''),
    price: decimal('price').notNull().default('0'),
    minPrice: decimal('min_price').notNull().default('0'),
    maxPrice: decimal('max_price').notNull().default('0'),
    pricePoints: decimal('price_points').notNull().default('1'),
    shortDescription: text('short_description').notNull().default(''),
    stockStatus: text('stock_status').notNull().default('In Stock'),
    originalImageUrls: jsonb('original_image_urls').$type<string[]>().notNull().default([]),
    rawRow: jsonb('raw_row').$type<Record<string, unknown>>().notNull().default({}),

    validationStatus: batchItemValidationStatusEnum('validation_status')
      .notNull()
      .default('VALID'),
    validationErrors: jsonb('validation_errors').$type<string[]>().notNull().default([]),

    conflictType: batchItemConflictTypeEnum('conflict_type').notNull().default('NONE'),
    conflictResolution: batchItemConflictResolutionEnum('conflict_resolution')
      .notNull()
      .default('PENDING'),
    existingProductId: uuid('existing_product_id').references(() => productTable.id, {
      onDelete: 'set null',
    }),

    enrichmentStatus: batchItemEnrichmentStatusEnum('enrichment_status')
      .notNull()
      .default('PENDING'),
    candidateImageUrl: text('candidate_image_url'),
    cloudinaryPublicId: text('cloudinary_public_id'),
    cloudinaryAssetId: text('cloudinary_asset_id'),
    cloudinaryResourceType: text('cloudinary_resource_type').default('image'),
    imageSource: text('image_source'),
    imageSourceUrl: text('image_source_url'),
    confidenceScore: decimal('confidence_score', { precision: 5, scale: 4 }),
    enrichmentError: text('enrichment_error'),

    reviewStatus: batchItemReviewStatusEnum('review_status').notNull().default('PENDING'),
    reviewNote: text('review_note'),
    reviewedAt: timestamp('reviewed_at'),

    publishStatus: batchItemPublishStatusEnum('publish_status').notNull().default('PENDING'),
    publishedProductId: uuid('published_product_id').references(() => productTable.id, {
      onDelete: 'set null',
    }),
    publishError: text('publish_error'),
    publishedAt: timestamp('published_at'),

    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    batchRowIdx: index('import_batch_items_batch_row_idx').on(table.batchId, table.rowNumber),
    batchReviewIdx: index('import_batch_items_batch_review_idx').on(
      table.batchId,
      table.reviewStatus
    ),
    skuIdx: index('import_batch_items_sku_idx').on(table.sku),
  })
);

export const imageReviewsTable = pgTable(
  'image_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => importBatchesTable.id, { onDelete: 'cascade' }),
    batchItemId: uuid('batch_item_id')
      .notNull()
      .references(() => importBatchItemsTable.id, { onDelete: 'cascade' }),
    action: imageReviewActionEnum('action').notNull(),
    previousImageUrl: text('previous_image_url'),
    newImageUrl: text('new_image_url'),
    note: text('note'),
    actor: text('actor').notNull().default('admin'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    itemIdx: index('image_reviews_item_idx').on(table.batchItemId),
    batchIdx: index('image_reviews_batch_idx').on(table.batchId),
  })
);

export const assetCleanupJobsTable = pgTable(
  'asset_cleanup_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    cloudinaryPublicId: text('cloudinary_public_id').notNull(),
    cloudinaryAssetId: text('cloudinary_asset_id'),
    resourceType: text('resource_type').notNull().default('image'),
    secureUrl: text('secure_url'),
    reason: assetCleanupReasonEnum('reason').notNull(),
    sourceProductId: text('source_product_id'),
    sourceProductSku: text('source_product_sku'),
    status: assetCleanupStatusEnum('status').notNull().default('PENDING'),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    nextRetryAt: timestamp('next_retry_at').defaultNow().notNull(),
    lastError: text('last_error'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    statusRetryIdx: index('asset_cleanup_jobs_status_retry_idx').on(
      table.status,
      table.nextRetryAt
    ),
    publicIdIdx: index('asset_cleanup_jobs_public_id_idx').on(table.cloudinaryPublicId),
  })
);

export const categoriesTable = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => ({
    nameUnique: uniqueIndex('categories_name_uidx').on(table.name),
    slugUnique: uniqueIndex('categories_slug_uidx').on(table.slug),
  })
);

export const adminAuditLogsTable = pgTable(
  'admin_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    summary: text('summary').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    actor: text('actor').notNull().default('admin'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    entityIdx: index('admin_audit_logs_entity_idx').on(table.entityType, table.entityId),
    actionIdx: index('admin_audit_logs_action_idx').on(table.action),
    createdAtIdx: index('admin_audit_logs_created_at_idx').on(table.createdAt),
  })
);
