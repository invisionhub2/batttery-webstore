export type AdminTab =
  | 'overview'
  | 'products'
  | 'import'
  | 'review'
  | 'history'
  | 'categories'
  | 'security'
  | 'audit';

export type AdminAuthMode = 'env' | 'claimed' | 'claim_required';

export interface OverviewData {
  products: {
    total: number;
    active: number;
    archived: number;
    inStock: number;
    outOfStock: number;
    withImages: number;
    missingImages: number;
  };
  categories: {
    total: number;
    active: number;
  };
  batches: {
    total: number;
    active: number;
    published: number;
    awaitingReview: number;
    awaitingPublish: number;
  };
  reviews: {
    pending: number;
    manualCorrection: number;
  };
  cleanup: {
    pending: number;
    failed: number;
    completed: number;
    skippedShared: number;
  };
  recentBatches: ImportBatchRow[];
  recentLogs: AuditLogRow[];
}

export interface AdminProductRow {
  id: string;
  sku: string | null;
  slug: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  subcategory: string | null;
  price: string | number | null;
  minPrice: string | number | null;
  maxPrice: string | number | null;
  pricePoints: string | number | null;
  shortDescription: string | null;
  stockStatus: string | null;
  images: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  hasPrimaryImageRecord?: boolean;
  imageCount?: number;
}

export interface ProductImageRecord {
  id: string;
  productId: string;
  cloudinaryPublicId: string;
  cloudinaryAssetId?: string | null;
  resourceType?: string;
  cloudinaryUrl: string;
  sourceUrl: string | null;
  source: string | null;
  confidenceScore: string | null;
  status: string;
  altText: string | null;
  sortOrder: number;
  isPrimary: boolean;
  createdAt: string;
}

export type ImportBatchStatus =
  | 'UPLOADING'
  | 'VALIDATING'
  | 'VALIDATION_FAILED'
  | 'READY_FOR_ENRICHMENT'
  | 'ENRICHING_IMAGES'
  | 'AWAITING_IMAGE_REVIEW'
  | 'AWAITING_PUBLICATION'
  | 'PUBLISHING'
  | 'PUBLISHED'
  | 'FAILED'
  | 'CANCELLED';

export interface ImportBatchRow {
  id: string;
  batchCode: string;
  fileName: string;
  fileHash: string;
  fileSizeBytes: number;
  status: ImportBatchStatus;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  conflictRows: number;
  enrichedRows: number;
  approvedRows: number;
  rejectedRows: number;
  publishedRows: number;
  updatedRows: number;
  skippedRows: number;
  failedRows: number;
  errorSummary: string | null;
  notes: string | null;
  createdBy: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ImportBatchItemRow {
  id: string;
  batchId: string;
  rowNumber: number;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  price: string;
  minPrice: string;
  maxPrice: string;
  pricePoints: string;
  shortDescription: string;
  stockStatus: string;
  originalImageUrls: string[];
  validationStatus: 'VALID' | 'INVALID' | 'CONFLICT';
  validationErrors: string[];
  conflictType: 'NONE' | 'EXISTING_SKU' | 'EXISTING_SLUG';
  conflictResolution: 'PENDING' | 'SKIP' | 'UPDATE';
  existingProductId: string | null;
  enrichmentStatus:
    | 'PENDING'
    | 'ENRICHING'
    | 'ENRICHED'
    | 'MANUAL'
    | 'NOT_FOUND'
    | 'FAILED'
    | 'SKIPPED';
  candidateImageUrl: string | null;
  cloudinaryPublicId: string | null;
  cloudinaryAssetId: string | null;
  cloudinaryResourceType: string | null;
  imageSource: string | null;
  imageSourceUrl: string | null;
  confidenceScore: string | null;
  enrichmentError: string | null;
  reviewStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'MANUAL_CORRECTION';
  reviewNote: string | null;
  reviewedAt: string | null;
  publishStatus: 'PENDING' | 'PUBLISHED' | 'UPDATED' | 'SKIPPED' | 'FAILED';
  publishedProductId: string | null;
  publishError: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ImageReviewRow {
  id: string;
  batchId: string;
  batchItemId: string;
  action: 'APPROVE' | 'REJECT' | 'REPLACE' | 'RETRY_ENRICHMENT' | 'MANUAL_CORRECTION';
  previousImageUrl: string | null;
  newImageUrl: string | null;
  note: string | null;
  actor: string;
  createdAt: string;
}

export interface PreviewRowItem {
  rowNumber: number;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  price: number;
  minPrice: number;
  maxPrice: number;
  pricePoints: number;
  shortDescription: string;
  stockStatus: 'In Stock' | 'Out of Stock';
  originalImageUrls: string[];
  validationStatus: 'VALID' | 'INVALID' | 'CONFLICT';
  validationErrors: string[];
  warnings: string[];
  conflictType: 'NONE' | 'EXISTING_SKU' | 'EXISTING_SLUG';
  conflictResolution: 'PENDING' | 'SKIP' | 'UPDATE';
  existingProductId: string | null;
  existingProductName: string | null;
}

export interface WorkbookPreviewResult {
  fileName: string;
  fileHash: string;
  fileSizeBytes: number;
  duplicateBatchMatch: { id: string; batchCode: string; status: string; createdAt: string } | null;
  rows: PreviewRowItem[];
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    conflictRows: number;
  };
  knownCategories: string[];
}

export interface PublishBatchReport {
  batchId: string;
  batchCode: string;
  published: number;
  updated: number;
  skipped: number;
  rejected: number;
  failed: number;
  items: Array<{
    itemId: string;
    rowNumber: number;
    sku: string;
    name: string;
    outcome: 'PUBLISHED' | 'UPDATED' | 'SKIPPED' | 'REJECTED' | 'FAILED';
    productId?: string | null;
    reason?: string;
  }>;
}

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  activeProductCount: number;
  archivedProductCount: number;
  totalProductCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CleanupJobRow {
  id: string;
  cloudinaryPublicId: string;
  cloudinaryAssetId: string | null;
  resourceType: string;
  secureUrl: string | null;
  reason: 'PRODUCT_DELETED' | 'IMAGE_REPLACED' | 'STAGING_CANCELLED' | 'IMAGE_REJECTED';
  sourceProductId: string | null;
  sourceProductSku: string | null;
  status:
    | 'PENDING'
    | 'PROCESSING'
    | 'COMPLETED'
    | 'SKIPPED_SHARED'
    | 'SKIPPED_UNOWNED'
    | 'FAILED';
  attempts: number;
  maxAttempts: number;
  nextRetryAt: string;
  lastError: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  actor: string;
  createdAt: string;
}

export interface AdminStatusResponse {
  database: { connected: boolean; latencyMs?: number; error?: string };
  cloudinary: { configured: boolean; cloudName: string | null };
  serpApi: { configured: boolean };
  emailRelay: { configured: boolean };
  contactChannels: {
    email: boolean;
    phone: boolean;
    whatsapp: boolean;
    telegram: boolean;
  };
}

export function formatNaira(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num) || num === 0) return '₦0';
  return `₦${Math.round(num).toLocaleString('en-NG')}`;
}

export function formatTimestamp(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-NG', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function parseFirstImageUrl(imagesRaw: string | null | undefined): string | null {
  if (!imagesRaw) return null;
  try {
    const parsed = JSON.parse(imagesRaw);
    if (Array.isArray(parsed)) {
      const first = parsed.find((u) => typeof u === 'string' && u.trim().length > 0);
      return first ?? null;
    }
  } catch {
    if (imagesRaw.startsWith('http://') || imagesRaw.startsWith('https://')) {
      return imagesRaw;
    }
  }
  return null;
}

export function getBatchStatusMeta(status: ImportBatchStatus): {
  label: string;
  textClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'PUBLISHED':
      return { label: 'Published', textClass: 'text-[#1B8247]', dotClass: 'bg-[#25A85D]' };
    case 'AWAITING_PUBLICATION':
      return {
        label: 'Ready to Publish',
        textClass: 'text-[#1B8247]',
        dotClass: 'bg-[#2ECC71]',
      };
    case 'AWAITING_IMAGE_REVIEW':
      return { label: 'Awaiting Review', textClass: 'text-amber-700', dotClass: 'bg-amber-500' };
    case 'ENRICHING_IMAGES':
      return { label: 'Enriching Images', textClass: 'text-sky-700', dotClass: 'bg-sky-500' };
    case 'READY_FOR_ENRICHMENT':
      return { label: 'Ready to Enrich', textClass: 'text-slate-700', dotClass: 'bg-slate-500' };
    case 'PUBLISHING':
      return { label: 'Publishing', textClass: 'text-sky-700', dotClass: 'bg-sky-500' };
    case 'VALIDATING':
    case 'UPLOADING':
      return { label: 'Validating', textClass: 'text-slate-600', dotClass: 'bg-slate-400' };
    case 'VALIDATION_FAILED':
      return { label: 'Validation Errors', textClass: 'text-red-700', dotClass: 'bg-red-500' };
    case 'FAILED':
      return { label: 'Failed', textClass: 'text-red-700', dotClass: 'bg-red-600' };
    case 'CANCELLED':
      return { label: 'Cancelled', textClass: 'text-slate-500', dotClass: 'bg-slate-400' };
    default:
      return { label: status, textClass: 'text-slate-600', dotClass: 'bg-slate-400' };
  }
}

export function getCleanupStatusMeta(status: CleanupJobRow['status']): {
  label: string;
  textClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'COMPLETED':
      return { label: 'Completed', textClass: 'text-[#1B8247]', dotClass: 'bg-[#25A85D]' };
    case 'PENDING':
    case 'PROCESSING':
      return {
        label: status === 'PROCESSING' ? 'Processing' : 'Pending',
        textClass: 'text-amber-700',
        dotClass: 'bg-amber-500',
      };
    case 'FAILED':
      return { label: 'Failed', textClass: 'text-red-700', dotClass: 'bg-red-600' };
    case 'SKIPPED_SHARED':
      return { label: 'Skipped · Shared', textClass: 'text-sky-700', dotClass: 'bg-sky-500' };
    case 'SKIPPED_UNOWNED':
      return { label: 'Skipped · Unowned', textClass: 'text-slate-600', dotClass: 'bg-slate-400' };
  }
}

export async function adminFetch<T>(
  url: string,
  token: string,
  options: RequestInit = {},
  onUnauthorized?: () => void
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, { ...options, headers });
  if (response.status === 401) {
    onUnauthorized?.();
    throw new Error('Admin session expired. Please sign in again.');
  }

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status}).`);
  }
  return data;
}
