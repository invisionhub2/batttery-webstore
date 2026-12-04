import { InferInsertModel, InferSelectModel } from 'drizzle-orm';

import {
  productImageTable,
  productTable,
  orderTable,
  paymentTable,
  paymentEventTable,
  importBatchesTable,
  importBatchItemsTable,
  imageReviewsTable,
  assetCleanupJobsTable,
  categoriesTable,
  adminAuditLogsTable,
} from './schema/index';

export type Product = InferSelectModel<typeof productTable>;
export type NewProduct = InferInsertModel<typeof productTable>;

export type Order = InferSelectModel<typeof orderTable>;
export type NewOrder = InferInsertModel<typeof orderTable>;

export type Payment = InferSelectModel<typeof paymentTable>;
export type NewPayment = InferInsertModel<typeof paymentTable>;

export type PaymentEvent = InferSelectModel<typeof paymentEventTable>;
export type NewPaymentEvent = InferInsertModel<typeof paymentEventTable>;

export type ProductImage = InferSelectModel<typeof productImageTable>;
export type NewProductImage = InferInsertModel<typeof productImageTable>;

export type ImportBatch = InferSelectModel<typeof importBatchesTable>;
export type NewImportBatch = InferInsertModel<typeof importBatchesTable>;

export type ImportBatchItem = InferSelectModel<typeof importBatchItemsTable>;
export type NewImportBatchItem = InferInsertModel<typeof importBatchItemsTable>;

export type ImageReview = InferSelectModel<typeof imageReviewsTable>;
export type NewImageReview = InferInsertModel<typeof imageReviewsTable>;

export type AssetCleanupJob = InferSelectModel<typeof assetCleanupJobsTable>;
export type NewAssetCleanupJob = InferInsertModel<typeof assetCleanupJobsTable>;

export type CategoryRecord = InferSelectModel<typeof categoriesTable>;
export type NewCategoryRecord = InferInsertModel<typeof categoriesTable>;

export type AdminAuditLog = InferSelectModel<typeof adminAuditLogsTable>;
export type NewAdminAuditLog = InferInsertModel<typeof adminAuditLogsTable>;
