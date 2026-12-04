'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ImageIcon,
  Pencil,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import {
  adminFetch,
  formatNaira,
  formatTimestamp,
  getBatchStatusMeta,
  type AdminTab,
  type ImportBatchItemRow,
  type ImportBatchRow,
  type PublishBatchReport,
} from '../types';

interface ImportHistoryViewProps {
  token: string;
  activeBatchId: string | null;
  onSelectBatch: (batchId: string | null) => void;
  onUnauthorized: () => void;
  onNavigate: (tab: AdminTab, batchId?: string) => void;
}

export function ImportHistoryView({
  token,
  activeBatchId,
  onSelectBatch,
  onUnauthorized,
  onNavigate,
}: ImportHistoryViewProps) {
  const [batches, setBatches] = useState<ImportBatchRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loadingList, setLoadingList] = useState(true);

  const [selectedBatch, setSelectedBatch] = useState<ImportBatchRow | null>(null);
  const [items, setItems] = useState<ImportBatchItemRow[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [enriching, setEnriching] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishReport, setPublishReport] = useState<PublishBatchReport | null>(null);

  const [editingItem, setEditingItem] = useState<ImportBatchItemRow | null>(null);
  const [editItemForm, setEditItemForm] = useState({
    sku: '',
    name: '',
    brand: '',
    category: '',
    subcategory: '',
    price: '0',
    minPrice: '0',
    maxPrice: '0',
    stockStatus: 'In Stock' as 'In Stock' | 'Out of Stock',
    shortDescription: '',
    conflictResolution: 'PENDING' as 'PENDING' | 'SKIP' | 'UPDATE',
  });
  const [savingItem, setSavingItem] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBatches = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const qs = statusFilter !== 'ALL' ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const res = await adminFetch<{ batches: ImportBatchRow[] }>(
        `/api/admin/import/batches${qs}`,
        token,
        {},
        onUnauthorized
      );
      setBatches(res.batches || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load import batches.');
    } finally {
      setLoadingList(false);
    }
  }, [token, statusFilter, onUnauthorized]);

  const loadBatchDetail = useCallback(
    async (batchId: string) => {
      setLoadingDetail(true);
      setError(null);
      try {
        const res = await adminFetch<{
          batch: ImportBatchRow;
          items: ImportBatchItemRow[];
        }>(`/api/admin/import/batches/${batchId}`, token, {}, onUnauthorized);
        setSelectedBatch(res.batch);
        setItems(res.items || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load batch details.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [token, onUnauthorized]
  );

  useEffect(() => {
    const id = setTimeout(() => {
      void loadBatches();
    }, 0);
    return () => clearTimeout(id);
  }, [loadBatches]);

  useEffect(() => {
    const id = setTimeout(() => {
      if (activeBatchId) {
        void loadBatchDetail(activeBatchId);
      } else {
        setSelectedBatch(null);
        setItems([]);
      }
    }, 0);
    return () => clearTimeout(id);
  }, [activeBatchId, loadBatchDetail]);

  async function handleRunEnrichment(limit = 10) {
    if (!selectedBatch) return;
    setEnriching(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{
        processed: number;
        remainingPending: number;
        batch: ImportBatchRow;
      }>(
        `/api/admin/import/batches/${selectedBatch.id}/enrich`,
        token,
        {
          method: 'POST',
          body: JSON.stringify({ limit }),
        },
        onUnauthorized
      );
      setNotice(
        `Processed ${res.processed} item(s) for image enrichment (${res.remainingPending} remaining).`
      );
      await loadBatchDetail(selectedBatch.id);
      await loadBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image enrichment failed.');
    } finally {
      setEnriching(false);
    }
  }

  async function handleBatchAction(
    action: 'cancel' | 'resume' | 'resolve_all_conflicts',
    conflictResolution?: 'SKIP' | 'UPDATE'
  ) {
    if (!selectedBatch) return;
    setError(null);
    setNotice(null);
    try {
      await adminFetch(
        `/api/admin/import/batches/${selectedBatch.id}`,
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({ action, conflictResolution }),
        },
        onUnauthorized
      );
      setNotice(
        action === 'cancel'
          ? `Cancelled batch ${selectedBatch.batchCode} and queued unpublished staging asset cleanup.`
          : action === 'resume'
            ? `Resumed batch ${selectedBatch.batchCode}.`
            : `Updated all conflict items to ${conflictResolution}.`
      );
      await loadBatchDetail(selectedBatch.id);
      await loadBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch action failed.');
    }
  }

  async function handleInlineConflictChange(
    item: ImportBatchItemRow,
    conflictResolution: 'PENDING' | 'SKIP' | 'UPDATE'
  ) {
    if (!selectedBatch) return;
    setError(null);
    try {
      await adminFetch(
        `/api/admin/import/batches/${selectedBatch.id}/items/${item.id}`,
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({ conflictResolution }),
        },
        onUnauthorized
      );
      await loadBatchDetail(selectedBatch.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update conflict resolution.');
    }
  }

  function openEditItemModal(item: ImportBatchItemRow) {
    setEditingItem(item);
    setEditItemForm({
      sku: item.sku,
      name: item.name,
      brand: item.brand,
      category: item.category,
      subcategory: item.subcategory,
      price: item.price,
      minPrice: item.minPrice,
      maxPrice: item.maxPrice,
      stockStatus: item.stockStatus === 'Out of Stock' ? 'Out of Stock' : 'In Stock',
      shortDescription: item.shortDescription,
      conflictResolution: item.conflictResolution,
    });
  }

  async function handleSaveItemEdit(e: FormEvent) {
    e.preventDefault();
    if (!selectedBatch || !editingItem) return;
    setSavingItem(true);
    setError(null);
    try {
      await adminFetch(
        `/api/admin/import/batches/${selectedBatch.id}/items/${editingItem.id}`,
        token,
        {
          method: 'PATCH',
          body: JSON.stringify({
            ...editItemForm,
            price: Number(editItemForm.price || 0),
            minPrice: Number(editItemForm.minPrice || 0),
            maxPrice: Number(editItemForm.maxPrice || 0),
          }),
        },
        onUnauthorized
      );
      setEditingItem(null);
      setNotice(`Re-validated staged row #${editingItem.rowNumber}.`);
      await loadBatchDetail(selectedBatch.id);
      await loadBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save staged item.');
    } finally {
      setSavingItem(false);
    }
  }

  async function handleConfirmPublish() {
    if (!selectedBatch) return;
    setPublishing(true);
    setError(null);
    try {
      const res = await adminFetch<{ report: PublishBatchReport }>(
        `/api/admin/import/batches/${selectedBatch.id}/publish`,
        token,
        {
          method: 'POST',
          body: JSON.stringify({ confirm: true }),
        },
        onUnauthorized
      );
      setPublishModalOpen(false);
      setPublishReport(res.report);
      setNotice(
        `Publication complete for ${res.report.batchCode}: ${res.report.published} published, ${res.report.updated} updated, ${res.report.skipped} skipped.`
      );
      await loadBatchDetail(selectedBatch.id);
      await loadBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publication failed.');
    } finally {
      setPublishing(false);
    }
  }

  const eligibleToPublishCount = items.filter(
    (i) =>
      i.validationStatus !== 'INVALID' &&
      !(i.validationStatus === 'CONFLICT' && i.conflictResolution !== 'UPDATE') &&
      i.reviewStatus === 'APPROVED' &&
      i.publishStatus !== 'PUBLISHED' &&
      i.publishStatus !== 'UPDATED'
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] tracking-tight">
            Import History & Staging Batches
          </h2>
          <p className="text-sm text-slate-600">
            Track validation, edit invalid rows inline, run image enrichment, and publish
            approved products.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter batches by status"
            className="h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white text-sm text-slate-700"
          >
            <option value="ALL">All statuses</option>
            <option value="READY_FOR_ENRICHMENT">Ready to Enrich</option>
            <option value="AWAITING_IMAGE_REVIEW">Awaiting Review</option>
            <option value="AWAITING_PUBLICATION">Ready to Publish</option>
            <option value="PUBLISHED">Published</option>
            <option value="VALIDATION_FAILED">Validation Errors</option>
            <option value="FAILED">Failed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <button
            type="button"
            onClick={() => void loadBatches()}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white hover:bg-[#F7FBF7] text-sm text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {notice && (
        <div className="bg-[#E7F0E7] border border-[#D8EAD8] text-[#1B8247] text-sm rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Batch list table */}
      <div className="bg-white border border-[#D8EAD8] rounded-xl overflow-hidden">
        {loadingList ? (
          <div className="p-6 space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-8 bg-[#F7FBF7] rounded animate-pulse" />
            ))}
          </div>
        ) : batches.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-sm text-slate-600">No import batches found.</p>
            <button
              type="button"
              onClick={() => onNavigate('import')}
              className="mt-3 text-sm font-semibold text-[#1B8247] hover:underline cursor-pointer"
            >
              Start a new Excel import
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E7F0E7] bg-[#F7FBF7] text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Batch Code</th>
                  <th className="py-2.5 px-4">Workbook</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                  <th className="py-2.5 px-4 text-right">Conflicts</th>
                  <th className="py-2.5 px-4 text-right">Enriched</th>
                  <th className="py-2.5 px-4 text-right">Approved</th>
                  <th className="py-2.5 px-4 text-right">Published</th>
                  <th className="py-2.5 px-4 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7F0E7]">
                {batches.map((batch) => {
                  const st = getBatchStatusMeta(batch.status);
                  const isActive = selectedBatch?.id === batch.id;
                  return (
                    <tr
                      key={batch.id}
                      onClick={() => {
                        setPublishReport(null);
                        onSelectBatch(batch.id);
                      }}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-[#E7F0E7]/70' : 'hover:bg-[#F7FBF7]'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#1E293B] whitespace-nowrap">
                        {batch.batchCode}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 max-w-[200px] truncate">
                        {batch.fileName}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${st.textClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                        {batch.totalRows}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-amber-700">
                        {batch.conflictRows}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                        {batch.enrichedRows}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#1B8247]">
                        {batch.approvedRows}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs font-semibold">
                        {batch.publishedRows + batch.updatedRows}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {formatTimestamp(batch.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Selected Batch Detail Workspace */}
      {selectedBatch && (
        <div className="bg-white border border-[#D8EAD8] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E7F0E7] flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold font-mono text-[#1E293B]">
                  {selectedBatch.batchCode}
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    getBatchStatusMeta(selectedBatch.status).textClass
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      getBatchStatusMeta(selectedBatch.status).dotClass
                    }`}
                  />
                  {getBatchStatusMeta(selectedBatch.status).label}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedBatch.fileName} · {selectedBatch.validRows} valid ·{' '}
                {selectedBatch.conflictRows} conflicts · {selectedBatch.invalidRows} invalid ·{' '}
                {selectedBatch.approvedRows} approved
                {selectedBatch.notes ? ` · "${selectedBatch.notes}"` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedBatch.status !== 'CANCELLED' && (
                <>
                  <button
                    type="button"
                    disabled={enriching}
                    onClick={() => void handleRunEnrichment(10)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#D8EAD8] bg-white hover:bg-[#F7FBF7] disabled:opacity-50 text-xs font-semibold text-[#1E293B] cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#25A85D]" />
                    {enriching ? 'Enriching…' : 'Run Enrichment (10)'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('review', selectedBatch.id)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Open Image Review
                  </button>

                  <button
                    type="button"
                    disabled={eligibleToPublishCount === 0}
                    onClick={() => setPublishModalOpen(true)}
                    className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    Publish Approved ({eligibleToPublishCount})
                  </button>
                </>
              )}

              {(selectedBatch.status === 'FAILED' || selectedBatch.status === 'CANCELLED') && (
                <button
                  type="button"
                  onClick={() => void handleBatchAction('resume')}
                  className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-[#D8EAD8] hover:bg-[#F7FBF7] text-xs font-medium text-slate-700 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Resume
                </button>
              )}

              {selectedBatch.status !== 'CANCELLED' && selectedBatch.status !== 'PUBLISHED' && (
                <button
                  type="button"
                  onClick={() => void handleBatchAction('cancel')}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-medium text-red-700 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Cancel
                </button>
              )}
            </div>
          </div>

          {selectedBatch.conflictRows > 0 && selectedBatch.status !== 'CANCELLED' && (
            <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
              <span>
                {selectedBatch.conflictRows} row(s) match an existing SKU or slug in the live
                catalogue.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleBatchAction('resolve_all_conflicts', 'SKIP')}
                  className="px-2.5 py-1 rounded border border-amber-300 bg-white hover:bg-amber-100 font-medium cursor-pointer"
                >
                  Skip all conflicts
                </button>
                <button
                  type="button"
                  onClick={() => void handleBatchAction('resolve_all_conflicts', 'UPDATE')}
                  className="px-2.5 py-1 rounded border border-amber-300 bg-white hover:bg-amber-100 font-medium cursor-pointer"
                >
                  Update all conflicts
                </button>
              </div>
            </div>
          )}

          {/* Publish Outcome Report */}
          {publishReport && (
            <div className="px-5 py-4 bg-[#F7FBF7] border-b border-[#D8EAD8] space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#1B8247] inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" />
                  Publication Report · {publishReport.batchCode}
                </p>
                <button
                  type="button"
                  onClick={() => setPublishReport(null)}
                  className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <p className="text-xs font-mono tabular-nums text-slate-700">
                {publishReport.published} published · {publishReport.updated} updated ·{' '}
                {publishReport.skipped} skipped · {publishReport.rejected} rejected ·{' '}
                {publishReport.failed} failed
              </p>
            </div>
          )}

          {/* Staged Items Table */}
          {loadingDetail ? (
            <div className="p-6 text-sm text-slate-500">Loading staged rows…</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E7F0E7] bg-[#F7FBF7] text-slate-500 font-medium">
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Product</th>
                    <th className="py-2 px-3">SKU</th>
                    <th className="py-2 px-3 text-right">Price</th>
                    <th className="py-2 px-3">Validation</th>
                    <th className="py-2 px-3">Enrichment</th>
                    <th className="py-2 px-3">Review</th>
                    <th className="py-2 px-3">Publish</th>
                    <th className="py-2 px-3 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7F0E7]">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F7FBF7]">
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                        {item.rowNumber}
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-2.5 min-w-[180px]">
                          {item.candidateImageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.candidateImageUrl}
                              alt={item.name}
                              className="h-8 w-8 rounded object-cover border border-[#E7F0E7] shrink-0"
                            />
                          ) : (
                            <div className="h-8 w-8 rounded border border-dashed border-[#D8EAD8] flex items-center justify-center text-slate-400 shrink-0">
                              <ImageIcon className="h-3.5 w-3.5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-[#1E293B] truncate max-w-[220px]">
                              {item.name || '—'}
                            </p>
                            <p className="text-slate-500 truncate max-w-[220px]">
                              {item.brand || '—'} · {item.category || '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-700 whitespace-nowrap">
                        {item.sku || '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatNaira(item.price)}
                      </td>
                      <td className="py-2 px-3">
                        {item.validationStatus === 'CONFLICT' ? (
                          <select
                            value={item.conflictResolution}
                            onChange={(e) =>
                              void handleInlineConflictChange(
                                item,
                                e.target.value as 'PENDING' | 'SKIP' | 'UPDATE'
                              )
                            }
                            aria-label={`Conflict resolution for ${item.sku}`}
                            className="h-7 px-1.5 rounded border border-amber-300 bg-amber-50 text-amber-900 text-xs"
                          >
                            <option value="PENDING">Pending choice</option>
                            <option value="SKIP">Skip</option>
                            <option value="UPDATE">Update</option>
                          </select>
                        ) : item.validationStatus === 'INVALID' ? (
                          <span
                            className="text-red-700 font-medium"
                            title={item.validationErrors.join(' | ')}
                          >
                            Invalid ({item.validationErrors.length})
                          </span>
                        ) : (
                          <span className="text-[#1B8247] font-medium">Valid</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                        {item.enrichmentStatus}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap font-medium">
                        <span
                          className={
                            item.reviewStatus === 'APPROVED'
                              ? 'text-[#1B8247]'
                              : item.reviewStatus === 'REJECTED'
                                ? 'text-red-700'
                                : item.reviewStatus === 'MANUAL_CORRECTION'
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                          }
                        >
                          {item.reviewStatus}
                        </span>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap font-mono text-slate-600">
                        {item.publishStatus}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditItemModal(item)}
                          title="Edit row inline"
                          className="p-1.5 rounded hover:bg-[#E7F0E7] text-slate-600 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Inline Edit Staged Row Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D8EAD8] rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1E293B]">
                Edit Staged Row #{editingItem.rowNumber}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editingItem.validationErrors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700 space-y-0.5">
                {editingItem.validationErrors.map((err, i) => (
                  <p key={i}>• {err}</p>
                ))}
              </div>
            )}

            <form onSubmit={handleSaveItemEdit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">SKU</label>
                  <input
                    type="text"
                    value={editItemForm.sku}
                    onChange={(e) => setEditItemForm({ ...editItemForm, sku: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Brand</label>
                  <input
                    type="text"
                    value={editItemForm.brand}
                    onChange={(e) => setEditItemForm({ ...editItemForm, brand: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  value={editItemForm.name}
                  onChange={(e) => setEditItemForm({ ...editItemForm, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={editItemForm.category}
                    onChange={(e) =>
                      setEditItemForm({ ...editItemForm, category: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Subcategory
                  </label>
                  <input
                    type="text"
                    value={editItemForm.subcategory}
                    onChange={(e) =>
                      setEditItemForm({ ...editItemForm, subcategory: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Price (₦)</label>
                  <input
                    type="number"
                    min="0"
                    value={editItemForm.price}
                    onChange={(e) => setEditItemForm({ ...editItemForm, price: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Min Price (₦)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editItemForm.minPrice}
                    onChange={(e) =>
                      setEditItemForm({ ...editItemForm, minPrice: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Max Price (₦)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editItemForm.maxPrice}
                    onChange={(e) =>
                      setEditItemForm({ ...editItemForm, maxPrice: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Stock</label>
                  <select
                    value={editItemForm.stockStatus}
                    onChange={(e) =>
                      setEditItemForm({
                        ...editItemForm,
                        stockStatus: e.target.value as 'In Stock' | 'Out of Stock',
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white text-xs"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </div>
                {editingItem.validationStatus === 'CONFLICT' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Conflict Resolution
                    </label>
                    <select
                      value={editItemForm.conflictResolution}
                      onChange={(e) =>
                        setEditItemForm({
                          ...editItemForm,
                          conflictResolution: e.target.value as 'PENDING' | 'SKIP' | 'UPDATE',
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-[#D8EAD8] bg-white text-xs"
                    >
                      <option value="PENDING">Pending</option>
                      <option value="SKIP">Skip existing</option>
                      <option value="UPDATE">Update existing</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description / Specs
                </label>
                <textarea
                  rows={2}
                  value={editItemForm.shortDescription}
                  onChange={(e) =>
                    setEditItemForm({ ...editItemForm, shortDescription: e.target.value })
                  }
                  className="w-full p-2.5 rounded-lg border border-[#D8EAD8] text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="h-9 px-3.5 rounded-lg border border-[#D8EAD8] text-xs text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingItem}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {savingItem ? 'Re-validating…' : 'Save & Re-validate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Final Publish Confirmation Modal */}
      {publishModalOpen && selectedBatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D8EAD8] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#1E293B]">
              Confirm Publication · {selectedBatch.batchCode}
            </h3>
            <p className="text-sm text-slate-600">
              Only valid, explicitly <strong className="text-[#1B8247]">Approved</strong>{' '}
              items ({eligibleToPublishCount}) will be published into the live storefront
              catalogue. Rejected, invalid, unreviewed, and skipped conflict rows will remain
              excluded.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={publishing}
                onClick={() => setPublishModalOpen(false)}
                className="h-9 px-3.5 rounded-lg border border-[#D8EAD8] text-sm text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handleConfirmPublish()}
                className="h-9 px-4 rounded-lg bg-[#25A85D] hover:bg-[#1B8247] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {publishing ? 'Publishing…' : 'Confirm & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
